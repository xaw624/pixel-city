package com.tecnocuache.yoli;

import android.app.Activity;
import android.content.Context;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import com.android.billingclient.api.AcknowledgePurchaseParams;
import com.android.billingclient.api.AcknowledgePurchaseResponseListener;
import com.android.billingclient.api.BillingClient;
import com.android.billingclient.api.BillingClientStateListener;
import com.android.billingclient.api.BillingFlowParams;
import com.android.billingclient.api.BillingResult;
import com.android.billingclient.api.PendingPurchasesParams;
import com.android.billingclient.api.ProductDetails;
import com.android.billingclient.api.ProductDetailsResponseListener;
import com.android.billingclient.api.Purchase;
import com.android.billingclient.api.PurchasesResponseListener;
import com.android.billingclient.api.PurchasesUpdatedListener;
import com.android.billingclient.api.QueryProductDetailsParams;
import com.android.billingclient.api.QueryProductDetailsResult;
import com.android.billingclient.api.QueryPurchasesParams;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicInteger;

// Gestiona múltiples productos de Google Play Billing 8.0+:
// - Pagos únicos (INAPP): remove_ads, yoli_pro_lifetime, pack_<colección>
// - Suscripciones (SUBS): yoli_pro_monthly, yoli_pro_yearly
public final class BillingManager implements PurchasesUpdatedListener {
    private static final String TAG = "YoliBilling";
    public static final String PRODUCT_REMOVE_ADS = BuildConfig.IAP_REMOVE_ADS_ID;

    public interface Listener {
        void onBillingStateChanged();
        void onBillingMessage(String message);
    }

    private final Context appContext;
    private final Listener listener;
    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private BillingClient billingClient;

    private final Set<String> inAppSkus = new HashSet<String>();
    private final Set<String> subSkus = new HashSet<String>();
    private final Map<String, ProductDetails> productDetailsMap = new HashMap<String, ProductDetails>();
    private final Set<String> ownedSkus = new HashSet<String>();

    private boolean destroyed = false;
    private int reconnectAttempts = 0;

    public BillingManager(Context ctx, Listener listener) {
        this.appContext = ctx.getApplicationContext();
        this.listener = listener;
        this.ownedSkus.addAll(EntitlementManager.getOwnedSkus(appContext));

        // SKUs base por defecto antes de recibir el catálogo completo.
        this.inAppSkus.add(PRODUCT_REMOVE_ADS);
        this.inAppSkus.add(BuildConfig.IAP_PRO_LIFETIME_ID);
        this.subSkus.add(BuildConfig.SUB_PRO_MONTHLY_ID);
        this.subSkus.add(BuildConfig.SUB_PRO_YEARLY_ID);

        this.billingClient = BillingClient.newBuilder(appContext)
            .setListener(this)
            .enablePendingPurchases(
                PendingPurchasesParams.newBuilder()
                    .enableOneTimeProducts()
                    .build()
            )
            .build();
    }

    public void start() {
        notifyState();
        connect();
    }

    public void setCatalogSkus(Set<String> newInApp, Set<String> newSubs) {
        boolean changed = false;
        if (newInApp != null) {
            for (String s : newInApp) {
                if (s != null && !s.trim().isEmpty() && inAppSkus.add(s.trim())) changed = true;
            }
        }
        if (newSubs != null) {
            for (String s : newSubs) {
                if (s != null && !s.trim().isEmpty() && subSkus.add(s.trim())) changed = true;
            }
        }
        if (changed && billingClient != null && billingClient.isReady()) {
            queryAllProductDetails();
        }
    }

    public boolean isAdsRemoved() {
        return EntitlementManager.isAdsRemoved(appContext);
    }

    public boolean isPro(@Nullable CatalogModels.CatalogData catalog) {
        return EntitlementManager.isPro(appContext, catalog);
    }

    public boolean ownsSku(@Nullable String sku) {
        if (sku == null || sku.trim().isEmpty()) return false;
        return ownedSkus.contains(sku.trim()) || EntitlementManager.ownsSku(appContext, sku);
    }

    public boolean canPurchase(@Nullable String sku) {
        if (sku == null || sku.trim().isEmpty()) return false;
        if (ownsSku(sku)) return false;
        return billingClient != null && billingClient.isReady() && productDetailsMap.containsKey(sku.trim());
    }

    @Nullable
    private ProductDetails.OneTimePurchaseOfferDetails resolveOneTimeOffer(ProductDetails pd) {
        List<ProductDetails.OneTimePurchaseOfferDetails> list = pd.getOneTimePurchaseOfferDetailsList();
        if (list != null && !list.isEmpty()) {
            for (ProductDetails.OneTimePurchaseOfferDetails o : list) {
                if (o != null && o.getOfferId() == null) return o;
            }
            return list.get(0);
        }
        return pd.getOneTimePurchaseOfferDetails();
    }

    @Nullable
    public String getFormattedPrice(@Nullable String sku) {
        if (sku == null || sku.trim().isEmpty()) return null;
        ProductDetails pd = productDetailsMap.get(sku.trim());
        if (pd == null) return null;
        if (BillingClient.ProductType.INAPP.equals(pd.getProductType())) {
            ProductDetails.OneTimePurchaseOfferDetails offer = resolveOneTimeOffer(pd);
            return offer != null ? offer.getFormattedPrice() : null;
        }
        if (BillingClient.ProductType.SUBS.equals(pd.getProductType())) {
            List<ProductDetails.SubscriptionOfferDetails> offers = pd.getSubscriptionOfferDetails();
            if (offers != null && !offers.isEmpty()) {
                List<ProductDetails.PricingPhase> phases = offers.get(0).getPricingPhases().getPricingPhaseList();
                if (phases != null && !phases.isEmpty()) {
                    return phases.get(phases.size() - 1).getFormattedPrice();
                }
            }
        }
        return null;
    }

    private void connect() {
        if (destroyed || billingClient == null) return;
        if (billingClient.isReady()) {
            queryProductAndPurchases(false);
            return;
        }
        billingClient.startConnection(new BillingClientStateListener() {
            @Override
            public void onBillingSetupFinished(@NonNull BillingResult result) {
                if (destroyed) return;
                if (result.getResponseCode() == BillingClient.BillingResponseCode.OK) {
                    reconnectAttempts = 0;
                    queryProductAndPurchases(false);
                } else {
                    Log.w(TAG, "Billing setup code=" + result.getResponseCode() + " msg=" + result.getDebugMessage());
                    notifyState();
                }
            }

            @Override
            public void onBillingServiceDisconnected() {
                if (destroyed) return;
                if (reconnectAttempts < 4) {
                    reconnectAttempts++;
                    mainHandler.postDelayed(new Runnable() {
                        @Override
                        public void run() {
                            connect();
                        }
                    }, reconnectAttempts * 2500L);
                }
            }
        });
    }

    public void queryProductAndPurchases(final boolean userTriggeredRestore) {
        if (destroyed || billingClient == null || !billingClient.isReady()) {
            if (userTriggeredRestore) {
                postMessage(appContext.getString(R.string.billing_store_unavailable));
                connect();
            }
            return;
        }

        queryAllProductDetails();
        queryAllOwnedPurchases(userTriggeredRestore);
    }

    private void queryAllProductDetails() {
        queryDetailsBatch(inAppSkus, BillingClient.ProductType.INAPP);
        queryDetailsBatch(subSkus, BillingClient.ProductType.SUBS);
    }

    private void queryDetailsBatch(Set<String> skus, String productType) {
        if (destroyed || billingClient == null || !billingClient.isReady() || skus.isEmpty()) return;
        List<QueryProductDetailsParams.Product> list = new ArrayList<QueryProductDetailsParams.Product>();
        for (String sku : skus) {
            if (sku == null || sku.trim().isEmpty()) continue;
            list.add(
                QueryProductDetailsParams.Product.newBuilder()
                    .setProductId(sku.trim())
                    .setProductType(productType)
                    .build()
            );
        }
        if (list.isEmpty()) return;

        QueryProductDetailsParams params = QueryProductDetailsParams.newBuilder()
            .setProductList(list)
            .build();

        billingClient.queryProductDetailsAsync(params, new ProductDetailsResponseListener() {
            @Override
            public void onProductDetailsResponse(@NonNull BillingResult result, @NonNull QueryProductDetailsResult detailsResult) {
                if (destroyed) return;
                List<ProductDetails> resList = detailsResult.getProductDetailsList();
                if (result.getResponseCode() == BillingClient.BillingResponseCode.OK && resList != null) {
                    synchronized (productDetailsMap) {
                        for (ProductDetails pd : resList) {
                            productDetailsMap.put(pd.getProductId(), pd);
                        }
                    }
                }
                notifyState();
            }
        });
    }

    private void queryAllOwnedPurchases(final boolean userTriggeredRestore) {
        final Set<String> combinedOwned = Collections.synchronizedSet(new HashSet<String>());
        final AtomicBoolean anyPending = new AtomicBoolean(false);
        final AtomicBoolean anyError = new AtomicBoolean(false);
        final AtomicInteger remaining = new AtomicInteger(2);

        final Runnable onBatchDone = new Runnable() {
            @Override
            public void run() {
                if (remaining.decrementAndGet() > 0 || destroyed) return;
                if (anyError.get() && combinedOwned.isEmpty()) {
                    if (userTriggeredRestore) {
                        postMessage(appContext.getString(R.string.billing_restore_failed));
                    }
                    return;
                }
                // Si una de las dos consultas (pagos únicos o suscripciones) falló, no se puede saber
                // qué se perdió: se suma lo encontrado a lo ya guardado en vez de reemplazarlo. Antes,
                // sin red para SUBS, alguien con «Quitar anuncios» + Pro mensual perdía Pro hasta la
                // siguiente consulta correcta.
                if (anyError.get()) combinedOwned.addAll(EntitlementManager.getOwnedSkus(appContext));
                synchronized (ownedSkus) {
                    ownedSkus.clear();
                    ownedSkus.addAll(combinedOwned);
                }
                EntitlementManager.syncOwnedSkus(appContext, combinedOwned);
                notifyState();
                if (userTriggeredRestore) {
                    if (!combinedOwned.isEmpty()) {
                        postMessage(appContext.getString(R.string.billing_restored_multi_ok));
                    } else if (anyPending.get()) {
                        postMessage(appContext.getString(R.string.billing_pending));
                    } else {
                        postMessage(appContext.getString(R.string.billing_nothing_to_restore));
                    }
                }
            }
        };

        queryPurchasesForType(BillingClient.ProductType.INAPP, combinedOwned, anyPending, anyError, onBatchDone);
        queryPurchasesForType(BillingClient.ProductType.SUBS, combinedOwned, anyPending, anyError, onBatchDone);
    }

    private void queryPurchasesForType(
            String productType,
            final Set<String> combinedOwned,
            final AtomicBoolean anyPending,
            final AtomicBoolean anyError,
            final Runnable onBatchDone) {
        QueryPurchasesParams params = QueryPurchasesParams.newBuilder()
            .setProductType(productType)
            .build();
        billingClient.queryPurchasesAsync(params, new PurchasesResponseListener() {
            @Override
            public void onQueryPurchasesResponse(@NonNull BillingResult result, @NonNull List<Purchase> purchases) {
                if (destroyed) return;
                if (result.getResponseCode() != BillingClient.BillingResponseCode.OK) {
                    anyError.set(true);
                    onBatchDone.run();
                    return;
                }
                for (Purchase p : purchases) {
                    if (p.getPurchaseState() == Purchase.PurchaseState.PURCHASED) {
                        combinedOwned.addAll(p.getProducts());
                        acknowledgeIfNeeded(p, false);
                    } else if (p.getPurchaseState() == Purchase.PurchaseState.PENDING) {
                        anyPending.set(true);
                    }
                }
                onBatchDone.run();
            }
        });
    }

    public void launchRemoveAdsPurchase(Activity activity) {
        launchPurchase(activity, PRODUCT_REMOVE_ADS);
    }

    public void launchPurchase(Activity activity, @Nullable String sku) {
        if (sku == null || sku.trim().isEmpty()) {
            postMessage(appContext.getString(R.string.billing_product_unavailable));
            return;
        }
        String cleanSku = sku.trim();
        if (ownsSku(cleanSku)) {
            postMessage(appContext.getString(R.string.billing_already_owned_item));
            return;
        }
        ProductDetails details = productDetailsMap.get(cleanSku);
        if (billingClient == null || !billingClient.isReady() || details == null) {
            postMessage(appContext.getString(R.string.billing_product_unavailable));
            connect();
            return;
        }

        BillingFlowParams.ProductDetailsParams.Builder pdpBuilder =
            BillingFlowParams.ProductDetailsParams.newBuilder().setProductDetails(details);

        if (BillingClient.ProductType.INAPP.equals(details.getProductType())) {
            ProductDetails.OneTimePurchaseOfferDetails otp = resolveOneTimeOffer(details);
            if (otp != null && otp.getOfferToken() != null && !otp.getOfferToken().isEmpty()) {
                pdpBuilder.setOfferToken(otp.getOfferToken());
            }
        } else if (BillingClient.ProductType.SUBS.equals(details.getProductType())) {
            List<ProductDetails.SubscriptionOfferDetails> offers = details.getSubscriptionOfferDetails();
            if (offers == null || offers.isEmpty()) {
                postMessage(appContext.getString(R.string.billing_product_unavailable));
                return;
            }
            pdpBuilder.setOfferToken(offers.get(0).getOfferToken());
        }

        BillingFlowParams flowParams = BillingFlowParams.newBuilder()
            .setProductDetailsParamsList(Collections.singletonList(pdpBuilder.build()))
            .build();
        BillingResult res = billingClient.launchBillingFlow(activity, flowParams);
        if (res.getResponseCode() != BillingClient.BillingResponseCode.OK
                && res.getResponseCode() != BillingClient.BillingResponseCode.USER_CANCELED) {
            postMessage(appContext.getString(R.string.billing_purchase_error));
        }
    }

    @Override
    public void onPurchasesUpdated(@NonNull BillingResult result, @Nullable List<Purchase> purchases) {
        if (destroyed) return;
        int code = result.getResponseCode();
        if (code == BillingClient.BillingResponseCode.OK && purchases != null) {
            for (Purchase p : purchases) {
                if (p.getPurchaseState() == Purchase.PurchaseState.PURCHASED) {
                    synchronized (ownedSkus) {
                        ownedSkus.addAll(p.getProducts());
                    }
                    for (String sku : p.getProducts()) {
                        EntitlementManager.addOwnedSku(appContext, sku);
                    }
                    notifyState();
                    acknowledgeIfNeeded(p, true);
                } else if (p.getPurchaseState() == Purchase.PurchaseState.PENDING) {
                    postMessage(appContext.getString(R.string.billing_pending));
                }
            }
        } else if (code == BillingClient.BillingResponseCode.ITEM_ALREADY_OWNED) {
            queryProductAndPurchases(false);
            postMessage(appContext.getString(R.string.billing_already_owned_item));
        } else if (code != BillingClient.BillingResponseCode.USER_CANCELED) {
            postMessage(appContext.getString(R.string.billing_purchase_error));
        }
    }

    private void acknowledgeIfNeeded(Purchase purchase, final boolean showThanks) {
        if (purchase.isAcknowledged()) {
            if (showThanks) postMessage(appContext.getString(R.string.billing_thanks_generic));
            return;
        }
        AcknowledgePurchaseParams params = AcknowledgePurchaseParams.newBuilder()
            .setPurchaseToken(purchase.getPurchaseToken())
            .build();
        billingClient.acknowledgePurchase(params, new AcknowledgePurchaseResponseListener() {
            @Override
            public void onAcknowledgePurchaseResponse(@NonNull BillingResult result) {
                if (destroyed) return;
                if (result.getResponseCode() == BillingClient.BillingResponseCode.OK && showThanks) {
                    postMessage(appContext.getString(R.string.billing_thanks_generic));
                }
            }
        });
    }

    private void notifyState() {
        mainHandler.post(new Runnable() {
            @Override
            public void run() {
                if (!destroyed && listener != null) {
                    listener.onBillingStateChanged();
                }
            }
        });
    }

    private void postMessage(final String msg) {
        mainHandler.post(new Runnable() {
            @Override
            public void run() {
                if (!destroyed && listener != null) {
                    listener.onBillingMessage(msg);
                }
            }
        });
    }

    public void destroy() {
        destroyed = true;
        mainHandler.removeCallbacksAndMessages(null);
        if (billingClient != null) {
            try { billingClient.endConnection(); } catch (Throwable ignored) {}
            billingClient = null;
        }
    }
}

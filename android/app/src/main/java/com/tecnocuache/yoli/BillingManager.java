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
import java.util.Collections;
import java.util.List;

// Gestiona el pago único no consumible "remove_ads" con Google Play Billing v7+.
public final class BillingManager implements PurchasesUpdatedListener {
    private static final String TAG = "YoliBilling";
    public static final String PRODUCT_REMOVE_ADS = BuildConfig.IAP_REMOVE_ADS_ID;

    public interface Listener {
        void onBillingStateChanged(boolean adsRemoved, @Nullable String formattedPrice, boolean canPurchase);
        void onBillingMessage(String message);
    }

    private final Context appContext;
    private final Listener listener;
    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private BillingClient billingClient;
    private ProductDetails removeAdsDetails;
    private boolean adsRemoved;
    private boolean destroyed = false;
    private int reconnectAttempts = 0;

    public BillingManager(Context ctx, Listener listener) {
        this.appContext = ctx.getApplicationContext();
        this.listener = listener;
        this.adsRemoved = Prefs.isAdsRemoved(appContext);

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

    public boolean isAdsRemoved() {
        return adsRemoved;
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

        QueryProductDetailsParams prodParams = QueryProductDetailsParams.newBuilder()
            .setProductList(Collections.singletonList(
                QueryProductDetailsParams.Product.newBuilder()
                    .setProductId(PRODUCT_REMOVE_ADS)
                    .setProductType(BillingClient.ProductType.INAPP)
                    .build()
            ))
            .build();

        billingClient.queryProductDetailsAsync(prodParams, new ProductDetailsResponseListener() {
            @Override
            public void onProductDetailsResponse(@NonNull BillingResult result, @NonNull QueryProductDetailsResult detailsResult) {
                if (destroyed) return;
                List<ProductDetails> list = detailsResult.getProductDetailsList();
                if (result.getResponseCode() == BillingClient.BillingResponseCode.OK && list != null && !list.isEmpty()) {
                    removeAdsDetails = list.get(0);
                }
                notifyState();
            }
        });

        QueryPurchasesParams purchParams = QueryPurchasesParams.newBuilder()
            .setProductType(BillingClient.ProductType.INAPP)
            .build();

        billingClient.queryPurchasesAsync(purchParams, new PurchasesResponseListener() {
            @Override
            public void onQueryPurchasesResponse(@NonNull BillingResult result, @NonNull List<Purchase> purchases) {
                if (destroyed) return;
                if (result.getResponseCode() != BillingClient.BillingResponseCode.OK) {
                    if (userTriggeredRestore) {
                        postMessage(appContext.getString(R.string.billing_restore_failed));
                    }
                    return;
                }
                boolean foundOwned = false;
                boolean foundPending = false;
                for (Purchase p : purchases) {
                    if (!p.getProducts().contains(PRODUCT_REMOVE_ADS)) continue;
                    if (p.getPurchaseState() == Purchase.PurchaseState.PURCHASED) {
                        foundOwned = true;
                        acknowledgeIfNeeded(p, false);
                    } else if (p.getPurchaseState() == Purchase.PurchaseState.PENDING) {
                        foundPending = true;
                    }
                }
                updateOwnedState(foundOwned);
                if (userTriggeredRestore) {
                    if (foundOwned) {
                        postMessage(appContext.getString(R.string.billing_restored_ok));
                    } else if (foundPending) {
                        postMessage(appContext.getString(R.string.billing_pending));
                    } else {
                        postMessage(appContext.getString(R.string.billing_nothing_to_restore));
                    }
                }
            }
        });
    }

    public void launchRemoveAdsPurchase(Activity activity) {
        if (adsRemoved) {
            postMessage(appContext.getString(R.string.billing_already_owned));
            return;
        }
        if (billingClient == null || !billingClient.isReady() || removeAdsDetails == null) {
            postMessage(appContext.getString(R.string.billing_product_unavailable));
            connect();
            return;
        }
        BillingFlowParams.ProductDetailsParams pdp = BillingFlowParams.ProductDetailsParams.newBuilder()
            .setProductDetails(removeAdsDetails)
            .build();
        BillingFlowParams flowParams = BillingFlowParams.newBuilder()
            .setProductDetailsParamsList(Collections.singletonList(pdp))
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
                if (!p.getProducts().contains(PRODUCT_REMOVE_ADS)) continue;
                if (p.getPurchaseState() == Purchase.PurchaseState.PURCHASED) {
                    updateOwnedState(true);
                    acknowledgeIfNeeded(p, true);
                } else if (p.getPurchaseState() == Purchase.PurchaseState.PENDING) {
                    postMessage(appContext.getString(R.string.billing_pending));
                }
            }
        } else if (code == BillingClient.BillingResponseCode.ITEM_ALREADY_OWNED) {
            updateOwnedState(true);
            queryProductAndPurchases(false);
            postMessage(appContext.getString(R.string.billing_already_owned));
        } else if (code != BillingClient.BillingResponseCode.USER_CANCELED) {
            postMessage(appContext.getString(R.string.billing_purchase_error));
        }
    }

    private void acknowledgeIfNeeded(Purchase purchase, final boolean showThanks) {
        if (purchase.isAcknowledged()) {
            if (showThanks) postMessage(appContext.getString(R.string.billing_thanks));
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
                    postMessage(appContext.getString(R.string.billing_thanks));
                }
            }
        });
    }

    private void updateOwnedState(boolean owned) {
        adsRemoved = owned;
        Prefs.setAdsRemoved(appContext, owned);
        notifyState();
    }

    private void notifyState() {
        final String price = (removeAdsDetails != null && removeAdsDetails.getOneTimePurchaseOfferDetails() != null)
            ? removeAdsDetails.getOneTimePurchaseOfferDetails().getFormattedPrice()
            : null;
        final boolean ready = !adsRemoved && removeAdsDetails != null && billingClient != null && billingClient.isReady();
        final boolean owned = adsRemoved;
        mainHandler.post(new Runnable() {
            @Override
            public void run() {
                if (!destroyed && listener != null) {
                    listener.onBillingStateChanged(owned, price, ready);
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

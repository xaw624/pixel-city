package com.tecnocuache.yoli;

import android.app.Activity;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;
import androidx.annotation.Nullable;
import java.util.HashMap;
import java.util.Map;

// Construye y refresca la pestaña "Tienda" de SettingsActivity:
// - Pase Yoli Pro (vitalicio y/o suscripción mensual/anual)
// - Colecciones (Pixel City embebida + colecciones descargables desde CDN)
// - Quitar anuncios (remove_ads)
// - Restaurar compras, actualizar catálogo y espacio ocupado.
public final class StoreTabView {
    private static final int COL_CARD = 0xFF171E3A;
    private static final int COL_CARD_ALT = 0xFF1E2749;
    private static final int COL_BORDER = 0xFF2A3561;
    private static final int COL_ACCENT = 0xFF5D95D6;
    private static final int COL_GOLD = 0xFFFFD97A;
    private static final int COL_TEXT = 0xFFF4F6FC;
    private static final int COL_MUTED = 0xFF9AA5C9;
    private static final int COL_DIM = 0xFF6E799E;

    public interface Host {
        CatalogModels.CatalogData getCatalog();
        BillingManager getBillingManager();
        void onRequestRefreshCatalog();
        void onRequestUseCollection(CatalogModels.CollectionInfo col);
        void onRequestDownloadCollection(CatalogModels.CollectionInfo col);
        void onRequestDeleteCollection(CatalogModels.CollectionInfo col);
        void onRequestBuySku(String sku);
        void onRequestRestorePurchases();
        void onRequestEarnCoins();
    }

    private final Activity act;
    private final Host host;
    public final LinearLayout root;

    private final LinearLayout proSection;
    private final LinearLayout collectionsList;
    private final LinearLayout adsCard;
    private final LinearLayout adsActionsRow;
    private final TextView removeAdsBtn;
    private final TextView adsRemovedBadge;
    private final TextView storageLabel;
    private final TextView coinsBalance;

    private final Map<String, Integer> downloadProgress = new HashMap<String, Integer>();

    public StoreTabView(Activity activity, Host host) {
        this.act = activity;
        this.host = host;

        root = new LinearLayout(act);
        root.setOrientation(LinearLayout.VERTICAL);

        // 1. Tarjeta destacada: Yoli Pro (Todo incluido + sin anuncios).
        proSection = makeCard(0xFF1D2446, COL_GOLD);
        root.addView(proSection, matchWrap(0, 0, 0, dp(14)));

        // 1b. Tarjeta: Monedas (se ganan con anuncios y el bono diario; se canjean por escenas).
        LinearLayout coinCard = makeCard(COL_CARD, COL_BORDER);
        addCardTitle(coinCard, act.getString(R.string.coins_card_title),
            act.getString(R.string.coins_card_sub, CoinManager.SCENE_COST, CoinManager.DAILY_BONUS));
        LinearLayout coinRow = new LinearLayout(act);
        coinRow.setOrientation(LinearLayout.HORIZONTAL);
        coinRow.setGravity(Gravity.CENTER_VERTICAL);
        coinsBalance = new TextView(act);
        coinsBalance.setTextColor(COL_GOLD);
        coinsBalance.setTextSize(18);
        coinsBalance.setTypeface(Typeface.DEFAULT_BOLD);
        coinRow.addView(coinsBalance, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        TextView earnBtn = makeActionButton(act.getString(R.string.coins_btn_earn, CoinManager.COINS_PER_AD), true);
        earnBtn.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { host.onRequestEarnCoins(); }
        });
        coinRow.addView(earnBtn, new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        coinCard.addView(coinRow);
        root.addView(coinCard, matchWrap(0, 0, 0, dp(14)));

        // 2. Tarjeta: Colecciones (Pixel City + catálogo CDN).
        LinearLayout colCard = makeCard(COL_CARD, COL_BORDER);
        LinearLayout colHeader = new LinearLayout(act);
        colHeader.setOrientation(LinearLayout.HORIZONTAL);
        colHeader.setGravity(Gravity.CENTER_VERTICAL);

        LinearLayout colTitles = new LinearLayout(act);
        colTitles.setOrientation(LinearLayout.VERTICAL);
        TextView ct = new TextView(act);
        ct.setText(R.string.store_collections_title);
        ct.setTextColor(COL_TEXT);
        ct.setTextSize(16);
        ct.setTypeface(Typeface.DEFAULT_BOLD);
        colTitles.addView(ct);

        TextView cs = new TextView(act);
        cs.setText(R.string.store_collections_sub);
        cs.setTextColor(COL_MUTED);
        cs.setTextSize(12);
        cs.setPadding(0, dp(2), 0, 0);
        colTitles.addView(cs);

        colHeader.addView(colTitles, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

        TextView refreshBtn = makePillButton(act.getString(R.string.store_btn_refresh), false);
        refreshBtn.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { host.onRequestRefreshCatalog(); }
        });
        colHeader.addView(refreshBtn, new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        colCard.addView(colHeader, matchWrap(0, 0, 0, dp(12)));

        collectionsList = new LinearLayout(act);
        collectionsList.setOrientation(LinearLayout.VERTICAL);
        colCard.addView(collectionsList, matchWrap(0, 0, 0, 0));

        root.addView(colCard, matchWrap(0, 0, 0, dp(14)));

        // 3. Tarjeta: Quitar anuncios (pago único remove_ads).
        adsCard = makeCard(COL_CARD, COL_BORDER);
        addCardTitle(adsCard, act.getString(R.string.card_ads_title), act.getString(R.string.card_ads_sub));

        adsActionsRow = new LinearLayout(act);
        adsActionsRow.setOrientation(LinearLayout.HORIZONTAL);
        adsActionsRow.setGravity(Gravity.CENTER_VERTICAL);

        removeAdsBtn = makeActionButton(act.getString(R.string.btn_remove_ads), true);
        removeAdsBtn.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { host.onRequestBuySku(BuildConfig.IAP_REMOVE_ADS_ID); }
        });
        adsActionsRow.addView(removeAdsBtn, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        adsCard.addView(adsActionsRow);

        adsRemovedBadge = new TextView(act);
        adsRemovedBadge.setText(R.string.ads_removed_badge);
        adsRemovedBadge.setTextColor(COL_GOLD);
        adsRemovedBadge.setTextSize(13);
        adsRemovedBadge.setTypeface(Typeface.DEFAULT_BOLD);
        adsRemovedBadge.setPadding(dp(12), dp(10), dp(12), dp(10));
        adsRemovedBadge.setBackground(roundedRect(COL_CARD_ALT, dp(12), dp(1), COL_GOLD));
        adsRemovedBadge.setVisibility(View.GONE);
        adsCard.addView(adsRemovedBadge);

        root.addView(adsCard, matchWrap(0, 0, 0, dp(14)));

        // 4. Utilidades: Restaurar compras + espacio ocupado por paquetes descargados.
        LinearLayout utilCard = makeCard(COL_CARD, COL_BORDER);
        LinearLayout utilRow = new LinearLayout(act);
        utilRow.setOrientation(LinearLayout.HORIZONTAL);
        utilRow.setGravity(Gravity.CENTER_VERTICAL);

        storageLabel = new TextView(act);
        storageLabel.setTextColor(COL_MUTED);
        storageLabel.setTextSize(12.5f);
        utilRow.addView(storageLabel, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

        TextView restoreBtn = makePillButton(act.getString(R.string.btn_restore_purchase), false);
        restoreBtn.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { host.onRequestRestorePurchases(); }
        });
        utilRow.addView(restoreBtn);
        utilCard.addView(utilRow);

        root.addView(utilCard, matchWrap(0, 0, 0, dp(4)));
    }

    public void setDownloadProgress(String collectionId, @Nullable Integer percent) {
        if (percent == null) downloadProgress.remove(collectionId);
        else downloadProgress.put(collectionId, percent);
        refresh();
    }

    public void refresh() {
        CatalogModels.CatalogData catalog = host.getCatalog();
        BillingManager bm = host.getBillingManager();
        boolean isPro = EntitlementManager.isPro(act, catalog);
        boolean adsRemoved = EntitlementManager.isAdsRemoved(act);

        renderProSection(catalog, bm, isPro);
        renderCollections(catalog, bm, isPro);
        renderAdsSection(bm, isPro, adsRemoved);
        coinsBalance.setText(act.getString(R.string.coins_balance, CoinManager.getBalance(act)));

        long totalBytes = PackManager.getTotalPacksBytes(act);
        storageLabel.setText(act.getString(R.string.store_storage_summary, PackManager.formatBytes(totalBytes)));
    }

    private void renderProSection(CatalogModels.CatalogData catalog, @Nullable BillingManager bm, boolean isPro) {
        proSection.removeAllViews();
        addCardTitle(proSection, act.getString(R.string.store_pro_title), act.getString(R.string.store_pro_sub));

        if (isPro) {
            TextView badge = new TextView(act);
            badge.setText(R.string.store_pro_active);
            badge.setTextColor(COL_GOLD);
            badge.setTextSize(13.5f);
            badge.setTypeface(Typeface.DEFAULT_BOLD);
            badge.setPadding(dp(12), dp(10), dp(12), dp(10));
            badge.setBackground(roundedRect(COL_CARD_ALT, dp(12), dp(1), COL_GOLD));
            proSection.addView(badge, matchWrap(0, 0, 0, 0));
            return;
        }

        LinearLayout buttons = new LinearLayout(act);
        buttons.setOrientation(LinearLayout.VERTICAL);

        String lifePrice = bm != null ? bm.getFormattedPrice(catalog.proLifetimeSku) : null;
        String yearPrice = bm != null ? bm.getFormattedPrice(catalog.proYearlySku) : null;
        String monPrice = bm != null ? bm.getFormattedPrice(catalog.proMonthlySku) : null;
        boolean anyPlanReady = (lifePrice != null || yearPrice != null || monPrice != null);

        if (lifePrice != null || !anyPlanReady) {
            final String sku = catalog.proLifetimeSku;
            String label = lifePrice != null
                ? act.getString(R.string.btn_pro_lifetime_price, lifePrice)
                : act.getString(R.string.btn_pro_lifetime);
            TextView b = makeActionButton(label, true);
            b.setAlpha(lifePrice != null ? 1f : 0.65f);
            b.setOnClickListener(new View.OnClickListener() {
                @Override public void onClick(View v) { host.onRequestBuySku(sku); }
            });
            buttons.addView(b, matchWrap(0, 0, 0, dp(8)));
        }

        if (yearPrice != null || monPrice != null) {
            LinearLayout subsRow = new LinearLayout(act);
            subsRow.setOrientation(LinearLayout.HORIZONTAL);
            if (yearPrice != null) {
                final String sku = catalog.proYearlySku;
                TextView yb = makeActionButton(act.getString(R.string.btn_pro_yearly_price, yearPrice), false);
                yb.setOnClickListener(new View.OnClickListener() {
                    @Override public void onClick(View v) { host.onRequestBuySku(sku); }
                });
                LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
                lp.setMargins(0, 0, monPrice != null ? dp(6) : 0, 0);
                subsRow.addView(yb, lp);
            }
            if (monPrice != null) {
                final String sku = catalog.proMonthlySku;
                TextView mb = makeActionButton(act.getString(R.string.btn_pro_monthly_price, monPrice), false);
                mb.setOnClickListener(new View.OnClickListener() {
                    @Override public void onClick(View v) { host.onRequestBuySku(sku); }
                });
                subsRow.addView(mb, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
            }
            buttons.addView(subsRow, matchWrap(0, 0, 0, 0));
        } else if (!anyPlanReady) {
            TextView note = new TextView(act);
            note.setText(R.string.store_pro_loading);
            note.setTextColor(COL_MUTED);
            note.setTextSize(11.5f);
            buttons.addView(note);
        }

        proSection.addView(buttons);
    }

    private void renderCollections(CatalogModels.CatalogData catalog, @Nullable BillingManager bm, boolean isPro) {
        collectionsList.removeAllViews();

        for (int i = 0; i < catalog.collections.size(); i++) {
            final CatalogModels.CollectionInfo col = catalog.collections.get(i);
            View item = buildCollectionItem(col, catalog, bm, isPro);
            collectionsList.addView(item, matchWrap(0, 0, 0, i < catalog.collections.size() - 1 ? dp(12) : 0));
        }

        if (catalog.collections.size() <= 1) {
            TextView empty = new TextView(act);
            empty.setText(R.string.store_empty_remote);
            empty.setTextColor(COL_MUTED);
            empty.setTextSize(12.5f);
            empty.setPadding(dp(12), dp(12), dp(12), dp(4));
            collectionsList.addView(empty);
        }
    }

    private View buildCollectionItem(final CatalogModels.CollectionInfo col,
                                     CatalogModels.CatalogData catalog,
                                     @Nullable BillingManager bm,
                                     boolean isPro) {
        LinearLayout box = new LinearLayout(act);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setPadding(dp(12), dp(12), dp(12), dp(12));
        box.setBackground(roundedRect(COL_CARD_ALT, dp(14), dp(1), COL_BORDER));

        LinearLayout top = new LinearLayout(act);
        top.setOrientation(LinearLayout.HORIZONTAL);
        top.setGravity(Gravity.CENTER_VERTICAL);

        ImageView cover = new ImageView(act);
        cover.setScaleType(ImageView.ScaleType.CENTER_CROP);
        cover.setBackgroundColor(0xFF0B1030);
        if (col.coverRes != 0) {
            cover.setImageResource(col.coverRes);
        } else {
            CatalogRepository.loadImageInto(act, cover, col.coverUrl, R.drawable.scene_city);
        }
        LinearLayout.LayoutParams imgLp = new LinearLayout.LayoutParams(dp(92), dp(58));
        imgLp.setMargins(0, 0, dp(12), 0);
        top.addView(cover, imgLp);

        LinearLayout info = new LinearLayout(act);
        info.setOrientation(LinearLayout.VERTICAL);

        LinearLayout titleRow = new LinearLayout(act);
        titleRow.setOrientation(LinearLayout.HORIZONTAL);
        titleRow.setGravity(Gravity.CENTER_VERTICAL);

        TextView title = new TextView(act);
        title.setText(col.getTitle(act));
        title.setTextColor(COL_TEXT);
        title.setTextSize(15);
        title.setTypeface(Typeface.DEFAULT_BOLD);
        titleRow.addView(title, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

        boolean owned = EntitlementManager.ownsCollection(act, col, catalog);
        String statusText;
        int statusBg;
        int statusFg;
        if (col.isComingSoon()) {
            statusText = act.getString(R.string.store_status_coming_soon);
            statusBg = 0xFF283052;
            statusFg = COL_MUTED;
        } else if (col.isFree()) {
            statusText = act.getString(R.string.store_status_included);
            statusBg = 0xFF203854;
            statusFg = 0xFF8CC4FF;
        } else if (owned || isPro) {
            statusText = act.getString(R.string.store_status_unlocked);
            statusBg = 0xFF2A3628;
            statusFg = 0xFFA4F0A0;
        } else {
            String badge = col.getBadge(act);
            String price = bm != null ? bm.getFormattedPrice(col.sku) : null;
            statusText = price != null ? price : (!badge.isEmpty() ? badge : act.getString(R.string.store_btn_unlock));
            statusBg = 0xFF3A311C;
            statusFg = COL_GOLD;
        }

        TextView pill = new TextView(act);
        pill.setText(statusText);
        pill.setTextColor(statusFg);
        pill.setTextSize(11);
        pill.setTypeface(Typeface.DEFAULT_BOLD);
        pill.setPadding(dp(8), dp(3), dp(8), dp(3));
        pill.setBackground(roundedRect(statusBg, dp(99), 0, 0));
        titleRow.addView(pill);
        info.addView(titleRow);

        String sub = col.getSubtitle(act);
        if (!sub.isEmpty()) {
            TextView st = new TextView(act);
            st.setText(sub);
            st.setTextColor(COL_MUTED);
            st.setTextSize(12);
            st.setPadding(0, dp(2), 0, 0);
            info.addView(st);
        }

        String meta = act.getString(R.string.store_scene_count, col.scenes.size());
        if (!col.bundled && col.packSizeBytes > 0L) {
            meta += " · " + PackManager.formatBytes(col.packSizeBytes);
        }
        TextView metaTv = new TextView(act);
        metaTv.setText(meta);
        metaTv.setTextColor(COL_DIM);
        metaTv.setTextSize(11.5f);
        metaTv.setPadding(0, dp(3), 0, 0);
        info.addView(metaTv);

        top.addView(info, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        box.addView(top);

        if (col.isComingSoon()) {
            return box;
        }

        boolean installed = PackManager.isInstalled(act, col);
        Integer prog = downloadProgress.get(col.id);
        boolean downloading = prog != null || PackManager.isDownloading(col.id);

        LinearLayout actions = new LinearLayout(act);
        actions.setOrientation(LinearLayout.HORIZONTAL);
        actions.setGravity(Gravity.CENTER_VERTICAL);
        actions.setPadding(0, dp(10), 0, 0);

        if (downloading) {
            int pct = prog != null ? prog : 5;
            TextView dlStatus = makeActionButton(act.getString(R.string.store_btn_downloading, pct), false);
            dlStatus.setAlpha(0.8f);
            actions.addView(dlStatus, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        } else if (!installed) {
            String dlLabel = col.packSizeBytes > 0L
                ? act.getString(R.string.store_btn_download, PackManager.formatBytes(col.packSizeBytes))
                : act.getString(R.string.store_btn_download_simple);
            TextView dlBtn = makeActionButton(dlLabel, owned);
            dlBtn.setOnClickListener(new View.OnClickListener() {
                @Override public void onClick(View v) { host.onRequestDownloadCollection(col); }
            });
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
            if (!owned && col.sku != null) lp.setMargins(0, 0, dp(6), 0);
            actions.addView(dlBtn, lp);

            if (!owned && col.sku != null) {
                String price = bm != null ? bm.getFormattedPrice(col.sku) : null;
                String buyLabel = price != null
                    ? act.getString(R.string.store_btn_unlock_price, price)
                    : act.getString(R.string.store_btn_unlock);
                TextView buyBtn = makeActionButton(buyLabel, true);
                buyBtn.setOnClickListener(new View.OnClickListener() {
                    @Override public void onClick(View v) { host.onRequestBuySku(col.sku); }
                });
                actions.addView(buyBtn, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
            }
        } else {
            TextView useBtn = makeActionButton(act.getString(R.string.store_btn_use), owned);
            useBtn.setOnClickListener(new View.OnClickListener() {
                @Override public void onClick(View v) { host.onRequestUseCollection(col); }
            });
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
            if (!owned && col.sku != null) lp.setMargins(0, 0, dp(6), 0);
            actions.addView(useBtn, lp);

            if (!owned && col.sku != null) {
                String price = bm != null ? bm.getFormattedPrice(col.sku) : null;
                String buyLabel = price != null
                    ? act.getString(R.string.store_btn_unlock_price, price)
                    : act.getString(R.string.store_btn_unlock);
                TextView buyBtn = makeActionButton(buyLabel, true);
                buyBtn.setOnClickListener(new View.OnClickListener() {
                    @Override public void onClick(View v) { host.onRequestBuySku(col.sku); }
                });
                actions.addView(buyBtn, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
            }
        }

        // Borrar la descarga: botón cuadrado a la derecha, en la misma fila que «Usar», para que
        // la tarjeta mida lo mismo antes y después de descargar (antes era una línea más abajo).
        if (installed && !col.bundled && !downloading) {
            long sz = PackManager.getInstalledBytes(act, col.id);
            FrameLayout delBtn = new FrameLayout(act);
            delBtn.setBackground(roundedRect(0xFF283564, dp(12), dp(1), COL_BORDER));
            delBtn.setClickable(true);
            delBtn.setFocusable(true);
            delBtn.setContentDescription(act.getString(R.string.store_btn_delete_pack, PackManager.formatBytes(sz)));
            delBtn.addView(new PixelIcon(act, PixelIcon.TRASH, COL_MUTED),
                new FrameLayout.LayoutParams(dp(16), dp(16), Gravity.CENTER));
            delBtn.setOnClickListener(new View.OnClickListener() {
                @Override public void onClick(View v) { host.onRequestDeleteCollection(col); }
            });
            LinearLayout.LayoutParams delLp = new LinearLayout.LayoutParams(dp(42), ViewGroup.LayoutParams.MATCH_PARENT);
            delLp.setMargins(dp(6), 0, 0, 0);
            actions.addView(delBtn, delLp);
        }

        box.addView(actions);
        return box;
    }

    private void renderAdsSection(@Nullable BillingManager bm, boolean isPro, boolean adsRemoved) {
        if (isPro) {
            adsCard.setVisibility(View.GONE);
            return;
        }
        adsCard.setVisibility(View.VISIBLE);
        adsActionsRow.setVisibility(adsRemoved ? View.GONE : View.VISIBLE);
        adsRemovedBadge.setVisibility(adsRemoved ? View.VISIBLE : View.GONE);
        if (!adsRemoved) {
            String price = bm != null ? bm.getFormattedPrice(BuildConfig.IAP_REMOVE_ADS_ID) : null;
            if (price != null && !price.isEmpty()) {
                removeAdsBtn.setText(act.getString(R.string.btn_remove_ads_price, price));
            } else {
                removeAdsBtn.setText(R.string.btn_remove_ads);
            }
            boolean ready = bm != null && bm.canPurchase(BuildConfig.IAP_REMOVE_ADS_ID);
            removeAdsBtn.setAlpha(ready ? 1f : 0.72f);
        }
    }

    private LinearLayout makeCard(int bgCol, int borderCol) {
        LinearLayout card = new LinearLayout(act);
        card.setOrientation(LinearLayout.VERTICAL);
        card.setPadding(dp(16), dp(16), dp(16), dp(16));
        card.setBackground(roundedRect(bgCol, dp(18), dp(1), borderCol));
        return card;
    }

    private void addCardTitle(LinearLayout card, String title, String subtitle) {
        TextView t = new TextView(act);
        t.setText(title);
        t.setTextColor(COL_TEXT);
        t.setTextSize(16);
        t.setTypeface(Typeface.DEFAULT_BOLD);
        card.addView(t);
        if (subtitle != null && !subtitle.isEmpty()) {
            TextView s = new TextView(act);
            s.setText(subtitle);
            s.setTextColor(COL_MUTED);
            s.setTextSize(12.5f);
            s.setPadding(0, dp(2), 0, dp(12));
            card.addView(s);
        }
    }

    private TextView makeActionButton(String text, boolean gold) {
        TextView b = new TextView(act);
        b.setText(text);
        b.setTextColor(gold ? 0xFF0A1024 : COL_TEXT);
        b.setTextSize(13);
        b.setTypeface(Typeface.DEFAULT_BOLD);
        b.setGravity(Gravity.CENTER);
        b.setPadding(dp(12), dp(10), dp(12), dp(10));
        b.setBackground(roundedRect(gold ? COL_GOLD : 0xFF283564, dp(12), dp(1), gold ? COL_GOLD : COL_ACCENT));
        b.setClickable(true);
        return b;
    }

    private TextView makePillButton(String text, boolean accent) {
        TextView b = new TextView(act);
        b.setText(text);
        b.setTextColor(accent ? 0xFF0A1024 : COL_TEXT);
        b.setTextSize(12);
        b.setTypeface(Typeface.DEFAULT_BOLD);
        b.setGravity(Gravity.CENTER);
        b.setPadding(dp(11), dp(7), dp(11), dp(7));
        b.setBackground(roundedRect(accent ? COL_ACCENT : COL_CARD_ALT, dp(10), dp(1), accent ? COL_ACCENT : COL_BORDER));
        b.setClickable(true);
        return b;
    }

    private GradientDrawable roundedRect(int fill, int radius, int strokeW, int strokeCol) {
        GradientDrawable gd = new GradientDrawable();
        gd.setColor(fill);
        gd.setCornerRadius(radius);
        if (strokeW > 0) gd.setStroke(strokeW, strokeCol);
        return gd;
    }

    private LinearLayout.LayoutParams matchWrap(int l, int t, int r, int b) {
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.setMargins(l, t, r, b);
        return lp;
    }

    private int dp(int v) {
        return Math.round(v * act.getResources().getDisplayMetrics().density);
    }
}

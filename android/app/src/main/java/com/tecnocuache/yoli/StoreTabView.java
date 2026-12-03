package com.tecnocuache.yoli;

import android.app.Activity;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.ViewParent;
import android.widget.FrameLayout;
import android.widget.HorizontalScrollView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import androidx.annotation.Nullable;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

// Pestaña "Colecciones" de SettingsActivity:
// - Arriba, un banner delgado de Yoli Pro que se abre para mostrar los planes.
// - Filtros (todas, gratis, mías, descargadas, nuevas) y una cuadrícula de portadas en 2 columnas.
// - Al tocar una portada se abre la página de la colección (portada grande, acciones y paisajes);
//   Atrás o la flecha vuelven a la cuadrícula.
// - Abajo: quitar anuncios, restaurar compras y espacio ocupado.
public final class StoreTabView {
    private static final int COL_CARD = 0xFF171E3A;
    private static final int COL_CARD_ALT = 0xFF1E2749;
    private static final int COL_BORDER = 0xFF2A3561;
    private static final int COL_ACCENT = 0xFF5D95D6;
    private static final int COL_GOLD = 0xFFFFD97A;
    private static final int COL_GREEN = 0xFF7FE0A8;
    private static final int COL_TEXT = 0xFFF4F6FC;
    private static final int COL_MUTED = 0xFF9AA5C9;
    private static final int COL_DIM = 0xFF6E799E;
    private static final int COL_INK = 0xFF0A1024;

    // Portadas verticales, como un fondo de teléfono recortado.
    private static final float COVER_RATIO = 1.3f;

    public interface Host {
        CatalogModels.CatalogData getCatalog();
        BillingManager getBillingManager();
        void onRequestRefreshCatalog();
        void onRequestUseCollection(CatalogModels.CollectionInfo col);
        void onRequestDownloadCollection(CatalogModels.CollectionInfo col);
        void onRequestDeleteCollection(CatalogModels.CollectionInfo col);
        void onRequestBuySku(String sku);
        void onRequestRestorePurchases();
        // Abre el detalle de un paisaje (desde la página de la colección).
        void onRequestOpenScene(CatalogModels.CollectionInfo col, CatalogModels.SceneInfo scene);
        // La página de una colección se abrió o se cerró (para el botón Atrás).
        void onCollectionPageChanged();
    }

    private static final String F_ALL = "all";
    private static final String F_FREE = "free";
    private static final String F_MINE = "mine";
    private static final String F_INSTALLED = "installed";
    private static final String F_NEW = "new";
    private static final String[] FILTER_IDS = { F_ALL, F_FREE, F_MINE, F_INSTALLED, F_NEW };
    private static final int[] FILTER_LABELS = {
        R.string.store_filter_all, R.string.store_filter_free, R.string.store_filter_mine,
        R.string.store_filter_installed, R.string.store_filter_new
    };

    private final Activity act;
    private final Host host;
    public final LinearLayout root;

    // Vista de cuadrícula.
    private final LinearLayout gridMode;
    private final LinearLayout proSection;
    private final LinearLayout chipRow;
    private final LinearLayout collectionsGrid;
    private final TextView emptyLabel;
    private final LinearLayout adsCard;
    private final LinearLayout adsActionsRow;
    private final TextView removeAdsBtn;
    private final TextView adsRemovedBadge;
    private final TextView storageLabel;

    // Página de una colección.
    private final LinearLayout pageMode;
    @Nullable private String openColId = null;
    private int gridScrollY = 0;

    private String filter = F_ALL;
    private boolean proExpanded = false;
    private final Map<String, Integer> downloadProgress = new HashMap<String, Integer>();

    public StoreTabView(Activity activity, Host host) {
        this.act = activity;
        this.host = host;

        root = new LinearLayout(act);
        root.setOrientation(LinearLayout.VERTICAL);

        gridMode = new LinearLayout(act);
        gridMode.setOrientation(LinearLayout.VERTICAL);
        root.addView(gridMode, matchWrap(0, 0, 0, 0));

        pageMode = new LinearLayout(act);
        pageMode.setOrientation(LinearLayout.VERTICAL);
        pageMode.setVisibility(View.GONE);
        root.addView(pageMode, matchWrap(0, 0, 0, 0));

        // 1. Banner de Yoli Pro (delgado; se abre con "Ver planes").
        proSection = new LinearLayout(act);
        proSection.setOrientation(LinearLayout.VERTICAL);
        proSection.setPadding(dp(14), dp(12), dp(14), dp(12));
        proSection.setBackground(new GradientDrawable(GradientDrawable.Orientation.LEFT_RIGHT,
            new int[] { 0xFF2A2A4E, 0xFF1D2446 }));
        ((GradientDrawable) proSection.getBackground()).setCornerRadius(dp(16));
        ((GradientDrawable) proSection.getBackground()).setStroke(dp(1), 0x88FFD97A);
        gridMode.addView(proSection, matchWrap(0, 0, 0, dp(16)));

        // 2. Título de la sección y botón para actualizar el catálogo.
        LinearLayout colHeader = new LinearLayout(act);
        colHeader.setOrientation(LinearLayout.HORIZONTAL);
        colHeader.setGravity(Gravity.CENTER_VERTICAL);
        LinearLayout colTitles = new LinearLayout(act);
        colTitles.setOrientation(LinearLayout.VERTICAL);
        TextView ct = new TextView(act);
        ct.setText(R.string.store_collections_title);
        ct.setTextColor(COL_TEXT);
        ct.setTextSize(17);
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
        gridMode.addView(colHeader, matchWrap(dp(2), 0, 0, dp(12)));

        // 3. Filtros.
        HorizontalScrollView chipScroll = new HorizontalScrollView(act);
        chipScroll.setHorizontalScrollBarEnabled(false);
        chipRow = new LinearLayout(act);
        chipRow.setOrientation(LinearLayout.HORIZONTAL);
        chipScroll.addView(chipRow);
        gridMode.addView(chipScroll, matchWrap(0, 0, 0, dp(12)));

        // 4. Cuadrícula de portadas.
        collectionsGrid = new LinearLayout(act);
        collectionsGrid.setOrientation(LinearLayout.VERTICAL);
        gridMode.addView(collectionsGrid, matchWrap(0, 0, 0, 0));

        emptyLabel = new TextView(act);
        emptyLabel.setTextColor(COL_MUTED);
        emptyLabel.setTextSize(13);
        emptyLabel.setGravity(Gravity.CENTER);
        emptyLabel.setPadding(dp(16), dp(24), dp(16), dp(24));
        emptyLabel.setBackground(roundedRect(COL_CARD, dp(18), dp(1), COL_BORDER));
        emptyLabel.setVisibility(View.GONE);
        gridMode.addView(emptyLabel, matchWrap(0, 0, 0, dp(10)));

        // 5. Quitar anuncios (pago único remove_ads).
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
        gridMode.addView(adsCard, matchWrap(0, dp(8), 0, dp(14)));

        // 6. Utilidades: restaurar compras y espacio ocupado.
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
        gridMode.addView(utilCard, matchWrap(0, 0, 0, dp(4)));
    }

    // ---------- Navegación interna ----------

    public boolean isCollectionOpen() {
        return openColId != null;
    }

    public void openCollection(String colId) {
        ScrollView sv = scrollParent();
        gridScrollY = sv != null ? sv.getScrollY() : 0;
        openColId = colId;
        refresh();
        scrollTo(0);
        host.onCollectionPageChanged();
    }

    // Vuelve a la cuadrícula. Devuelve false si ya estaba ahí.
    public boolean closeCollection() {
        if (openColId == null) return false;
        openColId = null;
        refresh();
        scrollTo(gridScrollY);   // vuelve a donde estaba en la cuadrícula
        host.onCollectionPageChanged();
        return true;
    }

    // Desde "Yoli Pro" en otras pantallas: cuadrícula arriba con los planes abiertos.
    public void showProPlans() {
        proExpanded = true;
        closeCollection();
        refresh();
        scrollTo(0);
    }

    @Nullable
    private ScrollView scrollParent() {
        ViewParent p = root.getParent();
        while (p != null && !(p instanceof ScrollView)) p = p.getParent();
        return (ScrollView) p;
    }

    private void scrollTo(final int y) {
        final ScrollView sv = scrollParent();
        if (sv == null) return;
        // Después del nuevo acomodo: si no, el alto todavía es el de la vista anterior.
        sv.post(new Runnable() {
            @Override
            public void run() {
                sv.scrollTo(0, y);
            }
        });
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

        CatalogModels.CollectionInfo open = openColId != null ? catalog.findCollection(openColId) : null;
        if (openColId != null && open == null) openColId = null;   // la colección desapareció del catálogo
        gridMode.setVisibility(open == null ? View.VISIBLE : View.GONE);
        pageMode.setVisibility(open == null ? View.GONE : View.VISIBLE);
        if (open != null) {
            renderCollectionPage(open, catalog, bm, isPro);
            return;
        }
        renderProSection(catalog, bm, isPro);
        renderChips();
        renderGrid(catalog, bm, isPro);
        renderAdsSection(bm, isPro, adsRemoved);
        long totalBytes = PackManager.getTotalPacksBytes(act);
        storageLabel.setText(act.getString(R.string.store_storage_summary, PackManager.formatBytes(totalBytes)));
    }

    // ---------- Yoli Pro ----------

    private void renderProSection(CatalogModels.CatalogData catalog, @Nullable BillingManager bm, boolean isPro) {
        proSection.removeAllViews();

        LinearLayout row = new LinearLayout(act);
        row.setOrientation(LinearLayout.HORIZONTAL);
        row.setGravity(Gravity.CENTER_VERTICAL);
        TextView crown = new TextView(act);
        crown.setText("👑");
        crown.setTextSize(20);
        row.addView(crown, new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        LinearLayout texts = new LinearLayout(act);
        texts.setOrientation(LinearLayout.VERTICAL);
        texts.setPadding(dp(10), 0, dp(8), 0);
        TextView t = new TextView(act);
        t.setText(R.string.btn_pro_pill);
        t.setTextColor(COL_GOLD);
        t.setTextSize(15);
        t.setTypeface(Typeface.DEFAULT_BOLD);
        texts.addView(t);
        TextView sub = new TextView(act);
        sub.setText(isPro ? act.getString(R.string.store_pro_active) : act.getString(R.string.store_pro_banner_sub));
        sub.setTextColor(COL_MUTED);
        sub.setTextSize(12);
        texts.addView(sub);
        row.addView(texts, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        if (!isPro) {
            TextView toggle = makePillButton(act.getString(proExpanded
                ? R.string.store_pro_banner_hide : R.string.store_pro_banner_cta), !proExpanded);
            if (!proExpanded) {
                toggle.setTextColor(COL_INK);
                toggle.setBackground(roundedRect(COL_GOLD, dp(99), 0, 0));
            }
            toggle.setOnClickListener(new View.OnClickListener() {
                @Override
                public void onClick(View v) {
                    proExpanded = !proExpanded;
                    refresh();
                }
            });
            row.addView(toggle);
        }
        proSection.addView(row);
        proSection.setClickable(!isPro);
        proSection.setOnClickListener(isPro ? null : new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                if (!proExpanded) {
                    proExpanded = true;
                    refresh();
                }
            }
        });
        if (isPro || !proExpanded) return;

        TextView desc = new TextView(act);
        desc.setText(R.string.store_pro_sub);
        desc.setTextColor(COL_MUTED);
        desc.setTextSize(12.5f);
        proSection.addView(desc, matchWrap(0, dp(10), 0, dp(10)));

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

    // ---------- Filtros y cuadrícula ----------

    private void renderChips() {
        chipRow.removeAllViews();
        for (int i = 0; i < FILTER_IDS.length; i++) {
            final String id = FILTER_IDS[i];
            boolean active = id.equals(filter);
            TextView chip = new TextView(act);
            chip.setText(FILTER_LABELS[i]);
            chip.setTextSize(13);
            chip.setTypeface(active ? Typeface.DEFAULT_BOLD : Typeface.DEFAULT);
            chip.setPadding(dp(14), dp(8), dp(14), dp(8));
            chip.setTextColor(active ? COL_INK : COL_TEXT);
            chip.setBackground(active
                ? roundedRect(COL_GOLD, dp(99), dp(1), COL_GOLD)
                : roundedRect(COL_CARD_ALT, dp(99), dp(1), COL_BORDER));
            chip.setClickable(true);
            chip.setOnClickListener(new View.OnClickListener() {
                @Override
                public void onClick(View v) {
                    filter = id;
                    refresh();
                }
            });
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            lp.setMargins(0, 0, dp(8), 0);
            chipRow.addView(chip, lp);
        }
    }

    private static boolean isNew(CatalogModels.CollectionInfo c) {
        String b = ((c.badgeEs != null ? c.badgeEs : "") + " " + (c.badgeEn != null ? c.badgeEn : "")).toLowerCase(Locale.ROOT);
        return b.contains("nuev") || b.contains("new");
    }

    private boolean passes(CatalogModels.CollectionInfo c, CatalogModels.CatalogData catalog, boolean isPro) {
        if (F_ALL.equals(filter)) return true;
        if (c.isComingSoon()) return false;
        if (F_FREE.equals(filter)) return c.isFree();
        if (F_MINE.equals(filter)) return EntitlementManager.ownsCollection(act, c, catalog) || isPro;
        if (F_INSTALLED.equals(filter)) return c.bundled || PackManager.isInstalled(act, c);
        if (F_NEW.equals(filter)) return isNew(c);
        return true;
    }

    private void renderGrid(CatalogModels.CatalogData catalog, @Nullable BillingManager bm, boolean isPro) {
        collectionsGrid.removeAllViews();
        List<CatalogModels.CollectionInfo> hits = new ArrayList<CatalogModels.CollectionInfo>();
        for (CatalogModels.CollectionInfo c : catalog.collections) {
            if (passes(c, catalog, isPro)) hits.add(c);
        }
        if (hits.isEmpty()) {
            emptyLabel.setText(catalog.collections.size() <= 1 && F_ALL.equals(filter)
                ? act.getString(R.string.store_empty_remote) : act.getString(R.string.store_empty_filter));
            emptyLabel.setVisibility(View.VISIBLE);
            return;
        }
        emptyLabel.setVisibility(View.GONE);
        List<View> cells = new ArrayList<View>();
        for (CatalogModels.CollectionInfo c : hits) cells.add(buildCover(c, catalog, bm, isPro));
        addGrid(collectionsGrid, cells);
    }

    // Columnas según el ancho: 2 en teléfono, más en tableta o en horizontal.
    private int columns() {
        return ExploreTabView.gridColumns(act, 170);
    }

    private void addGrid(LinearLayout target, List<View> cells) {
        int cols = columns();
        int rows = (cells.size() + cols - 1) / cols;
        for (int r = 0; r < rows; r++) {
            LinearLayout row = new LinearLayout(act);
            row.setOrientation(LinearLayout.HORIZONTAL);
            for (int c = 0; c < cols; c++) {
                int idx = r * cols + c;
                LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
                lp.setMargins(c == 0 ? 0 : dp(5), 0, c == cols - 1 ? 0 : dp(5), dp(10));
                row.addView(idx < cells.size() ? cells.get(idx) : new View(act), lp);
            }
            target.addView(row, matchWrap(0, 0, 0, 0));
        }
    }

    // Texto y colores de la etiqueta de estado de una colección.
    private String[] statusOf(CatalogModels.CollectionInfo col, CatalogModels.CatalogData catalog,
                              @Nullable BillingManager bm, boolean isPro) {
        boolean owned = EntitlementManager.ownsCollection(act, col, catalog);
        if (col.isComingSoon()) return new String[] { act.getString(R.string.store_status_coming_soon), "muted" };
        if (col.isFree()) return new String[] { act.getString(R.string.store_status_included), "free" };
        if (owned || isPro) return new String[] { act.getString(R.string.store_status_unlocked), "owned" };
        String badge = col.getBadge(act);
        String price = bm != null ? bm.getFormattedPrice(col.sku) : null;
        return new String[] { price != null ? price : (!badge.isEmpty() ? badge : act.getString(R.string.store_btn_unlock)), "paid" };
    }

    private TextView makeStatusBadge(String[] st) {
        int fg, bg;
        if ("muted".equals(st[1])) { fg = COL_MUTED; bg = 0xE6283052; }
        else if ("free".equals(st[1])) { fg = COL_INK; bg = COL_GREEN; }
        else if ("owned".equals(st[1])) { fg = COL_INK; bg = 0xFFA4F0A0; }
        else { fg = COL_INK; bg = COL_GOLD; }
        return makeBadge(st[0], fg, bg);
    }

    private View buildCover(final CatalogModels.CollectionInfo col, CatalogModels.CatalogData catalog,
                            @Nullable BillingManager bm, boolean isPro) {
        ExploreTabView.RatioFrame card = new ExploreTabView.RatioFrame(act, COVER_RATIO);
        card.setBackgroundColor(0xFF0B1030);
        clipRounded(card, dp(16));
        card.setClickable(true);
        card.setForeground(act.getDrawable(android.R.drawable.list_selector_background));

        ExploreTabView.HeroImageView img = new ExploreTabView.HeroImageView(act, 0.5f);
        img.setBackgroundColor(0xFF0B1030);
        loadCover(img, col);
        card.addView(img, new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        View scrim = new View(act);
        scrim.setBackground(new GradientDrawable(
            GradientDrawable.Orientation.TOP_BOTTOM, new int[] { 0x000B1030, 0xE60B1030 }));
        card.addView(scrim, new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, dp(84), Gravity.BOTTOM));

        LinearLayout texts = new LinearLayout(act);
        texts.setOrientation(LinearLayout.VERTICAL);
        texts.setPadding(dp(10), 0, dp(10), dp(10));
        TextView title = new TextView(act);
        title.setText(col.getTitle(act));
        title.setTextColor(COL_TEXT);
        title.setTextSize(14.5f);
        title.setTypeface(Typeface.DEFAULT_BOLD);
        title.setMaxLines(2);
        texts.addView(title);
        TextView meta = new TextView(act);
        meta.setText(act.getString(R.string.store_scene_count, col.scenes.size()));
        meta.setTextColor(COL_MUTED);
        meta.setTextSize(11);
        meta.setSingleLine(true);
        texts.addView(meta);
        card.addView(texts, new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.BOTTOM));

        // Arriba a la izquierda: estado (incluida, tuya, precio...) y NUEVA.
        LinearLayout tl = new LinearLayout(act);
        tl.setOrientation(LinearLayout.HORIZONTAL);
        tl.addView(makeStatusBadge(statusOf(col, catalog, bm, isPro)), badgeParams());
        if (isNew(col) && !col.isComingSoon()) {
            tl.addView(makeBadge(act.getString(R.string.explore_badge_new), COL_TEXT, 0xE65D95D6), badgeParams());
        }
        FrameLayout.LayoutParams tlp = new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.TOP | Gravity.START);
        tlp.setMargins(dp(8), dp(8), dp(8), 0);
        card.addView(tl, tlp);

        // Arriba a la derecha: descargando (porcentaje).
        Integer prog = downloadProgress.get(col.id);
        if (prog != null || PackManager.isDownloading(col.id)) {
            FrameLayout.LayoutParams trp = new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.TOP | Gravity.END);
            trp.setMargins(0, dp(8), dp(8), 0);
            card.addView(makeBadge("↓ " + (prog != null ? prog : 0) + "%", COL_TEXT, 0xCC0B1030), trp);
        }

        if (col.isComingSoon()) img.setAlpha(0.55f);

        FrameLayout border = new FrameLayout(act);
        border.setPadding(dp(1), dp(1), dp(1), dp(1));
        border.setBackground(roundedRect(COL_BORDER, dp(17), 0, 0));
        border.addView(card, new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));

        card.setContentDescription(col.getTitle(act));
        card.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                openCollection(col.id);
            }
        });
        return border;
    }

    // Portada de la colección; si no tiene, la miniatura de su primer paisaje.
    private void loadCover(ExploreTabView.HeroImageView img, CatalogModels.CollectionInfo col) {
        if (col.coverRes != 0) {
            img.setImageResource(col.coverRes);
        } else if (col.coverUrl != null && !col.coverUrl.trim().isEmpty()) {
            CatalogRepository.loadImageInto(act, img, col.coverUrl, 0);
        } else if (!col.scenes.isEmpty()) {
            img.setHeroX(col.scenes.get(0).heroX);
            CatalogRepository.loadSceneThumbInto(act, img, col, col.scenes.get(0));
        } else {
            img.setImageResource(R.drawable.scene_city);
        }
    }

    // ---------- Página de una colección ----------

    private void renderCollectionPage(final CatalogModels.CollectionInfo col, CatalogModels.CatalogData catalog,
                                      @Nullable BillingManager bm, boolean isPro) {
        pageMode.removeAllViews();

        TextView back = new TextView(act);
        back.setText("←  " + act.getString(R.string.store_back));
        back.setTextColor(COL_GOLD);
        back.setTextSize(14);
        back.setTypeface(Typeface.DEFAULT_BOLD);
        back.setPadding(dp(2), dp(6), dp(12), dp(10));
        back.setClickable(true);
        back.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                closeCollection();
            }
        });
        pageMode.addView(back, new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT));

        // Portada grande (16:9) con el título encima.
        ExploreTabView.RatioFrame hero = new ExploreTabView.RatioFrame(act, 0.5625f, dp(300));
        hero.setBackgroundColor(0xFF0B1030);
        clipRounded(hero, dp(18));
        ExploreTabView.HeroImageView img = new ExploreTabView.HeroImageView(act, 0.5f);
        img.setBackgroundColor(0xFF0B1030);
        loadCover(img, col);
        hero.addView(img, new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        View scrim = new View(act);
        scrim.setBackground(new GradientDrawable(
            GradientDrawable.Orientation.TOP_BOTTOM, new int[] { 0x000B1030, 0xE60B1030 }));
        hero.addView(scrim, new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, dp(90), Gravity.BOTTOM));
        LinearLayout heroTexts = new LinearLayout(act);
        heroTexts.setOrientation(LinearLayout.VERTICAL);
        heroTexts.setPadding(dp(14), 0, dp(14), dp(12));
        TextView status = makeStatusBadge(statusOf(col, catalog, bm, isPro));
        heroTexts.addView(status, new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        TextView title = new TextView(act);
        title.setText(col.getTitle(act));
        title.setTextColor(COL_TEXT);
        title.setTextSize(21);
        title.setTypeface(Typeface.DEFAULT_BOLD);
        heroTexts.addView(title, matchWrap(0, dp(6), 0, 0));
        hero.addView(heroTexts, new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.BOTTOM));
        pageMode.addView(hero, matchWrap(0, 0, 0, dp(12)));

        String sub = col.getSubtitle(act);
        if (!sub.isEmpty()) {
            TextView st = new TextView(act);
            st.setText(sub);
            st.setTextColor(COL_MUTED);
            st.setTextSize(13);
            pageMode.addView(st, matchWrap(dp(2), 0, 0, dp(4)));
        }
        String meta = act.getString(R.string.store_scene_count, col.scenes.size());
        if (!col.bundled && col.packSizeBytes > 0L) meta += " · " + PackManager.formatBytes(col.packSizeBytes);
        TextView metaTv = new TextView(act);
        metaTv.setText(meta);
        metaTv.setTextColor(COL_DIM);
        metaTv.setTextSize(12);
        pageMode.addView(metaTv, matchWrap(dp(2), 0, 0, dp(12)));

        if (!col.isComingSoon()) {
            pageMode.addView(buildActions(col, catalog, bm), matchWrap(0, 0, 0, dp(18)));
        }

        if (col.scenes.isEmpty()) return;
        TextView scenesTitle = new TextView(act);
        scenesTitle.setText(R.string.store_scenes_title);
        scenesTitle.setTextColor(COL_TEXT);
        scenesTitle.setTextSize(16);
        scenesTitle.setTypeface(Typeface.DEFAULT_BOLD);
        pageMode.addView(scenesTitle, matchWrap(dp(2), 0, 0, dp(8)));

        List<View> cells = new ArrayList<View>();
        for (CatalogModels.SceneInfo sc : col.scenes) cells.add(buildSceneCard(col, sc, catalog));
        addGrid(pageMode, cells);
    }

    private View buildSceneCard(final CatalogModels.CollectionInfo col, final CatalogModels.SceneInfo scene,
                                CatalogModels.CatalogData catalog) {
        ExploreTabView.RatioFrame card = new ExploreTabView.RatioFrame(act, COVER_RATIO);
        card.setBackgroundColor(0xFF0B1030);
        clipRounded(card, dp(14));
        card.setClickable(!col.isComingSoon());
        card.setForeground(act.getDrawable(android.R.drawable.list_selector_background));

        ExploreTabView.HeroImageView img = new ExploreTabView.HeroImageView(act, scene.heroX);
        img.setBackgroundColor(0xFF0B1030);
        CatalogRepository.loadSceneThumbInto(act, img, col, scene);
        card.addView(img, new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        View scrim = new View(act);
        scrim.setBackground(new GradientDrawable(
            GradientDrawable.Orientation.TOP_BOTTOM, new int[] { 0x000B1030, 0xE60B1030 }));
        card.addView(scrim, new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, dp(60), Gravity.BOTTOM));

        TextView title = new TextView(act);
        title.setText(scene.getTitle(act));
        title.setTextColor(COL_TEXT);
        title.setTextSize(13);
        title.setTypeface(Typeface.DEFAULT_BOLD);
        title.setMaxLines(2);
        title.setPadding(dp(10), 0, dp(10), dp(9));
        card.addView(title, new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.BOTTOM));

        if (!col.isComingSoon()) {
            boolean unlocked = EntitlementManager.isSceneUnlocked(act, col, scene, catalog);
            String tl = null;
            int fg = COL_INK, bg = COL_GREEN;
            if (scene.freeSample && !col.isFree() && !EntitlementManager.ownsCollection(act, col, catalog)) {
                tl = act.getString(R.string.explore_badge_free);
            } else if (!unlocked) {
                // Precio en monedas: dorado lleno si ya alcanzan.
                tl = "🔒 " + CoinManager.SCENE_COST + " 🪙";
                boolean afford = CoinManager.canAffordScene(act);
                fg = afford ? COL_INK : COL_GOLD;
                bg = afford ? COL_GOLD : 0xCC0B1030;
            }
            if (tl != null) {
                FrameLayout.LayoutParams tlp = new FrameLayout.LayoutParams(
                    ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.TOP | Gravity.START);
                tlp.setMargins(dp(8), dp(8), 0, 0);
                card.addView(makeBadge(tl, fg, bg), tlp);
            }
            card.setOnClickListener(new View.OnClickListener() {
                @Override
                public void onClick(View v) {
                    host.onRequestOpenScene(col, scene);
                }
            });
        }
        card.setContentDescription(scene.getTitle(act));
        return card;
    }

    // Descargar / comprar / usar / borrar, según el estado de la colección.
    private View buildActions(final CatalogModels.CollectionInfo col, CatalogModels.CatalogData catalog,
                              @Nullable BillingManager bm) {
        boolean owned = EntitlementManager.ownsCollection(act, col, catalog);
        boolean installed = PackManager.isInstalled(act, col);
        Integer prog = downloadProgress.get(col.id);
        boolean downloading = prog != null || PackManager.isDownloading(col.id);

        LinearLayout actions = new LinearLayout(act);
        actions.setOrientation(LinearLayout.HORIZONTAL);
        actions.setGravity(Gravity.CENTER_VERTICAL);

        if (downloading) {
            int pct = prog != null ? prog : 5;
            TextView dlStatus = makeActionButton(act.getString(R.string.store_btn_downloading, pct), false);
            dlStatus.setAlpha(0.8f);
            actions.addView(dlStatus, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        } else {
            TextView mainBtn;
            if (!installed) {
                String dlLabel = col.packSizeBytes > 0L
                    ? act.getString(R.string.store_btn_download, PackManager.formatBytes(col.packSizeBytes))
                    : act.getString(R.string.store_btn_download_simple);
                mainBtn = makeActionButton(dlLabel, owned);
                mainBtn.setOnClickListener(new View.OnClickListener() {
                    @Override public void onClick(View v) { host.onRequestDownloadCollection(col); }
                });
            } else {
                mainBtn = makeActionButton(act.getString(R.string.store_btn_use), owned);
                mainBtn.setOnClickListener(new View.OnClickListener() {
                    @Override public void onClick(View v) { host.onRequestUseCollection(col); }
                });
            }
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
            if (!owned && col.sku != null) lp.setMargins(0, 0, dp(6), 0);
            actions.addView(mainBtn, lp);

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

        // Borrar la descarga: botón cuadrado a la derecha, en la misma fila.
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
        return actions;
    }

    private TextView makeBadge(String text, int fg, int bg) {
        TextView b = new TextView(act);
        b.setText(text);
        b.setTextColor(fg);
        b.setTextSize(10.5f);
        b.setTypeface(Typeface.DEFAULT_BOLD);
        b.setPadding(dp(7), dp(3), dp(7), dp(3));
        b.setSingleLine(true);
        b.setBackground(roundedRect(bg, dp(99), 0, 0));
        return b;
    }

    private LinearLayout.LayoutParams badgeParams() {
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.setMargins(0, 0, dp(5), 0);
        return lp;
    }

    private void clipRounded(View v, final int radius) {
        v.setOutlineProvider(new android.view.ViewOutlineProvider() {
            @Override
            public void getOutline(View view, android.graphics.Outline outline) {
                outline.setRoundRect(0, 0, view.getWidth(), view.getHeight(), radius);
            }
        });
        v.setClipToOutline(true);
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

package com.tecnocuache.yoli;

import android.app.Activity;
import android.graphics.Outline;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.VelocityTracker;
import android.view.View;
import android.view.ViewConfiguration;
import android.view.ViewGroup;
import android.view.ViewOutlineProvider;
import android.view.animation.AccelerateInterpolator;
import android.view.animation.DecelerateInterpolator;
import android.widget.FrameLayout;
import android.widget.HorizontalScrollView;
import android.widget.LinearLayout;
import android.widget.TextView;
import androidx.annotation.Nullable;

// Detalle de un fondo como hoja inferior: sube desde abajo sobre la página (que se sigue viendo
// arriba, oscurecida) y se cierra deslizándola hacia abajo, tocando arriba o con Atrás.
// Antes ocupaba toda la pantalla y sustituía a la tarjeta que se había tocado, lo que confundía.
// Tiene la vista previa en vivo (el mismo WebView de Ajustes, que se mueve aquí), ♥ favoritos,
// y abajo las acciones según el estado: descargar, desbloquear o aplicar en Inicio / Bloqueo / Ambos.
// También muestra "Más de esta colección".
public final class DetailView {
    private static final int COL_BG = 0xFF070A18;
    private static final int COL_CARD_ALT = 0xFF1E2749;
    private static final int COL_BORDER = 0xFF2A3561;
    private static final int COL_GOLD = 0xFFFFD97A;
    private static final int COL_GREEN = 0xFF7FE0A8;
    private static final int COL_TEXT = 0xFFF4F6FC;
    private static final int COL_MUTED = 0xFF9AA5C9;
    private static final int COL_INK = 0xFF0A1024;

    public static final int TARGET_HOME = 0;
    public static final int TARGET_LOCK = 1;
    public static final int TARGET_BOTH = 2;

    public interface Host {
        CatalogModels.CatalogData getCatalog();
        @Nullable BillingManager getBillingManager();
        boolean canWatchReward();
        // Mueve el WebView de la vista previa dentro de 'stage' (o lo regresa a Ajustes).
        void attachPreview(FrameLayout stage);
        void detachPreview();
        void previewScene(CatalogModels.CollectionInfo col, CatalogModels.SceneInfo scene);
        String getActiveHomeSceneKey();
        String getActiveLockSceneKey();
        void onDetailApply(CatalogModels.CollectionInfo col, CatalogModels.SceneInfo scene, int target);
        void onDetailDownload(CatalogModels.CollectionInfo col);
        void onDetailReward(CatalogModels.CollectionInfo col, CatalogModels.SceneInfo scene);
        void onDetailCoinUnlock(CatalogModels.CollectionInfo col, CatalogModels.SceneInfo scene);
        void onDetailBuy(CatalogModels.CollectionInfo col);
        void onDetailOpenPro();
        void onFavoritesChanged();
        void onDetailClosed();
    }

    private final Activity act;
    private final Host host;
    public final FrameLayout root;

    private final View scrim;           // franja oscura arriba: deja ver la página y cierra al tocarla
    private final FrameLayout sheet;    // la hoja con todo el detalle
    private final View handle;          // asa para arrastrar la hoja
    private final FrameLayout stage;
    private final ExploreTabView.HeroImageView poster;
    private final LinearLayout topBar;
    private final PixelIcon heartIcon;
    private final LinearLayout panel;
    private final TextView title;
    private final TextView meta;
    private final TextView status;
    private final LinearLayout actions;
    private final TextView moreLabel;
    private final HorizontalScrollView moreScroll;
    private final LinearLayout moreRow;

    @Nullable private CatalogModels.CollectionInfo col;
    @Nullable private CatalogModels.SceneInfo scene;
    @Nullable private Integer downloadPct;
    private boolean showing = false;
    private boolean live = false;   // true si se está mostrando la vista previa en vivo (no el póster)
    private int insetTop = 0, insetBottom = 0;

    public DetailView(Activity activity, Host host) {
        this.act = activity;
        this.host = host;

        root = new FrameLayout(act);
        root.setClickable(true);   // que los toques no pasen a la página de abajo
        root.setVisibility(View.GONE);

        scrim = new View(act);
        scrim.setBackgroundColor(0xB3000000);
        scrim.setClickable(true);
        scrim.setContentDescription(act.getString(R.string.detail_close));
        scrim.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { close(); }
        });
        root.addView(scrim, new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        sheet = new FrameLayout(act);
        GradientDrawable sheetBg = new GradientDrawable();
        sheetBg.setColor(COL_BG);
        sheetBg.setCornerRadii(new float[] { dp(22), dp(22), dp(22), dp(22), 0, 0, 0, 0 });
        sheet.setBackground(sheetBg);
        sheet.setClickable(true);
        sheet.setOutlineProvider(new ViewOutlineProvider() {
            @Override
            public void getOutline(View view, Outline outline) {
                // Esquinas redondeadas solo arriba: el rectángulo se alarga hacia abajo fuera de la vista.
                outline.setRoundRect(0, 0, view.getWidth(), view.getHeight() + dp(22), dp(22));
            }
        });
        sheet.setClipToOutline(true);
        root.addView(sheet, new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        // Escenario: WebView en vivo (cuando está) y encima el póster mientras carga o si falta descargar.
        stage = new FrameLayout(act);
        sheet.addView(stage, new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        poster = new ExploreTabView.HeroImageView(act, 0.5f);
        poster.setBackgroundColor(COL_BG);
        stage.addView(poster, new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        // Sombra arriba para que se lean los botones sobre cielos claros.
        View topScrim = new View(act);
        topScrim.setBackground(new GradientDrawable(
            GradientDrawable.Orientation.TOP_BOTTOM, new int[] { 0x99070A18, 0x00070A18 }));
        topScrim.setClickable(false);
        sheet.addView(topScrim, new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, dp(120), Gravity.TOP));

        topBar = new LinearLayout(act);
        topBar.setOrientation(LinearLayout.HORIZONTAL);
        topBar.setGravity(Gravity.CENTER_VERTICAL);
        topBar.setPadding(dp(12), dp(8), dp(12), dp(8));

        FrameLayout closeBtn = roundButton(new PixelIcon(act, PixelIcon.CLOSE, COL_TEXT));
        closeBtn.setContentDescription(act.getString(R.string.detail_close));
        closeBtn.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { close(); }
        });
        topBar.addView(closeBtn, new LinearLayout.LayoutParams(dp(44), dp(44)));
        topBar.addView(new View(act), new LinearLayout.LayoutParams(0, 1, 1f));

        heartIcon = new PixelIcon(act, PixelIcon.HEART_OUTLINE, COL_TEXT);
        final FrameLayout heartBtn = roundButton(heartIcon);
        heartBtn.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                if (scene == null) return;
                Favorites.toggle(act, scene.getFullKey());
                updateHeart();
                heartBtn.animate().scaleX(1.18f).scaleY(1.18f).setDuration(90).withEndAction(new Runnable() {
                    @Override public void run() { heartBtn.animate().scaleX(1f).scaleY(1f).setDuration(90).start(); }
                }).start();
                host.onFavoritesChanged();
            }
        });
        topBar.addView(heartBtn, new LinearLayout.LayoutParams(dp(44), dp(44)));
        sheet.addView(topBar, new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.TOP));

        // Asa: indica que la hoja se puede deslizar hacia abajo para cerrarla.
        handle = new View(act);
        handle.setBackground(roundedRect(0xCCF4F6FC, dp(99), 0, 0));
        handle.setClickable(false);
        FrameLayout.LayoutParams handleLp = new FrameLayout.LayoutParams(dp(40), dp(4), Gravity.TOP | Gravity.CENTER_HORIZONTAL);
        handleLp.setMargins(0, dp(8), 0, 0);
        sheet.addView(handle, handleLp);

        // Arrastrar desde la barra de arriba (fuera de los botones) mueve la hoja; soltarla abajo la cierra.
        topBar.setOnTouchListener(new SheetDragListener());

        // Panel inferior.
        panel = new LinearLayout(act);
        panel.setOrientation(LinearLayout.VERTICAL);
        panel.setClickable(true);
        panel.setBackground(new GradientDrawable(
            GradientDrawable.Orientation.TOP_BOTTOM, new int[] { 0x00070A18, 0xD9070A18, 0xF5070A18 }));

        title = new TextView(act);
        title.setTextColor(COL_TEXT);
        title.setTextSize(22);
        title.setTypeface(Typeface.DEFAULT_BOLD);
        panel.addView(title);

        meta = new TextView(act);
        meta.setTextColor(COL_MUTED);
        meta.setTextSize(13);
        panel.addView(meta, matchWrap(0, dp(2), 0, 0));

        status = new TextView(act);
        status.setTextColor(COL_GOLD);
        status.setTextSize(12.5f);
        panel.addView(status, matchWrap(0, dp(6), 0, dp(12)));

        actions = new LinearLayout(act);
        actions.setOrientation(LinearLayout.VERTICAL);
        panel.addView(actions, matchWrap(0, 0, 0, 0));

        moreLabel = new TextView(act);
        moreLabel.setText(R.string.detail_more_from);
        moreLabel.setTextColor(COL_MUTED);
        moreLabel.setTextSize(12.5f);
        moreLabel.setTypeface(Typeface.DEFAULT_BOLD);
        panel.addView(moreLabel, matchWrap(0, dp(16), 0, dp(8)));

        moreScroll = new HorizontalScrollView(act);
        moreScroll.setHorizontalScrollBarEnabled(false);
        moreRow = new LinearLayout(act);
        moreRow.setOrientation(LinearLayout.HORIZONTAL);
        moreScroll.addView(moreRow);
        panel.addView(moreScroll, matchWrap(0, 0, 0, 0));

        sheet.addView(panel, new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.BOTTOM));
        applyInsets();
    }

    public boolean isShowing() {
        return showing;
    }

    public void setInsets(int top, int bottom) {
        insetTop = top;
        insetBottom = bottom;
        applyInsets();
    }

    private void applyInsets() {
        // La hoja empieza debajo de la barra de estado y deja ver un poco de la página de arriba.
        FrameLayout.LayoutParams lp = (FrameLayout.LayoutParams) sheet.getLayoutParams();
        // En pantallas bajas (celular en horizontal) casi no se deja franja: el panel no cabría.
        float hDp = act.getResources().getConfiguration().screenHeightDp;
        lp.topMargin = insetTop + dp(hDp > 0 && hDp < 560 ? 12 : SHEET_GAP_DP);
        sheet.setLayoutParams(lp);
        topBar.setPadding(dp(12), dp(16), dp(12), dp(8));
        panel.setPadding(dp(18), dp(56), dp(18), insetBottom + dp(16));
    }

    // Altura de la franja de la página que queda visible arriba de la hoja.
    private static final int SHEET_GAP_DP = 64;

    private float sheetOffscreen() {
        float h = sheet.getHeight();
        if (h <= 0f) h = act.getResources().getDisplayMetrics().heightPixels;
        return h;
    }

    // Lleva la hoja de regreso a su lugar (si se soltó sin llegar a cerrarla).
    private void settleSheet() {
        sheet.animate().cancel();
        sheet.animate().translationY(0f).setDuration(180)
            .setInterpolator(new DecelerateInterpolator()).start();
        scrim.animate().cancel();
        scrim.animate().alpha(1f).setDuration(180).start();
    }

    // Deslizar la hoja hacia abajo desde la barra superior: la sigue con el dedo y, si se suelta
    // pasada una cuarta parte o con un movimiento rápido hacia abajo, se cierra.
    private final class SheetDragListener implements View.OnTouchListener {
        private final int slop = ViewConfiguration.get(act).getScaledTouchSlop();
        private float startY;
        private boolean dragging;
        @Nullable private VelocityTracker vt;

        @Override
        public boolean onTouch(View v, MotionEvent e) {
            switch (e.getActionMasked()) {
                case MotionEvent.ACTION_DOWN:
                    startY = e.getRawY();
                    dragging = false;
                    if (vt != null) vt.recycle();
                    vt = VelocityTracker.obtain();
                    vt.addMovement(e);
                    return true;
                case MotionEvent.ACTION_MOVE: {
                    if (vt != null) vt.addMovement(e);
                    float dy = e.getRawY() - startY;
                    if (!dragging && dy > slop) {
                        dragging = true;
                        sheet.animate().cancel();
                        scrim.animate().cancel();
                    }
                    if (dragging) {
                        float ty = Math.max(0f, dy - slop);
                        sheet.setTranslationY(ty);
                        scrim.setAlpha(Math.max(0f, 1f - ty / sheetOffscreen()));
                    }
                    return true;
                }
                case MotionEvent.ACTION_UP:
                case MotionEvent.ACTION_CANCEL: {
                    float vy = 0f;
                    if (vt != null) {
                        vt.addMovement(e);
                        vt.computeCurrentVelocity(1000);
                        vy = vt.getYVelocity();
                        vt.recycle();
                        vt = null;
                    }
                    if (dragging) {
                        boolean far = sheet.getTranslationY() > sheetOffscreen() * 0.25f;
                        boolean fling = vy > dp(900);
                        if (far || fling) close();
                        else settleSheet();
                    }
                    dragging = false;
                    return true;
                }
                default:
                    return false;
            }
        }
    }

    public void show(CatalogModels.CollectionInfo c, CatalogModels.SceneInfo s) {
        boolean changed = scene == null || !s.getFullKey().equals(scene.getFullKey());
        col = c;
        scene = s;
        if (!showing) {
            showing = true;
            host.attachPreview(stage);
            poster.bringToFront();
            // Sube desde abajo (si se estaba cerrando, sigue desde donde iba).
            boolean wasHidden = root.getVisibility() != View.VISIBLE;
            root.setVisibility(View.VISIBLE);
            sheet.animate().cancel();
            scrim.animate().cancel();
            if (wasHidden) {
                sheet.setTranslationY(sheetOffscreen());
                scrim.setAlpha(0f);
            }
            sheet.animate().translationY(0f).setDuration(260)
                .setInterpolator(new DecelerateInterpolator(1.6f)).start();
            scrim.animate().alpha(1f).setDuration(220).start();
        }
        if (changed) {
            poster.setHeroX(s.heroX);
            CatalogRepository.loadSceneThumbInto(act, poster, c, s);
        }
        bind(changed);
    }

    // Vuelve a pintar el estado (después de comprar, descargar, desbloquear o aplicar).
    public void refresh() {
        if (!showing || col == null || scene == null) return;
        CatalogModels.CatalogData catalog = host.getCatalog();
        CatalogModels.CollectionInfo c = catalog != null ? catalog.findCollection(col.id) : null;
        CatalogModels.SceneInfo s = c != null ? c.findScene(scene.id) : null;
        if (c == null || s == null) {
            close();
            return;
        }
        col = c;
        scene = s;
        // Si acaba de terminar la descarga, pasa del póster a la vista previa en vivo.
        bind(!live && isReady(c));
    }

    public void close() {
        if (!showing) return;
        showing = false;
        live = false;
        downloadPct = null;
        // Baja la hoja hasta salir de la pantalla y luego regresa la vista previa a Ajustes.
        scrim.animate().cancel();
        scrim.animate().alpha(0f).setDuration(200).start();
        sheet.animate().cancel();
        sheet.animate().translationY(sheetOffscreen()).setDuration(200)
            .setInterpolator(new AccelerateInterpolator()).withEndAction(new Runnable() {
            @Override
            public void run() {
                if (showing) return;   // se volvió a abrir mientras se cerraba
                root.setVisibility(View.GONE);
                host.detachPreview();
                host.onDetailClosed();
            }
        }).start();
    }

    public void setDownloadProgress(String collectionId, @Nullable Integer pct) {
        if (col == null || !col.id.equals(collectionId)) return;
        downloadPct = pct;
        if (showing) bindActions();
    }

    private boolean isReady(CatalogModels.CollectionInfo c) {
        return c.bundled || PackManager.isInstalled(act, c);
    }

    private void bind(boolean reloadPreview) {
        if (col == null || scene == null) return;
        title.setText(scene.getTitle(act));

        boolean free = col.isFree() || scene.freeSample;
        String access = free ? act.getString(R.string.explore_badge_free)
            : EntitlementManager.ownsCollection(act, col, host.getCatalog()) ? act.getString(R.string.detail_owned)
            : act.getString(R.string.explore_badge_pro);
        meta.setText(col.getTitle(act) + "  ·  " + access);
        meta.setTextColor(free ? COL_GREEN : COL_MUTED);

        // Vista previa: en vivo si el paquete está en el teléfono; si no, la miniatura.
        live = isReady(col);
        if (live) {
            if (reloadPreview) {
                poster.animate().cancel();
                poster.setAlpha(1f);
                poster.setVisibility(View.VISIBLE);
                host.previewScene(col, scene);
                // El motor tarda un instante en armar la escena: el póster lo cubre y se desvanece.
                poster.animate().alpha(0f).setStartDelay(650).setDuration(250).withEndAction(new Runnable() {
                    @Override
                    public void run() {
                        if (col != null && isReady(col)) poster.setVisibility(View.GONE);
                    }
                }).start();
            }
        } else {
            poster.animate().cancel();
            poster.setAlpha(1f);
            poster.setVisibility(View.VISIBLE);
        }

        updateHeart();
        bindStatus();
        bindActions();
        bindMore();
    }

    private void updateHeart() {
        if (scene == null) return;
        boolean fav = Favorites.contains(act, scene.getFullKey());
        heartIcon.set(fav ? PixelIcon.HEART : PixelIcon.HEART_OUTLINE, fav ? ExploreTabView.COL_HEART : COL_TEXT);
        ((View) heartIcon.getParent()).setContentDescription(
            act.getString(fav ? R.string.detail_fav_remove : R.string.detail_fav_add));
    }

    private void bindStatus() {
        if (col == null || scene == null) return;
        String key = scene.getFullKey();
        boolean onHome = key.equals(host.getActiveHomeSceneKey());
        boolean onLock = key.equals(host.getActiveLockSceneKey());
        boolean unlocked = EntitlementManager.isSceneUnlocked(act, col, scene, host.getCatalog());
        boolean owns = EntitlementManager.ownsCollection(act, col, host.getCatalog());
        long remMs = EntitlementManager.getRewardRemainingMs(act, col.id, scene.id);

        String text;
        if (onHome && onLock) text = "✓ " + act.getString(R.string.detail_active_both);
        else if (onHome) text = "✓ " + act.getString(R.string.detail_active_home);
        else if (onLock) text = "✓ " + act.getString(R.string.detail_active_lock);
        else if (!isReady(col)) text = act.getString(R.string.detail_needs_download);
        else if (!unlocked) text = act.getString(R.string.preview_locked_banner);
        else if (!owns && !scene.freeSample && !col.isFree() && remMs > 0L)
            text = "⏱ " + act.getString(R.string.detail_reward_left, EntitlementManager.formatRemainingHours(act, remMs));
        else text = act.getString(R.string.preview_hint_touch);
        status.setText(text);
    }

    private void bindActions() {
        actions.removeAllViews();
        if (col == null || scene == null) return;
        final CatalogModels.CollectionInfo c = col;
        final CatalogModels.SceneInfo s = scene;

        // 1. Falta descargar el paquete.
        if (!isReady(c)) {
            boolean downloading = downloadPct != null || PackManager.isDownloading(c.id);
            TextView b = makeButton(downloading
                ? act.getString(R.string.store_btn_downloading, downloadPct != null ? downloadPct : 0)
                : act.getString(R.string.detail_download, PackManager.formatBytes(c.packSizeBytes)), true);
            b.setEnabled(!downloading);
            b.setAlpha(downloading ? 0.7f : 1f);
            b.setOnClickListener(new View.OnClickListener() {
                @Override
                public void onClick(View v) {
                    downloadPct = 0;
                    bindActions();
                    host.onDetailDownload(c);
                }
            });
            actions.addView(b, matchWrap(0, 0, 0, 0));
            return;
        }

        // 2. Bloqueado: las formas de desbloquear, sin diálogo.
        if (!EntitlementManager.isSceneUnlocked(act, c, s, host.getCatalog())) {
            BillingManager bm = host.getBillingManager();
            // Monedas: para siempre si alcanzan; si no, dice cuántas faltan.
            int coins = CoinManager.getBalance(act);
            boolean afford = CoinManager.canAffordScene(act);
            TextView cb = makeButton(afford
                ? act.getString(R.string.coins_unlock_btn, CoinManager.SCENE_COST, coins)
                : act.getString(R.string.coins_unlock_missing, CoinManager.SCENE_COST, coins), afford);
            cb.setEnabled(afford);
            cb.setAlpha(afford ? 1f : 0.6f);
            cb.setOnClickListener(new View.OnClickListener() {
                @Override public void onClick(View v) { host.onDetailCoinUnlock(c, s); }
            });
            actions.addView(cb, matchWrap(0, 0, 0, dp(8)));
            if (c.rewardHours > 0 && host.canWatchReward()) {
                TextView r = makeButton("▶  " + act.getString(R.string.unlock_opt_reward, c.rewardHours), false);
                r.setOnClickListener(new View.OnClickListener() {
                    @Override public void onClick(View v) { host.onDetailReward(c, s); }
                });
                actions.addView(r, matchWrap(0, 0, 0, dp(8)));
            }
            if (c.sku != null && !c.sku.isEmpty()) {
                String p = bm != null ? bm.getFormattedPrice(c.sku) : null;
                TextView b = makeButton(p != null
                    ? act.getString(R.string.unlock_opt_pack_price, c.getTitle(act), p)
                    : act.getString(R.string.unlock_opt_pack, c.getTitle(act)), false);
                b.setOnClickListener(new View.OnClickListener() {
                    @Override public void onClick(View v) { host.onDetailBuy(c); }
                });
                actions.addView(b, matchWrap(0, 0, 0, dp(8)));
            }
            CatalogModels.CatalogData catalog = host.getCatalog();
            String proPrice = (bm != null && catalog != null) ? bm.getFormattedPrice(catalog.proLifetimeSku) : null;
            TextView pro = makeButton(proPrice != null
                ? act.getString(R.string.unlock_opt_pro_price, proPrice)
                : act.getString(R.string.unlock_opt_pro), true);
            pro.setOnClickListener(new View.OnClickListener() {
                @Override public void onClick(View v) { host.onDetailOpenPro(); }
            });
            actions.addView(pro, matchWrap(0, 0, 0, 0));
            return;
        }

        // 3. Listo para usar: aplicar en Inicio, Bloqueo o ambos.
        TextView label = new TextView(act);
        label.setText(R.string.detail_apply_to);
        label.setTextColor(COL_MUTED);
        label.setTextSize(12.5f);
        label.setTypeface(Typeface.DEFAULT_BOLD);
        actions.addView(label, matchWrap(0, 0, 0, dp(8)));

        LinearLayout row = new LinearLayout(act);
        row.setOrientation(LinearLayout.HORIZONTAL);
        int[] labels = { R.string.detail_apply_home, R.string.detail_apply_lock, R.string.detail_apply_both };
        final int[] targets = { TARGET_HOME, TARGET_LOCK, TARGET_BOTH };
        for (int i = 0; i < 3; i++) {
            final int target = targets[i];
            TextView b = makeButton(act.getString(labels[i]), target == TARGET_BOTH);
            b.setOnClickListener(new View.OnClickListener() {
                @Override
                public void onClick(View v) {
                    host.onDetailApply(c, s, target);
                    bindStatus();
                }
            });
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
            lp.setMargins(i == 0 ? 0 : dp(4), 0, i == 2 ? 0 : dp(4), 0);
            row.addView(b, lp);
        }
        actions.addView(row, matchWrap(0, 0, 0, 0));
    }

    private void bindMore() {
        moreRow.removeAllViews();
        if (col == null || scene == null) return;
        int n = 0;
        for (final CatalogModels.SceneInfo other : col.scenes) {
            if (other.id.equals(scene.id)) continue;
            FrameLayout card = new FrameLayout(act);
            card.setBackground(roundedRect(COL_CARD_ALT, dp(12), dp(1), COL_BORDER));
            clipRounded(card, dp(12));
            ExploreTabView.HeroImageView img = new ExploreTabView.HeroImageView(act, other.heroX);
            CatalogRepository.loadSceneThumbInto(act, img, col, other);
            card.addView(img, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
            if (!EntitlementManager.isSceneUnlocked(act, col, other, host.getCatalog())) {
                TextView lock = new TextView(act);
                lock.setText("🔒");
                lock.setTextSize(10);
                FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(
                    ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.TOP | Gravity.END);
                lp.setMargins(0, dp(4), dp(5), 0);
                card.addView(lock, lp);
            }
            card.setContentDescription(other.getTitle(act));
            card.setClickable(true);
            final CatalogModels.CollectionInfo c = col;
            card.setOnClickListener(new View.OnClickListener() {
                @Override public void onClick(View v) { show(c, other); }
            });
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(dp(66), dp(88));
            lp.setMargins(0, 0, dp(8), 0);
            moreRow.addView(card, lp);
            n++;
        }
        moreLabel.setVisibility(n > 0 ? View.VISIBLE : View.GONE);
        moreScroll.setVisibility(n > 0 ? View.VISIBLE : View.GONE);
    }

    // ---------- Componentes ----------

    private FrameLayout roundButton(View icon) {
        FrameLayout f = new FrameLayout(act);
        f.setBackground(roundedRect(0x99070A18, dp(99), dp(1), 0x55FFFFFF));
        f.setClickable(true);
        f.setFocusable(true);
        f.addView(icon, new FrameLayout.LayoutParams(dp(18), dp(18), Gravity.CENTER));
        return f;
    }

    private TextView makeButton(String text, boolean primary) {
        TextView b = new TextView(act);
        b.setText(text);
        b.setTextColor(primary ? COL_INK : COL_TEXT);
        b.setTextSize(14);
        b.setTypeface(Typeface.DEFAULT_BOLD);
        b.setGravity(Gravity.CENTER);
        b.setMinHeight(dp(48));
        b.setPadding(dp(12), dp(12), dp(12), dp(12));
        b.setBackground(roundedRect(primary ? COL_GOLD : 0xCC1E2749, dp(14), dp(1), primary ? COL_GOLD : COL_BORDER));
        b.setClickable(true);
        b.setFocusable(true);
        return b;
    }

    private GradientDrawable roundedRect(int fill, int radius, int strokeW, int strokeCol) {
        GradientDrawable gd = new GradientDrawable();
        gd.setColor(fill);
        gd.setCornerRadius(radius);
        if (strokeW > 0) gd.setStroke(strokeW, strokeCol);
        return gd;
    }

    private void clipRounded(View v, final int radius) {
        v.setOutlineProvider(new ViewOutlineProvider() {
            @Override
            public void getOutline(View view, Outline outline) {
                outline.setRoundRect(0, 0, view.getWidth(), view.getHeight(), radius);
            }
        });
        v.setClipToOutline(true);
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

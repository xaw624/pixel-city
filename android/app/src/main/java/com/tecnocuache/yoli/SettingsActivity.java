package com.tecnocuache.yoli;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.AlertDialog;
import android.app.WallpaperManager;
import android.content.ComponentName;
import android.content.DialogInterface;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.content.res.ColorStateList;
import android.graphics.Outline;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.text.Editable;
import android.text.InputType;
import android.text.TextWatcher;
import android.util.DisplayMetrics;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.ViewOutlineProvider;
import android.view.WindowInsets;
import android.window.OnBackInvokedCallback;
import android.window.OnBackInvokedDispatcher;
import android.app.WallpaperInfo;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.CompoundButton;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.HorizontalScrollView;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.Switch;
import android.widget.TextView;
import android.widget.Toast;
import androidx.annotation.Keep;
import androidx.annotation.Nullable;
import androidx.annotation.RequiresApi;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Random;

public class SettingsActivity extends Activity
        implements BillingManager.Listener, AdsManager.PrivacyOptionsListener, StoreTabView.Host,
        ExploreTabView.Host, DetailView.Host {
    private static final int REQ_LOCATION = 101;
    // Páginas de la navegación inferior.
    private static final int PAGE_EXPLORE = 0;
    private static final int PAGE_COLLECTIONS = 1;
    private static final int PAGE_FAVORITES = 2;
    private static final int PAGE_SETTINGS = 3;
    // Secciones dentro de Ajustes.
    private static final int TAB_HOME = 0;
    private static final int TAB_LOCK = 1;
    private static final int TAB_EXTRA = 2;

    // Paleta oscura inspirada en el cielo nocturno y ventanas cálidas.
    private static final int COL_BG = 0xFF0D1124;
    private static final int COL_CARD = 0xFF171E3A;
    private static final int COL_CARD_ALT = 0xFF1E2749;
    private static final int COL_BORDER = 0xFF2A3561;
    private static final int COL_ACCENT = 0xFF5D95D6;
    private static final int COL_GOLD = 0xFFFFD97A;
    private static final int COL_TEXT = 0xFFF4F6FC;
    private static final int COL_MUTED = 0xFF9AA5C9;
    private static final int COL_DIM = 0xFF6E799E;

    private static final String[] ROTATE_IDS = { "off", "15min", "hour", "day", "season" };
    private static final int[] ROTATE_LABEL_RES = {
        R.string.rot_off, R.string.rot_15min, R.string.rot_hour, R.string.rot_day, R.string.rot_season
    };

    private static final String[] LOCK_ROTATE_IDS = { "off", "unlock", "15min", "hour", "day", "season" };
    private static final int[] LOCK_ROTATE_LABEL_RES = {
        R.string.rot_off, R.string.rot_unlock, R.string.rot_15min, R.string.rot_hour, R.string.rot_day, R.string.rot_season
    };

    private static final int[] LINE_VALS = { 216, 270, 360, 540 };
    private static final int[] LINE_LABEL_RES = {
        R.string.lines_low, R.string.lines_normal, R.string.lines_high, R.string.lines_ultra
    };

    private static final int[] FPS_VALS = { 12, 8, 6 };
    private static final int[] FPS_LABEL_RES = {
        R.string.fps_normal, R.string.fps_saver, R.string.fps_min
    };

    private SharedPreferences prefs;
    private CatalogModels.CatalogData catalog;
    private LocalPackAssetHost assetHost;

    private WebView previewWeb;
    private boolean previewReady = false;
    private boolean previewLockMode = false;
    @Nullable private String previewOverrideColId = null;
    @Nullable private String previewOverrideSceneId = null;
    private TextView previewBadge;
    private TextView previewHint;

    private final List<TextView> tabButtons = new ArrayList<TextView>();
    private final List<View> tabPanels = new ArrayList<View>();
    private float phoneAspect = 0.46f;

    // Colección que se está explorando actualmente en Inicio / Bloqueo.
    private String browsingHomeColId = CatalogModels.COLLECTION_PIXEL_CITY;
    private String browsingLockColId = CatalogModels.COLLECTION_PIXEL_CITY;

    // Controles dinámicos para sincronizar estado visual al instante.
    private CollectionBar homeCollectionBar;
    private CollectionBar lockCollectionBar;
    private SceneGallery homeGallery;
    private SceneGallery lockGallery;
    private ChipGroup homeRotateChips;
    private ChipGroup lockRotateChips;
    private ChipGroup homeSourceChips;
    private ChipGroup lockSourceChips;
    private ChipGroup favRotateChips;
    private LinearLayout favRotateCard;
    private ExploreTabView.HeroImageView currentThumb;
    private TextView currentTitle;
    private TextView currentSub;
    @Nullable private CatalogModels.CollectionInfo currentCol;
    @Nullable private CatalogModels.SceneInfo currentScene;
    @Nullable private String currentThumbKey;
    private static final String[] FAV_ROTATE_IDS = { "off", "15min", "hour", "day" };
    private static final int[] FAV_ROTATE_LABEL_RES = { R.string.rot_off, R.string.rot_15min, R.string.rot_hour, R.string.rot_day };
    private TextView homeRotateHint;
    private TextView lockRotateHint;
    private CropPicker homeCropPicker;
    private CropPicker lockCropPicker;
    private LinearLayout lockCustomArea;
    private EditText locInput;
    private TextView testBtn;
    private TextView weatherStatus;
    private WeatherClient.Result lastTestedWeather = null;

    // Tienda, monetización (AdMob + UMP + Rewarded + Play Billing multi-SKU).
    private BillingManager billingManager;
    private AdsManager adsManager;
    private UpdateManager updateManager;
    private StoreTabView storeTabView;
    private ExploreTabView exploreTabView;
    private ExploreTabView favoritesView;
    private DetailView detailView;
    private FrameLayout previewFrame;
    private LinearLayout settingsCol;
    private final ScrollView[] pages = new ScrollView[4];
    private final PixelIcon[] navIcons = new PixelIcon[4];
    private final TextView[] navLabels = new TextView[4];
    private TextView appBarTitle;
    private int currentPage = PAGE_EXPLORE;
    private int currentSettingsTab = TAB_HOME;
    private boolean previewInDetail = false;
    private boolean resumed = false;
    @Nullable private Object backCallback;   // OnBackInvokedCallback (API 33+)
    private FrameLayout adBannerContainer;
    private TextView headerCoinPill;
    private View headerCoinDot;
    // Se guarda en un campo: SharedPreferences solo guarda referencias débiles a sus oyentes.
    private SharedPreferences.OnSharedPreferenceChangeListener coinListener;
    private TextView privacyOptionsBtn;
    private LinearLayout accountBody;
    private boolean accountBusy;
    // Se abrió el selector de fondos para el bloqueo: al volver se revisa si quedó puesto.
    private static final String STATE_PENDING_LOCK_CHECK = "pending_lock_check";
    // Página y pestaña abiertas, para volver a ellas si la actividad se rearma (p. ej. al traer
    // los ajustes de la cuenta de Yoli).
    private static final String STATE_PAGE = "page";
    private static final String STATE_TAB = "tab";
    private int currentTab = TAB_HOME;
    private int restorePage = -1;
    private int restoreTab = -1;
    private boolean pendingLockCheck = false;
    private LinearLayout lockStatusCard;
    private TextView lockStatusText;
    // Dónde se ve Yoli según el sistema (se lee en onResume y después de aplicar).
    private boolean yoliOnHome = false;
    private boolean yoliOnLock = false;

    @SuppressWarnings("deprecation")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        CoinManager.grantWelcomeUnlocks(this);
        if (BuildConfig.DEBUG && getIntent() != null && getIntent().hasExtra("debug_streak")) {
            CoinManager.debugSetStreak(this, getIntent().getIntExtra("debug_streak", 0));
        }
        if (savedInstanceState != null) {
            pendingLockCheck = savedInstanceState.getBoolean(STATE_PENDING_LOCK_CHECK, false);
            restorePage = savedInstanceState.getInt(STATE_PAGE, -1);
            restoreTab = savedInstanceState.getInt(STATE_TAB, -1);
        }
        prefs = Prefs.get(this);
        catalog = CatalogRepository.getCached(this);
        assetHost = new LocalPackAssetHost(this);
        browsingHomeColId = Prefs.getCollection(this);
        browsingLockColId = Prefs.getLockCollection(this);
        if (catalog.findCollection(browsingHomeColId) == null) browsingHomeColId = CatalogModels.COLLECTION_PIXEL_CITY;
        if (catalog.findCollection(browsingLockColId) == null) browsingLockColId = CatalogModels.COLLECTION_PIXEL_CITY;

        DisplayMetrics dm = getResources().getDisplayMetrics();
        if (dm.widthPixels > 0 && dm.heightPixels > 0) {
            phoneAspect = Math.max(0.35f, Math.min(0.65f,
                Math.min(dm.widthPixels, dm.heightPixels) / (float) Math.max(dm.widthPixels, dm.heightPixels)));
        }

        getWindow().setStatusBarColor(COL_BG);
        getWindow().setNavigationBarColor(COL_BG);

        // Estructura: barra superior fija, páginas (cada una con su scroll), banner, navegación inferior,
        // y encima de todo la pantalla de detalle.
        final FrameLayout shell = new FrameLayout(this);
        shell.setBackgroundColor(COL_BG);

        final LinearLayout outer = new LinearLayout(this);
        outer.setOrientation(LinearLayout.VERTICAL);
        outer.setBackgroundColor(COL_BG);
        shell.addView(outer, new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        final int padH = dp(16);
        final View appBar = buildHeader();
        outer.addView(appBar, matchWrap(0, 0, 0, 0));

        FrameLayout pagesHost = new FrameLayout(this);
        outer.addView(pagesHost, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f));

        // Contenedor del banner de AdMob (desaparece al quitar anuncios; nunca sobre el detalle).
        adBannerContainer = new FrameLayout(this);
        adBannerContainer.setBackgroundColor(0xFF0A0E1F);
        adBannerContainer.setVisibility(View.GONE);
        outer.addView(adBannerContainer, new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));

        final View bottomNav = buildBottomNav();
        outer.addView(bottomNav, matchWrap(0, 0, 0, 0));

        detailView = new DetailView(this, this);
        shell.addView(detailView.root, new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        // Respeta barra de estado, cámara y barra de gestos en Android 10-16.
        shell.setOnApplyWindowInsetsListener(new View.OnApplyWindowInsetsListener() {
            @Override
            public WindowInsets onApplyWindowInsets(View v, WindowInsets insets) {
                int top = insets.getSystemWindowInsetTop();
                int bot = insets.getSystemWindowInsetBottom();
                appBar.setPadding(padH, top + dp(10), padH, dp(10));
                bottomNav.setPadding(0, dp(6), 0, bot + dp(6));
                detailView.setInsets(top, bot);
                return insets;
            }
        });

        // Página 1: Explorar.
        exploreTabView = new ExploreTabView(this, this);
        pages[PAGE_EXPLORE] = makePage(exploreTabView.root);

        // Página 2: Colecciones (la tienda).
        storeTabView = new StoreTabView(this, this);
        pages[PAGE_COLLECTIONS] = makePage(storeTabView.root);

        // Página 3: Favoritos.
        favoritesView = new ExploreTabView(this, this, true);
        LinearLayout favCol = new LinearLayout(this);
        favCol.setOrientation(LinearLayout.VERTICAL);
        favCol.addView(buildFavRotateCard(), matchWrap(0, 0, 0, dp(14)));
        favCol.addView(favoritesView.root, matchWrap(0, 0, 0, 0));
        pages[PAGE_FAVORITES] = makePage(favCol);

        // Página 4: Ajustes (vista previa, Inicio, Bloqueo y General).
        settingsCol = new LinearLayout(this);
        settingsCol.setOrientation(LinearLayout.VERTICAL);
        settingsCol.addView(buildLivePreviewCard(), matchWrap(0, 0, 0, dp(14)));
        settingsCol.addView(buildApplyButton(), matchWrap(0, 0, 0, dp(16)));
        settingsCol.addView(buildTabBar(), matchWrap(0, 0, 0, dp(14)));

        View homeTab = buildHomeTab();
        View lockTab = buildLockTab();
        View extraTab = buildExtraTab();
        tabPanels.add(homeTab);
        tabPanels.add(lockTab);
        tabPanels.add(extraTab);
        settingsCol.addView(homeTab, matchWrap(0, 0, 0, 0));
        settingsCol.addView(lockTab, matchWrap(0, 0, 0, 0));
        settingsCol.addView(extraTab, matchWrap(0, 0, 0, 0));

        TextView footer = new TextView(this);
        footer.setText(getString(R.string.footer_text) + "\nv" + BuildConfig.VERSION_NAME);
        footer.setTextColor(COL_DIM);
        footer.setTextSize(12);
        footer.setGravity(Gravity.CENTER);
        footer.setPadding(0, dp(18), 0, dp(4));
        settingsCol.addView(footer, matchWrap(0, 0, 0, 0));
        // En tableta, Ajustes no se estira a todo lo ancho: columna centrada de hasta 720 dp.
        pages[PAGE_SETTINGS] = makePage(new MaxWidthFrame(settingsCol, dp(720)));

        for (ScrollView page : pages) {
            pagesHost.addView(page, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        }

        selectTab(restoreTab >= 0 && restoreTab < tabButtons.size() ? restoreTab : TAB_HOME);
        selectPage(restorePage >= 0 && restorePage < pages.length ? restorePage : PAGE_EXPLORE);
        setContentView(shell);

        // La píldora de monedas sigue al saldo venga de donde venga (anuncio, canje, regalo).
        coinListener = new SharedPreferences.OnSharedPreferenceChangeListener() {
            @Override
            public void onSharedPreferenceChanged(SharedPreferences sp, String key) {
                if (CoinManager.KEY_COINS.equals(key)) refreshCoinPill();
                // Con cuenta, los ajustes de apariencia y rendimiento se respaldan.
                if (Prefs.isAccountSetting(key)) YoliAccount.recordSettings(SettingsActivity.this);
            }
        };
        prefs.registerOnSharedPreferenceChangeListener(coinListener);

        // Inicializa Play Billing multi-SKU, AdMob + UMP + Rewarded y sincroniza catálogo CDN.
        billingManager = new BillingManager(this, this);
        billingManager.setCatalogSkus(catalog.getAllInAppSkus(), catalog.getAllSubSkus());
        adsManager = new AdsManager(this, adBannerContainer, this);
        billingManager.start();
        adsManager.start();
        updateManager = new UpdateManager(this);

        refreshAllCatalogUi();
        syncCatalogFromCdn(false);
    }

    @Override
    protected void onResume() {
        super.onResume();
        resumed = true;
        if (previewWeb != null) {
            previewWeb.onResume();
            previewWeb.resumeTimers();
            pushPreviewConfig();
            updatePreviewPaused();
        }
        if (adsManager != null && (detailView == null || !detailView.isShowing())) adsManager.onResume();
        if (billingManager != null) billingManager.queryProductAndPurchases(false);
        if (updateManager != null) updateManager.check(catalog);
        refreshWallpaperStatus();
        refreshAllCatalogUi();
        // El calendario del regalo se abre solo una vez al día; después queda el punto en las monedas.
        if ((detailView == null || !detailView.isShowing()) && CoinManager.shouldAutoShowDaily(this)) {
            showDailyDialog();
        }
        checkLockAfterPicker();
        syncAccount(false);
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        // Si Android cierra la app mientras el selector de fondos está abierto, la revisión sigue pendiente.
        out.putBoolean(STATE_PENDING_LOCK_CHECK, pendingLockCheck);
        out.putInt(STATE_PAGE, currentPage);
        out.putInt(STATE_TAB, currentTab);
    }

    @Override
    protected void onPause() {
        super.onPause();
        resumed = false;
        if (adsManager != null) adsManager.onPause();
        if (previewWeb != null) {
            evalPreviewJs("window.setPaused && setPaused(true)");
            previewWeb.onPause();
        }
    }

    @Override
    protected void onDestroy() {
        super.onDestroy();
        if (coinListener != null) prefs.unregisterOnSharedPreferenceChangeListener(coinListener);
        if (updateManager != null) {
            updateManager.destroy();
            updateManager = null;
        }
        if (adsManager != null) {
            adsManager.destroy();
            adsManager = null;
        }
        if (billingManager != null) {
            billingManager.destroy();
            billingManager = null;
        }
        if (previewWeb != null) {
            try { previewWeb.stopLoading(); previewWeb.destroy(); } catch (Throwable ignored) {}
            previewWeb = null;
        }
    }

    // ---------- Callbacks de Billing, Privacidad y StoreTabView.Host ----------

    @Override
    public CatalogModels.CatalogData getCatalog() {
        return catalog;
    }

    @Override
    public BillingManager getBillingManager() {
        return billingManager;
    }

    @Override
    public void onBillingStateChanged() {
        boolean adsRemoved = EntitlementManager.isAdsRemoved(this);
        if (adsManager != null) {
            adsManager.setAdsRemoved(adsRemoved);
        }
        refreshAllCatalogUi();
    }

    @Override
    public void onBillingMessage(String message) {
        Toast.makeText(this, message, Toast.LENGTH_LONG).show();
    }

    @Override
    public void onPrivacyOptionsRequirementChanged(final boolean required) {
        runOnUiThread(new Runnable() {
            @Override
            public void run() {
                if (privacyOptionsBtn != null) {
                    privacyOptionsBtn.setVisibility(required ? View.VISIBLE : View.GONE);
                }
            }
        });
    }

    @Override
    public String getActiveHomeSceneKey() {
        return homeSceneKey();
    }

    // Escena fija de Inicio según los ajustes ("" si rota).
    private String homeSceneKey() {
        if (!"off".equals(prefs.getString(Prefs.KEY_ROTATE, "off"))) return "";
        return Prefs.getCollection(this) + ":" + prefs.getString(Prefs.KEY_SCENE, "city");
    }

    @Override
    public void onExploreScenePicked(CatalogModels.CollectionInfo col, CatalogModels.SceneInfo scene) {
        openDetail(col, scene);
    }

    @Override
    public void onRequestExplore() {
        selectPage(PAGE_EXPLORE);
    }

    @Override
    public void onRequestRefreshCatalog() {
        syncCatalogFromCdn(true);
    }

    @Override
    public void onRequestUseCollection(CatalogModels.CollectionInfo col) {
        if (col == null || col.scenes.isEmpty()) return;
        // Abre el detalle de la primera escena lista (o la primera): ahí se elige dónde aplicarla.
        List<CatalogModels.SceneInfo> unlocked = EntitlementManager.getUnlockedReadyScenes(this, col, catalog);
        openDetail(col, unlocked.isEmpty() ? col.scenes.get(0) : unlocked.get(0));
    }

    @Override
    public void onRequestDownloadCollection(final CatalogModels.CollectionInfo col) {
        if (col == null || col.bundled) return;
        PackManager.downloadPackAsync(this, col, new PackManager.DownloadListener() {
            @Override
            public void onProgress(String collectionId, int percent) {
                if (storeTabView != null) storeTabView.setDownloadProgress(collectionId, percent);
                if (detailView != null) detailView.setDownloadProgress(collectionId, percent);
            }

            @Override
            public void onCompleted(String collectionId) {
                if (storeTabView != null) storeTabView.setDownloadProgress(collectionId, null);
                if (detailView != null) detailView.setDownloadProgress(collectionId, null);
                Toast.makeText(SettingsActivity.this, R.string.store_pack_installed, Toast.LENGTH_SHORT).show();
                refreshAllCatalogUi();
            }

            @Override
            public void onFailed(String collectionId, String errorMessage) {
                if (storeTabView != null) storeTabView.setDownloadProgress(collectionId, null);
                if (detailView != null) detailView.setDownloadProgress(collectionId, null);
                Toast.makeText(SettingsActivity.this, errorMessage, Toast.LENGTH_LONG).show();
            }
        });
    }

    @Override
    public void onRequestDeleteCollection(final CatalogModels.CollectionInfo col) {
        if (col == null || col.bundled || PackManager.isDownloading(col.id)) return;
        // El botón de borrar es un ícono junto a «Usar»: se confirma para no borrar por un toque sin querer.
        new AlertDialog.Builder(this)
            .setTitle(getString(R.string.store_delete_confirm_title, col.getTitle(this)))
            .setMessage(getString(R.string.store_delete_confirm_msg,
                PackManager.formatBytes(PackManager.getInstalledBytes(this, col.id))))
            .setPositiveButton(R.string.store_delete_confirm_ok, new DialogInterface.OnClickListener() {
                @Override
                public void onClick(DialogInterface dialog, int which) {
                    deleteCollectionNow(col);
                }
            })
            .setNegativeButton(R.string.btn_cancel, null)
            .show();
    }

    private void deleteCollectionNow(CatalogModels.CollectionInfo col) {
        if (PackManager.isDownloading(col.id)) return;
        PackManager.deletePack(this, col.id);
        // Si estaba seleccionada como activa, volvemos limpiamente a Pixel City.
        if (col.id.equals(Prefs.getCollection(this))) {
            prefs.edit().putString(Prefs.KEY_COLLECTION, CatalogModels.COLLECTION_PIXEL_CITY)
                .putString(Prefs.KEY_SCENE, "city").apply();
            browsingHomeColId = CatalogModels.COLLECTION_PIXEL_CITY;
        }
        if (col.id.equals(Prefs.getLockCollection(this))) {
            prefs.edit().putString(Prefs.KEY_LOCK_COLLECTION, CatalogModels.COLLECTION_PIXEL_CITY)
                .putString(Prefs.KEY_LOCK_SCENE, "mountain").apply();
            browsingLockColId = CatalogModels.COLLECTION_PIXEL_CITY;
        }
        clearPreviewOverride();
        Toast.makeText(this, R.string.store_pack_deleted, Toast.LENGTH_SHORT).show();
        refreshAllCatalogUi();
        pushPreviewConfig();
    }

    @Override
    public void onRequestBuySku(String sku) {
        if (billingManager != null) {
            billingManager.launchPurchase(this, sku);
        }
    }

    @Override
    public void onRequestRestorePurchases() {
        if (billingManager != null) {
            billingManager.queryProductAndPurchases(true);
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        if (updateManager != null && updateManager.onActivityResult(requestCode, resultCode)) return;
        super.onActivityResult(requestCode, resultCode, data);
    }

    private void syncCatalogFromCdn(final boolean userTriggered) {
        CatalogRepository.syncAsync(this, userTriggered, new CatalogRepository.SyncCallback() {
            @Override
            public void onCatalogReady(CatalogModels.CatalogData data, boolean updatedFromNetwork, @Nullable String err) {
                catalog = data;
                if (billingManager != null) {
                    billingManager.setCatalogSkus(catalog.getAllInAppSkus(), catalog.getAllSubSkus());
                }
                if (updatedFromNetwork && updateManager != null) updateManager.check(catalog);
                refreshAllCatalogUi();
                if (userTriggered) {
                    Toast.makeText(SettingsActivity.this,
                        updatedFromNetwork ? R.string.store_catalog_updated : R.string.store_catalog_up_to_date,
                        Toast.LENGTH_SHORT).show();
                }
            }
        });
    }

    private void refreshAllCatalogUi() {
        if (homeCollectionBar != null) homeCollectionBar.rebuild(browsingHomeColId);
        if (lockCollectionBar != null) lockCollectionBar.rebuild(browsingLockColId);
        CatalogModels.CollectionInfo homeCol = catalog.findCollection(browsingHomeColId);
        if (homeCol == null) homeCol = catalog.findCollection(CatalogModels.COLLECTION_PIXEL_CITY);
        CatalogModels.CollectionInfo lockCol = catalog.findCollection(browsingLockColId);
        if (lockCol == null) lockCol = catalog.findCollection(CatalogModels.COLLECTION_PIXEL_CITY);

        if (homeGallery != null && homeCol != null) {
            String activeScene = homeCol.id.equals(Prefs.getCollection(this))
                ? prefs.getString(Prefs.KEY_SCENE, "city") : "";
            homeGallery.bind(homeCol, activeScene);
        }
        if (lockGallery != null && lockCol != null) {
            String activeLockScene = lockCol.id.equals(Prefs.getLockCollection(this))
                ? prefs.getString(Prefs.KEY_LOCK_SCENE, "mountain") : "";
            lockGallery.bind(lockCol, activeLockScene);
        }
        if (storeTabView != null) {
            storeTabView.refresh();
        }
        if (exploreTabView != null) {
            exploreTabView.refresh();
        }
        if (favoritesView != null) {
            favoritesView.refresh();
        }
        if (detailView != null) {
            detailView.refresh();
        }
        refreshCoinPill();
        updateCurrentCard();
        updateFavRotateCard();
        updateHomeGalleryHint();
        updateLockGalleryHint();
    }

    private void clearPreviewOverride() {
        previewOverrideColId = null;
        previewOverrideSceneId = null;
        updatePreviewLabels();
    }

    // ---------- Encabezado ----------

    private View buildHeader() {
        LinearLayout row = new LinearLayout(this);
        row.setOrientation(LinearLayout.HORIZONTAL);
        row.setGravity(Gravity.CENTER_VERTICAL);
        row.setBackgroundColor(COL_BG);
        row.setPadding(dp(16), dp(10), dp(16), dp(10));

        ImageView icon = new ImageView(this);
        icon.setImageResource(R.mipmap.ic_launcher);
        icon.setScaleType(ImageView.ScaleType.CENTER_CROP);
        clipRounded(icon, dp(10));
        row.addView(icon, new LinearLayout.LayoutParams(dp(34), dp(34)));

        TextView t = new TextView(this);
        appBarTitle = t;
        t.setText(R.string.app_name);
        t.setTextColor(COL_TEXT);
        t.setTextSize(19);
        t.setTypeface(Typeface.DEFAULT_BOLD);
        t.setPadding(dp(12), 0, dp(8), 0);
        row.addView(t, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

        // Monedas siempre a la vista: solo la cantidad. Toca para abrir el regalo diario.
        // El punto rojo avisa que el regalo de hoy sigue pendiente.
        FrameLayout coinHost = new FrameLayout(this);
        headerCoinPill = new TextView(this);
        headerCoinPill.setTextColor(COL_GOLD);
        headerCoinPill.setTextSize(14);
        headerCoinPill.setTypeface(Typeface.DEFAULT_BOLD);
        headerCoinPill.setGravity(Gravity.CENTER);
        headerCoinPill.setMinWidth(dp(64));
        headerCoinPill.setPadding(dp(12), dp(7), dp(12), dp(7));
        headerCoinPill.setBackground(roundedRect(0xFF222B4E, dp(99), dp(1), 0x99FFD97A));
        headerCoinPill.setClickable(true);
        headerCoinPill.setFocusable(true);
        headerCoinPill.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                showDailyDialog();
            }
        });
        FrameLayout.LayoutParams pillLp = new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.CENTER);
        pillLp.setMargins(0, dp(3), dp(3), 0);
        coinHost.addView(headerCoinPill, pillLp);
        headerCoinDot = new View(this);
        headerCoinDot.setBackground(roundedRect(0xFFFF5A6E, dp(99), dp(2), COL_BG));
        headerCoinDot.setVisibility(View.GONE);
        coinHost.addView(headerCoinDot, new FrameLayout.LayoutParams(dp(12), dp(12), Gravity.TOP | Gravity.END));
        row.addView(coinHost);
        refreshCoinPill();

        return row;
    }

    private void refreshCoinPill() {
        if (headerCoinPill == null) return;
        int coins = CoinManager.getBalance(this);
        headerCoinPill.setText(getString(R.string.coins_balance, coins));
        headerCoinPill.setContentDescription(getString(R.string.coins_pill_desc, coins));
        headerCoinDot.setVisibility(CoinManager.getDailyState(this).canClaim ? View.VISIBLE : View.GONE);
    }

    // ---------- Regalo diario: calendario de la semana ----------

    private void showDailyDialog() {
        final android.app.Dialog dialog = new android.app.Dialog(this);
        dialog.requestWindowFeature(android.view.Window.FEATURE_NO_TITLE);

        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setPadding(dp(18), dp(20), dp(18), dp(16));
        box.setBackground(roundedRect(COL_CARD, dp(22), dp(1), COL_BORDER));

        TextView title = new TextView(this);
        title.setText(R.string.daily_title);
        title.setTextColor(COL_TEXT);
        title.setTextSize(19);
        title.setTypeface(Typeface.DEFAULT_BOLD);
        box.addView(title);

        // El cofre del día 7 se abre viendo un anuncio, salvo con Pro o sin anuncios comprados.
        final boolean chestNeedsAd = adsManager != null && !EntitlementManager.isPro(this, catalog)
            && !EntitlementManager.isAdsRemoved(this);

        TextView sub = new TextView(this);
        sub.setText(chestNeedsAd ? R.string.daily_sub_ad : R.string.daily_sub);
        sub.setTextColor(COL_MUTED);
        sub.setTextSize(12.5f);
        box.addView(sub, matchWrap(0, dp(4), 0, dp(14)));

        CoinManager.DailyState st = CoinManager.getDailyState(this);
        int n = CoinManager.DAILY_REWARDS.length;
        // Dos filas: días 1 a 4 y días 5 a 7; el 7 (el cofre) ocupa dos lugares.
        LinearLayout row1 = new LinearLayout(this);
        LinearLayout row2 = new LinearLayout(this);
        for (int i = 0; i < n; i++) {
            boolean done = i < st.dayIndex || (i == st.dayIndex && st.claimedToday);
            boolean today = i == st.dayIndex && !st.claimedToday;
            boolean chest = i == n - 1;
            View cell = buildDailyCell(i, CoinManager.DAILY_REWARDS[i], done, today, chest);
            // El cofre parte del ancho de un hueco: así las dos filas reparten el mismo espacio
            // (4 casillas y 3 huecos) y los días 5 y 6 miden lo mismo que los de arriba.
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(chest ? dp(6) : 0, dp(78), chest ? 2f : 1f);
            boolean last = (i == 3) || (i == n - 1);
            lp.setMargins(0, 0, last ? 0 : dp(6), 0);
            (i < 4 ? row1 : row2).addView(cell, lp);
        }
        box.addView(row1, matchWrap(0, 0, 0, dp(6)));
        box.addView(row2, matchWrap(0, 0, 0, dp(14)));

        TextView balance = new TextView(this);
        balance.setText(getString(R.string.daily_balance, CoinManager.getBalance(this), CoinManager.SCENE_COST));
        balance.setTextColor(COL_MUTED);
        balance.setTextSize(12.5f);
        balance.setGravity(Gravity.CENTER);
        box.addView(balance, matchWrap(0, 0, 0, dp(12)));

        TextView main;
        if (st.canClaim && chestNeedsAd && st.dayIndex == n - 1) {
            final TextView chestBtn = makePrimaryButton(getString(R.string.daily_chest_ad, st.reward));
            main = chestBtn;
            chestBtn.setOnClickListener(new View.OnClickListener() {
                @Override
                public void onClick(View v) {
                    chestBtn.setEnabled(false);
                    chestBtn.setText(R.string.daily_chest_loading);
                    adsManager.showRewardedAd(new AdsManager.RewardCallback() {
                        @Override
                        public void onRewardEarned() {
                            dialog.dismiss();
                            claimDailyNow();
                        }

                        // Sin anuncio disponible (sin internet, sin inventario): el cofre se da igual.
                        @Override
                        public void onRewardUnavailable(String message) {
                            dialog.dismiss();
                            claimDailyNow();
                        }

                        // Lo cerró antes de terminar: no hay cofre, pero puede volver a intentarlo.
                        @Override
                        public void onAdClosed() {
                            if (dialog.isShowing()) {
                                chestBtn.setEnabled(true);
                                chestBtn.setText(getString(R.string.daily_chest_ad,
                                    CoinManager.DAILY_REWARDS[CoinManager.DAILY_REWARDS.length - 1]));
                            }
                        }
                    }, false);
                }
            });
        } else if (st.canClaim) {
            main = makePrimaryButton(getString(R.string.daily_claim, st.reward));
            main.setOnClickListener(new View.OnClickListener() {
                @Override
                public void onClick(View v) {
                    dialog.dismiss();
                    claimDailyNow();
                }
            });
        } else {
            int next = CoinManager.DAILY_REWARDS[(st.dayIndex + 1) % n];
            main = makeSmallButton(st.claimedToday ? getString(R.string.daily_claimed, next)
                : getString(R.string.daily_clock), false);
            main.setClickable(false);
        }
        box.addView(main, matchWrap(0, 0, 0, dp(8)));

        LinearLayout actions = new LinearLayout(this);
        actions.setOrientation(LinearLayout.HORIZONTAL);
        if (adsManager != null && !EntitlementManager.isPro(this, catalog)) {
            TextView earn = makeSmallButton(getString(R.string.coins_btn_earn, CoinManager.COINS_PER_AD), false);
            earn.setOnClickListener(new View.OnClickListener() {
                @Override
                public void onClick(View v) {
                    dialog.dismiss();
                    onRequestEarnCoins();
                }
            });
            LinearLayout.LayoutParams elp = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
            elp.setMargins(0, 0, dp(8), 0);
            actions.addView(earn, elp);
        }
        TextView close = makeSmallButton(getString(R.string.daily_close), false);
        close.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                dialog.dismiss();
            }
        });
        actions.addView(close, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        box.addView(actions, matchWrap(0, 0, 0, 0));

        dialog.setContentView(box);
        if (dialog.getWindow() != null) {
            dialog.getWindow().setBackgroundDrawable(new android.graphics.drawable.ColorDrawable(0));
            int w = Math.min(getResources().getDisplayMetrics().widthPixels - dp(32), dp(400));
            dialog.getWindow().setLayout(w, ViewGroup.LayoutParams.WRAP_CONTENT);
        }
        dialog.show();
    }

    // Cobra el regalo de hoy (si toca) y avisa cuánto dio.
    private void claimDailyNow() {
        int day = CoinManager.getDailyState(this).dayIndex + 1;
        int got = CoinManager.claimDaily(this);
        if (got > 0) {
            Toast.makeText(this, getString(R.string.coins_daily_toast, day, got, CoinManager.getBalance(this)),
                Toast.LENGTH_LONG).show();
        }
        refreshAllCatalogUi();
    }

    private View buildDailyCell(int index, int reward, boolean done, boolean today, boolean chest) {
        LinearLayout cell = new LinearLayout(this);
        cell.setOrientation(LinearLayout.VERTICAL);
        cell.setGravity(Gravity.CENTER);
        int fill = today ? 0xFF3A311C : (done ? 0xFF1B2A2A : COL_CARD_ALT);
        int stroke = today ? COL_GOLD : (done ? 0xFF3F7F68 : COL_BORDER);
        cell.setBackground(roundedRect(fill, dp(14), dp(today ? 2 : 1), stroke));

        TextView day = new TextView(this);
        day.setText(getString(R.string.daily_day, index + 1));
        day.setTextColor(today ? COL_GOLD : COL_MUTED);
        day.setTextSize(11);
        day.setTypeface(today ? Typeface.DEFAULT_BOLD : Typeface.DEFAULT);
        day.setGravity(Gravity.CENTER);
        cell.addView(day);

        TextView icon = new TextView(this);
        icon.setText(done ? "✓" : (chest ? "🎁" : "🪙"));
        icon.setTextColor(done ? 0xFF7FE0A8 : COL_GOLD);
        icon.setTextSize(chest ? 22 : 18);
        icon.setGravity(Gravity.CENTER);
        cell.addView(icon);

        TextView amount = new TextView(this);
        amount.setText("+" + reward);
        amount.setTextColor(done ? COL_DIM : COL_TEXT);
        amount.setTextSize(13);
        amount.setTypeface(Typeface.DEFAULT_BOLD);
        amount.setGravity(Gravity.CENTER);
        cell.addView(amount);
        if (done) cell.setAlpha(0.75f);
        return cell;
    }

    private TextView makePrimaryButton(String text) {
        TextView btn = new TextView(this);
        btn.setText(text);
        btn.setTextColor(0xFF0A1024);
        btn.setTextSize(15);
        btn.setTypeface(Typeface.DEFAULT_BOLD);
        btn.setGravity(Gravity.CENTER);
        btn.setPadding(dp(16), dp(12), dp(16), dp(12));
        btn.setBackground(roundedRect(COL_GOLD, dp(99), 0, 0));
        btn.setClickable(true);
        btn.setFocusable(true);
        return btn;
    }

    // ---------- Vista previa viva interactiva ----------

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface", "ClickableViewAccessibility"})
    private View buildLivePreviewCard() {
        FrameLayout frame = new FrameLayout(this);
        previewFrame = frame;
        frame.setBackground(roundedRect(COL_CARD, dp(20), dp(1), COL_BORDER));
        clipRounded(frame, dp(20));

        previewWeb = new WebView(this);
        previewWeb.setBackgroundColor(0xFF0B1030);
        previewWeb.setVerticalScrollBarEnabled(false);
        previewWeb.setHorizontalScrollBarEnabled(false);
        WebSettings ws = previewWeb.getSettings();
        ws.setJavaScriptEnabled(true);
        ws.setDomStorageEnabled(true);
        ws.setAllowFileAccess(false);
        ws.setUseWideViewPort(false);
        ws.setLoadWithOverviewMode(false);
        previewWeb.addJavascriptInterface(new PreviewBridge(), "AndroidBridge");
        previewWeb.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                WebResourceResponse r = assetHost.intercept(request);
                if (r != null) return r;
                return super.shouldInterceptRequest(view, request);
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                previewReady = true;
                pushPreviewConfig();
                if (previewInDetail) evalPreviewJs("window.setPreviewAspect && setPreviewAspect(0)");
                updatePreviewPaused();
                if (lastTestedWeather != null && Prefs.isRealWeather(SettingsActivity.this)) {
                    pushPreviewWeather(lastTestedWeather);
                }
            }

            // Si el proceso de dibujo del WebView muere (falta de memoria, actualización de WebView),
            // sin esto Android cierra toda la app. Se suelta el WebView muerto y se rearma la pantalla.
            @Override
            public boolean onRenderProcessGone(WebView view, android.webkit.RenderProcessGoneDetail detail) {
                android.util.Log.w("YoliSettings", "El WebView de la vista previa se cayó; se rearma la pantalla");
                if (view == previewWeb) {
                    ViewGroup parent = (ViewGroup) view.getParent();
                    if (parent != null) parent.removeView(view);
                    previewWeb = null;
                    previewReady = false;
                    try { view.destroy(); } catch (Throwable ignored) {}
                    if (!isFinishing()) recreate();
                }
                return true;
            }
        });
        // Un toque corto juega con la escena (onTap). Arrastrar de lado mueve el marco dorado: es el
        // encuadre de la pantalla que se está viendo (Inicio o Bloqueo), sin una segunda imagen aparte.
        final int touchSlop = android.view.ViewConfiguration.get(this).getScaledTouchSlop();
        previewWeb.setOnTouchListener(new View.OnTouchListener() {
            private float downX, downY;
            private boolean dragging, moved;

            @Override
            public boolean onTouch(View v, MotionEvent event) {
                if (v.getWidth() <= 0 || v.getHeight() <= 0) return true;
                switch (event.getActionMasked()) {
                    case MotionEvent.ACTION_DOWN:
                        downX = event.getX();
                        downY = event.getY();
                        dragging = false;
                        moved = false;
                        break;
                    case MotionEvent.ACTION_MOVE: {
                        float dx = event.getX() - downX;
                        float dy = event.getY() - downY;
                        if (!dragging && !moved && Math.hypot(dx, dy) > touchSlop) {
                            moved = true;
                            if (!previewInDetail && Math.abs(dx) > Math.abs(dy)) {
                                dragging = true;
                                if (v.getParent() != null) v.getParent().requestDisallowInterceptTouchEvent(true);
                                evalPreviewJs("window.cropDragBegin && cropDragBegin()");
                            }
                        }
                        if (dragging) {
                            evalPreviewJs(String.format(Locale.US,
                                "window.cropDragMove && cropDragMove(%.4f)", dx / v.getWidth()));
                        }
                        break;
                    }
                    case MotionEvent.ACTION_UP:
                        if (dragging) {
                            finishCropDrag();
                        } else if (!moved) {
                            float nx = Math.max(0f, Math.min(1f, downX / v.getWidth()));
                            float ny = Math.max(0f, Math.min(1f, downY / v.getHeight()));
                            evalPreviewJs(String.format(Locale.US, "window.onTap && onTap(%.4f,%.4f)", nx, ny));
                        }
                        dragging = false;
                        break;
                    case MotionEvent.ACTION_CANCEL:
                        if (dragging) finishCropDrag();
                        dragging = false;
                        break;
                    default:
                        break;
                }
                return true;
            }
        });
        previewWeb.loadUrl(LocalPackAssetHost.previewUrl(phoneAspect));
        frame.addView(previewWeb, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(200)));

        // Etiqueta superior izquierda: qué pantalla se previsualiza.
        previewBadge = new TextView(this);
        previewBadge.setTextColor(COL_TEXT);
        previewBadge.setTextSize(11.5f);
        previewBadge.setTypeface(Typeface.DEFAULT_BOLD);
        previewBadge.setPadding(dp(10), dp(5), dp(10), dp(5));
        previewBadge.setBackground(roundedRect(0xBB0B1030, dp(99), dp(1), 0x665D95D6));
        FrameLayout.LayoutParams bp = new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.TOP | Gravity.START);
        bp.setMargins(dp(12), dp(12), 0, 0);
        frame.addView(previewBadge, bp);

        // Etiqueta inferior derecha: pista de interacción o modo estático.
        previewHint = new TextView(this);
        previewHint.setTextColor(COL_GOLD);
        previewHint.setTextSize(11);
        previewHint.setPadding(dp(10), dp(4), dp(10), dp(4));
        previewHint.setBackground(roundedRect(0xAA0B1030, dp(99), 0, 0));
        FrameLayout.LayoutParams hp = new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.BOTTOM | Gravity.END);
        hp.setMargins(0, 0, dp(12), dp(10));
        frame.addView(previewHint, hp);

        updatePreviewLabels();
        return frame;
    }

    // Al soltar el marco dorado: lee la posición final y la guarda como encuadre personalizado de la
    // pantalla que muestra la vista previa (Bloqueo solo si tiene su propio fondo; si no, Inicio).
    private void finishCropDrag() {
        if (previewWeb == null) return;
        previewWeb.evaluateJavascript("window.cropDragEnd ? cropDragEnd() : -1", new android.webkit.ValueCallback<String>() {
            @Override
            public void onReceiveValue(String value) {
                float pos;
                try {
                    pos = Float.parseFloat(value);
                } catch (Exception e) {
                    return;
                }
                if (pos < 0f || pos > 1f) return;
                boolean lockOwn = previewLockMode && prefs.getBoolean(Prefs.KEY_LOCK_CUSTOM, false);
                CropPicker picker = lockOwn ? lockCropPicker : homeCropPicker;
                if (picker != null) {
                    picker.setCustom(pos);
                } else {
                    prefs.edit()
                        .putString(lockOwn ? Prefs.KEY_LOCK_CROP_MODE : Prefs.KEY_CROP_MODE, "custom")
                        .putFloat(lockOwn ? Prefs.KEY_LOCK_CROP_POS : Prefs.KEY_CROP_POS, pos)
                        .apply();
                }
            }
        });
    }

    private View buildApplyButton() {
        TextView btn = new TextView(this);
        btn.setText(R.string.btn_apply_wallpaper);
        btn.setTextColor(0xFF0A1024);
        btn.setTextSize(15.5f);
        btn.setTypeface(Typeface.DEFAULT_BOLD);
        btn.setGravity(Gravity.CENTER);
        btn.setMinHeight(dp(50));
        btn.setPadding(dp(20), dp(13), dp(20), dp(13));
        GradientDrawable bg = new GradientDrawable(
            GradientDrawable.Orientation.LEFT_RIGHT,
            new int[] { 0xFF7CB4F0, COL_ACCENT }
        );
        bg.setCornerRadius(dp(99));
        btn.setBackground(bg);
        btn.setClickable(true);
        btn.setFocusable(true);
        btn.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                if (previewOverrideColId != null && previewOverrideSceneId != null) {
                    CatalogModels.CollectionInfo col = catalog.findCollection(previewOverrideColId);
                    CatalogModels.SceneInfo sc = col != null ? col.findScene(previewOverrideSceneId) : null;
                    if (col != null && sc != null && !EntitlementManager.isSceneUnlocked(SettingsActivity.this, col, sc, catalog)) {
                        showUnlockDialog(col, sc, previewLockMode);
                        return;
                    }
                }
                // En la sección Bloqueo, si Yoli no se ve ahí, primero se explica qué elegir.
                if (previewLockMode && !WallpaperStatus.isOnLock(SettingsActivity.this)) {
                    showLockHelpDialog();
                    return;
                }
                openLiveWallpaperPicker(previewLockMode);
            }
        });
        return btn;
    }

    // ---------- Páginas y navegación inferior ----------

    // Contenedor que no pasa de maxWidth y se centra en su fila.
    private final class MaxWidthFrame extends FrameLayout {
        private final int maxWidth;

        MaxWidthFrame(View child, int maxWidth) {
            super(SettingsActivity.this);
            this.maxWidth = maxWidth;
            addView(child, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.CENTER_HORIZONTAL));
        }

        @Override
        protected void onMeasure(int widthMeasureSpec, int heightMeasureSpec) {
            int w = MeasureSpec.getSize(widthMeasureSpec);
            int childW = Math.min(w, maxWidth);
            View c = getChildAt(0);
            if (c != null) {
                FrameLayout.LayoutParams lp = (FrameLayout.LayoutParams) c.getLayoutParams();
                lp.width = childW;
            }
            super.onMeasure(widthMeasureSpec, heightMeasureSpec);
        }
    }

    // La actividad maneja los giros por su cuenta: al cambiar el ancho se rearman las cuadrículas.
    @Override
    public void onConfigurationChanged(android.content.res.Configuration newConfig) {
        super.onConfigurationChanged(newConfig);
        refreshAllCatalogUi();
    }

    private ScrollView makePage(View content) {
        ScrollView sv = new ScrollView(this);
        sv.setBackgroundColor(COL_BG);
        sv.setFillViewport(true);
        sv.setVerticalScrollBarEnabled(false);
        LinearLayout inner = new LinearLayout(this);
        inner.setOrientation(LinearLayout.VERTICAL);
        inner.setPadding(dp(16), dp(4), dp(16), dp(24));
        inner.addView(content, matchWrap(0, 0, 0, 0));
        sv.addView(inner, new ViewGroup.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        return sv;
    }

    private View buildBottomNav() {
        LinearLayout bar = new LinearLayout(this);
        bar.setOrientation(LinearLayout.HORIZONTAL);
        GradientDrawable bg = new GradientDrawable();
        bg.setColor(0xFF0A0E1F);
        bar.setBackground(bg);

        String[][] icons = { PixelIcon.SEARCH, PixelIcon.COLLECTIONS, PixelIcon.HEART, PixelIcon.GEAR };
        int[] labels = { R.string.nav_explore, R.string.nav_collections, R.string.nav_favorites, R.string.nav_settings };
        for (int i = 0; i < 4; i++) {
            final int page = i;
            LinearLayout item = new LinearLayout(this);
            item.setOrientation(LinearLayout.VERTICAL);
            item.setGravity(Gravity.CENTER_HORIZONTAL);
            item.setPadding(0, dp(6), 0, dp(4));
            item.setClickable(true);
            item.setFocusable(true);
            item.setContentDescription(getString(labels[i]));

            PixelIcon icon = new PixelIcon(this, icons[i], COL_DIM);
            navIcons[i] = icon;
            item.addView(icon, new LinearLayout.LayoutParams(dp(22), dp(22)));

            TextView label = new TextView(this);
            label.setText(labels[i]);
            label.setTextSize(11);
            label.setSingleLine(true);
            label.setGravity(Gravity.CENTER);
            navLabels[i] = label;
            item.addView(label, matchWrap(0, dp(3), 0, 0));

            item.setOnClickListener(new View.OnClickListener() {
                @Override
                public void onClick(View v) {
                    // Tocar la página en la que ya estás la regresa arriba.
                    if (currentPage == page) pages[page].smoothScrollTo(0, 0);
                    else selectPage(page);
                }
            });
            bar.addView(item, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        }
        return bar;
    }

    private void selectPage(int page) {
        if (page == PAGE_COLLECTIONS && currentPage == PAGE_COLLECTIONS && storeTabView != null) {
            storeTabView.closeCollection();
        }
        currentPage = page;
        for (int i = 0; i < pages.length; i++) {
            if (pages[i] != null) pages[i].setVisibility(i == page ? View.VISIBLE : View.GONE);
            if (navIcons[i] != null) navIcons[i].setColor(i == page ? COL_GOLD : COL_DIM);
            if (navLabels[i] != null) {
                navLabels[i].setTextColor(i == page ? COL_TEXT : COL_DIM);
                navLabels[i].setTypeface(i == page ? Typeface.DEFAULT_BOLD : Typeface.DEFAULT);
            }
        }
        if (appBarTitle != null) {
            int[] titles = { R.string.app_name, R.string.nav_collections, R.string.nav_favorites, R.string.nav_settings };
            appBarTitle.setText(titles[page]);
        }
        if (page != PAGE_EXPLORE && exploreTabView != null) exploreTabView.hideKeyboard();
        if (page == PAGE_COLLECTIONS && storeTabView != null) storeTabView.refresh();
        if (page == PAGE_FAVORITES && favoritesView != null) favoritesView.refresh();
        updatePreviewPaused();
        updateBackHandling();
    }

    // La vista previa en vivo solo corre cuando se ve (Ajustes o detalle): ahorra batería.
    private void updatePreviewPaused() {
        boolean visible = resumed && (previewInDetail || currentPage == PAGE_SETTINGS);
        evalPreviewJs("window.setPaused && setPaused(" + (!visible) + ")");
    }

    // ---------- Atrás: cierra el detalle y luego vuelve a Explorar ----------

    private boolean handleBack() {
        if (detailView != null && detailView.isShowing()) {
            detailView.close();
            return true;
        }
        if (currentPage == PAGE_COLLECTIONS && storeTabView != null && storeTabView.closeCollection()) {
            return true;
        }
        if (currentPage != PAGE_EXPLORE) {
            selectPage(PAGE_EXPLORE);
            return true;
        }
        return false;
    }

    private void updateBackHandling() {
        if (Build.VERSION.SDK_INT >= 33) updateBackCallback33();   // antes basta onBackPressed
    }

    @RequiresApi(33)
    private void updateBackCallback33() {
        boolean intercept = (detailView != null && detailView.isShowing()) || currentPage != PAGE_EXPLORE
            || (storeTabView != null && storeTabView.isCollectionOpen());
        OnBackInvokedDispatcher d = getOnBackInvokedDispatcher();
        if (intercept && backCallback == null) {
            OnBackInvokedCallback cb = new OnBackInvokedCallback() {
                @Override
                public void onBackInvoked() {
                    if (!handleBack()) finish();
                }
            };
            backCallback = cb;
            d.registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, cb);
        } else if (!intercept && backCallback != null) {
            d.unregisterOnBackInvokedCallback((OnBackInvokedCallback) backCallback);
            backCallback = null;
        }
    }

    @SuppressWarnings("deprecation")
    @Override
    public void onBackPressed() {
        if (!handleBack()) super.onBackPressed();
    }

    // ---------- Detalle ----------

    private void openDetail(CatalogModels.CollectionInfo col, CatalogModels.SceneInfo scene) {
        if (col == null || scene == null || detailView == null) return;
        if (exploreTabView != null) exploreTabView.hideKeyboard();
        boolean wasShowing = detailView.isShowing();
        detailView.show(col, scene);
        if (!wasShowing && adsManager != null) adsManager.onPause();   // el banner no corre tapado
        updateBackHandling();
    }

    @Override
    public boolean canWatchReward() {
        return adsManager != null;
    }

    @Override
    public void attachPreview(FrameLayout stage) {
        if (previewWeb == null) return;
        ViewGroup parent = (ViewGroup) previewWeb.getParent();
        if (parent != null) parent.removeView(previewWeb);
        stage.addView(previewWeb, 0, new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        previewInDetail = true;
        evalPreviewJs("window.setPreviewAspect && setPreviewAspect(0)");
        updatePreviewPaused();
    }

    @Override
    public void detachPreview() {
        previewInDetail = false;
        if (previewWeb != null && previewFrame != null) {
            ViewGroup parent = (ViewGroup) previewWeb.getParent();
            if (parent != null) parent.removeView(previewWeb);
            previewFrame.addView(previewWeb, 0, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, dp(200)));
        }
        evalPreviewJs(String.format(Locale.US, "window.setPreviewAspect && setPreviewAspect(%.3f)", phoneAspect));
        selectTab(currentSettingsTab);   // restaura modo Inicio/Bloqueo, quita la vista temporal y empuja config
        updatePreviewPaused();
    }

    @Override
    public void previewScene(CatalogModels.CollectionInfo col, CatalogModels.SceneInfo scene) {
        previewOverrideColId = col.id;
        previewOverrideSceneId = scene.id;
        previewLockMode = false;
        pushPreviewConfig();
        // En el detalle se encuadra siempre en el punto de interés de la escena.
        evalPreviewJs("window.setCropPreview && setCropPreview('auto',0.5)");
    }

    @Override
    public String getActiveLockSceneKey() {
        if (!yoliOnLock) return "";
        if (!prefs.getBoolean(Prefs.KEY_LOCK_CUSTOM, false)) return homeSceneKey();
        if (!"off".equals(prefs.getString(Prefs.KEY_LOCK_ROTATE, "off"))) return "";
        return Prefs.getLockCollection(this) + ":" + prefs.getString(Prefs.KEY_LOCK_SCENE, "mountain");
    }

    @Override
    public void onDetailApply(CatalogModels.CollectionInfo col, CatalogModels.SceneInfo scene, int target) {
        if (!EntitlementManager.isSceneUnlocked(this, col, scene, catalog)) return;
        SupportActions.onWallpaperApplied(this);
        boolean lockCustom = prefs.getBoolean(Prefs.KEY_LOCK_CUSTOM, false);
        boolean homeChanged = target == DetailView.TARGET_HOME || target == DetailView.TARGET_BOTH;
        boolean lockChanged = false;
        SharedPreferences.Editor e = prefs.edit();
        if (target == DetailView.TARGET_HOME && !lockCustom) {
            // El bloqueo mostraba lo mismo que Inicio: se separa conservando cómo se veía.
            e.putBoolean(Prefs.KEY_LOCK_CUSTOM, true)
                .putString(Prefs.KEY_LOCK_COLLECTION, Prefs.getCollection(this))
                .putString(Prefs.KEY_LOCK_SCENE, prefs.getString(Prefs.KEY_SCENE, "city"))
                .putString(Prefs.KEY_LOCK_ROTATE, prefs.getString(Prefs.KEY_ROTATE, "off"))
                .putBoolean(Prefs.KEY_LOCK_STATIC, prefs.getBoolean(Prefs.KEY_STATIC_MODE, false))
                .putString(Prefs.KEY_LOCK_CROP_MODE, prefs.getString(Prefs.KEY_CROP_MODE, "auto"))
                .putFloat(Prefs.KEY_LOCK_CROP_POS, prefs.getFloat(Prefs.KEY_CROP_POS, 0.5f));
            lockChanged = true;
        }
        if (homeChanged) {
            e.putString(Prefs.KEY_COLLECTION, col.id)
                .putString(Prefs.KEY_SCENE, scene.id)
                .putString(Prefs.KEY_ROTATE, "off");
        }
        if (target == DetailView.TARGET_LOCK) {
            e.putBoolean(Prefs.KEY_LOCK_CUSTOM, true)
                .putString(Prefs.KEY_LOCK_COLLECTION, col.id)
                .putString(Prefs.KEY_LOCK_SCENE, scene.id)
                .putString(Prefs.KEY_LOCK_ROTATE, "off");
            lockChanged = true;
        }
        if (target == DetailView.TARGET_BOTH && lockCustom) {
            e.putBoolean(Prefs.KEY_LOCK_CUSTOM, false);
            lockChanged = true;
        }
        e.apply();

        if (homeChanged) {
            browsingHomeColId = col.id;
            if (homeRotateChips != null) homeRotateChips.setSelected(0);
        }
        if (lockChanged) {
            if (target == DetailView.TARGET_LOCK) browsingLockColId = col.id;
            rebuildLockPanel();
        }
        refreshAllCatalogUi();

        // Antes solo se guardaba el ajuste y se decía «puesto en bloqueo», aunque el bloqueo tuviera
        // otro fondo (Yoli puesto solo en inicio, o un teléfono que no admite fondos animados ahí):
        // no cambiaba nada y no se avisaba. Ahora se revisa y, si no se ve ahí, se explica qué hacer.
        boolean wantsLock = target != DetailView.TARGET_HOME;
        boolean wantsHome = target != DetailView.TARGET_LOCK;
        refreshWallpaperStatus();
        if (wantsLock && !yoliOnLock) {
            showLockHelpDialog();
            return;
        }

        int msg = target == DetailView.TARGET_HOME ? R.string.toast_applied_home
            : target == DetailView.TARGET_LOCK ? R.string.toast_applied_lock : R.string.toast_applied_both;
        Toast.makeText(this, getString(msg, scene.getTitle(this)), Toast.LENGTH_SHORT).show();

        // Si Yoli todavía no está en la pantalla de inicio, abre el selector del sistema.
        if (wantsHome && !isYoliActiveWallpaper()) openLiveWallpaperPicker(false);
    }

    // Explica cómo poner Yoli en la pantalla de bloqueo y ofrece abrir el selector del sistema.
    private void showLockHelpDialog() {
        if (isFinishing()) return;
        boolean onHome = isYoliActiveWallpaper();
        String msg = getString(onHome ? R.string.lock_help_msg_on_home : R.string.lock_help_msg_inactive)
            + "\n\n" + getString(R.string.lock_help_msg_oem);
        new AlertDialog.Builder(this)
            .setTitle(R.string.lock_help_title)
            .setMessage(msg)
            .setPositiveButton(R.string.lock_help_open_picker, new DialogInterface.OnClickListener() {
                @Override
                public void onClick(DialogInterface dialog, int which) {
                    openLiveWallpaperPicker(true);
                }
            })
            .setNegativeButton(R.string.lock_help_later, null)
            .show();
        refreshWallpaperStatus();
    }

    // Al volver del selector: confirma si Yoli quedó en el bloqueo o explica por qué no.
    private void checkLockAfterPicker() {
        if (!pendingLockCheck) return;
        pendingLockCheck = false;
        if (WallpaperStatus.isOnLock(this)) {
            Toast.makeText(this, R.string.lock_check_ok, Toast.LENGTH_SHORT).show();
        } else if (!isFinishing()) {
            new AlertDialog.Builder(this)
                .setTitle(R.string.lock_check_fail_title)
                .setMessage(getString(R.string.lock_check_fail_msg) + "\n\n" + getString(R.string.lock_help_msg_oem))
                .setPositiveButton(R.string.lock_help_retry, new DialogInterface.OnClickListener() {
                    @Override
                    public void onClick(DialogInterface dialog, int which) {
                        openLiveWallpaperPicker(true);
                    }
                })
                .setNegativeButton(R.string.lock_help_later, null)
                .show();
        }
    }

    // Vuelve a leer dónde se ve Yoli (inicio / bloqueo) y actualiza la tarjeta de aviso de la
    // sección Bloqueo, que solo aparece cuando Yoli no está en la pantalla de bloqueo.
    private void refreshWallpaperStatus() {
        yoliOnHome = WallpaperStatus.isOnHome(this);
        yoliOnLock = WallpaperStatus.isOnLock(this);
        if (lockStatusCard == null) return;
        lockStatusCard.setVisibility(yoliOnLock ? View.GONE : View.VISIBLE);
        if (!yoliOnLock && lockStatusText != null) {
            lockStatusText.setText(yoliOnHome ? R.string.lock_status_other : R.string.lock_status_inactive);
        }
    }

    @Override
    public void onDetailDownload(CatalogModels.CollectionInfo col) {
        onRequestDownloadCollection(col);
    }

    @Override
    public void onDetailReward(final CatalogModels.CollectionInfo col, final CatalogModels.SceneInfo scene) {
        if (adsManager == null) return;
        adsManager.showRewardedAd(new AdsManager.RewardCallback() {
            @Override
            public void onRewardEarned() {
                EntitlementManager.grantRewardUnlock(SettingsActivity.this, col.id, scene.id, col.rewardHours);
                CoinManager.add(SettingsActivity.this, CoinManager.COINS_PER_AD);
                Toast.makeText(SettingsActivity.this,
                    getString(R.string.reward_unlocked_toast, scene.getTitle(SettingsActivity.this), col.rewardHours)
                        + "\n" + getString(R.string.coins_earned_toast, CoinManager.COINS_PER_AD, CoinManager.getBalance(SettingsActivity.this)),
                    Toast.LENGTH_LONG).show();
                refreshAllCatalogUi();
            }

            @Override
            public void onRewardUnavailable(String message) {
                Toast.makeText(SettingsActivity.this, message, Toast.LENGTH_LONG).show();
            }
        });
    }

    @Override
    public void onDetailCoinUnlock(CatalogModels.CollectionInfo col, CatalogModels.SceneInfo scene) {
        if (CoinManager.unlockScene(this, col.id, scene.id)) {
            Toast.makeText(this, getString(R.string.coins_unlocked_toast, scene.getTitle(this),
                CoinManager.getBalance(this)), Toast.LENGTH_LONG).show();
        } else {
            Toast.makeText(this, getString(R.string.coins_unlock_missing, CoinManager.SCENE_COST,
                CoinManager.getBalance(this)), Toast.LENGTH_SHORT).show();
        }
        refreshAllCatalogUi();
    }

    @Override
    public void onRequestOpenScene(CatalogModels.CollectionInfo col, CatalogModels.SceneInfo scene) {
        openDetail(col, scene);
    }

    @Override
    public void onCollectionPageChanged() {
        updateBackHandling();
    }

    // Ver un anuncio solo para ganar monedas (desde el calendario del regalo diario).
    private void onRequestEarnCoins() {
        if (adsManager == null) return;
        adsManager.showRewardedAd(new AdsManager.RewardCallback() {
            @Override
            public void onRewardEarned() {
                CoinManager.add(SettingsActivity.this, CoinManager.COINS_PER_AD);
                Toast.makeText(SettingsActivity.this, getString(R.string.coins_earned_toast, CoinManager.COINS_PER_AD,
                    CoinManager.getBalance(SettingsActivity.this)), Toast.LENGTH_LONG).show();
                refreshAllCatalogUi();
            }

            @Override
            public void onRewardUnavailable(String message) {
                Toast.makeText(SettingsActivity.this, message, Toast.LENGTH_LONG).show();
            }
        });
    }

    @Override
    public void onDetailBuy(CatalogModels.CollectionInfo col) {
        if (col.sku != null) onRequestBuySku(col.sku);
    }

    @Override
    public void onDetailOpenPro() {
        if (detailView != null) detailView.close();
        openProPlans();
    }

    private void openProPlans() {
        selectPage(PAGE_COLLECTIONS);
        if (storeTabView != null) storeTabView.showProPlans();
    }

    @Override
    public void onFavoritesChanged() {
        if (exploreTabView != null) exploreTabView.refresh();
        if (favoritesView != null) favoritesView.refresh();
        updateFavRotateCard();
        updateCurrentCard();
        pushPreviewConfig();
    }

    @Override
    public void onRequestFavorites() {
        selectPage(PAGE_FAVORITES);
    }

    // ---------- Tu fondo actual y rotación entre favoritos ----------

    private View buildCurrentWallpaperCard() {
        LinearLayout card = makeCard();
        card.setOrientation(LinearLayout.HORIZONTAL);
        card.setGravity(Gravity.CENTER_VERTICAL);

        FrameLayout thumbHost = new FrameLayout(this);
        thumbHost.setBackground(roundedRect(0xFF0B1030, dp(12), dp(1), COL_BORDER));
        clipRounded(thumbHost, dp(12));
        currentThumb = new ExploreTabView.HeroImageView(this, 0.5f);
        thumbHost.addView(currentThumb, new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        thumbHost.setClickable(true);
        thumbHost.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                if (currentCol != null && currentScene != null) openDetail(currentCol, currentScene);
            }
        });
        card.addView(thumbHost, new LinearLayout.LayoutParams(dp(78), dp(104)));

        LinearLayout texts = new LinearLayout(this);
        texts.setOrientation(LinearLayout.VERTICAL);
        texts.setPadding(dp(14), 0, 0, 0);

        TextView label = new TextView(this);
        label.setText(R.string.current_wallpaper_label);
        label.setTextColor(COL_MUTED);
        label.setTextSize(11);
        label.setTypeface(Typeface.DEFAULT_BOLD);
        texts.addView(label);

        currentTitle = new TextView(this);
        currentTitle.setTextColor(COL_TEXT);
        currentTitle.setTextSize(16);
        currentTitle.setTypeface(Typeface.DEFAULT_BOLD);
        texts.addView(currentTitle, matchWrap(0, dp(2), 0, 0));

        currentSub = new TextView(this);
        currentSub.setTextColor(COL_MUTED);
        currentSub.setTextSize(12.5f);
        texts.addView(currentSub, matchWrap(0, dp(2), 0, dp(10)));

        TextView change = makeSmallButton(getString(R.string.btn_change_wallpaper), true);
        change.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                selectPage(PAGE_EXPLORE);
            }
        });
        texts.addView(change, new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT));

        card.addView(texts, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        updateCurrentCard();
        return card;
    }

    private void updateCurrentCard() {
        if (currentTitle == null || catalog == null) return;
        String rot = prefs.getString(Prefs.KEY_ROTATE, "off");
        String rotLabel = getString(ROTATE_LABEL_RES[indexOf(ROTATE_IDS, rot)]);
        String favKey = Prefs.favoritePickKey(this, false);
        CatalogModels.CollectionInfo c = null;
        CatalogModels.SceneInfo sc = null;
        if (favKey != null) {
            int sep = favKey.indexOf(':');
            c = catalog.findCollection(favKey.substring(0, sep));
            sc = c != null ? c.findScene(favKey.substring(sep + 1)) : null;
        }
        if (c == null || sc == null) {
            c = catalog.findCollection(Prefs.getCollection(this));
            if (c == null) c = catalog.findCollection(CatalogModels.COLLECTION_PIXEL_CITY);
            if (c == null || c.scenes.isEmpty()) return;
            sc = c.findScene(prefs.getString(Prefs.KEY_SCENE, "city"));
            if (sc == null) sc = c.scenes.get(0);
        }
        currentCol = c;
        currentScene = sc;
        if ("off".equals(rot)) {
            currentTitle.setText(sc.getTitle(this));
            currentSub.setText(c.getTitle(this));
        } else if (favKey != null) {
            currentTitle.setText(sc.getTitle(this));
            currentSub.setText(getString(R.string.current_rotating, rotLabel, getString(R.string.rot_source_favorites)));
        } else {
            currentTitle.setText(c.getTitle(this));
            currentSub.setText(getString(R.string.current_rotating, rotLabel, getString(R.string.rot_source_collection)));
        }
        // Solo recarga la miniatura si cambió la escena (o si su paquete se acaba de instalar).
        String thumbKey = sc.getFullKey() + "|" + (c.bundled || PackManager.isInstalled(this, c));
        if (!thumbKey.equals(currentThumbKey)) {
            currentThumbKey = thumbKey;
            currentThumb.setHeroX(sc.heroX);
            CatalogRepository.loadSceneThumbInto(this, currentThumb, c, sc);
        }
    }

    private View buildFavRotateCard() {
        favRotateCard = makeCard();
        addCardTitle(favRotateCard, getString(R.string.fav_rotate_title), getString(R.string.fav_rotate_sub));
        favRotateChips = new ChipGroup(resolveStrings(FAV_ROTATE_LABEL_RES), 0, 4, new OnIndexPick() {
            @Override
            public void pick(int i) {
                SharedPreferences.Editor e = prefs.edit();
                if (i == 0) {
                    if (Prefs.SOURCE_FAVORITES.equals(prefs.getString(Prefs.KEY_ROTATE_SOURCE, Prefs.SOURCE_COLLECTION))) {
                        e.putString(Prefs.KEY_ROTATE, "off");
                    }
                } else {
                    e.putString(Prefs.KEY_ROTATE, FAV_ROTATE_IDS[i])
                        .putString(Prefs.KEY_ROTATE_SOURCE, Prefs.SOURCE_FAVORITES);
                }
                e.apply();
                if (homeRotateChips != null) {
                    homeRotateChips.setSelected(indexOf(ROTATE_IDS, prefs.getString(Prefs.KEY_ROTATE, "off")));
                }
                if (homeSourceChips != null) {
                    homeSourceChips.setSelected(Prefs.SOURCE_FAVORITES.equals(
                        prefs.getString(Prefs.KEY_ROTATE_SOURCE, Prefs.SOURCE_COLLECTION)) ? 1 : 0);
                }
                if (i > 0) {
                    Toast.makeText(SettingsActivity.this,
                        getString(R.string.toast_fav_rotate_on, getString(FAV_ROTATE_LABEL_RES[i])),
                        Toast.LENGTH_SHORT).show();
                }
                updateCurrentCard();
                updateFavRotateCard();
                pushPreviewConfig();
            }
        });
        favRotateCard.addView(favRotateChips.view, matchWrap(0, dp(2), 0, 0));
        updateFavRotateCard();
        return favRotateCard;
    }

    // Solo tiene sentido con 2 o más favoritos listos para usar.
    private void updateFavRotateCard() {
        if (favRotateCard == null) return;
        favRotateCard.setVisibility(Prefs.readyFavoriteKeys(this).size() >= 2 ? View.VISIBLE : View.GONE);
        boolean favSource = Prefs.SOURCE_FAVORITES.equals(prefs.getString(Prefs.KEY_ROTATE_SOURCE, Prefs.SOURCE_COLLECTION));
        int idx = favSource ? indexOf(FAV_ROTATE_IDS, prefs.getString(Prefs.KEY_ROTATE, "off")) : 0;
        favRotateChips.setSelected(idx);
    }

    private void setRotateSource(boolean lock, boolean favorites) {
        prefs.edit().putString(lock ? Prefs.KEY_LOCK_ROTATE_SOURCE : Prefs.KEY_ROTATE_SOURCE,
            favorites ? Prefs.SOURCE_FAVORITES : Prefs.SOURCE_COLLECTION).apply();
        if (favorites && Prefs.readyFavoriteKeys(this).size() < 2) {
            Toast.makeText(this, R.string.toast_fav_rotate_need, Toast.LENGTH_LONG).show();
        }
        clearPreviewOverride();
        updateCurrentCard();
        updateFavRotateCard();
        pushPreviewConfig();
    }

    @Override
    public void onDetailClosed() {
        if (adsManager != null && resumed) adsManager.onResume();
        updateBackHandling();
    }

    // ¿Yoli está en la pantalla de inicio? (getWallpaperInfo() sin bandera solo mira inicio).
    private boolean isYoliActiveWallpaper() {
        return WallpaperStatus.isOnHome(this);
    }

    // Vuelve a armar la sección Bloqueo cuando el detalle cambió sus ajustes por debajo.
    private void rebuildLockPanel() {
        if (settingsCol == null || tabPanels.size() <= TAB_LOCK) return;
        View old = tabPanels.get(TAB_LOCK);
        int idx = settingsCol.indexOfChild(old);
        if (idx < 0) return;
        View fresh = buildLockTab();
        fresh.setVisibility(old.getVisibility());
        settingsCol.removeViewAt(idx);
        settingsCol.addView(fresh, idx, matchWrap(0, 0, 0, 0));
        tabPanels.set(TAB_LOCK, fresh);
    }

    // ---------- Secciones de Ajustes (Inicio · Bloqueo · General) ----------

    private View buildTabBar() {
        LinearLayout bar = new LinearLayout(this);
        bar.setOrientation(LinearLayout.HORIZONTAL);
        bar.setPadding(dp(4), dp(4), dp(4), dp(4));
        bar.setBackground(roundedRect(0xFF141A33, dp(16), dp(1), COL_BORDER));

        int[] nameRes = { R.string.tab_home, R.string.tab_lock, R.string.settings_tab_general };
        for (int i = 0; i < nameRes.length; i++) {
            final int idx = i;
            TextView tb = new TextView(this);
            tb.setText(nameRes[i]);
            tb.setTextSize(13f);
            tb.setSingleLine(true);
            tb.setGravity(Gravity.CENTER);
            tb.setPadding(dp(2), dp(10), dp(2), dp(10));
            tb.setClickable(true);
            tb.setOnClickListener(new View.OnClickListener() {
                @Override
                public void onClick(View v) {
                    selectTab(idx);
                }
            });
            tabButtons.add(tb);
            bar.addView(tb, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        }
        return bar;
    }

    private void selectTab(int idx) {
        currentTab = idx;
        for (int i = 0; i < tabButtons.size(); i++) {
            TextView tb = tabButtons.get(i);
            boolean active = (i == idx);
            tb.setTextColor(active ? COL_TEXT : COL_MUTED);
            tb.setTypeface(active ? Typeface.DEFAULT_BOLD : Typeface.DEFAULT);
            tb.setBackground(active ? roundedRect(0xFF283564, dp(12), dp(1), 0xFF425799) : null);
        }
        for (int i = 0; i < tabPanels.size(); i++) {
            tabPanels.get(i).setVisibility(i == idx ? View.VISIBLE : View.GONE);
        }
        currentSettingsTab = idx;
        if (previewInDetail) return;   // el detalle tiene la vista previa; se restaura al cerrarlo
        clearPreviewOverride();
        previewLockMode = (idx == TAB_LOCK);
        updatePreviewLabels();
        pushPreviewConfig();
    }

    // ---------- Pestaña 1: Pantalla principal ----------

    private View buildHomeTab() {
        LinearLayout col = new LinearLayout(this);
        col.setOrientation(LinearLayout.VERTICAL);

        // Card 1: Tu fondo actual (para cambiarlo se usa Explorar).
        col.addView(buildCurrentWallpaperCard(), matchWrap(0, 0, 0, dp(14)));

        // Card 1.5: Encuadre vertical (recorte rectangular del 16:9).
        LinearLayout cropCard = makeCard();
        addCardTitle(cropCard, getString(R.string.card_crop_home_title), getString(R.string.card_crop_home_sub));
        homeCropPicker = new CropPicker(
            prefs.getString(Prefs.KEY_CROP_MODE, "auto"),
            prefs.getFloat(Prefs.KEY_CROP_POS, 0.5f),
            new OnCropChange() {
                @Override
                public void onChange(String mode, float pos, boolean commit) {
                    if (commit) {
                        prefs.edit()
                            .putString(Prefs.KEY_CROP_MODE, mode)
                            .putFloat(Prefs.KEY_CROP_POS, pos)
                            .apply();
                    }
                    if (!previewLockMode) {
                        evalPreviewJs(String.format(Locale.US,
                            "window.setCropPreview && setCropPreview('%s',%.4f)", mode, pos));
                    }
                }
            });
        cropCard.addView(homeCropPicker.view);
        cropCard.addView(makeDivider(), matchWrap(0, dp(14), 0, dp(4)));
        addBoolPrefRow(cropCard, getString(R.string.scroll_title), getString(R.string.scroll_sub), Prefs.KEY_SCROLL, true);
        col.addView(cropCard, matchWrap(0, 0, 0, dp(14)));

        // Card 2: Rotación y movimiento.
        LinearLayout rotCard = makeCard();
        addCardTitle(rotCard, getString(R.string.card_motion_title), getString(R.string.card_motion_sub));

        addSubLabel(rotCard, getString(R.string.label_rotate_scene));
        homeRotateChips = new ChipGroup(resolveStrings(ROTATE_LABEL_RES),
            indexOf(ROTATE_IDS, prefs.getString(Prefs.KEY_ROTATE, "off")), 3,
            new OnIndexPick() {
                @Override
                public void pick(int i) {
                    prefs.edit().putString(Prefs.KEY_ROTATE, ROTATE_IDS[i]).apply();
                    clearPreviewOverride();
                    updateHomeGalleryHint();
                    updateCurrentCard();
                    updateFavRotateCard();
                    pushPreviewConfig();
                }
            });
        rotCard.addView(homeRotateChips.view, matchWrap(0, dp(6), 0, dp(12)));

        addSubLabel(rotCard, getString(R.string.label_rotate_source));
        homeSourceChips = new ChipGroup(
            new String[] { getString(R.string.rot_source_collection), getString(R.string.rot_source_favorites) },
            Prefs.SOURCE_FAVORITES.equals(prefs.getString(Prefs.KEY_ROTATE_SOURCE, Prefs.SOURCE_COLLECTION)) ? 1 : 0, 2,
            new OnIndexPick() {
                @Override
                public void pick(int i) {
                    setRotateSource(false, i == 1);
                }
            });
        rotCard.addView(homeSourceChips.view, matchWrap(0, dp(6), 0, dp(12)));

        rotCard.addView(makeDivider(), matchWrap(0, 0, 0, dp(10)));
        addSwitchRow(rotCard, getString(R.string.switch_static_home_title),
            getString(R.string.switch_static_home_sub),
            prefs.getBoolean(Prefs.KEY_STATIC_MODE, false),
            new OnBoolChange() {
                @Override
                public void onChange(boolean v) {
                    prefs.edit().putBoolean(Prefs.KEY_STATIC_MODE, v).apply();
                    updatePreviewLabels();
                    pushPreviewConfig();
                }
            });
        col.addView(rotCard, matchWrap(0, 0, 0, dp(14)));

        // Card 3: Semilla / variación del paisaje.
        LinearLayout seedCard = makeCard();
        addCardTitle(seedCard, getString(R.string.card_seed_title), getString(R.string.card_seed_sub));

        LinearLayout seedRow = new LinearLayout(this);
        seedRow.setOrientation(LinearLayout.HORIZONTAL);
        seedRow.setGravity(Gravity.CENTER_VERTICAL);

        final EditText cityEdit = makeInput("0");
        cityEdit.setInputType(InputType.TYPE_CLASS_NUMBER);
        cityEdit.setText(String.valueOf(prefs.getInt(Prefs.KEY_CITY, 0)));
        cityEdit.addTextChangedListener(new SimpleWatcher() {
            @Override
            public void afterTextChanged(Editable s) {
                int v = 0;
                try { v = Math.max(0, Math.min(99999, Integer.parseInt(s.toString().trim()))); } catch (Exception ignored) {}
                prefs.edit().putInt(Prefs.KEY_CITY, v).apply();
                pushPreviewConfig();
            }
        });
        seedRow.addView(cityEdit, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

        TextView rndBtn = makeSmallButton(getString(R.string.btn_random), true);
        rndBtn.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                cityEdit.setText(String.valueOf(1 + new Random().nextInt(99999)));
            }
        });
        LinearLayout.LayoutParams rp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        rp.setMargins(dp(8), 0, 0, 0);
        seedRow.addView(rndBtn, rp);

        TextView origBtn = makeSmallButton(getString(R.string.btn_original), false);
        origBtn.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                cityEdit.setText("0");
            }
        });
        LinearLayout.LayoutParams op = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        op.setMargins(dp(8), 0, 0, 0);
        seedRow.addView(origBtn, op);

        seedCard.addView(seedRow);
        col.addView(seedCard, matchWrap(0, 0, 0, dp(4)));

        updateHomeGalleryHint();
        return col;
    }

    private void updateHomeGalleryHint() {
        if (homeRotateHint == null || homeGallery == null) return;
        boolean rotating = !"off".equals(prefs.getString(Prefs.KEY_ROTATE, "off"));
        homeRotateHint.setVisibility(rotating ? View.VISIBLE : View.GONE);
        homeGallery.setDimmed(rotating);
    }

    // ---------- Pestaña 2: Pantalla de bloqueo ----------

    private View buildLockTab() {
        LinearLayout col = new LinearLayout(this);
        col.setOrientation(LinearLayout.VERTICAL);

        final boolean initialCustom = prefs.getBoolean(Prefs.KEY_LOCK_CUSTOM, false);

        // Aviso: Yoli no se ve en la pantalla de bloqueo (otro fondo ahí o teléfono que no lo permite).
        lockStatusCard = new LinearLayout(this);
        lockStatusCard.setOrientation(LinearLayout.VERTICAL);
        lockStatusCard.setPadding(dp(16), dp(14), dp(16), dp(14));
        lockStatusCard.setBackground(roundedRect(0xFF2A2A1C, dp(18), dp(1), COL_GOLD));
        lockStatusText = new TextView(this);
        lockStatusText.setTextColor(COL_GOLD);
        lockStatusText.setTextSize(13);
        lockStatusCard.addView(lockStatusText, matchWrap(0, 0, 0, dp(10)));
        TextView lockFixBtn = makeSmallButton(getString(R.string.lock_status_fix), true);
        lockFixBtn.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { showLockHelpDialog(); }
        });
        LinearLayout.LayoutParams fixLp = new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lockStatusCard.addView(lockFixBtn, fixLp);
        col.addView(lockStatusCard, matchWrap(0, 0, 0, dp(14)));
        refreshWallpaperStatus();

        LinearLayout masterCard = makeCard();
        addSwitchRow(masterCard, getString(R.string.switch_lock_custom_title),
            getString(R.string.switch_lock_custom_sub),
            initialCustom,
            new OnBoolChange() {
                @Override
                public void onChange(boolean checked) {
                    prefs.edit().putBoolean(Prefs.KEY_LOCK_CUSTOM, checked).apply();
                    lockCustomArea.setVisibility(checked ? View.VISIBLE : View.GONE);
                    updatePreviewLabels();
                    pushPreviewConfig();
                }
            });
        col.addView(masterCard, matchWrap(0, 0, 0, dp(14)));

        lockCustomArea = new LinearLayout(this);
        lockCustomArea.setOrientation(LinearLayout.VERTICAL);
        lockCustomArea.setVisibility(initialCustom ? View.VISIBLE : View.GONE);

        LinearLayout rotCard = makeCard();
        addCardTitle(rotCard, getString(R.string.card_lock_behavior_title), getString(R.string.card_lock_behavior_sub));

        addSubLabel(rotCard, getString(R.string.label_rotate_scene));
        lockRotateChips = new ChipGroup(resolveStrings(LOCK_ROTATE_LABEL_RES),
            indexOf(LOCK_ROTATE_IDS, prefs.getString(Prefs.KEY_LOCK_ROTATE, "off")), 3,
            new OnIndexPick() {
                @Override
                public void pick(int i) {
                    prefs.edit().putString(Prefs.KEY_LOCK_ROTATE, LOCK_ROTATE_IDS[i]).apply();
                    clearPreviewOverride();
                    updateLockGalleryHint();
                    pushPreviewConfig();
                }
            });
        rotCard.addView(lockRotateChips.view, matchWrap(0, dp(6), 0, dp(8)));

        addSubLabel(rotCard, getString(R.string.label_rotate_source));
        lockSourceChips = new ChipGroup(
            new String[] { getString(R.string.rot_source_collection), getString(R.string.rot_source_favorites) },
            Prefs.SOURCE_FAVORITES.equals(prefs.getString(Prefs.KEY_LOCK_ROTATE_SOURCE, Prefs.SOURCE_COLLECTION)) ? 1 : 0, 2,
            new OnIndexPick() {
                @Override
                public void pick(int i) {
                    setRotateSource(true, i == 1);
                }
            });
        rotCard.addView(lockSourceChips.view, matchWrap(0, dp(6), 0, dp(8)));

        lockRotateHint = new TextView(this);
        lockRotateHint.setTextColor(COL_GOLD);
        lockRotateHint.setTextSize(12);
        lockRotateHint.setPadding(0, 0, 0, dp(10));
        rotCard.addView(lockRotateHint);

        rotCard.addView(makeDivider(), matchWrap(0, 0, 0, dp(10)));
        addSwitchRow(rotCard, getString(R.string.switch_lock_static_title),
            getString(R.string.switch_lock_static_sub),
            prefs.getBoolean(Prefs.KEY_LOCK_STATIC, true),
            new OnBoolChange() {
                @Override
                public void onChange(boolean v) {
                    prefs.edit().putBoolean(Prefs.KEY_LOCK_STATIC, v).apply();
                    updatePreviewLabels();
                    pushPreviewConfig();
                }
            });
        lockCustomArea.addView(rotCard, matchWrap(0, 0, 0, dp(14)));

        LinearLayout sceneCard = makeCard();
        lockCollectionBar = new CollectionBar(browsingLockColId, new OnCollectionPick() {
            @Override
            public void pick(CatalogModels.CollectionInfo picked) {
                browsingLockColId = picked.id;
                refreshAllCatalogUi();
            }
        });
        sceneCard.addView(lockCollectionBar.view, matchWrap(0, 0, 0, dp(10)));

        addCardTitle(sceneCard, getString(R.string.card_lock_scene_title), getString(R.string.card_lock_scene_sub));
        lockGallery = new SceneGallery(new OnScenePick() {
            @Override
            public void pick(CatalogModels.CollectionInfo c, CatalogModels.SceneInfo s) {
                handleSceneClick(c, s, true);
            }
        });
        sceneCard.addView(lockGallery.view);
        lockCustomArea.addView(sceneCard, matchWrap(0, 0, 0, dp(14)));

        LinearLayout lockCropCard = makeCard();
        addCardTitle(lockCropCard, getString(R.string.card_crop_lock_title), getString(R.string.card_crop_lock_sub));
        lockCropPicker = new CropPicker(
            prefs.getString(Prefs.KEY_LOCK_CROP_MODE, "auto"),
            prefs.getFloat(Prefs.KEY_LOCK_CROP_POS, 0.5f),
            new OnCropChange() {
                @Override
                public void onChange(String mode, float pos, boolean commit) {
                    if (commit) {
                        prefs.edit()
                            .putString(Prefs.KEY_LOCK_CROP_MODE, mode)
                            .putFloat(Prefs.KEY_LOCK_CROP_POS, pos)
                            .apply();
                    }
                    if (previewLockMode) {
                        evalPreviewJs(String.format(Locale.US,
                            "window.setCropPreview && setCropPreview('%s',%.4f)", mode, pos));
                    }
                }
            });
        lockCropCard.addView(lockCropPicker.view);
        lockCustomArea.addView(lockCropCard, matchWrap(0, 0, 0, dp(4)));

        col.addView(lockCustomArea, matchWrap(0, 0, 0, 0));
        updateLockGalleryHint();
        return col;
    }

    private void updateLockGalleryHint() {
        if (lockRotateHint == null || lockGallery == null) return;
        String lr = prefs.getString(Prefs.KEY_LOCK_ROTATE, "off");
        boolean rotating = !"off".equals(lr);
        if ("unlock".equals(lr)) {
            lockRotateHint.setText(R.string.lock_hint_unlock);
            lockRotateHint.setVisibility(View.VISIBLE);
        } else if (rotating) {
            lockRotateHint.setText(R.string.lock_hint_timed);
            lockRotateHint.setVisibility(View.VISIBLE);
        } else {
            lockRotateHint.setVisibility(View.GONE);
        }
        lockGallery.setDimmed(rotating);
    }

    // ---------- Manejo de selección, descarga y desbloqueo de escenarios ----------

    private void handleSceneClick(final CatalogModels.CollectionInfo col, final CatalogModels.SceneInfo scene, final boolean forLock) {
        if (col == null || scene == null) return;

        // 1. Si es colección CDN aún no descargada, ofrecemos descargarla primero.
        if (!col.bundled && !PackManager.isInstalled(this, col)) {
            if (PackManager.isDownloading(col.id)) {
                Toast.makeText(this, getString(R.string.store_btn_downloading, 50), Toast.LENGTH_SHORT).show();
                return;
            }
            new AlertDialog.Builder(this)
                .setTitle(getString(R.string.download_needed_title, col.getTitle(this)))
                .setMessage(getString(R.string.download_needed_msg, PackManager.formatBytes(col.packSizeBytes)))
                .setPositiveButton(R.string.store_btn_download_simple, new DialogInterface.OnClickListener() {
                    @Override
                    public void onClick(DialogInterface dialog, int which) {
                        onRequestDownloadCollection(col);
                    }
                })
                .setNegativeButton(R.string.btn_cancel, null)
                .show();
            return;
        }

        // 2. Si está desbloqueado, lo guardamos como fondo activo (Inicio o Bloqueo).
        if (EntitlementManager.isSceneUnlocked(this, col, scene, catalog)) {
            applyUnlockedScene(col, scene, forLock);
            return;
        }

        // 3. Si está bloqueado: mostramos vista previa en vivo + diálogo de desbloqueo (3 opciones).
        previewOverrideColId = col.id;
        previewOverrideSceneId = scene.id;
        updatePreviewLabels();
        pushPreviewConfig();
        showUnlockDialog(col, scene, forLock);
    }

    private void applyUnlockedScene(CatalogModels.CollectionInfo col, CatalogModels.SceneInfo scene, boolean forLock) {
        clearPreviewOverride();
        if (forLock) {
            prefs.edit()
                .putString(Prefs.KEY_LOCK_COLLECTION, col.id)
                .putString(Prefs.KEY_LOCK_SCENE, scene.id)
                .putString(Prefs.KEY_LOCK_ROTATE, "off")
                .apply();
            if (lockRotateChips != null) lockRotateChips.setSelected(0);
        } else {
            prefs.edit()
                .putString(Prefs.KEY_COLLECTION, col.id)
                .putString(Prefs.KEY_SCENE, scene.id)
                .putString(Prefs.KEY_ROTATE, "off")
                .apply();
            if (homeRotateChips != null) homeRotateChips.setSelected(0);
        }
        refreshAllCatalogUi();
        pushPreviewConfig();
        SupportActions.onWallpaperApplied(this);
    }

    private void showUnlockDialog(final CatalogModels.CollectionInfo col, final CatalogModels.SceneInfo scene, final boolean forLock) {
        final List<String> labels = new ArrayList<String>();
        final List<Runnable> actions = new ArrayList<Runnable>();

        // Opción 1: Anuncio recompensado (24 h gratis).
        if (col.rewardHours > 0 && adsManager != null) {
            labels.add(getString(R.string.unlock_opt_reward, col.rewardHours));
            actions.add(new Runnable() {
                @Override
                public void run() {
                    adsManager.showRewardedAd(new AdsManager.RewardCallback() {
                        @Override
                        public void onRewardEarned() {
                            EntitlementManager.grantRewardUnlock(SettingsActivity.this, col.id, scene.id, col.rewardHours);
                            CoinManager.add(SettingsActivity.this, CoinManager.COINS_PER_AD);
                            Toast.makeText(SettingsActivity.this,
                                getString(R.string.reward_unlocked_toast, scene.getTitle(SettingsActivity.this), col.rewardHours)
                                    + "\n" + getString(R.string.coins_earned_toast, CoinManager.COINS_PER_AD, CoinManager.getBalance(SettingsActivity.this)),
                                Toast.LENGTH_LONG).show();
                            applyUnlockedScene(col, scene, forLock);
                        }

                        @Override
                        public void onRewardUnavailable(String message) {
                            Toast.makeText(SettingsActivity.this, message, Toast.LENGTH_LONG).show();
                        }
                    });
                }
            });
        }

        // Opción 1b: Canjear monedas (para siempre), solo si alcanzan.
        if (CoinManager.canAffordScene(this)) {
            labels.add(getString(R.string.coins_unlock_btn, CoinManager.SCENE_COST, CoinManager.getBalance(this)));
            actions.add(new Runnable() {
                @Override
                public void run() {
                    if (CoinManager.unlockScene(SettingsActivity.this, col.id, scene.id)) {
                        Toast.makeText(SettingsActivity.this, getString(R.string.coins_unlocked_toast,
                            scene.getTitle(SettingsActivity.this), CoinManager.getBalance(SettingsActivity.this)),
                            Toast.LENGTH_LONG).show();
                        applyUnlockedScene(col, scene, forLock);
                    }
                }
            });
        }

        // Opción 2: Comprar paquete individual de la colección.
        if (col.sku != null && !col.sku.isEmpty()) {
            String p = billingManager != null ? billingManager.getFormattedPrice(col.sku) : null;
            labels.add(p != null
                ? getString(R.string.unlock_opt_pack_price, col.getTitle(this), p)
                : getString(R.string.unlock_opt_pack, col.getTitle(this)));
            actions.add(new Runnable() {
                @Override
                public void run() {
                    onRequestBuySku(col.sku);
                }
            });
        }

        // Opción 3: Pase Yoli Pro (Todo incluido).
        String proPrice = billingManager != null ? billingManager.getFormattedPrice(catalog.proLifetimeSku) : null;
        labels.add(proPrice != null
            ? getString(R.string.unlock_opt_pro_price, proPrice)
            : getString(R.string.unlock_opt_pro));
        actions.add(new Runnable() {
            @Override
            public void run() {
                openProPlans();
            }
        });

        new AlertDialog.Builder(this)
            .setTitle(getString(R.string.unlock_dialog_title, scene.getTitle(this)))
            .setItems(labels.toArray(new String[0]), new DialogInterface.OnClickListener() {
                @Override
                public void onClick(DialogInterface dialog, int which) {
                    if (which >= 0 && which < actions.size()) {
                        actions.get(which).run();
                    }
                }
            })
            .setNegativeButton(R.string.unlock_opt_cancel, null)
            .show();
    }

    // ---------- Pestaña 4: Clima, ajustes de escena, rendimiento y privacidad ----------

    private View buildExtraTab() {
        LinearLayout col = new LinearLayout(this);
        col.setOrientation(LinearLayout.VERTICAL);

        // Card 0: Cuenta de Yoli (respaldo de monedas, escenas y favoritos).
        LinearLayout accountCard = makeCard();
        addCardTitle(accountCard, getString(R.string.account_title), null);
        accountBody = new LinearLayout(this);
        accountBody.setOrientation(LinearLayout.VERTICAL);
        accountCard.addView(accountBody, matchWrap(0, dp(4), 0, 0));
        refreshAccountCard();
        col.addView(accountCard, matchWrap(0, 0, 0, dp(14)));

        // Card 1: Clima real.
        LinearLayout weatherCard = makeCard();
        addCardTitle(weatherCard, getString(R.string.card_weather_title), getString(R.string.card_weather_sub));

        final boolean initialReal = prefs.getBoolean(Prefs.KEY_REAL_WEATHER, false);
        addSwitchRow(weatherCard, getString(R.string.switch_real_weather_title),
            getString(R.string.switch_real_weather_sub),
            initialReal,
            new OnBoolChange() {
                @Override
                public void onChange(boolean checked) {
                    prefs.edit().putBoolean(Prefs.KEY_REAL_WEATHER, checked).apply();
                    locInput.setEnabled(checked);
                    locInput.setAlpha(checked ? 1f : 0.45f);
                    testBtn.setEnabled(checked);
                    testBtn.setAlpha(checked ? 1f : 0.45f);
                    if (checked && Prefs.getLocation(SettingsActivity.this).isEmpty()) {
                        maybeAskLocationPermission();
                    }
                    pushPreviewConfig();
                    if (!checked) evalPreviewJs("window.clearNativeWeather && clearNativeWeather()");
                }
            });

        addSubLabel(weatherCard, getString(R.string.label_location));
        LinearLayout locRow = new LinearLayout(this);
        locRow.setOrientation(LinearLayout.HORIZONTAL);
        locRow.setGravity(Gravity.CENTER_VERTICAL);

        locInput = makeInput(getString(R.string.hint_location));
        locInput.setSingleLine(true);
        locInput.setText(prefs.getString(Prefs.KEY_LOCATION, ""));
        locInput.setEnabled(initialReal);
        locInput.setAlpha(initialReal ? 1f : 0.45f);
        locInput.addTextChangedListener(new SimpleWatcher() {
            @Override
            public void afterTextChanged(Editable s) {
                prefs.edit().putString(Prefs.KEY_LOCATION, s.toString().trim()).apply();
            }
        });
        locRow.addView(locInput, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

        testBtn = makeSmallButton(getString(R.string.btn_test), true);
        testBtn.setEnabled(initialReal);
        testBtn.setAlpha(initialReal ? 1f : 0.45f);
        testBtn.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                if (locInput.getText().toString().trim().isEmpty()
                    && checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) != PackageManager.PERMISSION_GRANTED) {
                    // Si ya lo negó para siempre, Android responde "negado" sin diálogo y se usa la IP.
                    maybeAskLocationPermission();   // la respuesta vuelve a lanzar la prueba
                    return;
                }
                runWeatherTest();
            }
        });
        LinearLayout.LayoutParams tp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        tp.setMargins(dp(8), 0, 0, 0);
        locRow.addView(testBtn, tp);
        weatherCard.addView(locRow, matchWrap(0, dp(6), 0, dp(8)));

        weatherStatus = new TextView(this);
        weatherStatus.setTextColor(COL_GOLD);
        weatherStatus.setTextSize(13);
        weatherStatus.setPadding(dp(12), dp(8), dp(12), dp(8));
        weatherStatus.setBackground(roundedRect(COL_CARD_ALT, dp(12), dp(1), COL_BORDER));
        weatherStatus.setVisibility(View.GONE);
        weatherCard.addView(weatherStatus, matchWrap(0, dp(2), 0, 0));

        col.addView(weatherCard, matchWrap(0, 0, 0, dp(14)));

        // Card 2: Detalles de la escena.
        LinearLayout showCard = makeCard();
        addCardTitle(showCard, getString(R.string.card_details_title), getString(R.string.card_details_sub));
        addBoolPrefRow(showCard, getString(R.string.pref_flyers_title), getString(R.string.pref_flyers_sub), Prefs.KEY_FLYERS, true);
        addBoolPrefRow(showCard, getString(R.string.pref_jets_title), getString(R.string.pref_jets_sub), Prefs.KEY_JETS, true);
        addBoolPrefRow(showCard, getString(R.string.pref_oddities_title), getString(R.string.pref_oddities_sub), Prefs.KEY_ODDITIES, true);
        addBoolPrefRow(showCard, getString(R.string.pref_seasons_title), getString(R.string.pref_seasons_sub), Prefs.KEY_SEASONS, true);
        addBoolPrefRow(showCard, getString(R.string.pref_clock12_title), getString(R.string.pref_clock12_sub), Prefs.KEY_CLOCK12, false);
        addBoolPrefRow(showCard, getString(R.string.pref_noflash_title), getString(R.string.pref_noflash_sub), Prefs.KEY_NO_FLASH, false);
        col.addView(showCard, matchWrap(0, 0, 0, dp(14)));

        // Card 3: Rendimiento e interacción.
        LinearLayout perfCard = makeCard();
        addCardTitle(perfCard, getString(R.string.card_perf_title), getString(R.string.card_perf_sub));

        addSubLabel(perfCard, getString(R.string.label_lines));
        ChipGroup lineChips = new ChipGroup(resolveStrings(LINE_LABEL_RES),
            indexOfInt(LINE_VALS, prefs.getInt(Prefs.KEY_LINES, 270)), 2,
            new OnIndexPick() {
                @Override
                public void pick(int i) {
                    prefs.edit().putInt(Prefs.KEY_LINES, LINE_VALS[i]).apply();
                    pushPreviewConfig();
                }
            });
        perfCard.addView(lineChips.view, matchWrap(0, dp(6), 0, dp(14)));

        addSubLabel(perfCard, getString(R.string.label_fps));
        ChipGroup fpsChips = new ChipGroup(resolveStrings(FPS_LABEL_RES),
            indexOfInt(FPS_VALS, prefs.getInt(Prefs.KEY_FPS, 12)), 3,
            new OnIndexPick() {
                @Override
                public void pick(int i) {
                    prefs.edit().putInt(Prefs.KEY_FPS, FPS_VALS[i]).apply();
                    pushPreviewConfig();
                }
            });
        perfCard.addView(fpsChips.view, matchWrap(0, dp(6), 0, dp(14)));

        perfCard.addView(makeDivider(), matchWrap(0, 0, 0, dp(10)));
        addBoolPrefRow(perfCard, getString(R.string.pref_touch_title), getString(R.string.pref_touch_sub), Prefs.KEY_TOUCH, true);
        col.addView(perfCard, matchWrap(0, 0, 0, dp(14)));

        // Card 4: Acerca de y privacidad.
        LinearLayout aboutCard = makeCard();
        addCardTitle(aboutCard, getString(R.string.card_about_title),
            getString(R.string.about_version, BuildConfig.VERSION_NAME));

        LinearLayout linksRow = new LinearLayout(this);
        linksRow.setOrientation(LinearLayout.HORIZONTAL);

        TextView privacyLink = makeSmallButton(getString(R.string.btn_privacy_policy), false);
        privacyLink.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(BuildConfig.PRIVACY_POLICY_URL)));
                } catch (Exception ignored) {
                }
            }
        });
        linksRow.addView(privacyLink, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        aboutCard.addView(linksRow);

        // Calificar en Google Play y reportar un error por correo.
        LinearLayout supportRow = new LinearLayout(this);
        supportRow.setOrientation(LinearLayout.HORIZONTAL);
        TextView rateBtn = makeSmallButton(getString(R.string.btn_rate_app), false);
        rateBtn.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { SupportActions.openStorePage(SettingsActivity.this); }
        });
        LinearLayout.LayoutParams half = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        half.setMargins(0, 0, dp(8), 0);
        supportRow.addView(rateBtn, half);
        TextView reportBtn = makeSmallButton(getString(R.string.btn_report_bug), false);
        reportBtn.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { SupportActions.sendBugReport(SettingsActivity.this); }
        });
        supportRow.addView(reportBtn, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        aboutCard.addView(supportRow, matchWrap(0, dp(8), 0, 0));

        privacyOptionsBtn = makeSmallButton(getString(R.string.btn_privacy_options), false);
        privacyOptionsBtn.setVisibility(View.GONE);
        privacyOptionsBtn.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                if (adsManager != null) adsManager.showPrivacyOptionsForm();
            }
        });
        aboutCard.addView(privacyOptionsBtn, matchWrap(0, dp(8), 0, 0));

        col.addView(aboutCard, matchWrap(0, 0, 0, dp(4)));

        return col;
    }

    // ---------- Cuenta de Yoli ----------

    private void refreshAccountCard() {
        if (accountBody == null) return;
        accountBody.removeAllViews();
        boolean signed = YoliAccount.isSignedIn(this);

        TextView info = new TextView(this);
        info.setTextColor(COL_MUTED);
        info.setTextSize(12.5f);
        if (signed) {
            String name = YoliAccount.getName(this);
            String email = YoliAccount.getEmail(this);
            info.setText(getString(R.string.account_signed_in, name.isEmpty() ? email : name + " · " + email));
            info.setTextColor(COL_TEXT);
        } else {
            info.setText(R.string.account_sub);
        }
        accountBody.addView(info, matchWrap(0, 0, 0, dp(10)));

        if (!signed) {
            final TextView signIn = makeSmallButton(getString(accountBusy
                ? R.string.account_signing_in : R.string.account_sign_in), true);
            signIn.setEnabled(!accountBusy);
            signIn.setOnClickListener(new View.OnClickListener() {
                @Override
                public void onClick(View v) {
                    startGoogleSignIn();
                }
            });
            accountBody.addView(signIn, matchWrap(0, 0, 0, 0));
            return;
        }

        TextView note = new TextView(this);
        note.setText(R.string.account_synced_note);
        note.setTextColor(COL_DIM);
        note.setTextSize(12f);
        accountBody.addView(note, matchWrap(0, 0, 0, dp(10)));

        LinearLayout row = new LinearLayout(this);
        row.setOrientation(LinearLayout.HORIZONTAL);
        TextView out = makeSmallButton(getString(R.string.account_sign_out), false);
        out.setEnabled(!accountBusy);
        out.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                confirmSignOut();
            }
        });
        LinearLayout.LayoutParams half = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        half.setMargins(0, 0, dp(8), 0);
        row.addView(out, half);
        TextView del = makeSmallButton(getString(R.string.account_delete), false);
        del.setTextColor(0xFFFF8A8A);
        del.setEnabled(!accountBusy);
        del.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                confirmDeleteAccount();
            }
        });
        row.addView(del, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        accountBody.addView(row, matchWrap(0, 0, 0, 0));
    }

    private void setAccountBusy(boolean busy) {
        accountBusy = busy;
        refreshAccountCard();
    }

    // Después de cualquier cambio de la cuenta: monedas, escenas desbloqueadas y favoritos.
    private void afterAccountChange() {
        refreshAccountCard();
        refreshCoinPill();
        refreshAllCatalogUi();
        onFavoritesChanged();
    }

    private void syncAccount(boolean force) {
        if (!YoliAccount.isSignedIn(this)) {
            refreshAccountCard();
            return;
        }
        YoliAccount.sync(this, force, new YoliAccount.Callback() {
            @Override
            public void onDone(boolean ok, @Nullable String message) {
                if (!isFinishing()) afterAccountChange();
            }
        });
    }

    private void startGoogleSignIn() {
        if (accountBusy) return;
        setAccountBusy(true);
        GoogleSignIn.start(this, new GoogleSignIn.Callback() {
            @Override
            public void onIdToken(String idToken) {
                YoliAccount.signInWithGoogle(SettingsActivity.this, idToken, new YoliAccount.Callback() {
                    @Override
                    public void onDone(boolean ok, @Nullable String message) {
                        if (isFinishing()) return;
                        accountBusy = false;
                        if (message != null) Toast.makeText(SettingsActivity.this, message, Toast.LENGTH_LONG).show();
                        // Los ajustes de la cuenta cambiaron los del teléfono: se rearma la pantalla.
                        if (YoliAccount.consumeSettingsChanged()) {
                            recreate();
                            return;
                        }
                        afterAccountChange();
                    }
                });
            }

            @Override
            public void onError(@Nullable String message) {
                if (isFinishing()) return;
                setAccountBusy(false);
                if (message != null) Toast.makeText(SettingsActivity.this, message, Toast.LENGTH_LONG).show();
            }
        });
    }

    private void confirmSignOut() {
        new AlertDialog.Builder(this)
            .setTitle(R.string.account_sign_out_title)
            .setMessage(R.string.account_sign_out_msg)
            .setPositiveButton(R.string.account_sign_out, new DialogInterface.OnClickListener() {
                @Override
                public void onClick(DialogInterface dialog, int which) {
                    setAccountBusy(true);
                    YoliAccount.signOut(SettingsActivity.this, new YoliAccount.Callback() {
                        @Override
                        public void onDone(boolean ok, @Nullable String message) {
                            if (isFinishing()) return;
                            GoogleSignIn.clear(SettingsActivity.this);
                            accountBusy = false;
                            afterAccountChange();
                        }
                    });
                }
            })
            .setNegativeButton(R.string.btn_cancel, null)
            .show();
    }

    // Google Play exige poder borrar la cuenta desde la app. Se confirma porque no se deshace.
    private void confirmDeleteAccount() {
        new AlertDialog.Builder(this)
            .setTitle(R.string.account_delete_title)
            .setMessage(getString(R.string.account_delete_msg, YoliAccount.getEmail(this)))
            .setPositiveButton(R.string.account_delete_ok, new DialogInterface.OnClickListener() {
                @Override
                public void onClick(DialogInterface dialog, int which) {
                    setAccountBusy(true);
                    YoliAccount.deleteAccount(SettingsActivity.this, new YoliAccount.Callback() {
                        @Override
                        public void onDone(boolean ok, @Nullable String message) {
                            if (isFinishing()) return;
                            accountBusy = false;
                            if (ok) {
                                GoogleSignIn.clear(SettingsActivity.this);
                                Toast.makeText(SettingsActivity.this, R.string.account_deleted_toast, Toast.LENGTH_LONG).show();
                            } else if (message != null) {
                                Toast.makeText(SettingsActivity.this, message, Toast.LENGTH_LONG).show();
                            }
                            afterAccountChange();
                        }
                    });
                }
            })
            .setNegativeButton(R.string.btn_cancel, null)
            .show();
    }

    // ---------- Vista previa & clima ----------

    private void updatePreviewLabels() {
        if (previewBadge == null || previewHint == null) return;
        if (previewOverrideColId != null && previewOverrideSceneId != null) {
            previewBadge.setText(R.string.preview_locked_banner);
            previewHint.setText(R.string.preview_hint_touch);
            return;
        }
        boolean lockCustom = prefs.getBoolean(Prefs.KEY_LOCK_CUSTOM, false);
        boolean isStatic;
        if (previewLockMode && lockCustom) {
            previewBadge.setText(R.string.preview_lock);
            isStatic = prefs.getBoolean(Prefs.KEY_LOCK_STATIC, true);
        } else if (previewLockMode) {
            previewBadge.setText(R.string.preview_lock_same);
            isStatic = prefs.getBoolean(Prefs.KEY_STATIC_MODE, false);
        } else {
            previewBadge.setText(R.string.preview_home);
            isStatic = prefs.getBoolean(Prefs.KEY_STATIC_MODE, false);
        }
        previewHint.setText(isStatic ? R.string.preview_hint_static : R.string.preview_hint_touch);
    }

    private void pushPreviewConfig() {
        evalPreviewJs("window.applyConfig && applyConfig("
            + Prefs.toJson(this, previewLockMode, previewOverrideColId, previewOverrideSceneId) + ")");
    }

    private void pushPreviewWeather(WeatherClient.Result r) {
        evalPreviewJs(String.format(Locale.US,
            "window.applyNativeWeather && applyNativeWeather(%d,%.1f,%.2f)",
            r.code, r.cloud, r.snowfall));
    }

    private void evalPreviewJs(final String js) {
        if (previewWeb == null || !previewReady) return;
        previewWeb.post(new Runnable() {
            @Override
            public void run() {
                if (previewWeb != null && previewReady) {
                    try { previewWeb.evaluateJavascript(js, null); } catch (Throwable ignored) {}
                }
            }
        });
    }

    // Abre el selector de fondos animados del sistema con Yoli ya elegido. Con 'forLock', al volver
    // se revisa si quedó en la pantalla de bloqueo (checkLockAfterPicker en onResume).
    private void openLiveWallpaperPicker(boolean forLock) {
        boolean opened = false;
        try {
            Intent intent = new Intent(WallpaperManager.ACTION_CHANGE_LIVE_WALLPAPER);
            intent.putExtra(
                WallpaperManager.EXTRA_LIVE_WALLPAPER_COMPONENT,
                new ComponentName(this, PixelCityWallpaperService.class)
            );
            startActivity(intent);
            opened = true;
        } catch (Exception e) {
            try {
                startActivity(new Intent(WallpaperManager.ACTION_LIVE_WALLPAPER_CHOOSER));
                opened = true;
            } catch (Exception e2) {
                Toast.makeText(this, R.string.toast_open_wallpaper_manual, Toast.LENGTH_LONG).show();
            }
        }
        pendingLockCheck = opened && forLock;
        if (opened && forLock) {
            Toast.makeText(this, R.string.lock_picker_hint, Toast.LENGTH_LONG).show();
        }
    }

    private void maybeAskLocationPermission() {
        if (checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[] { Manifest.permission.ACCESS_COARSE_LOCATION }, REQ_LOCATION);
        }
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode != REQ_LOCATION || grantResults.length == 0) return;
        if (grantResults[0] != PackageManager.PERMISSION_GRANTED) {
            Toast.makeText(this, R.string.toast_location_ip_fallback, Toast.LENGTH_SHORT).show();
        }
        // Con o sin permiso, consulta ya: así se guarda la ubicación que usará el fondo de pantalla.
        if (testBtn != null && prefs.getBoolean(Prefs.KEY_REAL_WEATHER, false)) runWeatherTest();
    }

    private void runWeatherTest() {
        testBtn.setEnabled(false);
        testBtn.setAlpha(0.5f);
        weatherStatus.setVisibility(View.VISIBLE);
        weatherStatus.setTextColor(COL_MUTED);
        weatherStatus.setText(R.string.weather_checking);
        final String q = locInput.getText().toString().trim();
        // En automático pide una lectura nueva (la Activity está en primer plano) y la guarda para el fondo.
        WeatherClient.fetchAsync(this, q, q.isEmpty(), new WeatherClient.Callback() {
            @Override
            public void onSuccess(WeatherClient.Result r) {
                boolean enabled = prefs.getBoolean(Prefs.KEY_REAL_WEATHER, false);
                testBtn.setEnabled(enabled);
                testBtn.setAlpha(enabled ? 1f : 0.45f);
                lastTestedWeather = r;
                String t = Double.isNaN(r.temp) ? "" : (" · " + Math.round(r.temp) + " °C");
                weatherStatus.setTextColor(COL_GOLD);
                weatherStatus.setText("📍 " + r.place + "\n" + r.description + t);
                if (q.isEmpty()) {
                    locInput.setHint(getString(R.string.hint_location_detected, r.place));
                }
                if (enabled) pushPreviewWeather(r);
            }

            @Override
            public void onError(String msg) {
                boolean enabled = prefs.getBoolean(Prefs.KEY_REAL_WEATHER, false);
                testBtn.setEnabled(enabled);
                testBtn.setAlpha(enabled ? 1f : 0.45f);
                weatherStatus.setTextColor(0xFFFF8F8F);
                weatherStatus.setText(msg);
            }
        });
    }

    // ---------- Componentes reutilizables de UI ----------

    private final class CollectionBar {
        final HorizontalScrollView view;
        private final LinearLayout row;
        private final OnCollectionPick onPick;

        CollectionBar(String initialColId, OnCollectionPick onPick) {
            this.onPick = onPick;
            view = new HorizontalScrollView(SettingsActivity.this);
            view.setHorizontalScrollBarEnabled(false);
            row = new LinearLayout(SettingsActivity.this);
            row.setOrientation(LinearLayout.HORIZONTAL);
            view.addView(row);
            rebuild(initialColId);
        }

        void rebuild(String activeColId) {
            row.removeAllViews();
            for (final CatalogModels.CollectionInfo c : catalog.collections) {
                if (c.isComingSoon()) continue;
                boolean active = c.id.equals(activeColId);
                TextView pill = new TextView(SettingsActivity.this);
                String label = c.getTitle(SettingsActivity.this);
                if (!c.bundled && !PackManager.isInstalled(SettingsActivity.this, c)) {
                    label += " ↓";
                }
                pill.setText(label);
                pill.setTextColor(active ? 0xFF0A1024 : COL_TEXT);
                pill.setTextSize(12);
                pill.setTypeface(active ? Typeface.DEFAULT_BOLD : Typeface.DEFAULT);
                pill.setPadding(dp(11), dp(6), dp(11), dp(6));
                pill.setBackground(roundedRect(
                    active ? COL_GOLD : COL_CARD_ALT, dp(99), dp(1), active ? COL_GOLD : COL_BORDER));
                pill.setClickable(true);
                pill.setOnClickListener(new View.OnClickListener() {
                    @Override public void onClick(View v) { onPick.pick(c); }
                });
                LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
                lp.setMargins(0, 0, dp(8), 0);
                row.addView(pill, lp);
            }

            // Botón directo a la pestaña Tienda para descubrir / descargar más colecciones.
            TextView more = new TextView(SettingsActivity.this);
            more.setText(R.string.btn_more_collections);
            more.setTextColor(COL_GOLD);
            more.setTextSize(12);
            more.setTypeface(Typeface.DEFAULT_BOLD);
            more.setPadding(dp(11), dp(6), dp(11), dp(6));
            more.setBackground(roundedRect(0xFF222B4E, dp(99), dp(1), COL_BORDER));
            more.setClickable(true);
            more.setOnClickListener(new View.OnClickListener() {
                @Override public void onClick(View v) { selectPage(PAGE_COLLECTIONS); }
            });
            row.addView(more);
        }
    }

    private final class SceneGallery {
        final LinearLayout view;
        private final OnScenePick onPick;

        SceneGallery(OnScenePick onPick) {
            this.onPick = onPick;
            view = new LinearLayout(SettingsActivity.this);
            view.setOrientation(LinearLayout.VERTICAL);
        }

        void bind(final CatalogModels.CollectionInfo col, String selectedSceneId) {
            view.removeAllViews();
            if (col == null || col.scenes.isEmpty()) return;

            boolean installed = PackManager.isInstalled(SettingsActivity.this, col);
            int total = col.scenes.size();
            int rows = (total + 1) / 2;

            for (int r = 0; r < rows; r++) {
                LinearLayout row = new LinearLayout(SettingsActivity.this);
                row.setOrientation(LinearLayout.HORIZONTAL);
                for (int c = 0; c < 2; c++) {
                    int idx = r * 2 + c;
                    if (idx >= total) {
                        row.addView(new View(SettingsActivity.this), new LinearLayout.LayoutParams(0, 1, 1f));
                        continue;
                    }
                    final CatalogModels.SceneInfo scene = col.scenes.get(idx);
                    boolean active = scene.id.equals(selectedSceneId);
                    boolean unlocked = EntitlementManager.isSceneUnlocked(SettingsActivity.this, col, scene, catalog);
                    long remMs = EntitlementManager.getRewardRemainingMs(SettingsActivity.this, col.id, scene.id);

                    FrameLayout card = new FrameLayout(SettingsActivity.this);
                    clipRounded(card, dp(14));
                    card.setClickable(true);

                    ImageView img = new ImageView(SettingsActivity.this);
                    img.setScaleType(ImageView.ScaleType.CENTER_CROP);
                    img.setBackgroundColor(0xFF0B1030);
                    CatalogRepository.loadSceneThumbInto(SettingsActivity.this, img, col, scene);
                    card.addView(img, new FrameLayout.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT, dp(92)));

                    View scrim = new View(SettingsActivity.this);
                    GradientDrawable gd = new GradientDrawable(
                        GradientDrawable.Orientation.TOP_BOTTOM,
                        new int[] { 0x000B1030, 0xCC0B1030 }
                    );
                    scrim.setBackground(gd);
                    card.addView(scrim, new FrameLayout.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT, dp(42), Gravity.BOTTOM));

                    TextView label = new TextView(SettingsActivity.this);
                    label.setText(scene.getTitle(SettingsActivity.this));
                    label.setTextColor(COL_TEXT);
                    label.setTextSize(13);
                    label.setTypeface(Typeface.DEFAULT_BOLD);
                    label.setPadding(dp(10), 0, dp(10), dp(7));
                    card.addView(label, new FrameLayout.LayoutParams(
                        ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.BOTTOM | Gravity.START));

                    // Insignia superior derecha según estado: activo / descarga / candado / tiempo reward.
                    if (active) {
                        TextView check = new TextView(SettingsActivity.this);
                        check.setText("✓");
                        check.setTextColor(0xFF0A1024);
                        check.setTextSize(11);
                        check.setTypeface(Typeface.DEFAULT_BOLD);
                        check.setGravity(Gravity.CENTER);
                        check.setBackground(roundedRect(COL_GOLD, dp(99), 0, 0));
                        FrameLayout.LayoutParams cp = new FrameLayout.LayoutParams(dp(22), dp(22), Gravity.TOP | Gravity.END);
                        cp.setMargins(0, dp(7), dp(7), 0);
                        card.addView(check, cp);
                    } else if (!installed) {
                        addCornerBadge(card, "↓", COL_TEXT, 0xCC1E2749);
                    } else if (!unlocked) {
                        addCornerBadge(card, "🔒", COL_GOLD, 0xCC0B1030);
                    } else if (!EntitlementManager.ownsCollection(SettingsActivity.this, col, catalog) && remMs > 0L) {
                        addCornerBadge(card, "⏱ " + EntitlementManager.formatRemainingHours(SettingsActivity.this, remMs),
                            COL_GOLD, 0xCC0B1030);
                    }

                    FrameLayout borderHost = new FrameLayout(SettingsActivity.this);
                    borderHost.setPadding(dp(2), dp(2), dp(2), dp(2));
                    borderHost.setBackground(roundedRect(active ? COL_GOLD : COL_BORDER, dp(16), 0, 0));
                    borderHost.addView(card, new FrameLayout.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));

                    card.setOnClickListener(new View.OnClickListener() {
                        @Override
                        public void onClick(View v) {
                            onPick.pick(col, scene);
                        }
                    });

                    LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
                    lp.setMargins(c == 0 ? 0 : dp(5), 0, c == 0 ? dp(5) : 0, r < rows - 1 ? dp(10) : 0);
                    row.addView(borderHost, lp);
                }
                view.addView(row, matchWrap(0, 0, 0, 0));
            }
        }

        private void addCornerBadge(FrameLayout card, String text, int fg, int bg) {
            TextView b = new TextView(SettingsActivity.this);
            b.setText(text);
            b.setTextColor(fg);
            b.setTextSize(10.5f);
            b.setTypeface(Typeface.DEFAULT_BOLD);
            b.setPadding(dp(7), dp(3), dp(7), dp(3));
            b.setBackground(roundedRect(bg, dp(99), 0, 0));
            FrameLayout.LayoutParams p = new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.TOP | Gravity.END);
            p.setMargins(0, dp(7), dp(7), 0);
            card.addView(b, p);
        }

        void setDimmed(boolean dim) {
            view.setAlpha(dim ? 0.52f : 1f);
        }
    }

    private final class ChipGroup {
        final LinearLayout view;
        private final TextView[] chips;
        private int selected;

        ChipGroup(String[] labels, int initial, int cols, final OnIndexPick onPick) {
            selected = initial;
            chips = new TextView[labels.length];
            view = new LinearLayout(SettingsActivity.this);
            view.setOrientation(LinearLayout.VERTICAL);

            int rows = (labels.length + cols - 1) / cols;
            for (int r = 0; r < rows; r++) {
                LinearLayout row = new LinearLayout(SettingsActivity.this);
                row.setOrientation(LinearLayout.HORIZONTAL);
                for (int c = 0; c < cols; c++) {
                    final int idx = r * cols + c;
                    if (idx >= labels.length) {
                        row.addView(new View(SettingsActivity.this), new LinearLayout.LayoutParams(0, 1, 1f));
                        continue;
                    }
                    TextView chip = new TextView(SettingsActivity.this);
                    chip.setText(labels[idx]);
                    chip.setTextSize(12.5f);
                    chip.setGravity(Gravity.CENTER);
                    chip.setPadding(dp(8), dp(9), dp(8), dp(9));
                    chip.setClickable(true);
                    chip.setOnClickListener(new View.OnClickListener() {
                        @Override
                        public void onClick(View v) {
                            selected = idx;
                            refresh();
                            onPick.pick(idx);
                        }
                    });
                    chips[idx] = chip;
                    LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
                    lp.setMargins(c == 0 ? 0 : dp(4), 0, c == cols - 1 ? 0 : dp(4), r < rows - 1 ? dp(8) : 0);
                    row.addView(chip, lp);
                }
                view.addView(row, matchWrap(0, 0, 0, 0));
            }
            refresh();
        }

        void setSelected(int idx) {
            selected = idx;
            refresh();
        }

        private void refresh() {
            for (int i = 0; i < chips.length; i++) {
                boolean active = (i == selected);
                chips[i].setTextColor(active ? 0xFF0A1024 : COL_TEXT);
                chips[i].setTypeface(active ? Typeface.DEFAULT_BOLD : Typeface.DEFAULT);
                chips[i].setBackground(roundedRect(
                    active ? COL_GOLD : COL_CARD_ALT, dp(12), dp(1), active ? COL_GOLD : COL_BORDER));
            }
        }
    }

    private LinearLayout makeCard() {
        LinearLayout card = new LinearLayout(this);
        card.setOrientation(LinearLayout.VERTICAL);
        card.setPadding(dp(16), dp(16), dp(16), dp(16));
        card.setBackground(roundedRect(COL_CARD, dp(18), dp(1), COL_BORDER));
        return card;
    }

    private void addCardTitle(LinearLayout card, String title, String subtitle) {
        TextView t = new TextView(this);
        t.setText(title);
        t.setTextColor(COL_TEXT);
        t.setTextSize(16);
        t.setTypeface(Typeface.DEFAULT_BOLD);
        card.addView(t);

        if (subtitle != null && !subtitle.isEmpty()) {
            TextView s = new TextView(this);
            s.setText(subtitle);
            s.setTextColor(COL_MUTED);
            s.setTextSize(12.5f);
            s.setPadding(0, dp(2), 0, dp(12));
            card.addView(s);
        }
    }

    private void addSubLabel(LinearLayout parent, String text) {
        TextView tv = new TextView(this);
        tv.setText(text);
        tv.setTextColor(COL_MUTED);
        tv.setTextSize(12.5f);
        tv.setTypeface(Typeface.DEFAULT_BOLD);
        tv.setPadding(0, dp(2), 0, dp(2));
        parent.addView(tv);
    }

    private void addSwitchRow(LinearLayout parent, String title, String subtitle, boolean checked, final OnBoolChange onChange) {
        LinearLayout row = new LinearLayout(this);
        row.setOrientation(LinearLayout.HORIZONTAL);
        row.setGravity(Gravity.CENTER_VERTICAL);
        row.setPadding(0, dp(5), 0, dp(5));

        LinearLayout texts = new LinearLayout(this);
        texts.setOrientation(LinearLayout.VERTICAL);
        texts.setPadding(0, 0, dp(12), 0);

        TextView t = new TextView(this);
        t.setText(title);
        t.setTextColor(COL_TEXT);
        t.setTextSize(14.5f);
        t.setTypeface(Typeface.DEFAULT_BOLD);
        texts.addView(t);

        if (subtitle != null && !subtitle.isEmpty()) {
            TextView s = new TextView(this);
            s.setText(subtitle);
            s.setTextColor(COL_MUTED);
            s.setTextSize(12);
            s.setPadding(0, dp(2), 0, 0);
            texts.addView(s);
        }
        row.addView(texts, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

        final Switch sw = new Switch(this);
        sw.setChecked(checked);
        sw.setThumbTintList(new ColorStateList(
            new int[][] { new int[] { android.R.attr.state_checked }, new int[] {} },
            new int[] { COL_GOLD, 0xFFB0B8D4 }
        ));
        sw.setTrackTintList(new ColorStateList(
            new int[][] { new int[] { android.R.attr.state_checked }, new int[] {} },
            new int[] { 0x885D95D6, 0xFF2D365C }
        ));
        sw.setOnCheckedChangeListener(new CompoundButton.OnCheckedChangeListener() {
            @Override
            public void onCheckedChanged(CompoundButton buttonView, boolean isChecked) {
                onChange.onChange(isChecked);
            }
        });
        row.addView(sw);

        row.setClickable(true);
        row.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                sw.setChecked(!sw.isChecked());
            }
        });
        parent.addView(row, matchWrap(0, 0, 0, dp(4)));
    }

    private void addBoolPrefRow(LinearLayout parent, String title, String subtitle, final String key, boolean def) {
        addSwitchRow(parent, title, subtitle, prefs.getBoolean(key, def), new OnBoolChange() {
            @Override
            public void onChange(boolean v) {
                prefs.edit().putBoolean(key, v).apply();
                pushPreviewConfig();
            }
        });
    }

    private EditText makeInput(String hint) {
        EditText et = new EditText(this);
        et.setHint(hint);
        et.setTextColor(COL_TEXT);
        et.setHintTextColor(COL_DIM);
        et.setTextSize(14);
        et.setPadding(dp(12), dp(10), dp(12), dp(10));
        et.setBackground(roundedRect(COL_CARD_ALT, dp(12), dp(1), COL_BORDER));
        return et;
    }

    private TextView makeSmallButton(String text, boolean accent) {
        TextView b = new TextView(this);
        b.setText(text);
        b.setTextColor(accent ? 0xFF0A1024 : COL_TEXT);
        b.setTextSize(13);
        b.setTypeface(Typeface.DEFAULT_BOLD);
        b.setGravity(Gravity.CENTER);
        b.setPadding(dp(14), dp(10), dp(14), dp(10));
        b.setBackground(roundedRect(accent ? COL_ACCENT : COL_CARD_ALT, dp(12), dp(1), accent ? COL_ACCENT : COL_BORDER));
        b.setClickable(true);
        return b;
    }

    private View makeDivider() {
        View v = new View(this);
        v.setBackgroundColor(COL_BORDER);
        v.setLayoutParams(new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(1)));
        return v;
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

    private String[] resolveStrings(int[] resIds) {
        String[] out = new String[resIds.length];
        for (int i = 0; i < resIds.length; i++) out[i] = getString(resIds[i]);
        return out;
    }

    private int dp(int v) {
        return Math.round(v * getResources().getDisplayMetrics().density);
    }

    private int indexOf(String[] arr, String val) {
        for (int i = 0; i < arr.length; i++) if (arr[i].equals(val)) return i;
        return 0;
    }

    private int indexOfInt(int[] arr, int val) {
        for (int i = 0; i < arr.length; i++) if (arr[i] == val) return i;
        return 0;
    }

    private interface OnIndexPick { void pick(int index); }
    private interface OnCollectionPick { void pick(CatalogModels.CollectionInfo col); }
    private interface OnScenePick { void pick(CatalogModels.CollectionInfo col, CatalogModels.SceneInfo scene); }
    private interface OnBoolChange { void onChange(boolean value); }
    private interface OnCropChange { void onChange(String mode, float pos, boolean commit); }

    // Modo del recorte vertical (predefinido o personalizado). El marco se arrastra en la vista
    // previa de arriba (finishCropDrag llama a setCustom); aquí solo quedan los modos y el estado.
    private final class CropPicker {
        final LinearLayout view;
        private final ChipGroup modeChips;
        private final TextView caption;
        private final OnCropChange onChange;
        private String mode;
        private float pos;

        CropPicker(String initialMode, float initialPos, final OnCropChange onChange) {
            this.onChange = onChange;
            mode = "custom".equals(initialMode) ? "custom" : "auto";
            pos = Math.max(0f, Math.min(1f, initialPos));

            view = new LinearLayout(SettingsActivity.this);
            view.setOrientation(LinearLayout.VERTICAL);

            modeChips = new ChipGroup(
                new String[] { getString(R.string.crop_mode_auto), getString(R.string.crop_mode_custom) },
                "custom".equals(mode) ? 1 : 0, 2,
                new OnIndexPick() {
                    @Override
                    public void pick(int i) {
                        mode = (i == 1) ? "custom" : "auto";
                        refreshVisual();
                        onChange.onChange(mode, pos, true);
                    }
                });
            view.addView(modeChips.view, matchWrap(0, 0, 0, dp(8)));

            caption = new TextView(SettingsActivity.this);
            caption.setTextSize(12);
            view.addView(caption);

            refreshVisual();
        }

        void setCustom(float newPos) {
            mode = "custom";
            pos = Math.max(0f, Math.min(1f, newPos));
            modeChips.setSelected(1);
            refreshVisual();
            onChange.onChange(mode, pos, true);
        }

        private void refreshVisual() {
            if ("custom".equals(mode)) {
                int pct = Math.round(pos * 100);
                String side = getString(pct < 33 ? R.string.crop_side_left : (pct > 66 ? R.string.crop_side_right : R.string.crop_side_center));
                caption.setTextColor(COL_GOLD);
                caption.setText(getString(R.string.crop_caption_custom, pct, side));
            } else {
                caption.setTextColor(COL_MUTED);
                caption.setText(R.string.crop_caption_auto);
            }
        }
    }

    private abstract static class SimpleWatcher implements TextWatcher {
        @Override public void beforeTextChanged(CharSequence s, int start, int count, int after) {}
        @Override public void onTextChanged(CharSequence s, int start, int before, int count) {}
    }

    @Keep
    private final class PreviewBridge {
        @Keep
        @JavascriptInterface
        public String getConfig() {
            return Prefs.toJson(SettingsActivity.this, previewLockMode, previewOverrideColId, previewOverrideSceneId);
        }
    }
}

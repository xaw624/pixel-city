package org.xaw.pixelcity;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.WallpaperManager;
import android.content.ComponentName;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.content.res.ColorStateList;
import android.graphics.Outline;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Bundle;
import android.util.DisplayMetrics;
import android.text.Editable;
import android.text.InputType;
import android.text.TextWatcher;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.ViewOutlineProvider;
import android.view.WindowInsets;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.CompoundButton;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.Switch;
import android.widget.TextView;
import android.widget.Toast;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Random;

public class SettingsActivity extends Activity {
    private static final int REQ_LOCATION = 101;

    // Paleta inspirada en el cielo nocturno y ventanas cálidas de Pixel City.
    private static final int COL_BG = 0xFF0D1124;
    private static final int COL_CARD = 0xFF171E3A;
    private static final int COL_CARD_ALT = 0xFF1E2749;
    private static final int COL_BORDER = 0xFF2A3561;
    private static final int COL_ACCENT = 0xFF5D95D6;
    private static final int COL_GOLD = 0xFFFFD97A;
    private static final int COL_TEXT = 0xFFF4F6FC;
    private static final int COL_MUTED = 0xFF9AA5C9;
    private static final int COL_DIM = 0xFF6E799E;

    private static final String[] SCENE_IDS = { "city", "beach", "mountain", "village", "farm", "cyber" };
    private static final String[] SCENE_NAMES = { "Ciudad", "Playa", "Montaña", "Pueblo", "Campo", "Ciberpunk" };
    private static final int[] SCENE_THUMBS = {
        R.drawable.scene_city, R.drawable.scene_beach, R.drawable.scene_mountain,
        R.drawable.scene_village, R.drawable.scene_farm, R.drawable.scene_cyber
    };

    private static final String[] ROTATE_IDS = { "off", "15min", "hour", "day", "season" };
    private static final String[] ROTATE_LABELS = { "Fijo", "15 min", "1 hora", "Diario", "Estación" };

    private static final String[] LOCK_ROTATE_IDS = { "off", "unlock", "15min", "hour", "day", "season" };
    private static final String[] LOCK_ROTATE_LABELS = { "Fijo", "Al desbloquear", "15 min", "1 hora", "Diario", "Estación" };

    private static final int[] LINE_VALS = { 216, 270, 360, 540 };
    private static final String[] LINE_LABELS = { "Baja · 216", "Normal · 270", "Alta · 360", "Muy alta · 540" };

    private static final int[] FPS_VALS = { 12, 8, 6 };
    private static final String[] FPS_LABELS = { "Normal · 12 fps", "Ahorro · 8 fps", "Mínima · 6 fps" };

    private SharedPreferences prefs;
    private WebView previewWeb;
    private boolean previewReady = false;
    private boolean previewLockMode = false;
    private TextView previewBadge;
    private TextView previewHint;

    private final List<TextView> tabButtons = new ArrayList<TextView>();
    private final List<View> tabPanels = new ArrayList<View>();
    private float phoneAspect = 0.46f;

    // Controles dinámicos para sincronizar estado visual al instante.
    private SceneGallery homeGallery;
    private SceneGallery lockGallery;
    private ChipGroup homeRotateChips;
    private ChipGroup lockRotateChips;
    private TextView homeRotateHint;
    private TextView lockRotateHint;
    private CropPicker homeCropPicker;
    private CropPicker lockCropPicker;
    private LinearLayout lockCustomArea;
    private EditText locInput;
    private TextView testBtn;
    private TextView weatherStatus;
    private WeatherClient.Result lastTestedWeather = null;

    @SuppressWarnings("deprecation")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        prefs = Prefs.get(this);
        DisplayMetrics dm = getResources().getDisplayMetrics();
        if (dm.widthPixels > 0 && dm.heightPixels > 0) {
            phoneAspect = Math.max(0.35f, Math.min(0.65f,
                Math.min(dm.widthPixels, dm.heightPixels) / (float) Math.max(dm.widthPixels, dm.heightPixels)));
        }

        getWindow().setStatusBarColor(COL_BG);
        getWindow().setNavigationBarColor(COL_BG);

        final ScrollView scroll = new ScrollView(this);
        scroll.setBackgroundColor(COL_BG);
        scroll.setFillViewport(true);
        scroll.setVerticalScrollBarEnabled(false);

        final LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        final int padH = dp(16);
        root.setPadding(padH, dp(14), padH, dp(32));
        scroll.addView(root, new ViewGroup.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));

        // Respeta barra de estado, cámara y barra de gestos en Android 10-16.
        scroll.setOnApplyWindowInsetsListener(new View.OnApplyWindowInsetsListener() {
            @Override
            public WindowInsets onApplyWindowInsets(View v, WindowInsets insets) {
                int top = insets.getSystemWindowInsetTop();
                int bot = insets.getSystemWindowInsetBottom();
                root.setPadding(padH, top + dp(12), padH, bot + dp(28));
                return insets;
            }
        });

        root.addView(buildHeader(), matchWrap(0, 0, 0, dp(14)));
        root.addView(buildLivePreviewCard(), matchWrap(0, 0, 0, dp(14)));
        root.addView(buildApplyButton(), matchWrap(0, 0, 0, dp(16)));
        root.addView(buildTabBar(), matchWrap(0, 0, 0, dp(14)));

        View homeTab = buildHomeTab();
        View lockTab = buildLockTab();
        View extraTab = buildExtraTab();
        tabPanels.add(homeTab);
        tabPanels.add(lockTab);
        tabPanels.add(extraTab);
        root.addView(homeTab, matchWrap(0, 0, 0, 0));
        root.addView(lockTab, matchWrap(0, 0, 0, 0));
        root.addView(extraTab, matchWrap(0, 0, 0, 0));

        TextView footer = new TextView(this);
        footer.setText("Pixel City · Hecho con ingenio de tlacuache · Tecnocuache");
        footer.setTextColor(COL_DIM);
        footer.setTextSize(12);
        footer.setGravity(Gravity.CENTER);
        footer.setPadding(0, dp(18), 0, dp(4));
        root.addView(footer, matchWrap(0, 0, 0, 0));

        selectTab(0);
        setContentView(scroll);
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (previewWeb != null) {
            previewWeb.onResume();
            previewWeb.resumeTimers();
            evalPreviewJs("window.setPaused && setPaused(false)");
            pushPreviewConfig();
        }
    }

    @Override
    protected void onPause() {
        super.onPause();
        if (previewWeb != null) {
            evalPreviewJs("window.setPaused && setPaused(true)");
            previewWeb.onPause();
        }
    }

    @Override
    protected void onDestroy() {
        super.onDestroy();
        if (previewWeb != null) {
            try { previewWeb.stopLoading(); previewWeb.destroy(); } catch (Throwable ignored) {}
            previewWeb = null;
        }
    }

    // ---------- Encabezado ----------

    private View buildHeader() {
        LinearLayout row = new LinearLayout(this);
        row.setOrientation(LinearLayout.HORIZONTAL);
        row.setGravity(Gravity.CENTER_VERTICAL);

        ImageView icon = new ImageView(this);
        icon.setImageResource(R.drawable.ic_launcher);
        icon.setScaleType(ImageView.ScaleType.CENTER_CROP);
        clipRounded(icon, dp(11));
        row.addView(icon, new LinearLayout.LayoutParams(dp(40), dp(40)));

        LinearLayout titles = new LinearLayout(this);
        titles.setOrientation(LinearLayout.VERTICAL);
        titles.setPadding(dp(12), 0, 0, 0);

        TextView t = new TextView(this);
        t.setText("Pixel City");
        t.setTextColor(COL_TEXT);
        t.setTextSize(20);
        t.setTypeface(Typeface.DEFAULT_BOLD);
        titles.addView(t);

        TextView sub = new TextView(this);
        sub.setText("Fondos animados en pixel art");
        sub.setTextColor(COL_MUTED);
        sub.setTextSize(12.5f);
        titles.addView(sub);

        row.addView(titles, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

        TextView ver = new TextView(this);
        ver.setText("v1.4");
        ver.setTextColor(COL_GOLD);
        ver.setTextSize(11.5f);
        ver.setTypeface(Typeface.DEFAULT_BOLD);
        ver.setPadding(dp(10), dp(4), dp(10), dp(4));
        ver.setBackground(roundedRect(0xFF222B4E, dp(99), dp(1), COL_BORDER));
        row.addView(ver);

        return row;
    }

    // ---------- Vista previa viva interactiva ----------

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface", "ClickableViewAccessibility"})
    private View buildLivePreviewCard() {
        FrameLayout frame = new FrameLayout(this);
        frame.setBackground(roundedRect(COL_CARD, dp(20), dp(1), COL_BORDER));
        clipRounded(frame, dp(20));

        previewWeb = new WebView(this);
        previewWeb.setBackgroundColor(0xFF0B1030);
        previewWeb.setVerticalScrollBarEnabled(false);
        previewWeb.setHorizontalScrollBarEnabled(false);
        WebSettings ws = previewWeb.getSettings();
        ws.setJavaScriptEnabled(true);
        ws.setDomStorageEnabled(true);
        ws.setAllowFileAccess(true);
        ws.setUseWideViewPort(false);
        ws.setLoadWithOverviewMode(false);
        previewWeb.addJavascriptInterface(new PreviewBridge(), "AndroidBridge");
        previewWeb.setWebViewClient(new WebViewClient() {
            @Override
            public void onPageFinished(WebView view, String url) {
                previewReady = true;
                pushPreviewConfig();
                if (lastTestedWeather != null && Prefs.isRealWeather(SettingsActivity.this)) {
                    pushPreviewWeather(lastTestedWeather);
                }
            }
        });
        previewWeb.setOnTouchListener(new View.OnTouchListener() {
            @Override
            public boolean onTouch(View v, MotionEvent event) {
                if (event.getAction() == MotionEvent.ACTION_DOWN && v.getWidth() > 0 && v.getHeight() > 0) {
                    float nx = Math.max(0f, Math.min(1f, event.getX() / v.getWidth()));
                    float ny = Math.max(0f, Math.min(1f, event.getY() / v.getHeight()));
                    evalPreviewJs(String.format(Locale.US, "window.onTap && onTap(%.4f,%.4f)", nx, ny));
                }
                return true;
            }
        });
        previewWeb.loadUrl(String.format(Locale.US, "file:///android_asset/index.html?previewAspect=%.3f", phoneAspect));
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

    private View buildApplyButton() {
        TextView btn = new TextView(this);
        btn.setText("Poner como fondo de pantalla");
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
                openLiveWallpaperPicker();
            }
        });
        return btn;
    }

    // ---------- Barra de pestañas ----------

    private View buildTabBar() {
        LinearLayout bar = new LinearLayout(this);
        bar.setOrientation(LinearLayout.HORIZONTAL);
        bar.setPadding(dp(4), dp(4), dp(4), dp(4));
        bar.setBackground(roundedRect(0xFF141A33, dp(16), dp(1), COL_BORDER));

        String[] names = { "Inicio", "Bloqueo", "Clima y más" };
        for (int i = 0; i < names.length; i++) {
            final int idx = i;
            TextView tb = new TextView(this);
            tb.setText(names[i]);
            tb.setTextSize(13.5f);
            tb.setGravity(Gravity.CENTER);
            tb.setPadding(dp(8), dp(10), dp(8), dp(10));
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
        previewLockMode = (idx == 1);
        updatePreviewLabels();
        pushPreviewConfig();
    }

    // ---------- Pestaña 1: Pantalla principal ----------

    private View buildHomeTab() {
        LinearLayout col = new LinearLayout(this);
        col.setOrientation(LinearLayout.VERTICAL);

        // Card 1: Galería de escenarios.
        LinearLayout sceneCard = makeCard();
        addCardTitle(sceneCard, "Escenario principal", "Toca un paisaje para verlo al instante");

        homeRotateHint = new TextView(this);
        homeRotateHint.setText("Rotación automática activa · toca un paisaje para dejarlo fijo");
        homeRotateHint.setTextColor(COL_GOLD);
        homeRotateHint.setTextSize(12);
        homeRotateHint.setPadding(0, 0, 0, dp(10));
        sceneCard.addView(homeRotateHint);

        homeGallery = new SceneGallery(prefs.getString(Prefs.KEY_SCENE, "city"), new OnStringPick() {
            @Override
            public void pick(String id) {
                prefs.edit()
                    .putString(Prefs.KEY_SCENE, id)
                    .putString(Prefs.KEY_ROTATE, "off")
                    .apply();
                homeRotateChips.setSelected(0);
                if (homeCropPicker != null) homeCropPicker.setScene(id);
                updateHomeGalleryHint();
                pushPreviewConfig();
            }
        });
        sceneCard.addView(homeGallery.view);
        col.addView(sceneCard, matchWrap(0, 0, 0, dp(14)));

        // Card 1.5: Encuadre vertical (recorte rectangular del 16:9).
        LinearLayout cropCard = makeCard();
        addCardTitle(cropCard, "Encuadre vertical (del 16:9)",
            "Usa el corte predefinido o arrastra el recuadro dorado para elegir tu zona del panorama");
        homeCropPicker = new CropPicker(
            prefs.getString(Prefs.KEY_SCENE, "city"),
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
        col.addView(cropCard, matchWrap(0, 0, 0, dp(14)));

        // Card 2: Rotación y movimiento.
        LinearLayout rotCard = makeCard();
        addCardTitle(rotCard, "Cambio y movimiento", "Por omisión la pantalla principal queda fija");

        addSubLabel(rotCard, "Cambiar de escenario");
        homeRotateChips = new ChipGroup(ROTATE_LABELS, indexOf(ROTATE_IDS, prefs.getString(Prefs.KEY_ROTATE, "off")), 3,
            new OnIndexPick() {
                @Override
                public void pick(int i) {
                    prefs.edit().putString(Prefs.KEY_ROTATE, ROTATE_IDS[i]).apply();
                    updateHomeGalleryHint();
                    pushPreviewConfig();
                }
            });
        rotCard.addView(homeRotateChips.view, matchWrap(0, dp(6), 0, dp(12)));

        rotCard.addView(makeDivider(), matchWrap(0, 0, 0, dp(10)));
        addSwitchRow(rotCard, "Modo estático",
            "Congela la animación en inicio (sigue actualizando luz y clima)",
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

        // Card 3: Semilla / Ciudad n.º
        LinearLayout seedCard = makeCard();
        addCardTitle(seedCard, "Variación del paisaje", "Cada número arma edificios y detalles distintos (0 = original)");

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

        TextView rndBtn = makeSmallButton("Aleatoria", true);
        rndBtn.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                cityEdit.setText(String.valueOf(1 + new Random().nextInt(99999)));
            }
        });
        LinearLayout.LayoutParams rp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        rp.setMargins(dp(8), 0, 0, 0);
        seedRow.addView(rndBtn, rp);

        TextView origBtn = makeSmallButton("Original", false);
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
        boolean rotating = !"off".equals(prefs.getString(Prefs.KEY_ROTATE, "off"));
        homeRotateHint.setVisibility(rotating ? View.VISIBLE : View.GONE);
        homeGallery.setDimmed(rotating);
    }

    // ---------- Pestaña 2: Pantalla de bloqueo ----------

    private View buildLockTab() {
        LinearLayout col = new LinearLayout(this);
        col.setOrientation(LinearLayout.VERTICAL);

        final boolean initialCustom = prefs.getBoolean(Prefs.KEY_LOCK_CUSTOM, false);

        // Card maestro.
        LinearLayout masterCard = makeCard();
        addSwitchRow(masterCard, "Ajuste independiente en bloqueo",
            "Permite que el bloqueo rote de paisaje o quede estático sin afectar la pantalla principal",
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

        // Card: Cuándo cambiar + estático.
        LinearLayout rotCard = makeCard();
        addCardTitle(rotCard, "Comportamiento en bloqueo", "Elige si cambia al desbloquear o por tiempo");

        addSubLabel(rotCard, "Cambiar de escenario");
        lockRotateChips = new ChipGroup(LOCK_ROTATE_LABELS,
            indexOf(LOCK_ROTATE_IDS, prefs.getString(Prefs.KEY_LOCK_ROTATE, "off")), 3,
            new OnIndexPick() {
                @Override
                public void pick(int i) {
                    prefs.edit().putString(Prefs.KEY_LOCK_ROTATE, LOCK_ROTATE_IDS[i]).apply();
                    updateLockGalleryHint();
                    pushPreviewConfig();
                }
            });
        rotCard.addView(lockRotateChips.view, matchWrap(0, dp(6), 0, dp(8)));

        lockRotateHint = new TextView(this);
        lockRotateHint.setTextColor(COL_GOLD);
        lockRotateHint.setTextSize(12);
        lockRotateHint.setPadding(0, 0, 0, dp(10));
        rotCard.addView(lockRotateHint);

        rotCard.addView(makeDivider(), matchWrap(0, 0, 0, dp(10)));
        addSwitchRow(rotCard, "Estático en bloqueo",
            "Imagen fija sin movimiento mientras está bloqueado (al desbloquear cobra vida en inicio)",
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

        // Card: Galería de bloqueo.
        LinearLayout sceneCard = makeCard();
        addCardTitle(sceneCard, "Escenario fijo de bloqueo", "Toca un paisaje para dejarlo fijo en la pantalla de bloqueo");
        lockGallery = new SceneGallery(prefs.getString(Prefs.KEY_LOCK_SCENE, "mountain"), new OnStringPick() {
            @Override
            public void pick(String id) {
                prefs.edit()
                    .putString(Prefs.KEY_LOCK_SCENE, id)
                    .putString(Prefs.KEY_LOCK_ROTATE, "off")
                    .apply();
                lockRotateChips.setSelected(0);
                if (lockCropPicker != null) lockCropPicker.setScene(id);
                updateLockGalleryHint();
                pushPreviewConfig();
            }
        });
        sceneCard.addView(lockGallery.view);
        lockCustomArea.addView(sceneCard, matchWrap(0, 0, 0, dp(14)));

        // Card: Encuadre vertical de bloqueo.
        LinearLayout lockCropCard = makeCard();
        addCardTitle(lockCropCard, "Encuadre vertical en bloqueo",
            "Predefinido centra el punto clave; personalizado fija el recorte que elijas");
        lockCropPicker = new CropPicker(
            prefs.getString(Prefs.KEY_LOCK_SCENE, "mountain"),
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
        String lr = prefs.getString(Prefs.KEY_LOCK_ROTATE, "off");
        boolean rotating = !"off".equals(lr);
        if ("unlock".equals(lr)) {
            lockRotateHint.setText("Rotará al siguiente paisaje cada vez que apagues y enciendas la pantalla.");
            lockRotateHint.setVisibility(View.VISIBLE);
        } else if (rotating) {
            lockRotateHint.setText("Rotará automáticamente entre los 6 paisajes según el intervalo elegido.");
            lockRotateHint.setVisibility(View.VISIBLE);
        } else {
            lockRotateHint.setVisibility(View.GONE);
        }
        lockGallery.setDimmed(rotating);
    }

    // ---------- Pestaña 3: Clima y más ----------

    private View buildExtraTab() {
        LinearLayout col = new LinearLayout(this);
        col.setOrientation(LinearLayout.VERTICAL);

        // Card 1: Clima real.
        LinearLayout weatherCard = makeCard();
        addCardTitle(weatherCard, "Clima real", "Adapta cielo, nubes, lluvia, nieve y neblina a tu zona");

        final boolean initialReal = prefs.getBoolean(Prefs.KEY_REAL_WEATHER, false);
        addSwitchRow(weatherCard, "Usar clima real de tu ubicación",
            "Consulta Open-Meteo cada 15 min (sin clave API; desactivado no usa internet)",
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

        addSubLabel(weatherCard, "Ubicación (vacío = automática, o ciudad / lat, lon)");
        LinearLayout locRow = new LinearLayout(this);
        locRow.setOrientation(LinearLayout.HORIZONTAL);
        locRow.setGravity(Gravity.CENTER_VERTICAL);

        locInput = makeInput("Automática (ej. Madrid)");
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

        testBtn = makeSmallButton("Probar", true);
        testBtn.setEnabled(initialReal);
        testBtn.setAlpha(initialReal ? 1f : 0.45f);
        testBtn.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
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
        addCardTitle(showCard, "Qué se muestra", "Personaliza los elementos vivos del paisaje");
        addBoolPrefRow(showCard, "Relojes voladores", "Dirigible, avionetas, globo y drones con la hora", Prefs.KEY_FLYERS, true);
        addBoolPrefRow(showCard, "Jets a la hora en punto", "Formación aérea al cambiar cada hora", Prefs.KEY_JETS, true);
        addBoolPrefRow(showCard, "Curiosidades", "Ovni, aurora boreal, gato, monstruo del lago…", Prefs.KEY_ODDITIES, true);
        addBoolPrefRow(showCard, "Adornos de temporada", "Calabazas y papel picado en Halloween / Día de Muertos", Prefs.KEY_SEASONS, true);
        addBoolPrefRow(showCard, "Reloj de 12 horas", "Formato sin cero inicial en relojes voladores", Prefs.KEY_CLOCK12, false);
        addBoolPrefRow(showCard, "Sin destellos", "Quita relámpagos, flash de fotos y luces intermitentes", Prefs.KEY_NO_FLASH, false);
        col.addView(showCard, matchWrap(0, 0, 0, dp(14)));

        // Card 3: Rendimiento e interacción.
        LinearLayout perfCard = makeCard();
        addCardTitle(perfCard, "Definición y rendimiento", "Ajusta el tamaño del pixel art y el consumo de batería");

        addSubLabel(perfCard, "Definición (líneas de pixel art)");
        ChipGroup lineChips = new ChipGroup(LINE_LABELS, indexOfInt(LINE_VALS, prefs.getInt(Prefs.KEY_LINES, 270)), 2,
            new OnIndexPick() {
                @Override
                public void pick(int i) {
                    prefs.edit().putInt(Prefs.KEY_LINES, LINE_VALS[i]).apply();
                    pushPreviewConfig();
                }
            });
        perfCard.addView(lineChips.view, matchWrap(0, dp(6), 0, dp(14)));

        addSubLabel(perfCard, "Fluidez de la animación");
        ChipGroup fpsChips = new ChipGroup(FPS_LABELS, indexOfInt(FPS_VALS, prefs.getInt(Prefs.KEY_FPS, 12)), 3,
            new OnIndexPick() {
                @Override
                public void pick(int i) {
                    prefs.edit().putInt(Prefs.KEY_FPS, FPS_VALS[i]).apply();
                    pushPreviewConfig();
                }
            });
        perfCard.addView(fpsChips.view, matchWrap(0, dp(6), 0, dp(14)));

        perfCard.addView(makeDivider(), matchWrap(0, 0, 0, dp(10)));
        addBoolPrefRow(perfCard, "Reaccionar al toque", "Toca el cielo, el agua, el gato, las palomas o el ovni", Prefs.KEY_TOUCH, true);
        col.addView(perfCard, matchWrap(0, 0, 0, dp(4)));

        return col;
    }

    // ---------- Vista previa & clima ----------

    private void updatePreviewLabels() {
        if (previewBadge == null || previewHint == null) return;
        boolean lockCustom = prefs.getBoolean(Prefs.KEY_LOCK_CUSTOM, false);
        boolean isStatic;
        if (previewLockMode && lockCustom) {
            previewBadge.setText("Vista previa · Bloqueo");
            isStatic = prefs.getBoolean(Prefs.KEY_LOCK_STATIC, true);
        } else if (previewLockMode) {
            previewBadge.setText("Vista previa · Bloqueo (igual a inicio)");
            isStatic = prefs.getBoolean(Prefs.KEY_STATIC_MODE, false);
        } else {
            previewBadge.setText("Vista previa · Inicio");
            isStatic = prefs.getBoolean(Prefs.KEY_STATIC_MODE, false);
        }
        previewHint.setText(isStatic ? "Modo estático" : "Toca para interactuar");
    }

    private void pushPreviewConfig() {
        evalPreviewJs("window.applyConfig && applyConfig(" + Prefs.toJson(this, previewLockMode) + ")");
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

    private void openLiveWallpaperPicker() {
        try {
            Intent intent = new Intent(WallpaperManager.ACTION_CHANGE_LIVE_WALLPAPER);
            intent.putExtra(
                WallpaperManager.EXTRA_LIVE_WALLPAPER_COMPONENT,
                new ComponentName(this, PixelCityWallpaperService.class)
            );
            startActivity(intent);
        } catch (Exception e) {
            try {
                startActivity(new Intent(WallpaperManager.ACTION_LIVE_WALLPAPER_CHOOSER));
            } catch (Exception e2) {
                Toast.makeText(this, "Abre Ajustes → Fondo de pantalla → Fondos animados → Pixel City", Toast.LENGTH_LONG).show();
            }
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
        if (requestCode == REQ_LOCATION && grantResults.length > 0 && grantResults[0] != PackageManager.PERMISSION_GRANTED) {
            Toast.makeText(this, "Sin permiso de ubicación se usará ubicación aproximada por IP.", Toast.LENGTH_SHORT).show();
        }
    }

    private void runWeatherTest() {
        testBtn.setEnabled(false);
        testBtn.setAlpha(0.5f);
        weatherStatus.setVisibility(View.VISIBLE);
        weatherStatus.setTextColor(COL_MUTED);
        weatherStatus.setText("Consultando ubicación y clima…");
        final String q = locInput.getText().toString().trim();
        WeatherClient.fetchAsync(this, q, new WeatherClient.Callback() {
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
                    locInput.setHint("Automática (" + r.place + ")");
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

    private final class SceneGallery {
        final LinearLayout view;
        private final FrameLayout[] frames = new FrameLayout[SCENE_IDS.length];
        private final TextView[] checks = new TextView[SCENE_IDS.length];
        private String selected;

        SceneGallery(String initial, final OnStringPick onPick) {
            selected = initial;
            view = new LinearLayout(SettingsActivity.this);
            view.setOrientation(LinearLayout.VERTICAL);

            for (int r = 0; r < 3; r++) {
                LinearLayout row = new LinearLayout(SettingsActivity.this);
                row.setOrientation(LinearLayout.HORIZONTAL);
                for (int c = 0; c < 2; c++) {
                    final int idx = r * 2 + c;
                    final String id = SCENE_IDS[idx];

                    FrameLayout card = new FrameLayout(SettingsActivity.this);
                    clipRounded(card, dp(14));
                    card.setClickable(true);

                    ImageView img = new ImageView(SettingsActivity.this);
                    img.setImageResource(SCENE_THUMBS[idx]);
                    img.setScaleType(ImageView.ScaleType.CENTER_CROP);
                    card.addView(img, new FrameLayout.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT, dp(92)));

                    // Degradado inferior para legibilidad del título.
                    View scrim = new View(SettingsActivity.this);
                    GradientDrawable gd = new GradientDrawable(
                        GradientDrawable.Orientation.TOP_BOTTOM,
                        new int[] { 0x000B1030, 0xCC0B1030 }
                    );
                    scrim.setBackground(gd);
                    card.addView(scrim, new FrameLayout.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT, dp(42), Gravity.BOTTOM));

                    TextView label = new TextView(SettingsActivity.this);
                    label.setText(SCENE_NAMES[idx]);
                    label.setTextColor(COL_TEXT);
                    label.setTextSize(13);
                    label.setTypeface(Typeface.DEFAULT_BOLD);
                    label.setPadding(dp(10), 0, dp(10), dp(7));
                    card.addView(label, new FrameLayout.LayoutParams(
                        ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.BOTTOM | Gravity.START));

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

                    // Marco de selección encima de la miniatura.
                    FrameLayout borderHost = new FrameLayout(SettingsActivity.this);
                    borderHost.setPadding(dp(2), dp(2), dp(2), dp(2));
                    borderHost.addView(card, new FrameLayout.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
                    card.setOnClickListener(new View.OnClickListener() {
                        @Override
                        public void onClick(View v) {
                            selected = id;
                            refresh();
                            onPick.pick(id);
                        }
                    });

                    frames[idx] = borderHost;
                    checks[idx] = check;

                    LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
                    lp.setMargins(c == 0 ? 0 : dp(5), 0, c == 0 ? dp(5) : 0, r < 2 ? dp(10) : 0);
                    row.addView(borderHost, lp);
                }
                view.addView(row, matchWrap(0, 0, 0, 0));
            }
            refresh();
        }

        void setDimmed(boolean dim) {
            view.setAlpha(dim ? 0.52f : 1f);
        }

        private void refresh() {
            for (int i = 0; i < SCENE_IDS.length; i++) {
                boolean active = SCENE_IDS[i].equals(selected);
                frames[i].setBackground(roundedRect(
                    active ? COL_GOLD : COL_BORDER, dp(16), 0, 0));
                checks[i].setVisibility(active ? View.VISIBLE : View.GONE);
            }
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
    private interface OnStringPick { void pick(String value); }
    private interface OnBoolChange { void onChange(boolean value); }
    private interface OnCropChange { void onChange(String mode, float pos, boolean commit); }

    // Selector visual interactivo del recorte vertical sobre la panorámica 16:9.
    private final class CropPicker {
        final LinearLayout view;
        private final ChipGroup modeChips;
        private final ImageView bgImg;
        private final View dimLeft;
        private final View dimRight;
        private final View cropFrame;
        private final TextView caption;
        private String mode;
        private float pos;
        private int boxW = 0;

        @SuppressLint("ClickableViewAccessibility")
        CropPicker(String sceneId, String initialMode, float initialPos, final OnCropChange onChange) {
            mode = "custom".equals(initialMode) ? "custom" : "auto";
            pos = Math.max(0f, Math.min(1f, initialPos));

            view = new LinearLayout(SettingsActivity.this);
            view.setOrientation(LinearLayout.VERTICAL);

            modeChips = new ChipGroup(
                new String[] { "Predefinido (auto)", "Personalizado" },
                "custom".equals(mode) ? 1 : 0, 2,
                new OnIndexPick() {
                    @Override
                    public void pick(int i) {
                        mode = (i == 1) ? "custom" : "auto";
                        refreshVisual();
                        onChange.onChange(mode, pos, true);
                    }
                });
            view.addView(modeChips.view, matchWrap(0, 0, 0, dp(10)));

            // Marco 16:9 interactivo: muestra la escena completa y el rectángulo vertical arrastrable.
            final FrameLayout stage = new FrameLayout(SettingsActivity.this) {
                @Override
                protected void onMeasure(int widthMeasureSpec, int heightMeasureSpec) {
                    int w = MeasureSpec.getSize(widthMeasureSpec);
                    int h = Math.round(w * 9f / 16f);
                    super.onMeasure(
                        MeasureSpec.makeMeasureSpec(w, MeasureSpec.EXACTLY),
                        MeasureSpec.makeMeasureSpec(h, MeasureSpec.EXACTLY));
                }

                @Override
                protected void onSizeChanged(int w, int h, int oldw, int oldh) {
                    super.onSizeChanged(w, h, oldw, oldh);
                    boxW = w;
                    refreshVisual();
                }
            };
            stage.setBackground(roundedRect(0xFF0B1030, dp(12), dp(1), COL_BORDER));
            clipRounded(stage, dp(12));

            bgImg = new ImageView(SettingsActivity.this);
            bgImg.setScaleType(ImageView.ScaleType.FIT_XY);
            setScene(sceneId);
            stage.addView(bgImg, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

            dimLeft = new View(SettingsActivity.this);
            dimLeft.setBackgroundColor(0x99080B18);
            stage.addView(dimLeft, new FrameLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT, Gravity.START));

            dimRight = new View(SettingsActivity.this);
            dimRight.setBackgroundColor(0x99080B18);
            stage.addView(dimRight, new FrameLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT, Gravity.START));

            cropFrame = new View(SettingsActivity.this);
            cropFrame.setBackground(roundedRect(0x18FFD97A, dp(6), dp(2), COL_GOLD));
            stage.addView(cropFrame, new FrameLayout.LayoutParams(dp(48), ViewGroup.LayoutParams.MATCH_PARENT, Gravity.START));

            stage.setOnTouchListener(new View.OnTouchListener() {
                @Override
                public boolean onTouch(View v, MotionEvent ev) {
                    if (boxW <= 0) return false;
                    int act = ev.getAction();
                    if (act == MotionEvent.ACTION_DOWN || act == MotionEvent.ACTION_MOVE || act == MotionEvent.ACTION_UP) {
                        if (v.getParent() != null) v.getParent().requestDisallowInterceptTouchEvent(true);
                        int sliceW = sliceWidthPx();
                        int maxLeft = Math.max(1, boxW - sliceW);
                        float left = ev.getX() - sliceW / 2f;
                        pos = Math.max(0f, Math.min(1f, left / maxLeft));
                        if (!"custom".equals(mode)) {
                            mode = "custom";
                            modeChips.setSelected(1);
                        }
                        refreshVisual();
                        onChange.onChange(mode, pos, act == MotionEvent.ACTION_UP || act == MotionEvent.ACTION_DOWN);
                        return true;
                    }
                    return false;
                }
            });
            view.addView(stage, matchWrap(0, 0, 0, dp(8)));

            caption = new TextView(SettingsActivity.this);
            caption.setTextColor(COL_MUTED);
            caption.setTextSize(12);
            view.addView(caption);

            refreshVisual();
        }

        void setScene(String sceneId) {
            int idx = indexOf(SCENE_IDS, sceneId);
            bgImg.setImageResource(SCENE_THUMBS[idx]);
        }

        private int sliceWidthPx() {
            float frac = Math.max(0.22f, Math.min(0.45f, phoneAspect / 1.778f));
            return Math.max(dp(36), Math.round(boxW * frac));
        }

        private void refreshVisual() {
            boolean custom = "custom".equals(mode);
            if (boxW > 0) {
                int sliceW = sliceWidthPx();
                int maxLeft = Math.max(0, boxW - sliceW);
                float effectivePos = custom ? pos : 0.5f;
                int left = Math.round(effectivePos * maxLeft);
                int rightStart = left + sliceW;

                FrameLayout.LayoutParams lpL = (FrameLayout.LayoutParams) dimLeft.getLayoutParams();
                lpL.width = Math.max(0, left);
                dimLeft.setLayoutParams(lpL);
                dimLeft.setVisibility(custom ? View.VISIBLE : View.GONE);

                FrameLayout.LayoutParams lpR = (FrameLayout.LayoutParams) dimRight.getLayoutParams();
                lpR.leftMargin = rightStart;
                lpR.width = Math.max(0, boxW - rightStart);
                dimRight.setLayoutParams(lpR);
                dimRight.setVisibility(custom ? View.VISIBLE : View.GONE);

                FrameLayout.LayoutParams lpC = (FrameLayout.LayoutParams) cropFrame.getLayoutParams();
                lpC.leftMargin = left;
                lpC.width = sliceW;
                cropFrame.setLayoutParams(lpC);
                cropFrame.setVisibility(custom ? View.VISIBLE : View.GONE);
            }
            if (custom) {
                int pct = Math.round(pos * 100);
                String side = pct < 33 ? "izquierda" : (pct > 66 ? "derecha" : "centro");
                caption.setTextColor(COL_GOLD);
                caption.setText("Recorte personalizado · " + pct + "% (" + side + ") · arrastra para ajustar");
            } else {
                caption.setTextColor(COL_MUTED);
                caption.setText("Predefinido: centra automáticamente cabaña, faro, granero… Arrastra sobre la imagen para personalizar.");
            }
        }
    }

    private abstract static class SimpleWatcher implements TextWatcher {
        @Override public void beforeTextChanged(CharSequence s, int start, int count, int after) {}
        @Override public void onTextChanged(CharSequence s, int start, int before, int count) {}
    }

    private final class PreviewBridge {
        @JavascriptInterface
        public String getConfig() {
            return Prefs.toJson(SettingsActivity.this, previewLockMode);
        }
    }
}

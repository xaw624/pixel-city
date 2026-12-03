package com.tecnocuache.yoli;

import android.annotation.SuppressLint;
import android.app.KeyguardManager;
import android.app.Presentation;
import android.app.WallpaperManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.SharedPreferences;
import android.graphics.Canvas;
import android.graphics.Color;
import android.hardware.display.DisplayManager;
import android.hardware.display.VirtualDisplay;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.service.wallpaper.WallpaperService;
import android.util.Log;
import android.view.MotionEvent;
import android.view.SurfaceHolder;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import androidx.annotation.Keep;
import java.util.Locale;

public class PixelCityWallpaperService extends WallpaperService {
    private static final String TAG = "YoliWallpaper";
    private static final long WEATHER_INTERVAL_MS = 15L * 60L * 1000L;
    private static final long WEATHER_RETRY_MS = 2L * 60L * 1000L;

    @Override
    public Engine onCreateEngine() {
        CoinManager.grantWelcomeUnlocks(this);
        return new PixelEngine();
    }

    private final class PixelEngine extends Engine implements SharedPreferences.OnSharedPreferenceChangeListener {
        private final Handler mainHandler = new Handler(Looper.getMainLooper());
        private SharedPreferences prefs;

        private VirtualDisplay virtualDisplay;
        private Presentation presentation;
        private WebView webView;
        private LocalPackAssetHost assetHost;
        private boolean softwareFallback = false;
        private boolean pageReady = false;
        private boolean visible = false;
        private int surfaceW = 0;
        private int surfaceH = 0;
        private float lastXOffset = 0.5f;
        private boolean lastHasScroll = false;
        private boolean currentIsLock = false;
        private boolean pendingConfigPush = false;
        private boolean receiverRegistered = false;
        private long lastAdvanceAt = 0;

        private final Runnable keyguardWatcher = new Runnable() {
            @Override
            public void run() {
                if (!visible || !currentIsLock || isDedicatedLockEngine()) return;
                if (!detectLockState()) {
                    Log.d(TAG, "Desbloqueo detectado por keyguardWatcher");
                    updateLockState(false, true);
                    return;
                }
                mainHandler.postDelayed(this, 250);
            }
        };

        // Rotación entre favoritos: la decide Prefs.favoritePickKey; aquí solo se revisa cada minuto
        // (mientras el fondo se ve) si ya toca otro y se empuja la configuración.
        private String lastFavKey = null;
        private final Runnable favRotateTick = new Runnable() {
            @Override
            public void run() {
                if (!visible) return;
                checkFavoriteRotation();
                mainHandler.postDelayed(this, 60_000L);
            }
        };

        private void checkFavoriteRotation() {
            boolean useLock = currentIsLock && Prefs.isLockCustom(PixelCityWallpaperService.this);
            String key = Prefs.favoritePickKey(PixelCityWallpaperService.this, useLock);
            if (key == null) {
                lastFavKey = null;
                return;
            }
            if (key.equals(lastFavKey)) return;
            boolean first = lastFavKey == null;
            lastFavKey = key;
            if (!first) {
                evalJs("window.applyConfig && applyConfig(" + Prefs.toJson(PixelCityWallpaperService.this, currentIsLock) + ")");
            }
        }

        private final BroadcastReceiver lockReceiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context context, Intent intent) {
                if (intent == null) return;
                String action = intent.getAction();
                if (Intent.ACTION_USER_PRESENT.equals(action)) {
                    updateLockState(false, true);
                } else if (Intent.ACTION_SCREEN_OFF.equals(action)) {
                    if (Prefs.isLockCustom(PixelCityWallpaperService.this) && !isDedicatedHomeEngine()) {
                        if ("unlock".equals(Prefs.getLockRotate(PixelCityWallpaperService.this))) {
                            long nowMs = System.currentTimeMillis();
                            if (nowMs - lastAdvanceAt > 1000L) {
                                lastAdvanceAt = nowMs;
                                Prefs.advanceLockScene(PixelCityWallpaperService.this);
                            }
                        }
                        updateLockState(true, true);
                    }
                } else if (Intent.ACTION_SCREEN_ON.equals(action)) {
                    updateLockState(detectLockState(), false);
                }
            }
        };

        private WeatherClient.Result lastWeather = null;
        private long lastWeatherAt = 0;
        private int weatherSeq = 0;

        private final Runnable weatherPollRunnable = new Runnable() {
            @Override
            public void run() {
                if (Prefs.isRealWeather(PixelCityWallpaperService.this)) {
                    if (visible) fetchWeather();
                    mainHandler.postDelayed(this, WEATHER_INTERVAL_MS);
                }
            }
        };

        private final Runnable weatherRetryRunnable = new Runnable() {
            @Override
            public void run() {
                if (Prefs.isRealWeather(PixelCityWallpaperService.this)) fetchWeather();
            }
        };

        private final Runnable softwareDrawRunnable = new Runnable() {
            @Override
            public void run() {
                if (!softwareFallback || !visible || webView == null) return;
                SurfaceHolder holder = getSurfaceHolder();
                if (holder != null && holder.getSurface() != null && holder.getSurface().isValid()) {
                    Canvas c = null;
                    try {
                        c = holder.lockCanvas();
                        if (c != null) webView.draw(c);
                    } catch (Throwable ignored) {
                    } finally {
                        if (c != null) {
                            try { holder.unlockCanvasAndPost(c); } catch (Throwable ignored) {}
                        }
                    }
                }
                int fps = prefs != null ? prefs.getInt(Prefs.KEY_FPS, 12) : 12;
                mainHandler.postDelayed(this, Math.max(66, 1000 / Math.max(6, fps)));
            }
        };

        @Override
        public void onCreate(SurfaceHolder surfaceHolder) {
            super.onCreate(surfaceHolder);
            setTouchEventsEnabled(true);
            setOffsetNotificationsEnabled(true);
            prefs = Prefs.get(PixelCityWallpaperService.this);
            prefs.registerOnSharedPreferenceChangeListener(this);
            currentIsLock = detectLockState();
            IntentFilter f = new IntentFilter();
            f.addAction(Intent.ACTION_USER_PRESENT);
            f.addAction(Intent.ACTION_SCREEN_OFF);
            f.addAction(Intent.ACTION_SCREEN_ON);
            try {
                if (Build.VERSION.SDK_INT >= 33) {
                    registerReceiver(lockReceiver, f, Context.RECEIVER_EXPORTED);
                } else {
                    registerReceiver(lockReceiver, f);
                }
                receiverRegistered = true;
            } catch (Throwable t) {
                Log.w(TAG, "No se pudo registrar lockReceiver", t);
            }
        }

        private boolean isDedicatedHomeEngine() {
            if (Build.VERSION.SDK_INT >= 34) {
                try {
                    return getWallpaperFlags() == WallpaperManager.FLAG_SYSTEM;
                } catch (Throwable ignored) {}
            }
            return false;
        }

        private boolean isDedicatedLockEngine() {
            if (Build.VERSION.SDK_INT >= 34) {
                try {
                    return getWallpaperFlags() == WallpaperManager.FLAG_LOCK;
                } catch (Throwable ignored) {}
            }
            return false;
        }

        private boolean detectLockState() {
            if (Build.VERSION.SDK_INT >= 34) {
                try {
                    int flags = getWallpaperFlags();
                    if (flags == WallpaperManager.FLAG_LOCK) return true;
                    if (flags == WallpaperManager.FLAG_SYSTEM) return false;
                } catch (Throwable ignored) {}
            }
            KeyguardManager km = (KeyguardManager) getSystemService(KEYGUARD_SERVICE);
            return km != null && km.isKeyguardLocked();
        }

        private void scheduleKeyguardWatch() {
            mainHandler.removeCallbacks(keyguardWatcher);
            if (visible && currentIsLock && Prefs.isLockCustom(PixelCityWallpaperService.this) && !isDedicatedLockEngine()) {
                mainHandler.postDelayed(keyguardWatcher, 250);
            }
        }

        private void updateLockState(boolean lock, boolean forcePush) {
            if (!forcePush && lock == currentIsLock) return;
            currentIsLock = lock;
            scheduleKeyguardWatch();
            if (!visible) {
                pendingConfigPush = true;
                return;
            }
            pendingConfigPush = false;
            evalJs("window.applyConfig && applyConfig(" + Prefs.toJson(PixelCityWallpaperService.this, currentIsLock) + ")");
            evalJs("window.setPaused && setPaused(false)");
        }

        @Override
        public void onSurfaceChanged(SurfaceHolder holder, int format, int width, int height) {
            super.onSurfaceChanged(holder, format, width, height);
            if (width <= 0 || height <= 0 || holder == null || holder.getSurface() == null || !holder.getSurface().isValid()) {
                return;
            }
            surfaceW = width;
            surfaceH = height;
            teardownRenderer();
            setupRenderer(holder, width, height);
            if (Prefs.isRealWeather(PixelCityWallpaperService.this)) {
                scheduleWeather(lastWeather == null);
            }
        }

        @Override
        public void onSurfaceDestroyed(SurfaceHolder holder) {
            super.onSurfaceDestroyed(holder);
            teardownRenderer();
        }

        @Override
        public void onDestroy() {
            super.onDestroy();
            mainHandler.removeCallbacksAndMessages(null);
            if (receiverRegistered) {
                try { unregisterReceiver(lockReceiver); } catch (Throwable ignored) {}
                receiverRegistered = false;
            }
            if (prefs != null) prefs.unregisterOnSharedPreferenceChangeListener(this);
            teardownRenderer();
        }

        @Override
        public void onVisibilityChanged(boolean vis) {
            super.onVisibilityChanged(vis);
            this.visible = vis;
            if (vis) CatalogRepository.syncInBackground(PixelCityWallpaperService.this);
            boolean lockedNow = detectLockState();
            if (webView != null) {
                if (vis) {
                    webView.onResume();
                    webView.resumeTimers();
                    if (pendingConfigPush || lockedNow != currentIsLock) {
                        currentIsLock = lockedNow;
                        pendingConfigPush = false;
                        evalJs("window.applyConfig && applyConfig(" + Prefs.toJson(PixelCityWallpaperService.this, currentIsLock) + ")");
                    }
                    evalJs("window.setPaused && setPaused(false)");
                } else {
                    evalJs("window.setPaused && setPaused(true)");
                    webView.onPause();
                }
            } else if (vis) {
                currentIsLock = lockedNow;
            }
            scheduleKeyguardWatch();
            mainHandler.removeCallbacks(favRotateTick);
            if (vis) {
                // Al volver a verse, empuja de inmediato si el favorito cambió mientras no se veía.
                if (lastFavKey != null) checkFavoriteRotation();
                mainHandler.post(favRotateTick);
            }
            if (vis && softwareFallback) {
                mainHandler.removeCallbacks(softwareDrawRunnable);
                mainHandler.post(softwareDrawRunnable);
            } else {
                mainHandler.removeCallbacks(softwareDrawRunnable);
            }
            if (vis && Prefs.isRealWeather(PixelCityWallpaperService.this)
                    && (System.currentTimeMillis() - lastWeatherAt > WEATHER_INTERVAL_MS)) {
                fetchWeather();
            }
        }

        @Override
        public void onOffsetsChanged(float xOffset, float yOffset, float xOffsetStep, float yOffsetStep, int xPixelOffset, int yPixelOffset) {
            super.onOffsetsChanged(xOffset, yOffset, xOffsetStep, yOffsetStep, xPixelOffset, yPixelOffset);
            // Con exactamente 2 pantallas el paso es 1.0 (1 / (pantallas - 1)): también cuenta. Un
            // lanzador que no se desplaza manda siempre el mismo valor, y el motor no se mueve mientras
            // no cambie (toma el primero como punto de partida).
            boolean hasScroll = (xOffsetStep > 0f && xOffsetStep <= 1f && !Float.isNaN(xOffset));
            float target = hasScroll ? Math.max(0f, Math.min(1f, xOffset)) : 0.5f;
            lastXOffset = target;
            lastHasScroll = hasScroll;
            evalJs(String.format(Locale.US, "window.setScroll && setScroll(%.4f,%s)", target, hasScroll ? "true" : "false"));
        }

        @Override
        public void onTouchEvent(MotionEvent event) {
            super.onTouchEvent(event);
            if (event != null && event.getAction() == MotionEvent.ACTION_DOWN && surfaceW > 0 && surfaceH > 0) {
                if (currentIsLock && !detectLockState()) {
                    updateLockState(false, true);
                }
                float nx = Math.max(0f, Math.min(1f, event.getX() / surfaceW));
                float ny = Math.max(0f, Math.min(1f, event.getY() / surfaceH));
                evalJs(String.format(Locale.US, "window.onTap && onTap(%.4f,%.4f)", nx, ny));
            }
        }

        @Override
        public void onSharedPreferenceChanged(SharedPreferences sharedPreferences, String key) {
            if (Prefs.KEY_ADS_REMOVED.equals(key)) return;
            if (Prefs.KEY_LOCK_INDEX.equals(key) && !visible) return;
            currentIsLock = detectLockState();
            evalJs("window.applyConfig && applyConfig(" + Prefs.toJson(PixelCityWallpaperService.this, currentIsLock) + ")");
            if (Prefs.KEY_REAL_WEATHER.equals(key) || Prefs.KEY_LOCATION.equals(key)) {
                if (Prefs.isRealWeather(PixelCityWallpaperService.this)) {
                    lastWeather = null;
                    scheduleWeather(true);
                } else {
                    weatherSeq++;
                    lastWeather = null;
                    mainHandler.removeCallbacks(weatherPollRunnable);
                    mainHandler.removeCallbacks(weatherRetryRunnable);
                    evalJs("window.clearNativeWeather && clearNativeWeather()");
                }
            }
        }

        private void setupRenderer(SurfaceHolder holder, int width, int height) {
            softwareFallback = false;
            pageReady = false;
            try {
                DisplayManager dm = (DisplayManager) getSystemService(DISPLAY_SERVICE);
                int dpi = getResources().getDisplayMetrics().densityDpi;
                int flags = DisplayManager.VIRTUAL_DISPLAY_FLAG_PRESENTATION
                    | DisplayManager.VIRTUAL_DISPLAY_FLAG_OWN_CONTENT_ONLY;
                virtualDisplay = dm.createVirtualDisplay("YoliWallpaper", width, height, dpi, holder.getSurface(), flags);
                if (virtualDisplay == null) throw new IllegalStateException("VirtualDisplay null");
                Context dctx = getApplicationContext().createDisplayContext(virtualDisplay.getDisplay());
                presentation = new Presentation(dctx, virtualDisplay.getDisplay());
                webView = createWebView(dctx);
                webView.setLayoutParams(new ViewGroup.LayoutParams(width, height));
                presentation.setContentView(webView);
                presentation.show();
                webView.loadUrl(LocalPackAssetHost.INDEX_URL);
            } catch (Throwable t) {
                Log.w(TAG, "VirtualDisplay falló, usando modo software", t);
                teardownRenderer();
                setupSoftwareRenderer(width, height);
            }
        }

        private void setupSoftwareRenderer(int width, int height) {
            softwareFallback = true;
            pageReady = false;
            try {
                webView = createWebView(getApplicationContext());
                webView.setLayerType(View.LAYER_TYPE_SOFTWARE, null);
                int wSpec = View.MeasureSpec.makeMeasureSpec(width, View.MeasureSpec.EXACTLY);
                int hSpec = View.MeasureSpec.makeMeasureSpec(height, View.MeasureSpec.EXACTLY);
                webView.measure(wSpec, hSpec);
                webView.layout(0, 0, width, height);
                webView.loadUrl(LocalPackAssetHost.INDEX_URL);
                if (visible) mainHandler.post(softwareDrawRunnable);
            } catch (Throwable t) {
                Log.e(TAG, "Error iniciando WebView", t);
            }
        }

        @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
        private WebView createWebView(Context ctx) {
            if (assetHost == null) {
                assetHost = new LocalPackAssetHost(PixelCityWallpaperService.this);
            }
            WebView wv = new WebView(ctx);
            wv.setBackgroundColor(Color.parseColor("#0b1030"));
            wv.setVerticalScrollBarEnabled(false);
            wv.setHorizontalScrollBarEnabled(false);
            WebSettings ws = wv.getSettings();
            ws.setJavaScriptEnabled(true);
            ws.setDomStorageEnabled(true);
            ws.setAllowFileAccess(false);
            ws.setUseWideViewPort(false);
            ws.setLoadWithOverviewMode(false);
            wv.addJavascriptInterface(new Bridge(), "AndroidBridge");
            wv.setWebViewClient(new WebViewClient() {
                @Override
                public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                    WebResourceResponse r = assetHost.intercept(request);
                    if (r != null) return r;
                    return super.shouldInterceptRequest(view, request);
                }

                @Override
                public void onPageFinished(WebView view, String url) {
                    pageReady = true;
                    evalJs(String.format(Locale.US, "window.setScroll && setScroll(%.4f,%s)", lastXOffset, lastHasScroll ? "true" : "false"));
                    evalJs("window.setPaused && setPaused(" + (!visible) + ")");
                    if (Prefs.isRealWeather(PixelCityWallpaperService.this) && lastWeather != null) {
                        pushWeatherToJs(lastWeather);
                    }
                }

                // Si el proceso de dibujo del WebView muere (falta de memoria, actualización de WebView),
                // sin esto Android cierra la app; si el fondo animado se cae varias veces, el sistema
                // lo quita y pone el fondo por omisión. Aquí se suelta el WebView y se vuelve a crear.
                @Override
                public boolean onRenderProcessGone(WebView view, android.webkit.RenderProcessGoneDetail detail) {
                    Log.w(TAG, "El WebView del fondo se cayó; se vuelve a crear");
                    if (view == webView) scheduleRendererRebuild();
                    return true;
                }
            });
            return wv;
        }

        private long lastRebuildAt = 0;
        private final Runnable rebuildRenderer = new Runnable() {
            @Override
            public void run() {
                lastRebuildAt = System.currentTimeMillis();
                teardownRenderer();
                SurfaceHolder holder = getSurfaceHolder();
                if (holder != null && holder.getSurface() != null && holder.getSurface().isValid()
                        && surfaceW > 0 && surfaceH > 0) {
                    setupRenderer(holder, surfaceW, surfaceH);
                }
            }
        };

        // Rearma el WebView; si se cae seguido, espera un poco para no entrar en un ciclo.
        private void scheduleRendererRebuild() {
            mainHandler.removeCallbacks(rebuildRenderer);
            long since = System.currentTimeMillis() - lastRebuildAt;
            mainHandler.postDelayed(rebuildRenderer, since < 10_000L ? 5_000L : 0L);
        }

        private void teardownRenderer() {
            mainHandler.removeCallbacks(softwareDrawRunnable);
            pageReady = false;
            if (webView != null) {
                try { webView.onPause(); } catch (Throwable ignored) {}
                try { webView.stopLoading(); } catch (Throwable ignored) {}
            }
            if (presentation != null) {
                try { presentation.dismiss(); } catch (Throwable ignored) {}
                presentation = null;
            }
            if (webView != null) {
                try { webView.destroy(); } catch (Throwable ignored) {}
                webView = null;
            }
            if (virtualDisplay != null) {
                try { virtualDisplay.setSurface(null); } catch (Throwable ignored) {}
                try { virtualDisplay.release(); } catch (Throwable ignored) {}
                virtualDisplay = null;
            }
        }

        private void scheduleWeather(boolean immediate) {
            mainHandler.removeCallbacks(weatherPollRunnable);
            mainHandler.removeCallbacks(weatherRetryRunnable);
            if (immediate) fetchWeather();
            mainHandler.postDelayed(weatherPollRunnable, WEATHER_INTERVAL_MS);
        }

        private void fetchWeather() {
            if (!Prefs.isRealWeather(PixelCityWallpaperService.this)) return;
            final int seq = ++weatherSeq;
            String loc = Prefs.getLocation(PixelCityWallpaperService.this);
            WeatherClient.fetchAsync(PixelCityWallpaperService.this, loc, new WeatherClient.Callback() {
                @Override
                public void onSuccess(WeatherClient.Result res) {
                    if (seq != weatherSeq || !Prefs.isRealWeather(PixelCityWallpaperService.this)) return;
                    lastWeather = res;
                    lastWeatherAt = System.currentTimeMillis();
                    mainHandler.removeCallbacks(weatherRetryRunnable);
                    pushWeatherToJs(res);
                }

                @Override
                public void onError(String message) {
                    if (seq != weatherSeq || !Prefs.isRealWeather(PixelCityWallpaperService.this)) return;
                    mainHandler.removeCallbacks(weatherRetryRunnable);
                    mainHandler.postDelayed(weatherRetryRunnable, WEATHER_RETRY_MS);
                }
            });
        }

        private void pushWeatherToJs(WeatherClient.Result r) {
            evalJs(String.format(Locale.US,
                "window.applyNativeWeather && applyNativeWeather(%d,%.1f,%.2f)",
                r.code, r.cloud, r.snowfall));
        }

        private void evalJs(final String js) {
            if (webView == null || !pageReady) return;
            mainHandler.post(new Runnable() {
                @Override
                public void run() {
                    if (webView != null && pageReady) {
                        try { webView.evaluateJavascript(js, null); } catch (Throwable ignored) {}
                    }
                }
            });
        }

        @Keep
        private final class Bridge {
            @Keep
            @JavascriptInterface
            public String getConfig() {
                return Prefs.toJson(PixelCityWallpaperService.this, currentIsLock);
            }
        }
    }
}

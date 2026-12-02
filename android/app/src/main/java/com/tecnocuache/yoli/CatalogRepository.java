package com.tecnocuache.yoli;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import android.util.LruCache;
import android.widget.ImageView;
import androidx.annotation.Nullable;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

// Administra el catálogo remoto (CDN con caché ETag en disco) y las miniaturas en caché.
// Pixel City siempre está disponible offline como catálogo embebido.
public final class CatalogRepository {
    private static final String TAG = "YoliCatalog";
    private static final String KEY_CATALOG_ETAG = "catalog_etag";
    private static final String KEY_CATALOG_SYNCED_AT = "catalog_synced_at";
    private static final long MIN_AUTO_SYNC_INTERVAL_MS = 15L * 60L * 1000L; // 15 min
    private static final long BACKGROUND_SYNC_INTERVAL_MS = 6L * 60L * 60L * 1000L; // 6 h desde el fondo

    private static final Handler MAIN = new Handler(Looper.getMainLooper());
    private static final ExecutorService IO_EXEC = Executors.newFixedThreadPool(3);

    private static volatile CatalogModels.CatalogData cachedCatalog;

    private static final LruCache<String, Bitmap> IMG_MEM = new LruCache<String, Bitmap>(24) {
        @Override
        protected int sizeOf(String key, Bitmap value) {
            return 1;
        }
    };

    public interface SyncCallback {
        void onCatalogReady(CatalogModels.CatalogData catalog, boolean updatedFromNetwork, @Nullable String errorMessage);
    }

    public static synchronized CatalogModels.CatalogData getCached(Context ctx) {
        if (cachedCatalog != null) return cachedCatalog;
        File f = getCatalogFile(ctx);
        if (f.exists()) {
            try {
                String raw = readTextFile(f);
                CatalogModels.CatalogData parsed = CatalogModels.parseCatalogJson(raw);
                if (parsed != null) {
                    cachedCatalog = parsed;
                    return parsed;
                }
            } catch (Throwable t) {
                Log.w(TAG, "Error leyendo catálogo local", t);
            }
        }
        cachedCatalog = CatalogModels.buildEmbeddedDefault();
        return cachedCatalog;
    }

    public static void syncAsync(final Context ctx, final boolean force, @Nullable final SyncCallback cb) {
        final Context appCtx = ctx.getApplicationContext();
        long lastAt = Prefs.get(appCtx).getLong(KEY_CATALOG_SYNCED_AT, 0L);
        if (!force && (System.currentTimeMillis() - lastAt) < MIN_AUTO_SYNC_INTERVAL_MS) {
            final CatalogModels.CatalogData cur = getCached(appCtx);
            PackManager.updateInstalledPacks(appCtx, cur);
            if (cb != null) {
                MAIN.post(new Runnable() {
                    @Override public void run() { cb.onCatalogReady(cur, false, null); }
                });
            }
            return;
        }

        IO_EXEC.execute(new Runnable() {
            @Override
            public void run() {
                CatalogModels.CatalogData current = getCached(appCtx);
                String urlStr = CatalogModels.resolveCdnUrl("catalog.json");
                HttpURLConnection conn = null;
                try {
                    URL url = new URL(urlStr);
                    conn = (HttpURLConnection) url.openConnection();
                    conn.setConnectTimeout(8000);
                    conn.setReadTimeout(10000);
                    conn.setRequestProperty("User-Agent", "Yoli/" + BuildConfig.VERSION_NAME + " (Android)");
                    conn.setRequestProperty("Accept", "application/json");
                    String etag = Prefs.get(appCtx).getString(KEY_CATALOG_ETAG, "");
                    if (!force && etag != null && !etag.isEmpty()) {
                        conn.setRequestProperty("If-None-Match", etag);
                    }
                    int code = conn.getResponseCode();
                    if (code == HttpURLConnection.HTTP_NOT_MODIFIED) {
                        Prefs.get(appCtx).edit().putLong(KEY_CATALOG_SYNCED_AT, System.currentTimeMillis()).apply();
                        PackManager.updateInstalledPacks(appCtx, current);
                        deliver(cb, current, false, null);
                        return;
                    }
                    if (code == HttpURLConnection.HTTP_OK) {
                        byte[] bytes = readAll(conn.getInputStream(), 2 * 1024 * 1024);
                        String raw = new String(bytes, StandardCharsets.UTF_8);
                        CatalogModels.CatalogData parsed = CatalogModels.parseCatalogJson(raw);
                        if (parsed != null) {
                            writeTextAtomic(getCatalogFile(appCtx), raw);
                            String newEtag = conn.getHeaderField("ETag");
                            Prefs.get(appCtx).edit()
                                .putString(KEY_CATALOG_ETAG, newEtag == null ? "" : newEtag)
                                .putLong(KEY_CATALOG_SYNCED_AT, System.currentTimeMillis())
                                .apply();
                            cachedCatalog = parsed;
                            PackManager.updateInstalledPacks(appCtx, parsed);
                            deliver(cb, parsed, true, null);
                            return;
                        }
                        deliver(cb, current, false, "Invalid catalog format");
                        return;
                    }
                    // 404 u otro código: mantenemos catálogo local sin romper la experiencia.
                    Log.w(TAG, "Catálogo CDN HTTP " + code + " en " + urlStr);
                    deliver(cb, current, false, "HTTP " + code);
                } catch (Throwable t) {
                    Log.w(TAG, "Sin conexión al catálogo CDN: " + t.getMessage());
                    deliver(cb, current, false, t.getMessage());
                } finally {
                    if (conn != null) conn.disconnect();
                }
            }
        });
    }

    // Revisión desde el fondo de pantalla (aunque nunca se abra la app): como mucho cada 6 h pide el
    // catálogo; si no toca, solo revisa que las colecciones descargadas estén al día.
    public static void syncInBackground(Context ctx) {
        Context appCtx = ctx.getApplicationContext();
        long lastAt = Prefs.get(appCtx).getLong(KEY_CATALOG_SYNCED_AT, 0L);
        if (System.currentTimeMillis() - lastAt < BACKGROUND_SYNC_INTERVAL_MS) {
            PackManager.updateInstalledPacks(appCtx, getCached(appCtx));
            return;
        }
        syncAsync(appCtx, false, null);
    }

    // Carga una imagen remota (portada o miniatura) con caché en memoria + disco.
    public static void loadImageInto(final Context ctx, final ImageView target, @Nullable final String rawUrl, final int fallbackRes) {
        if (target == null) return;
        if (rawUrl == null || rawUrl.trim().isEmpty()) {
            if (fallbackRes != 0) target.setImageResource(fallbackRes);
            return;
        }
        final String resolved = CatalogModels.resolveCdnUrl(rawUrl);
        target.setTag(resolved);

        Bitmap mem = IMG_MEM.get(resolved);
        if (mem != null && !mem.isRecycled()) {
            target.setImageBitmap(mem);
            return;
        }

        // Mientras carga: el recurso de respaldo, o nada (se ve el color de fondo de la vista).
        // Las miniaturas de escenas usan nada para no mostrar otra escena por un instante.
        if (fallbackRes != 0) target.setImageResource(fallbackRes);
        else target.setImageDrawable(null);

        final Context appCtx = ctx.getApplicationContext();
        IO_EXEC.execute(new Runnable() {
            @Override
            public void run() {
                Bitmap bmp = null;
                File cacheFile = getThumbCacheFile(appCtx, resolved);
                try {
                    if (cacheFile.exists() && cacheFile.length() > 0) {
                        bmp = BitmapFactory.decodeFile(cacheFile.getAbsolutePath());
                    }
                    if (bmp == null) {
                        HttpURLConnection conn = null;
                        try {
                            conn = (HttpURLConnection) new URL(resolved).openConnection();
                            conn.setConnectTimeout(8000);
                            conn.setReadTimeout(12000);
                            conn.setRequestProperty("User-Agent", "Yoli/" + BuildConfig.VERSION_NAME);
                            if (conn.getResponseCode() == HttpURLConnection.HTTP_OK) {
                                byte[] data = readAll(conn.getInputStream(), 4 * 1024 * 1024);
                                bmp = BitmapFactory.decodeByteArray(data, 0, data.length);
                                if (bmp != null) {
                                    writeBytesAtomic(cacheFile, data);
                                }
                            }
                        } finally {
                            if (conn != null) conn.disconnect();
                        }
                    }
                } catch (Throwable ignored) {
                }

                if (bmp != null) {
                    IMG_MEM.put(resolved, bmp);
                    final Bitmap finalBmp = bmp;
                    MAIN.post(new Runnable() {
                        @Override
                        public void run() {
                            if (resolved.equals(target.getTag())) {
                                target.setImageBitmap(finalBmp);
                            }
                        }
                    });
                }
            }
        });
    }

    // Carga una miniatura de escenario priorizando: recurso embebido -> archivo local del paquete -> caché CDN.
    public static void loadSceneThumbInto(Context ctx, ImageView target,
                                          CatalogModels.CollectionInfo col, CatalogModels.SceneInfo scene) {
        if (target == null || scene == null) return;
        if (scene.bundledThumbRes != 0) {
            target.setTag(null);
            target.setImageResource(scene.bundledThumbRes);
            return;
        }
        if (col != null && !col.bundled && PackManager.isInstalled(ctx, col)) {
            File localThumb = new File(PackManager.getPackDir(ctx, col), "thumbs/" + scene.id + ".webp");
            if (!localThumb.exists()) {
                localThumb = new File(PackManager.getPackDir(ctx, col), "thumbs/" + scene.id + ".png");
            }
            if (localThumb.exists()) {
                final String key = "file:" + localThumb.getAbsolutePath();
                target.setTag(key);
                Bitmap mem = IMG_MEM.get(key);
                if (mem != null && !mem.isRecycled()) {
                    target.setImageBitmap(mem);
                    return;
                }
                target.setImageDrawable(null);
                final File f = localThumb;
                IO_EXEC.execute(new Runnable() {
                    @Override
                    public void run() {
                        final Bitmap bmp = BitmapFactory.decodeFile(f.getAbsolutePath());
                        if (bmp != null) {
                            IMG_MEM.put(key, bmp);
                            MAIN.post(new Runnable() {
                                @Override
                                public void run() {
                                    if (key.equals(target.getTag())) target.setImageBitmap(bmp);
                                }
                            });
                        }
                    }
                });
                return;
            }
        }
        if (scene.thumbUrl.trim().isEmpty()) {
            target.setTag(null);
            target.setImageResource(R.drawable.scene_city);
            return;
        }
        loadImageInto(ctx, target, scene.thumbUrl, 0);
    }

    private static void deliver(@Nullable final SyncCallback cb, final CatalogModels.CatalogData data,
                                final boolean updated, @Nullable final String err) {
        if (cb == null) return;
        MAIN.post(new Runnable() {
            @Override
            public void run() {
                cb.onCatalogReady(data, updated, err);
            }
        });
    }

    private static File getCatalogFile(Context ctx) {
        File dir = new File(ctx.getFilesDir(), "catalog");
        if (!dir.exists()) dir.mkdirs();
        return new File(dir, "catalog.json");
    }

    private static File getThumbCacheFile(Context ctx, String url) {
        File dir = new File(ctx.getCacheDir(), "yoli_thumbs");
        if (!dir.exists()) dir.mkdirs();
        return new File(dir, sha256Short(url) + ".img");
    }

    private static String sha256Short(String s) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] dig = md.digest(s.getBytes(StandardCharsets.UTF_8));
            StringBuilder sb = new StringBuilder();
            for (int i = 0; i < 12 && i < dig.length; i++) {
                sb.append(String.format(Locale.US, "%02x", dig[i] & 0xff));
            }
            return sb.toString();
        } catch (Throwable ignored) {
            return String.valueOf(s.hashCode());
        }
    }

    private static String readTextFile(File f) throws Exception {
        FileInputStream fis = new FileInputStream(f);
        try {
            byte[] data = readAll(fis, 2 * 1024 * 1024);
            return new String(data, StandardCharsets.UTF_8);
        } finally {
            fis.close();
        }
    }

    private static byte[] readAll(InputStream in, int maxBytes) throws Exception {
        ByteArrayOutputStream bos = new ByteArrayOutputStream();
        byte[] buf = new byte[8192];
        int total = 0;
        int n;
        while ((n = in.read(buf)) >= 0) {
            total += n;
            if (total > maxBytes) throw new IllegalStateException("Response exceeds limit");
            bos.write(buf, 0, n);
        }
        return bos.toByteArray();
    }

    private static void writeTextAtomic(File dest, String text) throws Exception {
        writeBytesAtomic(dest, text.getBytes(StandardCharsets.UTF_8));
    }

    private static void writeBytesAtomic(File dest, byte[] data) throws Exception {
        File tmp = new File(dest.getParentFile(), dest.getName() + ".tmp");
        FileOutputStream fos = new FileOutputStream(tmp);
        try {
            fos.write(data);
            fos.flush();
        } finally {
            fos.close();
        }
        if (dest.exists()) dest.delete();
        tmp.renameTo(dest);
    }
}

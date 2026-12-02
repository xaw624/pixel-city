package com.tecnocuache.yoli;

import android.content.Context;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import androidx.annotation.Nullable;
import java.io.BufferedInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.util.Collections;
import java.util.HashSet;
import java.util.Locale;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

// Descarga paquetes de colecciones (pack.zip) desde el CDN, verifica SHA-256,
// descomprime de forma segura (sin Zip Slip) en almacenamiento privado offline y gestiona espacio.
public final class PackManager {
    private static final String TAG = "YoliPacks";
    private static final String COMPLETE_MARKER = ".complete";
    private static final long MAX_ZIP_BYTES = 50L * 1024L * 1024L;       // 50 MB máximo por paquete
    private static final long MAX_UNZIPPED_BYTES = 80L * 1024L * 1024L;  // 80 MB descomprimido

    private static final Handler MAIN = new Handler(Looper.getMainLooper());
    private static final ExecutorService DL_EXEC = Executors.newFixedThreadPool(2);
    private static final Set<String> ACTIVE_DOWNLOADS = Collections.synchronizedSet(new HashSet<String>());

    public interface DownloadListener {
        void onProgress(String collectionId, int percent);
        void onCompleted(String collectionId);
        void onFailed(String collectionId, String errorMessage);
    }

    public static File getPacksRoot(Context ctx) {
        File dir = new File(ctx.getApplicationContext().getFilesDir(), "packs");
        if (!dir.exists()) dir.mkdirs();
        return dir;
    }

    public static File getCollectionDir(Context ctx, String collectionId) {
        return new File(getPacksRoot(ctx), sanitizeId(collectionId));
    }

    // Carpeta de la versión exacta que pide el catálogo (destino de las descargas).
    public static File getVersionDir(Context ctx, CatalogModels.CollectionInfo col) {
        return new File(getCollectionDir(ctx, col.id), "v" + col.packVersion);
    }

    // Versión descargada que hay que mostrar: la del catálogo si ya está completa; si no, la anterior
    // más nueva que siga completa, que se usa mientras baja la nueva (así publicar una versión en el
    // CDN no deja a nadie sin su colección). null si no hay ninguna descargada.
    @Nullable
    public static File getInstalledDir(Context ctx, @Nullable CatalogModels.CollectionInfo col) {
        if (col == null || col.bundled) return null;
        File current = getVersionDir(ctx, col);
        if (isComplete(current)) return current;
        File best = null;
        int bestVer = -1;
        File[] children = getCollectionDir(ctx, col.id).listFiles();
        if (children != null) {
            for (File child : children) {
                int ver = parseVersionDir(child.getName());
                if (ver > bestVer && isComplete(child)) {
                    best = child;
                    bestVer = ver;
                }
            }
        }
        return best;
    }

    // Para leer archivos del paquete (miniaturas, escenas): la versión instalada o, si no hay, la del catálogo.
    public static File getPackDir(Context ctx, CatalogModels.CollectionInfo col) {
        File installed = getInstalledDir(ctx, col);
        return installed != null ? installed : getVersionDir(ctx, col);
    }

    // Hay alguna versión descargada y completa (aunque no sea la última del catálogo).
    public static boolean isInstalled(Context ctx, @Nullable CatalogModels.CollectionInfo col) {
        if (col == null) return false;
        if (col.bundled) return true;
        return getInstalledDir(ctx, col) != null;
    }

    // Ya está descargada justo la versión que pide el catálogo.
    public static boolean isUpToDate(Context ctx, @Nullable CatalogModels.CollectionInfo col) {
        if (col == null) return false;
        if (col.bundled) return true;
        return isComplete(getVersionDir(ctx, col));
    }

    // Mantiene al día las colecciones ya descargadas: si el catálogo trae una versión nueva, la baja en
    // segundo plano (se sigue mostrando la anterior mientras tanto) y al terminar avisa al fondo para que
    // cargue la nueva. No descarga colecciones que la persona no haya bajado antes.
    public static void updateInstalledPacks(Context ctx, @Nullable CatalogModels.CatalogData cat) {
        if (cat == null || cat.collections == null) return;
        final Context appCtx = ctx.getApplicationContext();
        for (CatalogModels.CollectionInfo col : cat.collections) {
            if (col == null || col.bundled || col.packUrl.isEmpty()) continue;
            if (isDownloading(col.id) || getInstalledDir(appCtx, col) == null || isUpToDate(appCtx, col)) continue;
            Log.i(TAG, "Actualizando " + col.id + " a v" + col.packVersion + " en segundo plano");
            downloadPackAsync(appCtx, col, new DownloadListener() {
                @Override public void onProgress(String collectionId, int percent) { }
                @Override public void onCompleted(String collectionId) { Prefs.notifyPacksUpdated(appCtx); }
                @Override public void onFailed(String collectionId, String errorMessage) {
                    Log.w(TAG, "No se pudo actualizar " + collectionId + "; se sigue usando la versión anterior");
                }
            });
        }
    }

    private static boolean isComplete(File dir) {
        return new File(dir, COMPLETE_MARKER).exists() && new File(dir, "pack.json").exists();
    }

    // "v6" -> 6; cualquier otro nombre (por ejemplo "v6.tmp" a medio descomprimir) -> -1.
    private static int parseVersionDir(String name) {
        if (name == null || !name.matches("v\\d{1,6}")) return -1;
        return Integer.parseInt(name.substring(1));
    }

    public static boolean isDownloading(String collectionId) {
        return collectionId != null && ACTIVE_DOWNLOADS.contains(collectionId);
    }

    public static long getInstalledBytes(Context ctx, String collectionId) {
        return dirSize(getCollectionDir(ctx, collectionId));
    }

    public static long getTotalPacksBytes(Context ctx) {
        return dirSize(getPacksRoot(ctx));
    }

    public static void deletePack(Context ctx, String collectionId) {
        if (collectionId == null || CatalogModels.COLLECTION_PIXEL_CITY.equals(collectionId)) return;
        deleteRecursive(getCollectionDir(ctx, collectionId));
    }

    public static String formatBytes(long bytes) {
        if (bytes < 1024L) return bytes + " B";
        double kb = bytes / 1024.0;
        if (kb < 1024.0) return String.format(Locale.US, "%.0f KB", kb);
        return String.format(Locale.US, "%.1f MB", kb / 1024.0);
    }

    public static void downloadPackAsync(final Context ctx, final CatalogModels.CollectionInfo col,
                                         @Nullable final DownloadListener listener) {
        final Context appCtx = ctx.getApplicationContext();
        if (col == null || col.bundled || col.packUrl.isEmpty()) {
            notifyFailed(listener, col != null ? col.id : "", appCtx.getString(R.string.store_download_error));
            return;
        }
        if (isUpToDate(appCtx, col)) {
            notifyCompleted(listener, col.id);
            return;
        }
        if (!ACTIVE_DOWNLOADS.add(col.id)) {
            return; // Ya se está descargando.
        }

        notifyProgress(listener, col.id, 1);

        DL_EXEC.execute(new Runnable() {
            @Override
            public void run() {
                File tmpZip = new File(appCtx.getCacheDir(), "pack_" + sanitizeId(col.id) + "_v" + col.packVersion + ".zip.part");
                File colDir = getCollectionDir(appCtx, col.id);
                File tmpExtract = new File(colDir, "v" + col.packVersion + ".tmp");
                File finalDir = getVersionDir(appCtx, col);

                HttpURLConnection conn = null;
                try {
                    String resolvedUrl = CatalogModels.resolveCdnUrl(col.packUrl);
                    conn = (HttpURLConnection) new URL(resolvedUrl).openConnection();
                    conn.setConnectTimeout(10000);
                    conn.setReadTimeout(25000);
                    conn.setRequestProperty("User-Agent", "Yoli/" + BuildConfig.VERSION_NAME + " (Android)");
                    int code = conn.getResponseCode();
                    if (code != HttpURLConnection.HTTP_OK) {
                        throw new IllegalStateException("HTTP " + code);
                    }

                    long expectedLen = conn.getContentLengthLong();
                    if (expectedLen <= 0L) expectedLen = col.packSizeBytes;
                    if (expectedLen > MAX_ZIP_BYTES) {
                        throw new IllegalStateException("Pack too large");
                    }

                    MessageDigest sha = MessageDigest.getInstance("SHA-256");
                    InputStream in = new BufferedInputStream(conn.getInputStream());
                    FileOutputStream fos = new FileOutputStream(tmpZip);
                    long downloaded = 0L;
                    int lastPct = 1;
                    try {
                        byte[] buf = new byte[16384];
                        int n;
                        while ((n = in.read(buf)) >= 0) {
                            downloaded += n;
                            if (downloaded > MAX_ZIP_BYTES) {
                                throw new IllegalStateException("Pack exceeded max size");
                            }
                            sha.update(buf, 0, n);
                            fos.write(buf, 0, n);
                            if (expectedLen > 0L) {
                                int pct = (int) Math.min(85L, Math.max(2L, (downloaded * 85L) / expectedLen));
                                if (pct != lastPct) {
                                    lastPct = pct;
                                    notifyProgress(listener, col.id, pct);
                                }
                            }
                        }
                        fos.flush();
                    } finally {
                        try { fos.close(); } catch (Throwable ignored) {}
                        try { in.close(); } catch (Throwable ignored) {}
                    }

                    // Verificación de integridad SHA-256.
                    if (!col.packSha256.isEmpty()) {
                        String actualHex = toHex(sha.digest());
                        if (!col.packSha256.equalsIgnoreCase(actualHex)) {
                            throw new SecurityException("SHA-256 mismatch");
                        }
                    }

                    notifyProgress(listener, col.id, 90);

                    // Descompresión atómica segura (protección contra Zip Slip y zip bomb).
                    deleteRecursive(tmpExtract);
                    if (!tmpExtract.mkdirs()) {
                        throw new IllegalStateException("Cannot create extract dir");
                    }
                    unzipSafe(tmpZip, tmpExtract);

                    if (!new File(tmpExtract, "pack.json").exists()) {
                        throw new IllegalStateException("Missing pack.json inside archive");
                    }

                    File marker = new File(tmpExtract, COMPLETE_MARKER);
                    FileOutputStream mf = new FileOutputStream(marker);
                    try { mf.write('1'); } finally { mf.close(); }

                    // Borra versiones viejas de esta colección y promueve la nueva.
                    if (finalDir.exists()) deleteRecursive(finalDir);
                    if (!tmpExtract.renameTo(finalDir)) {
                        throw new IllegalStateException("Cannot promote extracted pack");
                    }
                    cleanupOldVersions(colDir, finalDir.getName());

                    notifyProgress(listener, col.id, 100);
                    notifyCompleted(listener, col.id);
                } catch (Throwable t) {
                    Log.w(TAG, "Error descargando paquete " + col.id, t);
                    deleteRecursive(tmpExtract);
                    notifyFailed(listener, col.id, appCtx.getString(R.string.store_download_error));
                } finally {
                    if (conn != null) conn.disconnect();
                    if (tmpZip.exists()) tmpZip.delete();
                    ACTIVE_DOWNLOADS.remove(col.id);
                }
            }
        });
    }

    private static void unzipSafe(File zipFile, File destDir) throws Exception {
        String destCanon = destDir.getCanonicalPath() + File.separator;
        long totalUnzipped = 0L;
        ZipInputStream zis = new ZipInputStream(new BufferedInputStream(new FileInputStream(zipFile)));
        try {
            byte[] buf = new byte[16384];
            ZipEntry entry;
            while ((entry = zis.getNextEntry()) != null) {
                String name = entry.getName();
                if (name == null || name.isEmpty() || name.contains("..")) {
                    throw new SecurityException("Invalid zip entry: " + name);
                }
                File outFile = new File(destDir, name);
                String outCanon = outFile.getCanonicalPath();
                if (!outCanon.startsWith(destCanon)) {
                    throw new SecurityException("Zip Slip blocked: " + name);
                }
                if (entry.isDirectory()) {
                    outFile.mkdirs();
                } else {
                    File parent = outFile.getParentFile();
                    if (parent != null && !parent.exists()) parent.mkdirs();
                    FileOutputStream fos = new FileOutputStream(outFile);
                    try {
                        int n;
                        while ((n = zis.read(buf)) >= 0) {
                            totalUnzipped += n;
                            if (totalUnzipped > MAX_UNZIPPED_BYTES) {
                                throw new SecurityException("Unzipped size limit exceeded");
                            }
                            fos.write(buf, 0, n);
                        }
                    } finally {
                        fos.close();
                    }
                }
                zis.closeEntry();
            }
        } finally {
            zis.close();
        }
    }

    private static void cleanupOldVersions(File colDir, String keepName) {
        File[] children = colDir.listFiles();
        if (children == null) return;
        for (File child : children) {
            if (!child.getName().equals(keepName)) {
                deleteRecursive(child);
            }
        }
    }

    private static void notifyProgress(@Nullable final DownloadListener l, final String id, final int pct) {
        if (l == null) return;
        MAIN.post(new Runnable() {
            @Override public void run() { l.onProgress(id, pct); }
        });
    }

    private static void notifyCompleted(@Nullable final DownloadListener l, final String id) {
        if (l == null) return;
        MAIN.post(new Runnable() {
            @Override public void run() { l.onCompleted(id); }
        });
    }

    private static void notifyFailed(@Nullable final DownloadListener l, final String id, final String err) {
        if (l == null) return;
        MAIN.post(new Runnable() {
            @Override public void run() { l.onFailed(id, err); }
        });
    }

    private static String sanitizeId(String id) {
        if (id == null) return "unknown";
        return id.replaceAll("[^a-zA-Z0-9_-]", "_");
    }

    private static String toHex(byte[] bytes) {
        StringBuilder sb = new StringBuilder(bytes.length * 2);
        for (byte b : bytes) sb.append(String.format(Locale.US, "%02x", b & 0xff));
        return sb.toString();
    }

    private static long dirSize(File f) {
        if (f == null || !f.exists()) return 0L;
        if (f.isFile()) return f.length();
        File[] children = f.listFiles();
        if (children == null) return 0L;
        long total = 0L;
        for (File c : children) total += dirSize(c);
        return total;
    }

    private static void deleteRecursive(File f) {
        if (f == null || !f.exists()) return;
        if (f.isDirectory()) {
            File[] children = f.listFiles();
            if (children != null) {
                for (File c : children) deleteRecursive(c);
            }
        }
        f.delete();
    }
}

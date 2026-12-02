package com.tecnocuache.yoli;

import android.content.Context;
import android.net.Uri;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import androidx.annotation.Nullable;
import java.io.File;
import java.io.FileInputStream;
import java.io.InputStream;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

// Servidor virtual local para WebView (sin red y sin restricciones CORS de file://).
// Sirve:
//   https://appassets.yoli.local/assets/... -> assets empaquetados en el APK (motores)
//   https://appassets.yoli.local/packs/...  -> paquetes descargados del CDN en filesDir/packs/
public final class LocalPackAssetHost {
    public static final String HOST = "appassets.yoli.local";
    public static final String ORIGIN = "https://" + HOST;
    public static final String INDEX_URL = ORIGIN + "/assets/index.html";

    private final Context appContext;
    private final String packsCanonRoot;

    public LocalPackAssetHost(Context ctx) {
        this.appContext = ctx.getApplicationContext();
        String root;
        try {
            root = PackManager.getPacksRoot(appContext).getCanonicalPath() + File.separator;
        } catch (Throwable ignored) {
            root = PackManager.getPacksRoot(appContext).getAbsolutePath() + File.separator;
        }
        this.packsCanonRoot = root;
    }

    public static String previewUrl(float aspect) {
        return String.format(Locale.US, "%s?previewAspect=%.3f", INDEX_URL, aspect);
    }

    // Ruta de la versión descargada que se está usando (puede ser la anterior mientras baja la nueva).
    public static String packBaseUrl(Context ctx, CatalogModels.CollectionInfo col) {
        if (col == null || col.bundled) return "";
        return "/packs/" + col.id + "/" + PackManager.getPackDir(ctx, col).getName() + "/";
    }

    @Nullable
    public WebResourceResponse intercept(@Nullable WebResourceRequest request) {
        if (request == null) return null;
        return intercept(request.getUrl());
    }

    @Nullable
    public WebResourceResponse intercept(@Nullable Uri uri) {
        if (uri == null || !HOST.equalsIgnoreCase(uri.getHost())) return null;
        String path = uri.getPath();
        if (path == null || path.contains("..")) return null;

        try {
            if (path.startsWith("/assets/")) {
                String rel = path.substring("/assets/".length());
                if (rel.isEmpty() || rel.startsWith("/")) return null;
                InputStream is = appContext.getAssets().open(rel);
                return buildResponse(rel, is);
            }
            if (path.startsWith("/packs/")) {
                String rel = path.substring("/packs/".length());
                if (rel.isEmpty() || rel.startsWith("/")) return null;
                File target = new File(PackManager.getPacksRoot(appContext), rel);
                String canon = target.getCanonicalPath();
                if (!canon.startsWith(packsCanonRoot) || !target.isFile()) {
                    return null;
                }
                return buildResponse(rel, new FileInputStream(target));
            }
        } catch (Throwable ignored) {
        }
        return null;
    }

    private WebResourceResponse buildResponse(String path, InputStream stream) {
        String mime = guessMime(path);
        String encoding = isTextMime(mime) ? "UTF-8" : null;
        WebResourceResponse resp = new WebResourceResponse(mime, encoding, stream);
        Map<String, String> headers = new HashMap<String, String>();
        headers.put("Access-Control-Allow-Origin", ORIGIN);
        headers.put("Cache-Control", "no-store");
        resp.setResponseHeaders(headers);
        return resp;
    }

    private static String guessMime(String path) {
        String p = path.toLowerCase(Locale.US);
        if (p.endsWith(".html") || p.endsWith(".htm")) return "text/html";
        if (p.endsWith(".js")) return "application/javascript";
        if (p.endsWith(".json")) return "application/json";
        if (p.endsWith(".css")) return "text/css";
        if (p.endsWith(".webp")) return "image/webp";
        if (p.endsWith(".png")) return "image/png";
        if (p.endsWith(".jpg") || p.endsWith(".jpeg")) return "image/jpeg";
        if (p.endsWith(".svg")) return "image/svg+xml";
        return "application/octet-stream";
    }

    private static boolean isTextMime(String mime) {
        return mime.startsWith("text/")
            || "application/javascript".equals(mime)
            || "application/json".equals(mime)
            || "image/svg+xml".equals(mime);
    }
}

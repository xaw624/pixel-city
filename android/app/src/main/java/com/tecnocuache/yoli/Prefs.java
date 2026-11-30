package com.tecnocuache.yoli;

import android.content.Context;
import android.content.SharedPreferences;
import androidx.annotation.Nullable;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONObject;

public final class Prefs {
    public static final String NAME = "yoli_prefs";

    public static final String KEY_COLLECTION = "collection";
    public static final String KEY_SCENE = "scene";
    public static final String KEY_ROTATE = "rotate";
    public static final String KEY_STATIC_MODE = "static_mode";
    public static final String KEY_CROP_MODE = "crop_mode";
    public static final String KEY_CROP_POS = "crop_pos";
    public static final String KEY_LOCK_CUSTOM = "lock_custom";
    public static final String KEY_LOCK_COLLECTION = "lock_collection";
    public static final String KEY_LOCK_SCENE = "lock_scene";
    public static final String KEY_LOCK_ROTATE = "lock_rotate";
    public static final String KEY_LOCK_STATIC = "lock_static";
    public static final String KEY_LOCK_CROP_MODE = "lock_crop_mode";
    public static final String KEY_LOCK_CROP_POS = "lock_crop_pos";
    public static final String KEY_LOCK_INDEX = "lock_index";
    public static final String[] SCENES = { "city", "beach", "mountain", "village", "farm", "cyber" };
    public static final String KEY_CITY = "city";
    public static final String KEY_LINES = "lines";
    public static final String KEY_FPS = "fps";
    public static final String KEY_TOUCH = "touch";
    public static final String KEY_REAL_WEATHER = "realweather";
    public static final String KEY_LOCATION = "location";
    public static final String KEY_NO_FLASH = "noflash";
    public static final String KEY_CLOCK12 = "clock12";
    public static final String KEY_FLYERS = "flyers";
    public static final String KEY_JETS = "jets";
    public static final String KEY_ODDITIES = "oddities";
    public static final String KEY_SEASONS = "seasons";
    public static final String KEY_ADS_REMOVED = "ads_removed";

    public static SharedPreferences get(Context ctx) {
        return ctx.getApplicationContext().getSharedPreferences(NAME, Context.MODE_PRIVATE);
    }

    public static boolean isAdsRemoved(Context ctx) {
        return get(ctx).getBoolean(KEY_ADS_REMOVED, false);
    }

    public static void setAdsRemoved(Context ctx, boolean removed) {
        get(ctx).edit().putBoolean(KEY_ADS_REMOVED, removed).apply();
    }

    public static String getCollection(Context ctx) {
        String s = get(ctx).getString(KEY_COLLECTION, CatalogModels.COLLECTION_PIXEL_CITY);
        return (s == null || s.isEmpty()) ? CatalogModels.COLLECTION_PIXEL_CITY : s;
    }

    public static String getLockCollection(Context ctx) {
        String s = get(ctx).getString(KEY_LOCK_COLLECTION, CatalogModels.COLLECTION_PIXEL_CITY);
        return (s == null || s.isEmpty()) ? CatalogModels.COLLECTION_PIXEL_CITY : s;
    }

    public static boolean isRealWeather(Context ctx) {
        return get(ctx).getBoolean(KEY_REAL_WEATHER, false);
    }

    public static String getLocation(Context ctx) {
        String s = get(ctx).getString(KEY_LOCATION, "");
        return s == null ? "" : s.trim();
    }

    public static boolean isLockCustom(Context ctx) {
        return get(ctx).getBoolean(KEY_LOCK_CUSTOM, false);
    }

    public static String getLockRotate(Context ctx) {
        String r = get(ctx).getString(KEY_LOCK_ROTATE, "off");
        return r == null ? "off" : r;
    }

    // Avanza al siguiente escenario desbloqueado de la colección de bloqueo (modo "unlock").
    public static void advanceLockScene(Context ctx) {
        SharedPreferences sp = get(ctx);
        CatalogModels.CatalogData cat = CatalogRepository.getCached(ctx);
        CatalogModels.CollectionInfo col = cat.findCollection(getLockCollection(ctx));
        List<CatalogModels.SceneInfo> unlocked = EntitlementManager.getUnlockedReadyScenes(ctx, col, cat);
        int count = unlocked.isEmpty() ? SCENES.length : unlocked.size();
        int next = (sp.getInt(KEY_LOCK_INDEX, 0) + 1) % Math.max(1, count);
        sp.edit().putInt(KEY_LOCK_INDEX, next).apply();
    }

    public static String toJson(Context ctx) {
        return toJson(ctx, false, null, null);
    }

    public static String toJson(Context ctx, boolean isLock) {
        return toJson(ctx, isLock, null, null);
    }

    // Genera el JSON de configuración para el WebView.
    // Si overrideCollection/overrideScene vienen definidos (vista previa en vivo de un escenario
    // bloqueado en Ajustes), permite mostrarlo sin guardarlo como fondo activo.
    public static String toJson(Context ctx, boolean isLock,
                                @Nullable String overrideCollectionId,
                                @Nullable String overrideSceneId) {
        SharedPreferences sp = get(ctx);
        CatalogModels.CatalogData catalog = CatalogRepository.getCached(ctx);
        boolean useLock = isLock && sp.getBoolean(KEY_LOCK_CUSTOM, false);

        String colId;
        String sceneId;
        String rotate;

        if (overrideCollectionId != null && overrideSceneId != null) {
            colId = overrideCollectionId;
            sceneId = overrideSceneId;
            rotate = "off";
        } else if (useLock) {
            colId = getLockCollection(ctx);
            String lr = getLockRotate(ctx);
            if ("unlock".equals(lr)) {
                CatalogModels.CollectionInfo c = catalog.findCollection(colId);
                List<CatalogModels.SceneInfo> unlocked = EntitlementManager.getUnlockedReadyScenes(ctx, c, catalog);
                if (!unlocked.isEmpty()) {
                    int idx = Math.abs(sp.getInt(KEY_LOCK_INDEX, 0)) % unlocked.size();
                    sceneId = unlocked.get(idx).id;
                } else {
                    colId = CatalogModels.COLLECTION_PIXEL_CITY;
                    int idx = Math.abs(sp.getInt(KEY_LOCK_INDEX, 0)) % SCENES.length;
                    sceneId = SCENES[idx];
                }
                rotate = "off";
            } else {
                sceneId = sp.getString(KEY_LOCK_SCENE, "mountain");
                rotate = lr;
            }
        } else {
            colId = getCollection(ctx);
            sceneId = sp.getString(KEY_SCENE, "city");
            rotate = sp.getString(KEY_ROTATE, "off");
        }

        // Validación de acceso y disponibilidad local para el fondo real (no vista previa temporal).
        CatalogModels.CollectionInfo col = catalog.findCollection(colId);
        if (col == null || (!col.bundled && !PackManager.isInstalled(ctx, col))) {
            col = catalog.findCollection(CatalogModels.COLLECTION_PIXEL_CITY);
            colId = CatalogModels.COLLECTION_PIXEL_CITY;
            sceneId = "city";
        }

        boolean isPreviewOverride = (overrideCollectionId != null && overrideSceneId != null);
        List<CatalogModels.SceneInfo> readyUnlocked = EntitlementManager.getUnlockedReadyScenes(ctx, col, catalog);

        if (!isPreviewOverride && col != null) {
            CatalogModels.SceneInfo chosen = col.findScene(sceneId);
            if (chosen == null || !EntitlementManager.isSceneUnlocked(ctx, col, chosen, catalog)) {
                if (!readyUnlocked.isEmpty()) {
                    sceneId = readyUnlocked.get(0).id;
                } else {
                    col = catalog.findCollection(CatalogModels.COLLECTION_PIXEL_CITY);
                    colId = CatalogModels.COLLECTION_PIXEL_CITY;
                    sceneId = "city";
                    readyUnlocked = EntitlementManager.getUnlockedReadyScenes(ctx, col, catalog);
                }
            }
        }

        JSONArray allowedArr = new JSONArray();
        if (isPreviewOverride) {
            allowedArr.put(sceneId);
        } else {
            for (CatalogModels.SceneInfo s : readyUnlocked) {
                allowedArr.put(s.id);
            }
            if (allowedArr.length() == 0) allowedArr.put("city");
        }

        String engine = (col != null) ? col.engine : CatalogModels.ENGINE_PIXEL_CITY;
        String packBaseUrl = (col != null && !col.bundled) ? LocalPackAssetHost.packBaseUrl(col) : "";

        JSONObject o = new JSONObject();
        try {
            o.put("collection", colId);
            o.put("engine", engine);
            o.put("packBaseUrl", packBaseUrl);
            o.put("scene", sceneId);
            o.put("allowedScenes", allowedArr);
            o.put("rotate", rotate);
            o.put("staticMode", useLock
                ? sp.getBoolean(KEY_LOCK_STATIC, true)
                : sp.getBoolean(KEY_STATIC_MODE, false));
            o.put("cropMode", useLock
                ? sp.getString(KEY_LOCK_CROP_MODE, "auto")
                : sp.getString(KEY_CROP_MODE, "auto"));
            o.put("cropPos", useLock
                ? sp.getFloat(KEY_LOCK_CROP_POS, 0.5f)
                : sp.getFloat(KEY_CROP_POS, 0.5f));
            o.put("isLock", isLock);
            o.put("city", sp.getInt(KEY_CITY, 0));
            o.put("lines", sp.getInt(KEY_LINES, 270));
            o.put("fps", sp.getInt(KEY_FPS, 12));
            o.put("touch", sp.getBoolean(KEY_TOUCH, true));
            o.put("realweather", sp.getBoolean(KEY_REAL_WEATHER, false));
            o.put("noflash", sp.getBoolean(KEY_NO_FLASH, false));
            o.put("clock12", sp.getBoolean(KEY_CLOCK12, false));
            o.put("flyers", sp.getBoolean(KEY_FLYERS, true));
            o.put("jets", sp.getBoolean(KEY_JETS, true));
            o.put("oddities", sp.getBoolean(KEY_ODDITIES, true));
            o.put("seasons", sp.getBoolean(KEY_SEASONS, true));
        } catch (Exception ignored) {
        }
        return o.toString();
    }
}

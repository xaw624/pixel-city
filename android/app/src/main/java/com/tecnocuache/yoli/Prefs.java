package com.tecnocuache.yoli;

import android.content.Context;
import android.content.SharedPreferences;
import org.json.JSONObject;

public final class Prefs {
    public static final String NAME = "yoli_prefs";

    public static final String KEY_SCENE = "scene";
    public static final String KEY_ROTATE = "rotate";
    public static final String KEY_STATIC_MODE = "static_mode";
    public static final String KEY_CROP_MODE = "crop_mode";
    public static final String KEY_CROP_POS = "crop_pos";
    public static final String KEY_LOCK_CUSTOM = "lock_custom";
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

    // Avanza al siguiente escenario de la pantalla de bloqueo (modo "unlock").
    public static void advanceLockScene(Context ctx) {
        SharedPreferences sp = get(ctx);
        int next = (sp.getInt(KEY_LOCK_INDEX, 0) + 1) % SCENES.length;
        sp.edit().putInt(KEY_LOCK_INDEX, next).apply();
    }

    public static String toJson(Context ctx) {
        return toJson(ctx, false);
    }

    public static String toJson(Context ctx, boolean isLock) {
        SharedPreferences sp = get(ctx);
        boolean useLock = isLock && sp.getBoolean(KEY_LOCK_CUSTOM, false);
        String scene;
        String rotate;
        if (useLock) {
            String lr = getLockRotate(ctx);
            if ("unlock".equals(lr)) {
                int idx = Math.abs(sp.getInt(KEY_LOCK_INDEX, 0)) % SCENES.length;
                scene = SCENES[idx];
                rotate = "off";
            } else {
                scene = sp.getString(KEY_LOCK_SCENE, "mountain");
                rotate = lr;
            }
        } else {
            scene = sp.getString(KEY_SCENE, "city");
            rotate = sp.getString(KEY_ROTATE, "off");
        }
        JSONObject o = new JSONObject();
        try {
            o.put("scene", scene);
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

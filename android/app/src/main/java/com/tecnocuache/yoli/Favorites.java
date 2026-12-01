package com.tecnocuache.yoli;

import android.content.Context;
import android.content.SharedPreferences;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

// Fondos favoritos ("colección:escena"), del más reciente al más viejo.
// Viven en su propio archivo de preferencias: si estuvieran en Prefs, cada ♥ dispararía
// onSharedPreferenceChanged en el fondo de pantalla y lo recargaría.
public final class Favorites {
    private static final String FILE = "favorites";
    private static final String KEY = "keys";

    private Favorites() {}

    private static SharedPreferences sp(Context ctx) {
        return ctx.getApplicationContext().getSharedPreferences(FILE, Context.MODE_PRIVATE);
    }

    public static List<String> list(Context ctx) {
        String raw = sp(ctx).getString(KEY, "");
        List<String> out = new ArrayList<String>();
        if (raw == null || raw.isEmpty()) return out;
        for (String k : raw.split("\n")) {
            if (!k.isEmpty() && !out.contains(k)) out.add(k);
        }
        return out;
    }

    public static boolean contains(Context ctx, String key) {
        return list(ctx).contains(key);
    }

    // Devuelve el estado nuevo (true = quedó en favoritos).
    public static boolean toggle(Context ctx, String key) {
        List<String> l = list(ctx);
        boolean now;
        if (l.remove(key)) {
            now = false;
        } else {
            l.add(0, key);
            now = true;
        }
        save(ctx, l);
        return now;
    }

    private static void save(Context ctx, List<String> keys) {
        StringBuilder sb = new StringBuilder();
        for (String k : keys) {
            if (sb.length() > 0) sb.append('\n');
            sb.append(k);
        }
        sp(ctx).edit().putString(KEY, sb.toString()).apply();
    }

    public static List<String> unmodifiable(Context ctx) {
        return Collections.unmodifiableList(list(ctx));
    }
}

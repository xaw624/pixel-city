package com.tecnocuache.yoli;

import android.content.Context;
import android.content.SharedPreferences;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.HashSet;
import java.util.Locale;
import java.util.Set;

// Monedas de Yoli: se ganan viendo anuncios con recompensa (siempre de uno en uno) y con un bono
// por abrir la app una vez al día; con SCENE_COST monedas se desbloquea una escena para siempre.
// Conviven con la prueba de 24 h por anuncio, la compra de la colección y Yoli Pro.
// Por ahora viven en el teléfono; cuando exista la cuenta de Yoli se respaldarán en el servidor.
public final class CoinManager {
    public static final int COINS_PER_AD = 1;
    public static final int DAILY_BONUS = 1;
    public static final int SCENE_COST = 3;

    private static final String KEY_COINS = "coins_balance";
    private static final String KEY_DAILY_DAY = "coins_daily_day";
    private static final String KEY_COIN_UNLOCKS = "coins_unlocked_scenes";
    private static final String KEY_WELCOME_DONE = "coins_welcome_done";

    private CoinManager() { }

    // Regalo de bienvenida, una sola vez por instalación (al llegar a la versión con monedas): las
    // escenas que la persona ya tiene puestas en inicio o bloqueo, o en favoritos, quedan suyas para
    // siempre. Así, si una colección pasa de gratis a "1 escena gratis + monedas", nadie pierde el
    // fondo que ya usa. Llamar antes de leer la configuración del fondo (actividad y servicio).
    public static synchronized void grantWelcomeUnlocks(Context ctx) {
        SharedPreferences sp = Prefs.get(ctx);
        if (sp.getBoolean(KEY_WELCOME_DONE, false)) return;
        Set<String> stored = sp.getStringSet(KEY_COIN_UNLOCKS, null);
        Set<String> set = new HashSet<String>();
        if (stored != null) set.addAll(stored);
        // Solo si ya había un fondo elegido (instalaciones nuevas no traen nada que conservar).
        if (sp.contains(Prefs.KEY_COLLECTION)) {
            set.add(sp.getString(Prefs.KEY_COLLECTION, "") + ":" + sp.getString(Prefs.KEY_SCENE, ""));
        }
        if (sp.getBoolean(Prefs.KEY_LOCK_CUSTOM, false) && sp.contains(Prefs.KEY_LOCK_COLLECTION)) {
            set.add(sp.getString(Prefs.KEY_LOCK_COLLECTION, "") + ":" + sp.getString(Prefs.KEY_LOCK_SCENE, ""));
        }
        set.addAll(Favorites.list(ctx));
        sp.edit().putStringSet(KEY_COIN_UNLOCKS, set).putBoolean(KEY_WELCOME_DONE, true).apply();
    }

    public static int getBalance(Context ctx) {
        return Math.max(0, Prefs.get(ctx).getInt(KEY_COINS, 0));
    }

    public static synchronized void add(Context ctx, int amount) {
        if (amount <= 0) return;
        SharedPreferences sp = Prefs.get(ctx);
        sp.edit().putInt(KEY_COINS, Math.max(0, sp.getInt(KEY_COINS, 0)) + amount).apply();
    }

    // Da el bono la primera vez que se abre la app cada día (según la fecha del teléfono).
    // Devuelve true si lo dio en esta llamada.
    public static synchronized boolean claimDailyBonus(Context ctx) {
        String today = new SimpleDateFormat("yyyyMMdd", Locale.US).format(new Date());
        SharedPreferences sp = Prefs.get(ctx);
        if (today.equals(sp.getString(KEY_DAILY_DAY, ""))) return false;
        sp.edit()
            .putString(KEY_DAILY_DAY, today)
            .putInt(KEY_COINS, Math.max(0, sp.getInt(KEY_COINS, 0)) + DAILY_BONUS)
            .apply();
        return true;
    }

    public static boolean isUnlocked(Context ctx, String collectionId, String sceneId) {
        if (collectionId == null || sceneId == null) return false;
        Set<String> set = Prefs.get(ctx).getStringSet(KEY_COIN_UNLOCKS, null);
        return set != null && set.contains(collectionId + ":" + sceneId);
    }

    public static boolean canAffordScene(Context ctx) {
        return getBalance(ctx) >= SCENE_COST;
    }

    // Cuántas monedas faltan para poder canjear una escena (0 si ya alcanza).
    public static int missingForScene(Context ctx) {
        return Math.max(0, SCENE_COST - getBalance(ctx));
    }

    // Canjea SCENE_COST monedas por la escena, para siempre. Devuelve false si no alcanzan
    // (o si ya estaba canjeada, en cuyo caso no cobra).
    public static synchronized boolean unlockScene(Context ctx, String collectionId, String sceneId) {
        if (collectionId == null || sceneId == null) return false;
        if (isUnlocked(ctx, collectionId, sceneId)) return false;
        SharedPreferences sp = Prefs.get(ctx);
        int balance = Math.max(0, sp.getInt(KEY_COINS, 0));
        if (balance < SCENE_COST) return false;
        Set<String> stored = sp.getStringSet(KEY_COIN_UNLOCKS, null);
        Set<String> set = new HashSet<String>();
        if (stored != null) set.addAll(stored);
        set.add(collectionId + ":" + sceneId);
        sp.edit()
            .putInt(KEY_COINS, balance - SCENE_COST)
            .putStringSet(KEY_COIN_UNLOCKS, set)
            .apply();
        return true;
    }
}

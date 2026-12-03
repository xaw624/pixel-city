package com.tecnocuache.yoli;

import android.content.Context;
import android.content.SharedPreferences;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.HashSet;
import java.util.Locale;
import java.util.Set;

// Monedas de Yoli: se ganan viendo anuncios con recompensa (siempre de uno en uno) y con el regalo
// diario de la racha semanal (DAILY_REWARDS); con SCENE_COST monedas se desbloquea una escena para siempre.
// Conviven con la prueba de 24 h por anuncio, la compra de la colección y Yoli Pro.
// Viven en el teléfono; con la cuenta de Yoli iniciada, cada cambio se manda también a la API
// (YoliAccount) y el saldo del servidor reemplaza al local cuando se sincroniza.
public final class CoinManager {
    public static final int COINS_PER_AD = 1;
    public static final int SCENE_COST = 3;

    public static final String KEY_COINS = "coins_balance";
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

    // Monedas por un anuncio con recompensa visto completo (con cuenta, la API también lo anota).
    public static synchronized void add(Context ctx, int amount) {
        if (amount <= 0) return;
        SharedPreferences sp = Prefs.get(ctx);
        sp.edit().putInt(KEY_COINS, Math.max(0, sp.getInt(KEY_COINS, 0)) + amount).apply();
        YoliAccount.recordAdReward(ctx);
    }

    // Saldo que manda el servidor (o 0 al cerrar sesión). No se anota en la cuenta.
    static synchronized void setBalanceFromServer(Context ctx, int balance) {
        SharedPreferences sp = Prefs.get(ctx);
        int v = Math.max(0, balance);
        if (sp.getInt(KEY_COINS, 0) != v) sp.edit().putInt(KEY_COINS, v).apply();
    }

    // Escenas canjeadas o regaladas ("colección:escena").
    static Set<String> getUnlockedKeys(Context ctx) {
        Set<String> stored = Prefs.get(ctx).getStringSet(KEY_COIN_UNLOCKS, null);
        Set<String> out = new HashSet<String>();
        if (stored != null) out.addAll(stored);
        return out;
    }

    // Suma las escenas desbloqueadas en la cuenta a las del teléfono (nunca quita ninguna).
    static synchronized void mergeUnlocks(Context ctx, Set<String> keys) {
        if (keys == null || keys.isEmpty()) return;
        Set<String> set = getUnlockedKeys(ctx);
        if (set.containsAll(keys)) return;
        set.addAll(keys);
        Prefs.get(ctx).edit().putStringSet(KEY_COIN_UNLOCKS, set).apply();
    }

    // ---------- Regalo diario con racha semanal ----------
    // Abrir la app días seguidos sube la racha: día 1 da DAILY_REWARDS[0], día 2 DAILY_REWARDS[1]...
    // hasta el día 7 (el cofre). Después empieza otra semana. Si se salta un día, vuelve al día 1.
    // La fecha es la del teléfono: si va hacia atrás respecto al último cobro, no se paga.
    public static final int[] DAILY_REWARDS = { 1, 1, 2, 2, 3, 3, 5 };

    private static final String KEY_DAILY_INDEX = "coins_daily_index";   // 0..6 del último día cobrado
    private static final String KEY_DAILY_SHOWN = "coins_daily_shown";   // fecha en que se mostró el calendario

    // Estado del calendario para hoy.
    public static final class DailyState {
        public final int dayIndex;        // casilla de hoy (0..6)
        public final boolean claimedToday;
        public final boolean canClaim;    // false si ya cobró o si la fecha va hacia atrás
        public final int reward;          // monedas de la casilla de hoy

        DailyState(int dayIndex, boolean claimedToday, boolean canClaim) {
            this.dayIndex = dayIndex;
            this.claimedToday = claimedToday;
            this.canClaim = canClaim;
            this.reward = DAILY_REWARDS[dayIndex];
        }
    }

    private static String dayKey(Date d) {
        return new SimpleDateFormat("yyyyMMdd", Locale.US).format(d);
    }

    private static String todayKey() {
        return dayKey(new Date());
    }

    private static String yesterdayKey() {
        java.util.Calendar c = java.util.Calendar.getInstance();
        c.add(java.util.Calendar.DAY_OF_YEAR, -1);
        return dayKey(c.getTime());
    }

    public static synchronized DailyState getDailyState(Context ctx) {
        SharedPreferences sp = Prefs.get(ctx);
        String today = todayKey();
        String last = sp.getString(KEY_DAILY_DAY, "");
        // Quien venía del regalo plano (sin índice) empieza su racha en el día 1.
        int lastIdx = Math.max(-1, Math.min(DAILY_REWARDS.length - 1, sp.getInt(KEY_DAILY_INDEX, -1)));
        if (today.equals(last)) return new DailyState(Math.max(0, lastIdx), true, false);
        if (!last.isEmpty() && today.compareTo(last) < 0) {
            // La fecha del teléfono va hacia atrás: se muestra la racha, pero no se paga.
            return new DailyState(Math.max(0, lastIdx), false, false);
        }
        int idx = yesterdayKey().equals(last) ? (lastIdx + 1) % DAILY_REWARDS.length : 0;
        return new DailyState(idx, false, true);
    }

    // La API respondió al regalo de hoy (con su racha): la casilla de hoy queda como cobrada con
    // el índice del servidor. Así el calendario coincide aunque se haya cobrado en otro teléfono.
    static synchronized void markDailyFromServer(Context ctx, int dayIndex) {
        int idx = Math.max(0, Math.min(DAILY_REWARDS.length - 1, dayIndex));
        String today = todayKey();
        Prefs.get(ctx).edit()
            .putString(KEY_DAILY_DAY, today)
            .putInt(KEY_DAILY_INDEX, idx)
            .putString(KEY_DAILY_SHOWN, today)
            .apply();
    }

    // Solo para pruebas (versión debug): finge que ayer se cobró el día lastIndex + 1 de la racha.
    // adb shell am start -n com.tecnocuache.yoli/.SettingsActivity --ei debug_streak 5  → hoy toca el cofre.
    public static synchronized void debugSetStreak(Context ctx, int lastIndex) {
        Prefs.get(ctx).edit()
            .putString(KEY_DAILY_DAY, yesterdayKey())
            .putInt(KEY_DAILY_INDEX, Math.max(0, Math.min(DAILY_REWARDS.length - 1, lastIndex)))
            .remove(KEY_DAILY_SHOWN)
            .apply();
    }

    // Cobra el regalo de hoy. Devuelve las monedas que dio (0 si no tocaba).
    public static synchronized int claimDaily(Context ctx) {
        DailyState st = getDailyState(ctx);
        if (!st.canClaim) return 0;
        SharedPreferences sp = Prefs.get(ctx);
        String today = todayKey();
        sp.edit()
            .putString(KEY_DAILY_DAY, today)
            .putInt(KEY_DAILY_INDEX, st.dayIndex)
            .putString(KEY_DAILY_SHOWN, today)
            .putInt(KEY_COINS, Math.max(0, sp.getInt(KEY_COINS, 0)) + st.reward)
            .apply();
        YoliAccount.recordDailyClaim(ctx);
        return st.reward;
    }

    // true la primera vez que se pregunta en el día y el regalo está pendiente: el calendario se
    // abre solo una vez al día (después queda el punto en la píldora de monedas).
    public static synchronized boolean shouldAutoShowDaily(Context ctx) {
        if (!getDailyState(ctx).canClaim) return false;
        SharedPreferences sp = Prefs.get(ctx);
        String today = todayKey();
        if (today.equals(sp.getString(KEY_DAILY_SHOWN, ""))) return false;
        sp.edit().putString(KEY_DAILY_SHOWN, today).apply();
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
        YoliAccount.recordUnlock(ctx, collectionId + ":" + sceneId);
        return true;
    }
}

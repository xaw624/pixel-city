package com.tecnocuache.yoli;

import android.content.Context;
import android.content.SharedPreferences;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.util.Base64;
import androidx.annotation.Nullable;
import java.io.IOException;
import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.regex.Pattern;
import org.json.JSONArray;
import org.json.JSONObject;

// Cuenta de Yoli (yoli-api): sesión, migración del teléfono y sincronización.
//
// Cómo funciona:
// - Sin sesión, todo sigue igual que antes (monedas, escenas y favoritos solo en el teléfono).
// - Al iniciar sesión por primera vez, lo del teléfono se sube una sola vez (POST /migracion, la
//   API acepta hasta 30 monedas). Después manda el servidor.
// - Con sesión, cada cambio se hace al momento en el teléfono (para que funcione sin internet) y
//   se anota en una cola: anuncio visto, regalo diario, escena canjeada, favoritos. La cola se
//   manda a la API en orden; al vaciarse se lee el respaldo y el saldo del servidor reemplaza al
//   local. Las escenas desbloqueadas se juntan (nunca se pierde una del teléfono).
// - La sesión vive en su propio archivo de preferencias: si estuviera en Prefs, cada cambio
//   recargaría el fondo de pantalla (onSharedPreferenceChanged).
public final class YoliAccount {
    public interface Callback {
        // ok = false trae un mensaje corto para el usuario (o null si no hace falta decir nada).
        void onDone(boolean ok, @Nullable String message);
    }

    private static final String FILE = "cuenta";
    private static final String KEY_TOKEN = "token";
    private static final String KEY_EMAIL = "correo";
    private static final String KEY_NAME = "nombre";
    private static final String KEY_QUEUE = "cola";
    private static final String KEY_LAST_SYNC = "ultima_sync";
    private static final String KEY_ID = "id";   // ID público de la cuenta (userId de AdMob SSV)

    private static final Pattern SCENE_KEY =
        Pattern.compile("^[a-z0-9][a-z0-9_-]{0,63}:[a-z0-9][a-z0-9_-]{0,63}$");
    private static final long MIN_SYNC_GAP_MS = 60_000L;

    private static final ExecutorService EXEC = Executors.newSingleThreadExecutor();
    private static final Handler MAIN = new Handler(Looper.getMainLooper());
    private static final Object LOCK = new Object();
    private static final SecureRandom RNG = new SecureRandom();
    // true mientras se aplican los ajustes del servidor. Los avisos de cambio de la actividad
    // llegan después, así que a veces se vuelven a subir iguales (no pasa nada).
    private static volatile boolean applyingSettings;
    // Se pone en true cuando los ajustes de la cuenta cambiaron los del teléfono (la actividad
    // se vuelve a armar para mostrarlos).
    private static volatile boolean settingsChanged;

    private YoliAccount() { }

    private static SharedPreferences sp(Context ctx) {
        return ctx.getApplicationContext().getSharedPreferences(FILE, Context.MODE_PRIVATE);
    }

    public static boolean isSignedIn(Context ctx) {
        return !sp(ctx).getString(KEY_TOKEN, "").isEmpty();
    }

    public static String getEmail(Context ctx) {
        return sp(ctx).getString(KEY_EMAIL, "");
    }

    public static String getName(Context ctx) {
        return sp(ctx).getString(KEY_NAME, "");
    }

    // userId para la verificación del lado del servidor de AdMob ("" sin sesión).
    public static String getSsvUserId(Context ctx) {
        return isSignedIn(ctx) ? sp(ctx).getString(KEY_ID, "") : "";
    }

    // true una vez si los ajustes de la cuenta cambiaron los del teléfono.
    public static boolean consumeSettingsChanged() {
        boolean v = settingsChanged;
        settingsChanged = false;
        return v;
    }

    // ---------- Inicio y cierre de sesión ----------

    // Recibe el ID token de "Iniciar sesión con Google" y abre la sesión en la API.
    public static void signInWithGoogle(Context ctx, final String idToken, final Callback cb) {
        final Context app = ctx.getApplicationContext();
        EXEC.execute(new Runnable() {
            @Override
            public void run() {
                try {
                    JSONObject body = new JSONObject()
                        .put("id_token", idToken)
                        .put("dispositivo", deviceName());
                    ApiClient.Response r = ApiClient.call("POST", "auth/google", body, null);
                    if (!r.ok()) {
                        post(cb, false, app.getString(R.string.account_error_server, r.error()));
                        return;
                    }
                    String token = r.json.optString("token", "");
                    JSONObject u = r.json.optJSONObject("usuario");
                    if (token.isEmpty() || u == null) {
                        post(cb, false, app.getString(R.string.account_error_server, "sin_token"));
                        return;
                    }
                    synchronized (LOCK) {
                        sp(app).edit()
                            .putString(KEY_TOKEN, token)
                            .putString(KEY_EMAIL, u.optString("correo", ""))
                            .putString(KEY_NAME, u.optString("nombre", ""))
                            .putString(KEY_ID, u.optString("id", ""))
                            .putString(KEY_QUEUE, "[]")
                            .remove(KEY_LAST_SYNC)
                            .apply();
                    }

                    // Primera vez de la cuenta: se sube lo del teléfono. Si ya había migrado
                    // (otro teléfono), manda lo del servidor y aquí solo se suman los favoritos.
                    JSONObject state;
                    int accepted = -1;
                    if (!r.json.optBoolean("migrado", true)) {
                        ApiClient.Response m = ApiClient.call("POST", "migracion", migrationBody(app), token);
                        if (!m.ok()) {
                            post(cb, false, app.getString(R.string.account_error_server, m.error()));
                            return;
                        }
                        state = m.json;
                        if (m.json.optBoolean("aplicada", false)) accepted = m.json.optInt("monedas_aceptadas", 0);
                    } else {
                        ApiClient.Response s = ApiClient.call("GET", "respaldo", null, token);
                        if (!s.ok()) {
                            post(cb, false, app.getString(R.string.account_error_server, s.error()));
                            return;
                        }
                        state = s.json;
                    }
                    applyState(app, state, true);
                    String msg = accepted >= 0
                        ? app.getString(R.string.account_migrated_toast, accepted, CoinManager.getBalance(app))
                        : app.getString(R.string.account_restored_toast, CoinManager.getBalance(app));
                    post(cb, true, msg);
                } catch (IOException e) {
                    post(cb, false, app.getString(R.string.account_error_network));
                } catch (Exception e) {
                    post(cb, false, app.getString(R.string.account_error_server, e.getClass().getSimpleName()));
                }
            }
        });
    }

    // Cierra la sesión. Las monedas se quedan en la cuenta (en el teléfono vuelven a 0); las
    // escenas desbloqueadas y los favoritos se quedan también en el teléfono.
    public static void signOut(Context ctx, final Callback cb) {
        final Context app = ctx.getApplicationContext();
        EXEC.execute(new Runnable() {
            @Override
            public void run() {
                String token = sp(app).getString(KEY_TOKEN, "");
                // Primero se intenta mandar lo pendiente para no perder monedas ganadas sin internet.
                try {
                    flushQueue(app);
                } catch (Exception ignored) {
                }
                try {
                    if (!token.isEmpty()) ApiClient.call("POST", "auth/salir", null, token);
                } catch (Exception ignored) {
                    // Sin internet: la sesión del servidor vence sola.
                }
                clearLocal(app);
                post(cb, true, null);
            }
        });
    }

    // Borra la cuenta y todo lo que la API guarda de ella. No se puede deshacer.
    public static void deleteAccount(Context ctx, final Callback cb) {
        final Context app = ctx.getApplicationContext();
        EXEC.execute(new Runnable() {
            @Override
            public void run() {
                String token = sp(app).getString(KEY_TOKEN, "");
                try {
                    ApiClient.Response r = ApiClient.call("DELETE", "yo", null, token);
                    if (!r.ok() && r.code != 401) {
                        post(cb, false, app.getString(R.string.account_error_server, r.error()));
                        return;
                    }
                    clearLocal(app);
                    post(cb, true, null);
                } catch (IOException e) {
                    post(cb, false, app.getString(R.string.account_error_network));
                }
            }
        });
    }

    private static void clearLocal(Context app) {
        synchronized (LOCK) {
            sp(app).edit().clear().apply();
        }
        CoinManager.setBalanceFromServer(app, 0);
    }

    // ---------- Cola de cambios ----------

    public static void recordAdReward(Context ctx) {
        enqueue(ctx, op("anuncio", "transaccion", randomId()));
    }

    public static void recordDailyClaim(Context ctx) {
        enqueue(ctx, op("diario", null, null));
    }

    public static void recordUnlock(Context ctx, String sceneKey) {
        enqueue(ctx, op("canje", "clave", sceneKey));
    }

    public static void recordFavorites(Context ctx) {
        enqueue(ctx, op("favoritos", null, null));
    }

    // Un ajuste de los que viajan con la cuenta cambió en el teléfono.
    public static void recordSettings(Context ctx) {
        if (applyingSettings) return;
        enqueue(ctx, op("ajustes", null, null));
    }

    private static JSONObject op(String type, @Nullable String key, @Nullable String value) {
        JSONObject o = new JSONObject();
        try {
            o.put("t", type);
            if (key != null) o.put(key, value);
        } catch (Exception ignored) {
        }
        return o;
    }

    private static void enqueue(Context ctx, JSONObject o) {
        if (!isSignedIn(ctx)) return;
        Context app = ctx.getApplicationContext();
        synchronized (LOCK) {
            JSONArray q = readQueue(app);
            // Favoritos y ajustes se mandan completos: basta uno pendiente de cada uno.
            String t = o.optString("t");
            if ("favoritos".equals(t) || "ajustes".equals(t)) {
                for (int i = 0; i < q.length(); i++) {
                    if (t.equals(q.optJSONObject(i).optString("t"))) return;
                }
            }
            q.put(o);
            sp(app).edit().putString(KEY_QUEUE, q.toString()).apply();
        }
        sync(app, true, null);
    }

    private static JSONArray readQueue(Context app) {
        try {
            return new JSONArray(sp(app).getString(KEY_QUEUE, "[]"));
        } catch (Exception e) {
            return new JSONArray();
        }
    }

    // Quita la primera operación de la cola (la que se acaba de mandar).
    private static void dropFirst(Context app) {
        synchronized (LOCK) {
            JSONArray q = readQueue(app);
            JSONArray rest = new JSONArray();
            for (int i = 1; i < q.length(); i++) rest.put(q.opt(i));
            sp(app).edit().putString(KEY_QUEUE, rest.toString()).apply();
        }
    }

    // ---------- Sincronización ----------

    // Manda la cola y, si quedó vacía, trae el respaldo del servidor. force = false respeta un
    // mínimo de un minuto entre lecturas (para llamarlo en cada onResume sin pena).
    public static void sync(Context ctx, final boolean force, @Nullable final Callback cb) {
        final Context app = ctx.getApplicationContext();
        if (!isSignedIn(app)) {
            if (cb != null) post(cb, false, null);
            return;
        }
        EXEC.execute(new Runnable() {
            @Override
            public void run() {
                try {
                    boolean empty = flushQueue(app);
                    // Sesiones de antes de guardar el ID (para AdMob SSV): se pide una vez.
                    if (isSignedIn(app) && sp(app).getString(KEY_ID, "").isEmpty()) {
                        ApiClient.Response yo = ApiClient.call("GET", "yo", null, token(app));
                        JSONObject u = yo.ok() ? yo.json.optJSONObject("usuario") : null;
                        if (u != null) sp(app).edit().putString(KEY_ID, u.optString("id", "")).apply();
                    }
                    long last = sp(app).getLong(KEY_LAST_SYNC, 0L);
                    long now = System.currentTimeMillis();
                    if (empty && isSignedIn(app) && (force || now - last > MIN_SYNC_GAP_MS || now < last)) {
                        ApiClient.Response r = ApiClient.call("GET", "respaldo", null, token(app));
                        if (r.code == 401) {
                            expired(app);
                        } else if (r.ok()) {
                            applyState(app, r.json, false);
                            sp(app).edit().putLong(KEY_LAST_SYNC, now).apply();
                        }
                    }
                    if (cb != null) post(cb, true, null);
                } catch (IOException e) {
                    if (cb != null) post(cb, false, null);
                }
            }
        });
    }

    private static String token(Context app) {
        return sp(app).getString(KEY_TOKEN, "");
    }

    // Devuelve true si la cola quedó vacía. Sin internet lanza IOException y la cola se queda.
    private static boolean flushQueue(Context app) throws IOException {
        while (isSignedIn(app)) {
            JSONObject o;
            synchronized (LOCK) {
                JSONArray q = readQueue(app);
                if (q.length() == 0) return true;
                o = q.optJSONObject(0);
            }
            if (o == null) {
                dropFirst(app);
                continue;
            }
            ApiClient.Response r = send(app, o);
            if (r == null) {
                dropFirst(app);
                continue;
            }
            if (r.code == 401) {
                expired(app);
                return false;
            }
            // Error del servidor o demasiadas peticiones: se reintenta después.
            if (r.code >= 500 || r.code == 429 && "demasiadas_peticiones".equals(r.error())) return false;
            if (r.ok() && "diario".equals(o.optString("t")) && r.json.has("indice")) {
                CoinManager.markDailyFromServer(app, r.json.optInt("indice", 0));
            }
            // Modo SSV: la moneda la acredita el aviso de AdMob, que llega unos segundos después.
            if (r.code == 409 && "monedas_por_ssv".equals(r.error())) {
                MAIN.postDelayed(new Runnable() {
                    @Override
                    public void run() {
                        sync(app, true, null);
                    }
                }, 8000L);
            }
            // 2xx o un rechazo definitivo (saldo insuficiente, tope del día, etc.): se quita.
            dropFirst(app);
        }
        return false;
    }

    @Nullable
    private static ApiClient.Response send(Context app, JSONObject o) throws IOException {
        String t = o.optString("t");
        String token = token(app);
        try {
            switch (t) {
                case "anuncio":
                    return ApiClient.call("POST", "monedas/anuncio",
                        new JSONObject().put("transaccion", o.optString("transaccion")), token);
                case "diario":
                    return ApiClient.call("POST", "monedas/diario", new JSONObject(), token);
                case "canje": {
                    String key = o.optString("clave");
                    if (!SCENE_KEY.matcher(key).matches()) return null;
                    String[] p = key.split(":", 2);
                    return ApiClient.call("POST", "desbloqueos/" + p[0] + "/" + p[1], new JSONObject(), token);
                }
                case "favoritos":
                    return ApiClient.call("PUT", "favoritos",
                        new JSONObject().put("favoritos", new JSONArray(validKeys(Favorites.list(app)))), token);
                case "ajustes":
                    // Sin `version`: gana el último que guarda.
                    return ApiClient.call("PUT", "ajustes",
                        new JSONObject().put("datos", Prefs.exportAccountSettings(app)), token);
                default:
                    return null;
            }
        } catch (org.json.JSONException e) {
            return null;
        }
    }

    // La sesión ya no vale (venció o se cerró desde otro lado): se cierra aquí también.
    private static void expired(Context app) {
        clearLocal(app);
    }

    private static JSONObject migrationBody(Context app) throws org.json.JSONException {
        return new JSONObject()
            .put("monedas", CoinManager.getBalance(app))
            .put("desbloqueos", new JSONArray(validKeys(CoinManager.getUnlockedKeys(app))))
            .put("favoritos", new JSONArray(validKeys(Favorites.list(app))))
            .put("ajustes", Prefs.exportAccountSettings(app));
    }

    private static List<String> validKeys(Iterable<String> keys) {
        List<String> out = new ArrayList<String>();
        for (String k : keys) {
            if (k != null && SCENE_KEY.matcher(k).matches() && !out.contains(k)) out.add(k);
            if (out.size() >= 500) break;
        }
        return out;
    }

    // Aplica el respaldo del servidor. El saldo solo se toma si no hay nada pendiente en la cola
    // (si no, faltarían las monedas que aún no llegan). firstTime: los favoritos se juntan (los
    // del servidor primero) y se suben si cambió algo; después, la lista del servidor manda.
    private static void applyState(Context app, JSONObject st, boolean firstTime) {
        boolean queueEmpty;
        synchronized (LOCK) {
            queueEmpty = readQueue(app).length() == 0;
        }
        if (queueEmpty && st.has("saldo")) {
            CoinManager.setBalanceFromServer(app, st.optInt("saldo", 0));
        }

        JSONArray des = st.optJSONArray("desbloqueos");
        if (des != null) {
            Set<String> set = new HashSet<String>();
            for (int i = 0; i < des.length(); i++) set.add(des.optString(i));
            CoinManager.mergeUnlocks(app, set);
        }

        // Ajustes: al iniciar sesión mandan los de la cuenta (si los hay; si no, se suben los del
        // teléfono). Después, cada cambio del teléfono se sube (recordSettings).
        if (firstTime) {
            JSONObject aj = st.optJSONObject("ajustes");
            JSONObject datos = aj != null ? aj.optJSONObject("datos") : null;
            if (datos != null) {
                applyingSettings = true;
                try {
                    if (Prefs.importAccountSettings(app, datos)) settingsChanged = true;
                } finally {
                    applyingSettings = false;
                }
            } else {
                recordSettings(app);
            }
        }

        JSONArray fav = st.optJSONArray("favoritos");
        if (fav != null && (queueEmpty || firstTime)) {
            List<String> server = new ArrayList<String>();
            for (int i = 0; i < fav.length(); i++) server.add(fav.optString(i));
            if (firstTime) {
                List<String> merged = new ArrayList<String>(server);
                for (String k : Favorites.list(app)) {
                    if (!merged.contains(k)) merged.add(k);
                }
                Favorites.replace(app, merged);
                if (!validKeys(merged).equals(server)) recordFavorites(app);
            } else {
                Favorites.replace(app, server);
            }
        }
    }

    // ---------- Utilidades ----------

    private static String deviceName() {
        String s = (Build.MANUFACTURER + " " + Build.MODEL).trim();
        return s.length() > 100 ? s.substring(0, 100) : s;
    }

    private static String randomId() {
        byte[] b = new byte[16];
        RNG.nextBytes(b);
        return Base64.encodeToString(b, Base64.URL_SAFE | Base64.NO_PADDING | Base64.NO_WRAP);
    }

    private static void post(final Callback cb, final boolean ok, @Nullable final String msg) {
        if (cb == null) return;
        MAIN.post(new Runnable() {
            @Override
            public void run() {
                cb.onDone(ok, msg);
            }
        });
    }
}

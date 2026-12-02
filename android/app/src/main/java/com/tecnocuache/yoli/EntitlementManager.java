package com.tecnocuache.yoli;

import android.content.Context;
import android.content.SharedPreferences;
import androidx.annotation.Nullable;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashSet;
import java.util.Iterator;
import java.util.List;
import java.util.Set;
import org.json.JSONObject;

// Fuente única de verdad para permisos de acceso:
// - Quitar anuncios (remove_ads o Yoli Pro)
// - Pase Yoli Pro (vitalicio o suscripción mensual/anual)
// - Paquetes individuales por colección (pack_<id>)
// - Desbloqueos temporales por anuncio recompensado (rewardHours)
// - Escenas canjeadas con monedas, para siempre (CoinManager)
public final class EntitlementManager {
    private static final String KEY_OWNED_SKUS = "owned_skus";
    private static final String KEY_REWARD_UNLOCKS = "reward_unlocks";

    public static Set<String> getOwnedSkus(Context ctx) {
        SharedPreferences sp = Prefs.get(ctx);
        Set<String> stored = sp.getStringSet(KEY_OWNED_SKUS, null);
        Set<String> out = new HashSet<String>();
        if (stored != null) out.addAll(stored);
        // Compatibilidad con la versión 1.4.0 que solo guardaba ads_removed.
        if (sp.getBoolean(Prefs.KEY_ADS_REMOVED, false)) {
            out.add(BuildConfig.IAP_REMOVE_ADS_ID);
        }
        return out;
    }

    public static void syncOwnedSkus(Context ctx, Set<String> activeSkus) {
        Set<String> clean = new HashSet<String>();
        if (activeSkus != null) clean.addAll(activeSkus);
        boolean adsOff = clean.contains(BuildConfig.IAP_REMOVE_ADS_ID)
            || isProSkuSet(clean, null);
        Prefs.get(ctx).edit()
            .putStringSet(KEY_OWNED_SKUS, clean)
            .putBoolean(Prefs.KEY_ADS_REMOVED, adsOff)
            .apply();
    }

    public static void addOwnedSku(Context ctx, String sku) {
        if (sku == null || sku.trim().isEmpty()) return;
        Set<String> set = getOwnedSkus(ctx);
        set.add(sku.trim());
        syncOwnedSkus(ctx, set);
    }

    public static boolean ownsSku(Context ctx, @Nullable String sku) {
        if (sku == null || sku.trim().isEmpty()) return false;
        return getOwnedSkus(ctx).contains(sku.trim());
    }

    public static boolean isPro(Context ctx, @Nullable CatalogModels.CatalogData catalog) {
        return isProSkuSet(getOwnedSkus(ctx), catalog);
    }

    private static boolean isProSkuSet(Set<String> owned, @Nullable CatalogModels.CatalogData catalog) {
        String life = catalog != null ? catalog.proLifetimeSku : BuildConfig.IAP_PRO_LIFETIME_ID;
        String mon = catalog != null ? catalog.proMonthlySku : BuildConfig.SUB_PRO_MONTHLY_ID;
        String yr = catalog != null ? catalog.proYearlySku : BuildConfig.SUB_PRO_YEARLY_ID;
        return owned.contains(life)
            || owned.contains(mon)
            || owned.contains(yr)
            || owned.contains(BuildConfig.IAP_PRO_LIFETIME_ID)
            || owned.contains(BuildConfig.SUB_PRO_MONTHLY_ID)
            || owned.contains(BuildConfig.SUB_PRO_YEARLY_ID);
    }

    public static boolean isAdsRemoved(Context ctx) {
        Set<String> owned = getOwnedSkus(ctx);
        return Prefs.isAdsRemoved(ctx)
            || owned.contains(BuildConfig.IAP_REMOVE_ADS_ID)
            || isProSkuSet(owned, null);
    }

    public static boolean ownsCollection(Context ctx, @Nullable CatalogModels.CollectionInfo col,
                                         @Nullable CatalogModels.CatalogData catalog) {
        if (col == null) return false;
        if (col.isComingSoon()) return false;
        if (col.isFree()) return true;
        if (isPro(ctx, catalog)) return true;
        if (CatalogModels.ACCESS_PAID.equals(col.access) && col.sku != null) {
            return ownsSku(ctx, col.sku);
        }
        return false;
    }

    public static boolean isSceneUnlocked(Context ctx, @Nullable CatalogModels.CollectionInfo col,
                                          @Nullable CatalogModels.SceneInfo scene,
                                          @Nullable CatalogModels.CatalogData catalog) {
        if (col == null || scene == null) return false;
        if (col.isComingSoon()) return false;
        if (ownsCollection(ctx, col, catalog)) return true;
        if (scene.freeSample) return true;
        if (CoinManager.isUnlocked(ctx, col.id, scene.id)) return true;
        return getRewardRemainingMs(ctx, col.id, scene.id) > 0L;
    }

    public static void grantRewardUnlock(Context ctx, String collectionId, String sceneId, int hours) {
        if (collectionId == null || sceneId == null || hours <= 0) return;
        long now = System.currentTimeMillis();
        long expiresAt = now + hours * 3600L * 1000L;
        String key = collectionId + ":" + sceneId;
        try {
            JSONObject map = loadRewardMap(ctx);
            pruneExpired(map, now);
            long existing = map.optLong(key, 0L);
            map.put(key, Math.max(existing, expiresAt));
            Prefs.get(ctx).edit().putString(KEY_REWARD_UNLOCKS, map.toString()).apply();
        } catch (Throwable ignored) {
        }
    }

    public static long getRewardRemainingMs(Context ctx, String collectionId, String sceneId) {
        if (collectionId == null || sceneId == null) return 0L;
        long now = System.currentTimeMillis();
        JSONObject map = loadRewardMap(ctx);
        long expiresAt = map.optLong(collectionId + ":" + sceneId, 0L);
        return Math.max(0L, expiresAt - now);
    }

    public static String formatRemainingHours(Context ctx, long remainingMs) {
        if (remainingMs <= 0L) return "";
        long mins = (remainingMs + 59_999L) / 60_000L;
        if (mins < 60L) {
            return mins + "m";
        }
        long hours = (mins + 59L) / 60L;
        return hours + "h";
    }

    public static List<CatalogModels.SceneInfo> getUnlockedReadyScenes(
            Context ctx, @Nullable CatalogModels.CollectionInfo col,
            @Nullable CatalogModels.CatalogData catalog) {
        if (col == null) return Collections.emptyList();
        if (!col.bundled && !PackManager.isInstalled(ctx, col)) {
            return Collections.emptyList();
        }
        List<CatalogModels.SceneInfo> out = new ArrayList<CatalogModels.SceneInfo>();
        for (CatalogModels.SceneInfo s : col.scenes) {
            if (isSceneUnlocked(ctx, col, s, catalog)) {
                out.add(s);
            }
        }
        return out;
    }

    private static JSONObject loadRewardMap(Context ctx) {
        String raw = Prefs.get(ctx).getString(KEY_REWARD_UNLOCKS, "");
        if (raw == null || raw.isEmpty()) return new JSONObject();
        try {
            return new JSONObject(raw);
        } catch (Throwable ignored) {
            return new JSONObject();
        }
    }

    private static void pruneExpired(JSONObject map, long now) {
        List<String> stale = new ArrayList<String>();
        Iterator<String> it = map.keys();
        while (it.hasNext()) {
            String k = it.next();
            if (map.optLong(k, 0L) <= now) stale.add(k);
        }
        for (String k : stale) map.remove(k);
    }
}

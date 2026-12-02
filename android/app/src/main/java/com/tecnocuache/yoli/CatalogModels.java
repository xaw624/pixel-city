package com.tecnocuache.yoli;

import android.content.Context;
import androidx.annotation.Nullable;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import org.json.JSONArray;
import org.json.JSONObject;

// Modelos del catálogo de colecciones y escenarios (locales y descargables desde CDN).
public final class CatalogModels {
    public static final String COLLECTION_PIXEL_CITY = "pixel_city";

    public static final String ENGINE_PIXEL_CITY = "pixel-city";
    public static final String ENGINE_PARALLAX_LIVE = "parallax-live";

    public static final String ACCESS_FREE = "free";
    public static final String ACCESS_PAID = "paid";
    public static final String ACCESS_PRO_ONLY = "pro_only";
    public static final String ACCESS_COMING_SOON = "coming_soon";

    public static final class CatalogData {
        public final int schemaVersion;
        public final String updatedAt;
        public final String proLifetimeSku;
        public final String proMonthlySku;
        public final String proYearlySku;
        public final List<CollectionInfo> collections;
        // versionCode mínimo de la app: las versiones menores deben actualizarse (0 = no obliga).
        public final int minVersionCode;

        public CatalogData(int schemaVersion, String updatedAt,
                           String proLifetimeSku, String proMonthlySku, String proYearlySku,
                           List<CollectionInfo> collections) {
            this(schemaVersion, updatedAt, proLifetimeSku, proMonthlySku, proYearlySku, collections, 0);
        }

        public CatalogData(int schemaVersion, String updatedAt,
                           String proLifetimeSku, String proMonthlySku, String proYearlySku,
                           List<CollectionInfo> collections, int minVersionCode) {
            this.minVersionCode = Math.max(0, minVersionCode);
            this.schemaVersion = schemaVersion;
            this.updatedAt = updatedAt == null ? "" : updatedAt;
            this.proLifetimeSku = nonEmptyOr(proLifetimeSku, BuildConfig.IAP_PRO_LIFETIME_ID);
            this.proMonthlySku = nonEmptyOr(proMonthlySku, BuildConfig.SUB_PRO_MONTHLY_ID);
            this.proYearlySku = nonEmptyOr(proYearlySku, BuildConfig.SUB_PRO_YEARLY_ID);
            this.collections = Collections.unmodifiableList(new ArrayList<CollectionInfo>(collections));
        }

        @Nullable
        public CollectionInfo findCollection(String id) {
            if (id == null) return null;
            for (CollectionInfo c : collections) {
                if (c.id.equals(id)) return c;
            }
            return null;
        }

        @Nullable
        public SceneInfo findScene(String collectionId, String sceneId) {
            CollectionInfo c = findCollection(collectionId);
            if (c == null || sceneId == null) return null;
            return c.findScene(sceneId);
        }

        public Set<String> getAllInAppSkus() {
            Set<String> out = new HashSet<String>();
            out.add(BuildConfig.IAP_REMOVE_ADS_ID);
            if (!proLifetimeSku.isEmpty()) out.add(proLifetimeSku);
            for (CollectionInfo c : collections) {
                if (c.sku != null && !c.sku.isEmpty()) out.add(c.sku);
            }
            return out;
        }

        public Set<String> getAllSubSkus() {
            Set<String> out = new HashSet<String>();
            if (!proMonthlySku.isEmpty()) out.add(proMonthlySku);
            if (!proYearlySku.isEmpty()) out.add(proYearlySku);
            return out;
        }
    }

    public static final class CollectionInfo {
        public final String id;
        public final String engine;
        public final int minEngineVersion;
        public final boolean bundled;
        public final String access;
        @Nullable public final String sku;
        public final int rewardHours;
        public final String titleEs;
        public final String titleEn;
        public final String subtitleEs;
        public final String subtitleEn;
        public final String badgeEs;
        public final String badgeEn;
        public final String coverUrl;
        public final int coverRes;
        public final int packVersion;
        public final String packUrl;
        public final long packSizeBytes;
        public final String packSha256;
        public final List<SceneInfo> scenes;
        // Etiquetas opcionales del catálogo ("tags": ["espacio", "noche"]) para buscar y filtrar.
        public final List<String> tags;

        public CollectionInfo(
                String id, String engine, int minEngineVersion, boolean bundled,
                String access, @Nullable String sku, int rewardHours,
                String titleEs, String titleEn,
                String subtitleEs, String subtitleEn,
                String badgeEs, String badgeEn,
                String coverUrl, int coverRes,
                int packVersion, String packUrl, long packSizeBytes, String packSha256,
                List<SceneInfo> scenes) {
            this(id, engine, minEngineVersion, bundled, access, sku, rewardHours, titleEs, titleEn,
                subtitleEs, subtitleEn, badgeEs, badgeEn, coverUrl, coverRes,
                packVersion, packUrl, packSizeBytes, packSha256, scenes, null);
        }

        public CollectionInfo(
                String id, String engine, int minEngineVersion, boolean bundled,
                String access, @Nullable String sku, int rewardHours,
                String titleEs, String titleEn,
                String subtitleEs, String subtitleEn,
                String badgeEs, String badgeEn,
                String coverUrl, int coverRes,
                int packVersion, String packUrl, long packSizeBytes, String packSha256,
                List<SceneInfo> scenes, @Nullable List<String> tags) {
            this.id = id;
            this.engine = engine;
            this.minEngineVersion = minEngineVersion;
            this.bundled = bundled;
            this.access = access;
            this.sku = (sku == null || sku.trim().isEmpty()) ? null : sku.trim();
            this.rewardHours = Math.max(0, rewardHours);
            this.titleEs = titleEs;
            this.titleEn = titleEn;
            this.subtitleEs = subtitleEs;
            this.subtitleEn = subtitleEn;
            this.badgeEs = badgeEs == null ? "" : badgeEs;
            this.badgeEn = badgeEn == null ? "" : badgeEn;
            this.coverUrl = coverUrl == null ? "" : coverUrl;
            this.coverRes = coverRes;
            this.packVersion = Math.max(1, packVersion);
            this.packUrl = packUrl == null ? "" : packUrl;
            this.packSizeBytes = Math.max(0L, packSizeBytes);
            this.packSha256 = packSha256 == null ? "" : packSha256.trim().toLowerCase(Locale.US);
            this.scenes = Collections.unmodifiableList(new ArrayList<SceneInfo>(scenes));
            this.tags = tags == null ? Collections.<String>emptyList()
                : Collections.unmodifiableList(new ArrayList<String>(tags));
        }

        public boolean isFree() {
            return ACCESS_FREE.equals(access);
        }

        public boolean isComingSoon() {
            return ACCESS_COMING_SOON.equals(access);
        }

        public boolean isEngineSupported() {
            boolean known = ENGINE_PIXEL_CITY.equals(engine) || ENGINE_PARALLAX_LIVE.equals(engine);
            return known && minEngineVersion <= BuildConfig.ENGINE_VERSION;
        }

        public String getTitle(Context ctx) {
            return isSpanish(ctx) ? nonEmptyOr(titleEs, titleEn) : nonEmptyOr(titleEn, titleEs);
        }

        public String getSubtitle(Context ctx) {
            return isSpanish(ctx) ? nonEmptyOr(subtitleEs, subtitleEn) : nonEmptyOr(subtitleEn, subtitleEs);
        }

        public String getBadge(Context ctx) {
            return isSpanish(ctx) ? nonEmptyOr(badgeEs, badgeEn) : nonEmptyOr(badgeEn, badgeEs);
        }

        @Nullable
        public SceneInfo findScene(String sceneId) {
            if (sceneId == null) return null;
            for (SceneInfo s : scenes) {
                if (s.id.equals(sceneId)) return s;
            }
            return null;
        }
    }

    public static final class SceneInfo {
        public final String id;
        public final String collectionId;
        public final String titleEs;
        public final String titleEn;
        public final String thumbUrl;
        public final int bundledThumbRes;
        public final float heroX;
        public final boolean freeSample;
        public final List<String> tags;

        public SceneInfo(String id, String collectionId, String titleEs, String titleEn,
                         String thumbUrl, int bundledThumbRes, float heroX, boolean freeSample) {
            this(id, collectionId, titleEs, titleEn, thumbUrl, bundledThumbRes, heroX, freeSample, null);
        }

        public SceneInfo(String id, String collectionId, String titleEs, String titleEn,
                         String thumbUrl, int bundledThumbRes, float heroX, boolean freeSample,
                         @Nullable List<String> tags) {
            this.id = id;
            this.collectionId = collectionId;
            this.titleEs = titleEs;
            this.titleEn = titleEn;
            this.thumbUrl = thumbUrl == null ? "" : thumbUrl;
            this.bundledThumbRes = bundledThumbRes;
            this.heroX = Math.max(0f, Math.min(1f, heroX));
            this.freeSample = freeSample;
            this.tags = tags == null ? Collections.<String>emptyList()
                : Collections.unmodifiableList(new ArrayList<String>(tags));
        }

        public String getTitle(Context ctx) {
            return isSpanish(ctx) ? nonEmptyOr(titleEs, titleEn) : nonEmptyOr(titleEn, titleEs);
        }

        public String getFullKey() {
            return collectionId + ":" + id;
        }
    }

    public static boolean isSpanish(Context ctx) {
        Locale loc = ctx != null ? ctx.getResources().getConfiguration().getLocales().get(0) : Locale.getDefault();
        return loc != null && "es".equalsIgnoreCase(loc.getLanguage());
    }

    public static String nonEmptyOr(@Nullable String val, String fallback) {
        return (val != null && !val.trim().isEmpty()) ? val.trim() : fallback;
    }

    public static String resolveCdnUrl(String url) {
        if (url == null || url.trim().isEmpty()) return "";
        String u = url.trim();
        if (u.startsWith("https://") || u.startsWith("http://")) return u;
        if (u.startsWith("/")) u = u.substring(1);
        return BuildConfig.CDN_BASE_URL + u;
    }

    public static CollectionInfo buildBundledPixelCity() {
        List<SceneInfo> scenes = new ArrayList<SceneInfo>();
        scenes.add(new SceneInfo("city", COLLECTION_PIXEL_CITY, "Ciudad", "City", "", R.drawable.scene_city, 0.5f, true));
        scenes.add(new SceneInfo("beach", COLLECTION_PIXEL_CITY, "Playa", "Beach", "", R.drawable.scene_beach, 0.5f, true));
        scenes.add(new SceneInfo("mountain", COLLECTION_PIXEL_CITY, "Montaña", "Mountain", "", R.drawable.scene_mountain, 0.5f, true));
        scenes.add(new SceneInfo("village", COLLECTION_PIXEL_CITY, "Pueblo", "Village", "", R.drawable.scene_village, 0.5f, true));
        scenes.add(new SceneInfo("farm", COLLECTION_PIXEL_CITY, "Campo", "Farm", "", R.drawable.scene_farm, 0.5f, true));
        scenes.add(new SceneInfo("cyber", COLLECTION_PIXEL_CITY, "Ciberpunk", "Cyberpunk", "", R.drawable.scene_cyber, 0.5f, true));

        return new CollectionInfo(
            COLLECTION_PIXEL_CITY,
            ENGINE_PIXEL_CITY,
            1,
            true,
            ACCESS_FREE,
            null,
            0,
            "Pixel City",
            "Pixel City",
            "6 paisajes pixel art vivos con clima real",
            "6 living pixel art worlds with real weather",
            "Incluida",
            "Included",
            "",
            R.drawable.scene_city,
            1,
            "",
            0L,
            "",
            scenes
        );
    }

    @Nullable
    public static CatalogData parseCatalogJson(String json) {
        if (json == null || json.trim().isEmpty()) return null;
        try {
            JSONObject root = new JSONObject(json);
            int schema = root.optInt("schemaVersion", 1);
            String updatedAt = root.optString("updatedAt", "");
            JSONObject pro = root.optJSONObject("proProducts");
            String proLife = pro != null ? pro.optString("lifetimeSku", BuildConfig.IAP_PRO_LIFETIME_ID) : BuildConfig.IAP_PRO_LIFETIME_ID;
            String proMon = pro != null ? pro.optString("monthlySku", BuildConfig.SUB_PRO_MONTHLY_ID) : BuildConfig.SUB_PRO_MONTHLY_ID;
            String proYear = pro != null ? pro.optString("yearlySku", BuildConfig.SUB_PRO_YEARLY_ID) : BuildConfig.SUB_PRO_YEARLY_ID;

            List<CollectionInfo> list = new ArrayList<CollectionInfo>();
            // Pixel City siempre permanece primero e integrado sin depender de la red.
            list.add(buildBundledPixelCity());

            JSONArray arr = root.optJSONArray("collections");
            if (arr != null) {
                for (int i = 0; i < arr.length(); i++) {
                    JSONObject co = arr.optJSONObject(i);
                    if (co == null) continue;
                    String id = co.optString("id", "").trim();
                    if (id.isEmpty() || !id.matches("[a-z0-9_-]+")) continue;
                    if (COLLECTION_PIXEL_CITY.equals(id)) continue;

                    String engine = co.optString("engine", ENGINE_PARALLAX_LIVE).trim();
                    int minVer = co.optInt("minEngineVersion", 1);
                    boolean bundled = co.optBoolean("bundled", false);
                    String access = co.optString("access", ACCESS_PAID).trim();
                    String sku = co.optString("sku", "").trim();
                    int rewardHours = co.optInt("rewardHours", 24);

                    JSONObject titleObj = co.optJSONObject("title");
                    String tEs = titleObj != null ? titleObj.optString("es", id) : co.optString("title", id);
                    String tEn = titleObj != null ? titleObj.optString("en", tEs) : tEs;

                    JSONObject subObj = co.optJSONObject("subtitle");
                    String sEs = subObj != null ? subObj.optString("es", "") : co.optString("subtitle", "");
                    String sEn = subObj != null ? subObj.optString("en", sEs) : sEs;

                    JSONObject badgeObj = co.optJSONObject("badge");
                    String bEs = badgeObj != null ? badgeObj.optString("es", "") : co.optString("badge", "");
                    String bEn = badgeObj != null ? badgeObj.optString("en", bEs) : bEs;

                    String cover = co.optString("cover", "");

                    JSONObject packObj = co.optJSONObject("pack");
                    int packVer = packObj != null ? packObj.optInt("version", 1) : 1;
                    String packUrl = packObj != null ? packObj.optString("url", "") : "";
                    long packSize = packObj != null ? packObj.optLong("sizeBytes", 0L) : 0L;
                    String packSha = packObj != null ? packObj.optString("sha256", "") : "";

                    List<SceneInfo> scenes = new ArrayList<SceneInfo>();
                    JSONArray sArr = co.optJSONArray("scenes");
                    if (sArr != null) {
                        for (int j = 0; j < sArr.length(); j++) {
                            JSONObject so = sArr.optJSONObject(j);
                            if (so == null) continue;
                            String sid = so.optString("id", "").trim();
                            if (sid.isEmpty() || !sid.matches("[a-z0-9_-]+")) continue;
                            JSONObject st = so.optJSONObject("title");
                            String stEs = st != null ? st.optString("es", sid) : so.optString("title", sid);
                            String stEn = st != null ? st.optString("en", stEs) : stEs;
                            String thumb = so.optString("thumb", "");
                            float heroX = (float) so.optDouble("heroX", 0.5);
                            boolean freeSample = so.optBoolean("freeSample", false);
                            scenes.add(new SceneInfo(sid, id, stEs, stEn, thumb, 0, heroX, freeSample,
                                parseTags(so.optJSONArray("tags"))));
                        }
                    }

                    CollectionInfo info = new CollectionInfo(
                        id, engine, minVer, bundled, access, sku, rewardHours,
                        tEs, tEn, sEs, sEn, bEs, bEn, cover, 0,
                        packVer, packUrl, packSize, packSha, scenes, parseTags(co.optJSONArray("tags"))
                    );
                    if (info.isEngineSupported() || info.isComingSoon()) {
                        list.add(info);
                    }
                }
            }

            JSONObject app = root.optJSONObject("app");
            int minVersionCode = app != null ? app.optInt("minVersionCode", 0) : 0;
            return new CatalogData(schema, updatedAt, proLife, proMon, proYear, list, minVersionCode);
        } catch (Throwable ignored) {
            return null;
        }
    }

    private static List<String> parseTags(@Nullable JSONArray arr) {
        List<String> out = new ArrayList<String>();
        if (arr == null) return out;
        for (int i = 0; i < arr.length(); i++) {
            String t = arr.optString(i, "").trim().toLowerCase(Locale.ROOT);
            if (!t.isEmpty() && t.length() <= 40) out.add(t);
        }
        return out;
    }

    public static CatalogData buildEmbeddedDefault() {
        List<CollectionInfo> list = new ArrayList<CollectionInfo>();
        list.add(buildBundledPixelCity());
        return new CatalogData(
            1, "",
            BuildConfig.IAP_PRO_LIFETIME_ID,
            BuildConfig.SUB_PRO_MONTHLY_ID,
            BuildConfig.SUB_PRO_YEARLY_ID,
            list
        );
    }
}

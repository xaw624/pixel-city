package com.tecnocuache.yoli;

import android.Manifest;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.location.Address;
import android.location.Geocoder;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

public final class WeatherClient {
    private static final Pattern COORD_RE =
        Pattern.compile("^\\s*(-?\\d+(?:\\.\\d+)?)\\s*,\\s*(-?\\d+(?:\\.\\d+)?)\\s*$");

    public static final class Result {
        public final int code;
        public final double cloud;
        public final double snowfall;
        public final double temp;
        public final String place;
        public final String description;

        public Result(Context ctx, int code, double cloud, double snowfall, double temp, String place) {
            this.code = code;
            this.cloud = cloud;
            this.snowfall = snowfall;
            this.temp = temp;
            this.place = place;
            this.description = describeWeather(ctx, code, cloud);
        }
    }

    public interface Callback {
        void onSuccess(Result result);
        void onError(String message);
    }

    private static final class Coords {
        final double lat;
        final double lon;
        final String label;

        Coords(double lat, double lon, String label) {
            this.lat = lat;
            this.lon = lon;
            this.label = label;
        }
    }

    public static String describeWeather(Context ctx, int c, double cloudPct) {
        if (c == 0) return ctx.getString(R.string.weather_clear);
        if (c == 1) return ctx.getString(R.string.weather_mostly_clear);
        if (c == 2) return ctx.getString(R.string.weather_partly_cloudy);
        if (c == 3) return ctx.getString(R.string.weather_cloudy);
        if (c == 45 || c == 48) return ctx.getString(R.string.weather_fog);
        if (c >= 51 && c <= 57) return ctx.getString(R.string.weather_drizzle);
        if (c == 61 || c == 66 || c == 80) return ctx.getString(R.string.weather_light_rain);
        if (c == 63 || c == 81) return ctx.getString(R.string.weather_moderate_rain);
        if (c == 65 || c == 67 || c == 82) return ctx.getString(R.string.weather_heavy_rain);
        if (c == 71 || c == 77 || c == 85) return ctx.getString(R.string.weather_light_snow);
        if (c == 73) return ctx.getString(R.string.weather_snow);
        if (c == 75 || c == 86) return ctx.getString(R.string.weather_heavy_snow);
        if (c >= 95) return ctx.getString(R.string.weather_storm);
        if (cloudPct < 20) return ctx.getString(R.string.weather_clear);
        if (cloudPct < 65) return ctx.getString(R.string.weather_partly_cloudy);
        return ctx.getString(R.string.weather_cloudy);
    }

    public static void fetchAsync(final Context ctx, final String manualLocation, final Callback cb) {
        fetchAsync(ctx, manualLocation, false, cb);
    }

    /**
     * @param freshFix true solo desde una Activity en primer plano: pide una ubicación nueva al sistema
     *                 (el servicio del fondo no puede pedirla y usa la última guardada).
     */
    public static void fetchAsync(final Context ctx, final String manualLocation, final boolean freshFix,
                                  final Callback cb) {
        final Context appCtx = ctx.getApplicationContext();
        final Handler main = new Handler(Looper.getMainLooper());
        Thread t = new Thread(new Runnable() {
            @Override
            public void run() {
                try {
                    Coords coords = resolveCoords(appCtx, manualLocation == null ? "" : manualLocation.trim(), freshFix);
                    if (coords == null) {
                        postError(main, cb, appCtx.getString(R.string.weather_err_location));
                        return;
                    }
                    // Open-Meteo primero; si falla (p. ej. 503 "The service is overloaded"), MET Noruega.
                    Result r = null;
                    try {
                        r = fetchOpenMeteo(appCtx, coords);
                    } catch (Exception ignored) {
                    }
                    if (r == null) {
                        try {
                            r = fetchMetNo(appCtx, coords);
                        } catch (Exception ignored) {
                        }
                    }
                    if (r == null) {
                        postError(main, cb, appCtx.getString(R.string.weather_err_read));
                        return;
                    }
                    final Result res = r;
                    main.post(new Runnable() {
                        @Override
                        public void run() {
                            cb.onSuccess(res);
                        }
                    });
                } catch (Exception e) {
                    postError(main, cb, appCtx.getString(R.string.weather_err_network));
                }
            }
        }, "YoliWeather");
        t.setDaemon(true);
        t.start();
    }

    private static Result fetchOpenMeteo(Context ctx, Coords c) throws Exception {
        String url = String.format(Locale.US,
            "https://api.open-meteo.com/v1/forecast?latitude=%.4f&longitude=%.4f"
                + "&current=weather_code,cloud_cover,precipitation,snowfall,temperature_2m&timezone=auto",
            c.lat, c.lon);
        JSONObject root = getJson(url);
        JSONObject cur = root != null ? root.optJSONObject("current") : null;
        if (cur == null || !cur.has("weather_code")) return null;
        return new Result(ctx,
            cur.optInt("weather_code", 0),
            cur.optDouble("cloud_cover", 0),
            cur.optDouble("snowfall", 0),
            cur.optDouble("temperature_2m", Double.NaN),
            c.label);
    }

    // Respaldo: API pública del Instituto Meteorológico de Noruega (sin clave; exige User-Agent propio).
    private static Result fetchMetNo(Context ctx, Coords c) throws Exception {
        String url = String.format(Locale.US,
            "https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=%.4f&lon=%.4f", c.lat, c.lon);
        JSONObject root = getJson(url);
        JSONObject props = root != null ? root.optJSONObject("properties") : null;
        JSONArray series = props != null ? props.optJSONArray("timeseries") : null;
        if (series == null || series.length() == 0) return null;
        JSONObject data = series.getJSONObject(0).optJSONObject("data");
        if (data == null) return null;
        JSONObject inst = data.optJSONObject("instant");
        JSONObject det = inst != null ? inst.optJSONObject("details") : null;
        double cloud = det != null ? det.optDouble("cloud_area_fraction", 0) : 0;
        double temp = det != null ? det.optDouble("air_temperature", Double.NaN) : Double.NaN;
        String symbol = "";
        double precip = 0;
        JSONObject next = data.optJSONObject("next_1_hours");
        if (next == null) next = data.optJSONObject("next_6_hours");
        if (next != null) {
            JSONObject sum = next.optJSONObject("summary");
            if (sum != null) symbol = sum.optString("symbol_code", "");
            JSONObject nd = next.optJSONObject("details");
            if (nd != null) precip = nd.optDouble("precipitation_amount", 0);
        }
        int code = metSymbolToWmo(symbol, cloud);
        // snowfall en cm como Open-Meteo (~1 mm de agua ≈ 0.7 cm de nieve).
        double snowfall = (code >= 71 && code <= 86 && code != 80 && code != 81 && code != 82) ? precip * 0.7 : 0;
        return new Result(ctx, code, cloud, snowfall, temp, c.label);
    }

    // Convierte symbol_code de MET Noruega (p. ej. "lightrainshowers_day") al código WMO de Open-Meteo.
    static int metSymbolToWmo(String symbol, double cloud) {
        String s = symbol == null ? "" : symbol.toLowerCase(Locale.US);
        int us = s.indexOf('_');
        if (us > 0) s = s.substring(0, us);
        boolean showers = s.contains("showers");
        if (s.contains("thunder")) return 95;
        if (s.contains("snow")) {
            if (s.startsWith("heavy")) return showers ? 86 : 75;
            if (s.startsWith("light")) return showers ? 85 : 71;
            return showers ? 85 : 73;
        }
        if (s.contains("sleet")) return s.startsWith("heavy") ? 67 : 66;
        if (s.contains("rain")) {
            if (s.startsWith("heavy")) return showers ? 82 : 65;
            if (s.startsWith("light")) return showers ? 80 : 61;
            return showers ? 81 : 63;
        }
        if (s.equals("fog")) return 45;
        if (s.equals("clearsky")) return 0;
        if (s.equals("fair")) return 1;
        if (s.equals("partlycloudy")) return 2;
        if (s.equals("cloudy")) return 3;
        return cloud < 20 ? 0 : (cloud < 65 ? 2 : 3);
    }

    private static void postError(Handler main, final Callback cb, final String msg) {
        main.post(new Runnable() {
            @Override
            public void run() {
                cb.onError(msg);
            }
        });
    }

    private static String langCode() {
        String l = Locale.getDefault().getLanguage();
        return (l != null && l.startsWith("es")) ? "es" : "en";
    }

    private static Coords resolveCoords(Context ctx, String query, boolean freshFix) throws Exception {
        String lang = langCode();
        if (!query.isEmpty()) {
            Matcher m = COORD_RE.matcher(query);
            if (m.matches()) {
                double lat = Double.parseDouble(m.group(1));
                double lon = Double.parseDouble(m.group(2));
                if (lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180) {
                    String label = reverseGeocode(ctx, lat, lon);
                    return new Coords(lat, lon, label);
                }
            }
            String gurl = "https://geocoding-api.open-meteo.com/v1/search?name="
                + URLEncoder.encode(query, "UTF-8") + "&count=1&language=" + lang + "&format=json";
            JSONObject g = getJson(gurl);
            JSONArray arr = g != null ? g.optJSONArray("results") : null;
            if (arr != null && arr.length() > 0) {
                JSONObject r = arr.getJSONObject(0);
                String name = r.optString("name", query);
                String admin = r.optString("admin1", "");
                String country = r.optString("country", "");
                String label = name;
                if (!admin.isEmpty() && !admin.equalsIgnoreCase(name)) label += ", " + admin;
                if (!country.isEmpty()) label += ", " + country;
                return new Coords(r.getDouble("latitude"), r.getDouble("longitude"), label);
            }
            return null;
        }

        // 1. Ubicación del dispositivo (si el usuario concedió permiso). Si el sistema no da ninguna
        //    (getLastKnownLocation suele volver null, y más desde el fondo de pantalla en segundo plano),
        //    se usa la última que se obtuvo con éxito, guardada aparte.
        Coords dev = getDeviceLocation(ctx, freshFix);
        if (dev != null) {
            saveCachedCoords(ctx, dev);
            return dev;
        }
        Coords cached = loadCachedCoords(ctx);
        if (cached != null) return cached;

        // 2. Respaldo automático por IP.
        String fallbackLabel = ctx.getString(R.string.weather_your_location);
        try {
            JSONObject d = getJson("https://get.geojs.io/v1/ip/geo.json");
            if (d != null && d.has("latitude") && d.has("longitude")) {
                double lat = Double.parseDouble(d.getString("latitude"));
                double lon = Double.parseDouble(d.getString("longitude"));
                String city = d.optString("city", "");
                String country = d.optString("country", "");
                String label = city.isEmpty() ? fallbackLabel : (country.isEmpty() ? city : city + ", " + country);
                return new Coords(lat, lon, label);
            }
        } catch (Exception ignored) {
        }

        try {
            JSONObject d = getJson("https://ipwho.is/");
            if (d != null && d.optBoolean("success", true) && d.has("latitude") && d.has("longitude")) {
                double lat = d.getDouble("latitude");
                double lon = d.getDouble("longitude");
                String city = d.optString("city", "");
                String country = d.optString("country", "");
                String label = city.isEmpty() ? fallbackLabel : (country.isEmpty() ? city : city + ", " + country);
                return new Coords(lat, lon, label);
            }
        } catch (Exception ignored) {
        }

        return null;
    }

    private static Coords getDeviceLocation(Context ctx, boolean freshFix) {
        if (ctx.checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) != PackageManager.PERMISSION_GRANTED) {
            return null;
        }
        try {
            LocationManager lm = (LocationManager) ctx.getSystemService(Context.LOCATION_SERVICE);
            if (lm == null) return null;
            String[] providers = new String[] { "fused", LocationManager.NETWORK_PROVIDER, LocationManager.PASSIVE_PROVIDER };
            Location best = null;
            for (String p : providers) {
                try {
                    Location loc = lm.getLastKnownLocation(p);
                    if (loc != null && (best == null || loc.getTime() > best.getTime())) {
                        best = loc;
                    }
                } catch (Exception ignored) {
                }
            }
            // La última conocida puede no existir o tener horas: en primer plano se pide una nueva.
            boolean stale = best == null || System.currentTimeMillis() - best.getTime() > 30L * 60 * 1000;
            if (freshFix && stale) {
                Location fresh = requestFreshLocation(lm);
                if (fresh != null) best = fresh;
            }
            if (best != null && (best.getLatitude() != 0 || best.getLongitude() != 0)) {
                double lat = best.getLatitude(), lon = best.getLongitude();
                String label = reverseGeocode(ctx, lat, lon);
                return new Coords(lat, lon, label);
            }
        } catch (Exception ignored) {
        }
        return null;
    }

    // Pide una sola lectura al sistema y espera hasta 10 s (se llama desde un hilo de trabajo).
    @SuppressWarnings({"deprecation", "MissingPermission"})
    private static Location requestFreshLocation(LocationManager lm) {
        String provider = null;
        if (Build.VERSION.SDK_INT >= 31 && lm.isProviderEnabled(LocationManager.FUSED_PROVIDER)) {
            provider = LocationManager.FUSED_PROVIDER;
        } else if (lm.isProviderEnabled(LocationManager.NETWORK_PROVIDER)) {
            provider = LocationManager.NETWORK_PROVIDER;
        }
        if (provider == null) return null;
        final Location[] out = new Location[1];
        final CountDownLatch latch = new CountDownLatch(1);
        try {
            if (Build.VERSION.SDK_INT >= 30) {
                lm.getCurrentLocation(provider, null, Runnable::run, loc -> {
                    out[0] = loc;
                    latch.countDown();
                });
            } else {
                lm.requestSingleUpdate(provider, new LocationListener() {
                    @Override public void onLocationChanged(Location loc) { out[0] = loc; latch.countDown(); }
                    @Override public void onStatusChanged(String p, int status, Bundle extras) {}
                    @Override public void onProviderEnabled(String p) {}
                    @Override public void onProviderDisabled(String p) { latch.countDown(); }
                }, Looper.getMainLooper());
            }
            latch.await(10, TimeUnit.SECONDS);
        } catch (Exception ignored) {
        }
        return out[0];
    }

    // Última ubicación del dispositivo que funcionó. Va en su propio archivo de preferencias para no
    // disparar onSharedPreferenceChanged del fondo (que recarga la configuración).
    private static SharedPreferences cache(Context ctx) {
        return ctx.getSharedPreferences("weather_cache", Context.MODE_PRIVATE);
    }

    private static void saveCachedCoords(Context ctx, Coords c) {
        cache(ctx).edit()
            .putString("lat", Double.toString(c.lat))
            .putString("lon", Double.toString(c.lon))
            .putString("label", c.label)
            .putLong("at", System.currentTimeMillis())
            .apply();
    }

    private static Coords loadCachedCoords(Context ctx) {
        SharedPreferences p = cache(ctx);
        long at = p.getLong("at", 0);
        // Más de 3 días: probablemente ya no estás ahí; mejor la IP.
        if (at == 0 || System.currentTimeMillis() - at > 3L * 24 * 3600 * 1000) return null;
        try {
            return new Coords(Double.parseDouble(p.getString("lat", "")),
                Double.parseDouble(p.getString("lon", "")), p.getString("label", ""));
        } catch (Exception e) {
            return null;
        }
    }

    // Traduce coordenadas a nombre legible de ciudad/estado/país (Geocoder de Android + respaldo web).
    @SuppressWarnings("deprecation")
    private static String reverseGeocode(Context ctx, double lat, double lon) {
        try {
            if (Geocoder.isPresent()) {
                Geocoder geo = new Geocoder(ctx, Locale.getDefault());
                List<Address> list = geo.getFromLocation(lat, lon, 1);
                if (list != null && !list.isEmpty()) {
                    Address a = list.get(0);
                    String city = a.getLocality();
                    if (city == null || city.isEmpty()) city = a.getSubAdminArea();
                    if (city == null || city.isEmpty()) city = a.getAdminArea();
                    String country = a.getCountryName();
                    if (city != null && !city.isEmpty()) {
                        return (country != null && !country.isEmpty()) ? (city + ", " + country) : city;
                    }
                }
            }
        } catch (Exception ignored) {
        }
        try {
            String url = String.format(Locale.US,
                "https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=%.4f&longitude=%.4f&localityLanguage=%s",
                lat, lon, langCode());
            JSONObject d = getJson(url);
            if (d != null) {
                String city = d.optString("city", "");
                if (city.isEmpty()) city = d.optString("locality", "");
                if (city.isEmpty()) city = d.optString("principalSubdivision", "");
                String country = d.optString("countryName", "");
                if (!city.isEmpty()) {
                    return country.isEmpty() ? city : (city + ", " + country);
                }
            }
        } catch (Exception ignored) {
        }
        return String.format(Locale.US, "%.2f, %.2f", lat, lon);
    }

    private static JSONObject getJson(String urlStr) throws Exception {
        HttpURLConnection conn = (HttpURLConnection) new URL(urlStr).openConnection();
        conn.setConnectTimeout(8000);
        conn.setReadTimeout(8000);
        conn.setRequestMethod("GET");
        conn.setRequestProperty("User-Agent",
            "Yoli-Android/" + BuildConfig.VERSION_NAME + " (+https://github.com/xaw624/pixel-city)");
        try {
            int code = conn.getResponseCode();
            if (code < 200 || code >= 300) return null;
            BufferedReader br = new BufferedReader(new InputStreamReader(conn.getInputStream(), StandardCharsets.UTF_8));
            StringBuilder sb = new StringBuilder();
            String line;
            while ((line = br.readLine()) != null) sb.append(line);
            br.close();
            return new JSONObject(sb.toString());
        } finally {
            conn.disconnect();
        }
    }
}

package com.tecnocuache.yoli;

import android.Manifest;
import android.content.Context;
import android.content.pm.PackageManager;
import android.location.Address;
import android.location.Geocoder;
import android.location.Location;
import android.location.LocationManager;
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
        final Context appCtx = ctx.getApplicationContext();
        final Handler main = new Handler(Looper.getMainLooper());
        Thread t = new Thread(new Runnable() {
            @Override
            public void run() {
                try {
                    Coords coords = resolveCoords(appCtx, manualLocation == null ? "" : manualLocation.trim());
                    if (coords == null) {
                        postError(main, cb, appCtx.getString(R.string.weather_err_location));
                        return;
                    }
                    String url = String.format(Locale.US,
                        "https://api.open-meteo.com/v1/forecast?latitude=%.4f&longitude=%.4f"
                            + "&current=weather_code,cloud_cover,precipitation,snowfall,temperature_2m&timezone=auto",
                        coords.lat, coords.lon);
                    JSONObject root = getJson(url);
                    JSONObject cur = root != null ? root.optJSONObject("current") : null;
                    if (cur == null || !cur.has("weather_code")) {
                        postError(main, cb, appCtx.getString(R.string.weather_err_read));
                        return;
                    }
                    final Result res = new Result(
                        appCtx,
                        cur.optInt("weather_code", 0),
                        cur.optDouble("cloud_cover", 0),
                        cur.optDouble("snowfall", 0),
                        cur.optDouble("temperature_2m", Double.NaN),
                        coords.label
                    );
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

    private static Coords resolveCoords(Context ctx, String query) throws Exception {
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

        // 1. Última ubicación conocida del dispositivo (si el usuario concedió permiso).
        Coords dev = getDeviceLocation(ctx);
        if (dev != null) return dev;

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

    private static Coords getDeviceLocation(Context ctx) {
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
            if (best != null && (best.getLatitude() != 0 || best.getLongitude() != 0)) {
                double lat = best.getLatitude(), lon = best.getLongitude();
                String label = reverseGeocode(ctx, lat, lon);
                return new Coords(lat, lon, label);
            }
        } catch (Exception ignored) {
        }
        return null;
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
        conn.setRequestProperty("User-Agent", "Yoli-Android/" + BuildConfig.VERSION_NAME);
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

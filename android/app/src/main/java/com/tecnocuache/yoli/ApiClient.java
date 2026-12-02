package com.tecnocuache.yoli;

import androidx.annotation.Nullable;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import org.json.JSONObject;

// Cliente mínimo de yoli-api (https://api.tecnocuache.com/v1/). Llamadas bloqueantes: úsalo
// solo desde un hilo de fondo (YoliAccount tiene su propio ejecutor).
// Los errores de la API llegan como {"error": "<código>"} con su estado HTTP.
final class ApiClient {
    private static final int TIMEOUT_MS = 15000;

    static final class Response {
        final int code;
        final JSONObject json;   // nunca null ({} si no hubo cuerpo o no era JSON)

        Response(int code, JSONObject json) {
            this.code = code;
            this.json = json;
        }

        boolean ok() {
            return code >= 200 && code < 300;
        }

        String error() {
            return json.optString("error", "http_" + code);
        }
    }

    private ApiClient() { }

    // Lanza IOException solo si no hubo respuesta (sin internet, tiempo agotado).
    static Response call(String method, String path, @Nullable JSONObject body, @Nullable String token)
            throws IOException {
        HttpURLConnection conn = (HttpURLConnection) new URL(BuildConfig.API_BASE_URL + path).openConnection();
        try {
            conn.setRequestMethod(method);
            conn.setConnectTimeout(TIMEOUT_MS);
            conn.setReadTimeout(TIMEOUT_MS);
            conn.setUseCaches(false);
            conn.setRequestProperty("Accept", "application/json");
            conn.setRequestProperty("User-Agent", "Yoli/" + BuildConfig.VERSION_NAME + " (Android)");
            if (token != null && !token.isEmpty()) {
                conn.setRequestProperty("Authorization", "Bearer " + token);
            }
            if (body != null) {
                byte[] bytes = body.toString().getBytes(StandardCharsets.UTF_8);
                conn.setDoOutput(true);
                conn.setRequestProperty("Content-Type", "application/json; charset=utf-8");
                conn.setFixedLengthStreamingMode(bytes.length);
                OutputStream os = conn.getOutputStream();
                try {
                    os.write(bytes);
                } finally {
                    os.close();
                }
            }
            int code = conn.getResponseCode();
            InputStream in = code >= 400 ? conn.getErrorStream() : conn.getInputStream();
            return new Response(code, parse(in));
        } finally {
            conn.disconnect();
        }
    }

    private static JSONObject parse(@Nullable InputStream in) {
        if (in == null) return new JSONObject();
        try {
            ByteArrayOutputStream buf = new ByteArrayOutputStream();
            byte[] chunk = new byte[4096];
            int n;
            while ((n = in.read(chunk)) > 0) buf.write(chunk, 0, n);
            String s = buf.toString("UTF-8").trim();
            return s.isEmpty() ? new JSONObject() : new JSONObject(s);
        } catch (Exception e) {
            return new JSONObject();
        } finally {
            try {
                in.close();
            } catch (IOException ignored) {
            }
        }
    }
}

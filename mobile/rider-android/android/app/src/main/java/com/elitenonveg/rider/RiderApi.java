package com.elitenonveg.rider;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.function.Supplier;
import org.json.JSONException;
import org.json.JSONObject;

/** Sends positions with the login of the web page. Plain Java, so it can be tested without a phone. */
class RiderApi {

    static final String LOGIN_PATH = "/api/v1/auth/rider/session";
    private static final String LOCATION_PATH = "/api/v1/riders/location";
    private static final int TIMEOUT_MS = 15000;

    /** The login ended: signed out, blocked by the hub, or older than 7 days. */
    static class SignedOutException extends IOException {}

    private final String origin;
    private final Supplier<String> readCookies;
    /** Lasts 15 minutes. The page has its own. */
    private String accessToken;

    RiderApi(String origin, Supplier<String> readCookies) {
        this.origin = origin;
        this.readCookies = readCookies;
    }

    /** Returns "location" (null when the server ignored the position) and "trip" (null when nothing is out for delivery). */
    JSONObject sendLocation(JSONObject position) throws IOException, JSONException {
        boolean isNewLogin = accessToken == null;
        if (isNewLogin) renewLogin();
        Reply reply = post(LOCATION_PATH, position, "Authorization", "Bearer " + accessToken);
        if (reply.status == 401 && !isNewLogin) {
            renewLogin();
            reply = post(LOCATION_PATH, position, "Authorization", "Bearer " + accessToken);
        }
        return reply.data();
    }

    private void renewLogin() throws IOException, JSONException {
        accessToken = null;
        String cookies = readCookies.get();
        JSONObject login = post(LOGIN_PATH, new JSONObject(), "Cookie", cookies == null ? "" : cookies).data();
        if (login == null) throw new SignedOutException();
        accessToken = login.getString("accessToken");
    }

    private Reply post(String path, JSONObject body, String header, String value) throws IOException {
        HttpURLConnection connection = (HttpURLConnection) new URL(origin + path).openConnection();
        try {
            connection.setRequestMethod("POST");
            connection.setConnectTimeout(TIMEOUT_MS);
            connection.setReadTimeout(TIMEOUT_MS);
            connection.setInstanceFollowRedirects(false);
            connection.setDoOutput(true);
            connection.setRequestProperty("Content-Type", "application/json");
            connection.setRequestProperty(header, value);
            try (OutputStream out = connection.getOutputStream()) {
                out.write(body.toString().getBytes(StandardCharsets.UTF_8));
            }
            int status = connection.getResponseCode();
            try (InputStream stream = status < 400 ? connection.getInputStream() : connection.getErrorStream()) {
                return new Reply(status, readAll(stream));
            }
        } finally {
            connection.disconnect();
        }
    }

    private static String readAll(InputStream stream) throws IOException {
        if (stream == null) return "";
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buffer = new byte[4096];
        for (int size = stream.read(buffer); size >= 0; size = stream.read(buffer)) out.write(buffer, 0, size);
        return out.toString(StandardCharsets.UTF_8.name());
    }

    private static class Reply {

        final int status;
        final String body;

        Reply(int status, String body) {
            this.status = status;
            this.body = body;
        }

        JSONObject data() throws IOException, JSONException {
            if (status != 200) throw new IOException("The server answered " + status);
            return new JSONObject(body).optJSONObject("data");
        }
    }
}

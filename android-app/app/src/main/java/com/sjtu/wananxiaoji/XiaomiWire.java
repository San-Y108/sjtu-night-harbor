package com.sjtu.wananxiaoji;

import android.os.SystemClock;
import android.util.Base64;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.io.UnsupportedEncodingException;
import java.net.SocketTimeoutException;
import java.net.URI;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.TreeMap;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicReference;

import javax.net.ssl.HttpsURLConnection;

/**
 * Minimal Xiaomi Mi Fitness (miothealth) cloud wire client based on the
 * MIT-licensed Jenwein/mifit (0fe503c) and kevinkwee/Mi-Fitness-Sync protocol.
 * See assets/THIRD_PARTY_NOTICES.txt for attribution and license texts.
 */
final class XiaomiWire {

    private static final String LOGIN_URL_ENDPOINT =
            "https://account.xiaomi.com/longPolling/loginUrl?sid=miothealth&_json=true";
    private static final String SERVICE_LOGIN_ENDPOINT =
            "https://account.xiaomi.com/pass/serviceLogin?sid=miothealth&_json=true";
    private static final String HEALTH_BASE_URL = "https://hlth.io.mi.com";
    private static final String HEALTH_HOST = "hlth.io.mi.com";
    private static final String ACCOUNT_HOST = "account.xiaomi.com";
    private static final String LP_HOST = "lp.account.xiaomi.com";
    private static final String STS_HOST = "sts-hlth.io.mi.com";
    private static final String SLEEP_AGG_PATH = "/app/v1/data/get_aggregated_fitness_data_by_time";
    private static final String REGION_TAG = "cn";
    private static final String XIAOMI_JSON_PREFIX = "&&&START&&&";
    private static final String USER_AGENT =
            "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 WananXiaojiAndroid/1.5.0";

    private static final int POLL_READ_TIMEOUT_MS = 35_000;
    private static final int MIN_LOGIN_TIMEOUT_SEC = 60;
    private static final int MAX_LOGIN_TIMEOUT_SEC = 600;
    private static final int MAX_POLL_RETRIES = 40;
    private static final int MAX_DATA_PAGES = 5;
    private static final int RC4_DROP_BYTES = 1024;

    private static final SecureRandom RANDOM = new SecureRandom();

    private XiaomiWire() {
    }

    static final class LoginExpired extends IOException {
        LoginExpired(String message) {
            super(message);
        }
    }

    static final class LoginTicket {
        final String loginUrl;
        final String lpUrl;
        final int timeoutSec;

        LoginTicket(String loginUrl, String lpUrl, int timeoutSec) {
            this.loginUrl = loginUrl;
            this.lpUrl = lpUrl;
            this.timeoutSec = timeoutSec;
        }
    }

    static final class Session {
        final String userId;
        final String cUserId;
        final String passToken;
        final String ssecurity;
        final String serviceToken;

        Session(
                String userId,
                String cUserId,
                String passToken,
                String ssecurity,
                String serviceToken) {
            this.userId = nonNull(userId);
            this.cUserId = nonNull(cUserId);
            this.passToken = nonNull(passToken);
            this.ssecurity = nonNull(ssecurity);
            this.serviceToken = nonNull(serviceToken);
        }

        boolean isValid() {
            return !userId.isEmpty()
                    && !ssecurity.isEmpty()
                    && (!serviceToken.isEmpty() || !passToken.isEmpty());
        }

        JSONObject toJson() throws JSONException {
            JSONObject obj = new JSONObject();
            obj.put("userId", userId);
            obj.put("cUserId", cUserId);
            obj.put("passToken", passToken);
            obj.put("ssecurity", ssecurity);
            obj.put("serviceToken", serviceToken);
            return obj;
        }

        static Session fromJson(String raw) {
            if (raw == null || raw.trim().isEmpty()) {
                return null;
            }
            try {
                JSONObject obj = new JSONObject(raw);
                Session session = new Session(
                        readScalar(obj, "userId"),
                        obj.optString("cUserId", ""),
                        obj.optString("passToken", ""),
                        obj.optString("ssecurity", ""),
                        obj.optString("serviceToken", ""));
                return session.isValid() ? session : null;
            } catch (JSONException e) {
                return null;
            }
        }
    }

    static LoginTicket startLogin() throws IOException {
        URI uri = NativeHttp.publicHttps(LOGIN_URL_ENDPOINT);
        requireExactHost(uri, ACCOUNT_HOST);

        HttpsURLConnection conn = NativeHttp.openHttps(uri);
        try {
            conn.setRequestMethod("GET");
            conn.setRequestProperty("Accept", "application/json");
            conn.setRequestProperty("User-Agent", USER_AGENT);

            int status = conn.getResponseCode();
            String body = NativeHttp.read(
                    status >= 400 ? conn.getErrorStream() : conn.getInputStream(),
                    NativeHttp.MAX_RESPONSE_BYTES);
            if (status != 200) {
                throw new IOException("Xiaomi loginUrl HTTP " + status);
            }
            JSONObject obj = parseXiaomiJson(body);
            int code = obj.optInt("code", -1);
            if (code != 0) {
                throw new IOException("Xiaomi loginUrl error code " + code);
            }
            String loginUrl = obj.optString("loginUrl", "").trim();
            String lpUrl = obj.optString("lp", "").trim();
            if (loginUrl.isEmpty() || lpUrl.isEmpty()) {
                throw new IOException("Missing loginUrl or lp endpoint");
            }
            URI loginUri = NativeHttp.publicHttps(loginUrl);
            if (!isAllowedAccountHost(NativeHttp.normalizeHost(loginUri.getHost()))) {
                throw new IOException("Unexpected Xiaomi login host");
            }
            URI lpUri = NativeHttp.publicHttps(lpUrl);
            if (!isAllowedLpHost(NativeHttp.normalizeHost(lpUri.getHost()))) {
                throw new IOException("Unexpected Xiaomi long-polling host");
            }
            int timeoutSec = obj.optInt("timeout", 300);
            if (timeoutSec < MIN_LOGIN_TIMEOUT_SEC) {
                timeoutSec = MIN_LOGIN_TIMEOUT_SEC;
            } else if (timeoutSec > MAX_LOGIN_TIMEOUT_SEC) {
                timeoutSec = MAX_LOGIN_TIMEOUT_SEC;
            }
            return new LoginTicket(loginUrl, lpUrl, timeoutSec);
        } finally {
            conn.disconnect();
        }
    }

    static Session pollLogin(
            LoginTicket ticket,
            AtomicBoolean cancelled,
            AtomicReference<HttpsURLConnection> activeConn) throws IOException {
        URI lpUri = NativeHttp.publicHttps(ticket.lpUrl);
        if (!isAllowedLpHost(NativeHttp.normalizeHost(lpUri.getHost()))) {
            throw new IOException("Unexpected Xiaomi long-polling host");
        }
        long deadlineMs = SystemClock.elapsedRealtime() + ticket.timeoutSec * 1000L;
        int attempts = 0;

        while (!cancelled.get() && attempts < MAX_POLL_RETRIES) {
            long remainingMs = deadlineMs - SystemClock.elapsedRealtime();
            if (remainingMs <= 0L) {
                break;
            }
            attempts++;
            int readTimeout = (int) Math.min(POLL_READ_TIMEOUT_MS, Math.max(5_000L, remainingMs));
            HttpsURLConnection conn = NativeHttp.openHttps(lpUri, NativeHttp.CONNECT_TIMEOUT_MS, readTimeout);
            activeConn.set(conn);
            try {
                if (cancelled.get()) {
                    return null;
                }
                conn.setRequestMethod("GET");
                conn.setRequestProperty("Accept", "application/json");
                conn.setRequestProperty("User-Agent", USER_AGENT);

                int status = conn.getResponseCode();
                if (status == 204 || status == 304 || status == 408) {
                    continue;
                }
                String body = NativeHttp.read(
                        status >= 400 ? conn.getErrorStream() : conn.getInputStream(),
                        NativeHttp.MAX_RESPONSE_BYTES);
                if (status != 200) {
                    throw new IOException("Xiaomi longPolling HTTP " + status);
                }
                if (body.trim().isEmpty()) {
                    continue;
                }
                JSONObject obj = parseXiaomiJson(body);
                int code = obj.optInt("code", -1);
                String ssecurity = obj.optString("ssecurity", "").trim();
                String location = obj.optString("location", "").trim();
                String nonce = readScalar(obj, "nonce");

                if (code == 0 && !ssecurity.isEmpty() && !location.isEmpty() && !nonce.isEmpty()) {
                    String userId = firstNonEmpty(
                            readScalar(obj, "userId"),
                            extractCookie(conn, "userId"));
                    String cUserId = firstNonEmpty(
                            obj.optString("cUserId", "").trim(),
                            extractCookie(conn, "cUserId"));
                    String passToken = firstNonEmpty(
                            obj.optString("passToken", "").trim(),
                            extractCookie(conn, "passToken"));
                    if (userId.isEmpty()) {
                        throw new IOException("Missing userId from Xiaomi login");
                    }
                    String serviceToken = exchangeSts(location, nonce, ssecurity);
                    return new Session(userId, cUserId, passToken, ssecurity, serviceToken);
                }
                if (code == 0 || code == 70002 || code == 70022) {
                    continue;
                }
                throw new IOException("Xiaomi login not confirmed (code " + code + ")");
            } catch (SocketTimeoutException timeout) {
                // Standard long-polling wait cycle
            } catch (IOException e) {
                if (cancelled.get()) {
                    return null;
                }
                throw e;
            } finally {
                activeConn.compareAndSet(conn, null);
                conn.disconnect();
            }
        }
        if (cancelled.get()) {
            return null;
        }
        throw new IOException("Login confirmation timed out");
    }

    static Session renew(Session old) throws IOException {
        if (old == null || old.userId.isEmpty() || old.passToken.isEmpty()) {
            throw new LoginExpired("Missing renewal credentials");
        }
        URI uri = NativeHttp.publicHttps(SERVICE_LOGIN_ENDPOINT);
        requireExactHost(uri, ACCOUNT_HOST);

        StringBuilder cookie = new StringBuilder();
        cookie.append("userId=").append(sanitizeCookieValue(old.userId));
        cookie.append("; passToken=").append(sanitizeCookieValue(old.passToken));
        if (!old.cUserId.isEmpty()) {
            cookie.append("; cUserId=").append(sanitizeCookieValue(old.cUserId));
        }

        HttpsURLConnection conn = NativeHttp.openHttps(uri);
        try {
            conn.setRequestMethod("GET");
            conn.setRequestProperty("Accept", "application/json");
            conn.setRequestProperty("User-Agent", USER_AGENT);
            conn.setRequestProperty("Cookie", cookie.toString());

            int status = conn.getResponseCode();
            if (status == 401 || status == 403) {
                throw new LoginExpired("Xiaomi serviceLogin rejected (" + status + ")");
            }
            String body = NativeHttp.read(
                    status >= 400 ? conn.getErrorStream() : conn.getInputStream(),
                    NativeHttp.MAX_RESPONSE_BYTES);
            if (status != 200) {
                throw new IOException("Xiaomi serviceLogin HTTP " + status);
            }
            JSONObject obj = parseXiaomiJson(body);
            int code = obj.optInt("code", -1);
            String ssecurity = obj.optString("ssecurity", "").trim();
            String location = obj.optString("location", "").trim();
            String nonce = readScalar(obj, "nonce");
            if (code != 0 || ssecurity.isEmpty() || location.isEmpty() || nonce.isEmpty()) {
                throw new LoginExpired("Xiaomi renewal required re-login (code " + code + ")");
            }
            String userId = firstNonEmpty(
                    readScalar(obj, "userId"),
                    extractCookie(conn, "userId"),
                    old.userId);
            String cUserId = firstNonEmpty(
                    obj.optString("cUserId", "").trim(),
                    extractCookie(conn, "cUserId"),
                    old.cUserId);
            String passToken = firstNonEmpty(
                    obj.optString("passToken", "").trim(),
                    extractCookie(conn, "passToken"),
                    old.passToken);
            String serviceToken = exchangeSts(location, nonce, ssecurity);
            return new Session(userId, cUserId, passToken, ssecurity, serviceToken);
        } finally {
            conn.disconnect();
        }
    }

    static String exchangeSts(String location, String nonce, String ssecurity) throws IOException {
        URI locUri = NativeHttp.publicHttps(location);
        if (!isAllowedStsHost(NativeHttp.normalizeHost(locUri.getHost()))) {
            throw new IOException("Unexpected Xiaomi STS host");
        }
        String clientSign = computeClientSign(nonce, ssecurity);
        String stsUrl = location;
        if (!hasQueryParam(location, "clientSign")) {
            String sep = location.contains("?") ? "&" : "?";
            stsUrl = location + sep + "clientSign=" + urlEncode(clientSign);
        }
        URI stsUri = NativeHttp.publicHttps(stsUrl);
        if (!isAllowedStsHost(NativeHttp.normalizeHost(stsUri.getHost()))) {
            throw new IOException("Unexpected Xiaomi STS host");
        }

        HttpsURLConnection conn = NativeHttp.openHttps(stsUri);
        try {
            conn.setRequestMethod("GET");
            conn.setRequestProperty("Accept", "*/*");
            conn.setRequestProperty("User-Agent", USER_AGENT);

            int status = conn.getResponseCode();
            if (status == 401 || status == 403) {
                throw new LoginExpired("Xiaomi STS rejected (" + status + ")");
            }
            // Drain body safely within limit without following redirects
            InputStream stream = status >= 400 ? conn.getErrorStream() : conn.getInputStream();
            NativeHttp.read(stream, NativeHttp.MAX_RESPONSE_BYTES);
            if (status != 200 && status != 302 && status != 204) {
                throw new IOException("Xiaomi STS HTTP " + status);
            }
            String serviceToken = extractCookie(conn, "serviceToken");
            if (serviceToken.isEmpty()) {
                throw new LoginExpired("Missing serviceToken from STS response");
            }
            return serviceToken;
        } finally {
            conn.disconnect();
        }
    }

    static JSONArray fetchSleepDailyReport(Session session, long startSec, long endSec)
            throws IOException {
        if (session == null || !session.isValid() || session.serviceToken.isEmpty()) {
            throw new LoginExpired("Missing active Xiaomi serviceToken");
        }
        JSONArray allRows = new JSONArray();
        String nextKey = "";

        for (int page = 0; page < MAX_DATA_PAGES; page++) {
            String dataJson;
            try {
                JSONObject req = new JSONObject();
                req.put("key", "sleep");
                req.put("tag", "daily_report");
                req.put("start_time", startSec);
                req.put("end_time", endSec);
                req.put("region_tag", REGION_TAG);
                if (!nextKey.isEmpty()) {
                    req.put("next_key", nextKey);
                }
                dataJson = req.toString();
            } catch (JSONException e) {
                throw new IOException("Failed to build Xiaomi sleep query", e);
            }

            JSONObject resp = signedPost(session, SLEEP_AGG_PATH, dataJson);
            int code = resp.optInt("code", 0);
            String message = resp.optString("message", "");
            if (isAuthFailure(code, message)) {
                throw new LoginExpired("Xiaomi health API auth failure (code " + code + ")");
            }
            if (code != 0) {
                throw new IOException("Xiaomi health API error code " + code);
            }

            JSONObject result = resp.optJSONObject("result");
            if (result == null) {
                result = resp.optJSONObject("data");
            }
            JSONArray batch = null;
            if (result != null) {
                batch = result.optJSONArray("data_list");
                if (batch == null) {
                    batch = result.optJSONArray("list");
                }
            }
            if (batch == null) {
                batch = resp.optJSONArray("data_list");
            }
            if (batch != null) {
                for (int i = 0; i < batch.length(); i++) {
                    allRows.put(batch.opt(i));
                }
            }
            boolean hasMore = result != null && result.optBoolean("has_more", false);
            String candidateNext = result != null ? result.optString("next_key", "").trim() : "";
            if (!hasMore || candidateNext.isEmpty() || candidateNext.equals(nextKey)) {
                break;
            }
            nextKey = candidateNext;
        }
        return allRows;
    }

    static JSONObject signedPost(Session session, String path, String dataJson) throws IOException {
        URI uri = NativeHttp.publicHttps(HEALTH_BASE_URL + path);
        requireExactHost(uri, HEALTH_HOST);

        String nonce = generateNonce();
        String signedNonce = computeSignedNonce(session.ssecurity, nonce);
        byte[] rc4Key = decodeBase64Strict(signedNonce);
        if (rc4Key.length == 0) {
            throw new LoginExpired("Invalid derived RC4 key");
        }

        String signPath = path.startsWith("/app/") ? path.substring(4) : path;
        TreeMap<String, String> plainParams = new TreeMap<>();
        plainParams.put("data", dataJson);
        String rc4Hash = computeEncSignature("POST", signPath, signedNonce, plainParams);
        plainParams.put("rc4_hash__", rc4Hash);

        TreeMap<String, String> encParams = new TreeMap<>();
        for (Map.Entry<String, String> entry : plainParams.entrySet()) {
            byte[] cipher = rc4Crypt(rc4Key, entry.getValue().getBytes(StandardCharsets.UTF_8));
            encParams.put(entry.getKey(), Base64.encodeToString(cipher, Base64.NO_WRAP));
        }
        String signature = computeEncSignature("POST", signPath, signedNonce, encParams);

        String formBody = "data=" + urlEncode(encParams.get("data"))
                + "&rc4_hash__=" + urlEncode(encParams.get("rc4_hash__"))
                + "&signature=" + urlEncode(signature)
                + "&_nonce=" + urlEncode(nonce);
        byte[] payload = formBody.getBytes(StandardCharsets.UTF_8);

        StringBuilder cookie = new StringBuilder();
        cookie.append("userId=").append(sanitizeCookieValue(session.userId));
        cookie.append("; serviceToken=").append(sanitizeCookieValue(session.serviceToken));
        cookie.append("; yetAnotherServiceToken=").append(sanitizeCookieValue(session.serviceToken));
        if (!session.cUserId.isEmpty()) {
            cookie.append("; cUserId=").append(sanitizeCookieValue(session.cUserId));
        }
        cookie.append("; locale=zh_CN; timezone=Asia%2FShanghai");

        HttpsURLConnection conn = NativeHttp.openHttps(uri);
        try {
            conn.setRequestMethod("POST");
            conn.setRequestProperty("Accept", "application/json");
            conn.setRequestProperty("Content-Type", "application/x-www-form-urlencoded; charset=UTF-8");
            conn.setRequestProperty("User-Agent", USER_AGENT);
            conn.setRequestProperty("x-xiaomi-protocal-flag-cli", "PROTOCAL-HTTP2");
            conn.setRequestProperty("MIOT-ENCRYPT-ALGORITHM", "ENCRYPT-RC4");
            conn.setRequestProperty("Cookie", cookie.toString());
            conn.setDoOutput(true);
            conn.setFixedLengthStreamingMode(payload.length);
            try (OutputStream out = conn.getOutputStream()) {
                out.write(payload);
            }

            int status = conn.getResponseCode();
            if (status == 401 || status == 403) {
                throw new LoginExpired("Xiaomi health API rejected (" + status + ")");
            }
            String rawBody = NativeHttp.read(
                    status >= 400 ? conn.getErrorStream() : conn.getInputStream(),
                    NativeHttp.MAX_RESPONSE_BYTES);
            if (status < 200 || status >= 300) {
                throw new IOException("Xiaomi health API HTTP " + status);
            }
            String trimmed = rawBody.trim();
            if (trimmed.isEmpty()) {
                throw new IOException("Empty Xiaomi health API response");
            }
            if (trimmed.startsWith("{") || trimmed.startsWith(XIAOMI_JSON_PREFIX)) {
                return parseXiaomiJson(trimmed);
            }
            byte[] encryptedBytes = decodeBase64Flexible(trimmed);
            byte[] decryptedBytes = rc4Crypt(rc4Key, encryptedBytes);
            String plainText = new String(decryptedBytes, StandardCharsets.UTF_8);
            return parseXiaomiJson(plainText);
        } finally {
            conn.disconnect();
        }
    }

    static String computeClientSign(String nonce, String ssecurity) throws IOException {
        String material = "nonce=" + nonce + "&" + ssecurity;
        byte[] digest = digest("SHA-1", material.getBytes(StandardCharsets.UTF_8));
        return Base64.encodeToString(digest, Base64.NO_WRAP);
    }

    static String generateNonce() {
        byte[] out = new byte[12];
        byte[] rand = new byte[8];
        RANDOM.nextBytes(rand);
        System.arraycopy(rand, 0, out, 0, 8);
        int minutes = (int) (System.currentTimeMillis() / 60_000L);
        out[8] = (byte) ((minutes >>> 24) & 0xFF);
        out[9] = (byte) ((minutes >>> 16) & 0xFF);
        out[10] = (byte) ((minutes >>> 8) & 0xFF);
        out[11] = (byte) (minutes & 0xFF);
        return Base64.encodeToString(out, Base64.NO_WRAP);
    }

    static String computeSignedNonce(String ssecurity, String nonce) throws IOException {
        byte[] secBytes = decodeBase64Flexible(ssecurity);
        byte[] nonceBytes = decodeBase64Flexible(nonce);
        if (secBytes.length == 0 || nonceBytes.length == 0) {
            throw new LoginExpired("Invalid ssecurity or nonce encoding");
        }
        try {
            MessageDigest sha256 = MessageDigest.getInstance("SHA-256");
            sha256.update(secBytes);
            sha256.update(nonceBytes);
            return Base64.encodeToString(sha256.digest(), Base64.NO_WRAP);
        } catch (NoSuchAlgorithmException e) {
            throw new IOException("SHA-256 unavailable", e);
        }
    }

    static String computeEncSignature(
            String method,
            String signPath,
            String signedNonce,
            TreeMap<String, String> params) throws IOException {
        StringBuilder sb = new StringBuilder();
        sb.append(method.toUpperCase(Locale.US)).append('&').append(signPath);
        for (Map.Entry<String, String> entry : params.entrySet()) {
            sb.append('&').append(entry.getKey()).append('=').append(entry.getValue());
        }
        sb.append('&').append(signedNonce);
        byte[] sha1 = digest("SHA-1", sb.toString().getBytes(StandardCharsets.UTF_8));
        return Base64.encodeToString(sha1, Base64.NO_WRAP);
    }

    static byte[] rc4Crypt(byte[] key, byte[] input) {
        int[] s = new int[256];
        for (int i = 0; i < 256; i++) {
            s[i] = i;
        }
        int j = 0;
        for (int i = 0; i < 256; i++) {
            j = (j + s[i] + (key[i % key.length] & 0xFF)) & 0xFF;
            int tmp = s[i];
            s[i] = s[j];
            s[j] = tmp;
        }
        int i = 0;
        j = 0;
        for (int k = 0; k < RC4_DROP_BYTES; k++) {
            i = (i + 1) & 0xFF;
            j = (j + s[i]) & 0xFF;
            int tmp = s[i];
            s[i] = s[j];
            s[j] = tmp;
        }
        byte[] output = new byte[input.length];
        for (int k = 0; k < input.length; k++) {
            i = (i + 1) & 0xFF;
            j = (j + s[i]) & 0xFF;
            int tmp = s[i];
            s[i] = s[j];
            s[j] = tmp;
            int keystream = s[(s[i] + s[j]) & 0xFF];
            output[k] = (byte) ((input[k] & 0xFF) ^ keystream);
        }
        return output;
    }

    static JSONObject parseXiaomiJson(String raw) throws IOException {
        if (raw == null) {
            throw new IOException("Empty Xiaomi JSON response");
        }
        String text = raw.trim();
        if (text.startsWith(XIAOMI_JSON_PREFIX)) {
            text = text.substring(XIAOMI_JSON_PREFIX.length()).trim();
        }
        try {
            return new JSONObject(text);
        } catch (JSONException e) {
            throw new IOException("Malformed Xiaomi JSON response", e);
        }
    }

    static boolean isAllowedAccountHost(String host) {
        return isValidHostname(host)
                && (ACCOUNT_HOST.equals(host) || host.endsWith("." + ACCOUNT_HOST));
    }

    static boolean isAllowedLpHost(String host) {
        return isValidHostname(host)
                && (LP_HOST.equals(host)
                        || host.endsWith("." + LP_HOST)
                        || ACCOUNT_HOST.equals(host));
    }

    static boolean isAllowedStsHost(String host) {
        return isValidHostname(host)
                && (STS_HOST.equals(host) || host.endsWith("." + STS_HOST));
    }

    private static void requireExactHost(URI uri, String expected) throws IOException {
        String actual = NativeHttp.normalizeHost(uri.getHost());
        if (!expected.equals(actual)) {
            throw new IOException("Unexpected host: " + actual);
        }
    }

    private static boolean isValidHostname(String host) {
        if (host == null || host.isEmpty() || host.length() > 253) {
            return false;
        }
        for (int i = 0; i < host.length(); i++) {
            char c = host.charAt(i);
            boolean ok = (c >= 'a' && c <= 'z')
                    || (c >= '0' && c <= '9')
                    || c == '-'
                    || c == '.';
            if (!ok) {
                return false;
            }
        }
        return !host.startsWith(".") && !host.endsWith(".") && !host.contains("..");
    }

    private static boolean isAuthFailure(int code, String message) {
        if (code == 401 || code == 403 || code == -10 || code == 3) {
            return true;
        }
        if (code != 0 && message != null) {
            String lower = message.toLowerCase(Locale.US);
            return lower.contains("auth")
                    || lower.contains("token")
                    || lower.contains("unauthoriz")
                    || lower.contains("expired");
        }
        return false;
    }

    private static byte[] digest(String algorithm, byte[] input) throws IOException {
        try {
            return MessageDigest.getInstance(algorithm).digest(input);
        } catch (NoSuchAlgorithmException e) {
            throw new IOException(algorithm + " unavailable", e);
        }
    }

    private static byte[] decodeBase64Strict(String encoded) throws IOException {
        try {
            return Base64.decode(encoded, Base64.NO_WRAP);
        } catch (IllegalArgumentException e) {
            throw new IOException("Invalid Base64 value", e);
        }
    }

    private static byte[] decodeBase64Flexible(String encoded) throws IOException {
        try {
            return Base64.decode(encoded, Base64.DEFAULT);
        } catch (IllegalArgumentException e) {
            throw new IOException("Invalid Base64 payload", e);
        }
    }

    private static String urlEncode(String value) throws IOException {
        try {
            return URLEncoder.encode(value == null ? "" : value, "UTF-8");
        } catch (UnsupportedEncodingException e) {
            throw new IOException("UTF-8 encoding unavailable", e);
        }
    }

    private static boolean hasQueryParam(String url, String paramName) {
        int q = url.indexOf('?');
        if (q < 0 || q >= url.length() - 1) {
            return false;
        }
        String query = url.substring(q + 1);
        String prefix = paramName + "=";
        String[] parts = query.split("&");
        for (String part : parts) {
            if (part.startsWith(prefix)) {
                return true;
            }
        }
        return false;
    }

    private static String extractCookie(HttpsURLConnection conn, String targetName) {
        Map<String, List<String>> headers = conn.getHeaderFields();
        if (headers == null) {
            return "";
        }
        String prefix = targetName + "=";
        for (Map.Entry<String, List<String>> entry : headers.entrySet()) {
            String headerName = entry.getKey();
            if (headerName == null || !headerName.equalsIgnoreCase("Set-Cookie")) {
                continue;
            }
            List<String> values = entry.getValue();
            if (values == null) {
                continue;
            }
            for (String rawCookie : values) {
                if (rawCookie == null) {
                    continue;
                }
                int semi = rawCookie.indexOf(';');
                String pair = (semi >= 0 ? rawCookie.substring(0, semi) : rawCookie).trim();
                if (pair.startsWith(prefix) && pair.length() > prefix.length()) {
                    return pair.substring(prefix.length()).trim();
                }
            }
        }
        return "";
    }

    private static String sanitizeCookieValue(String raw) {
        if (raw == null) {
            return "";
        }
        StringBuilder sb = new StringBuilder(raw.length());
        for (int i = 0; i < raw.length(); i++) {
            char c = raw.charAt(i);
            if (c == ';' || c == '\r' || c == '\n' || c == '\0') {
                continue;
            }
            sb.append(c);
        }
        return sb.toString();
    }

    private static String readScalar(JSONObject obj, String key) {
        if (obj == null || obj.isNull(key)) {
            return "";
        }
        Object raw = obj.opt(key);
        if (raw == null) {
            return "";
        }
        if (raw instanceof Long || raw instanceof Integer) {
            return String.valueOf(((Number) raw).longValue());
        }
        return String.valueOf(raw).trim();
    }

    private static String firstNonEmpty(String... values) {
        for (String v : values) {
            if (v != null && !v.isEmpty()) {
                return v;
            }
        }
        return "";
    }

    private static String nonNull(String s) {
        return s == null ? "" : s.trim();
    }
}

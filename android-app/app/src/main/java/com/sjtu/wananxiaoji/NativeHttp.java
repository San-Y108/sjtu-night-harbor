package com.sjtu.wananxiaoji;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetAddress;
import java.net.URI;
import java.net.URISyntaxException;
import java.net.URLConnection;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashSet;
import java.util.Iterator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

import javax.net.ssl.HttpsURLConnection;

final class NativeHttp {

    static final int CONNECT_TIMEOUT_MS = 12_000;
    static final int READ_TIMEOUT_MS = 15_000;
    static final int MAX_RESPONSE_BYTES = 2 * 1024 * 1024;
    private static final int MAX_REQUEST_BODY_BYTES = 1024 * 1024;
    private static final int MAX_URL_LENGTH = 2048;

    private static final String HOST_CANVAS = "oc.sjtu.edu.cn";
    private static final String HOST_NTFY = "ntfy.sh";

    private static final Set<String> CANVAS_HEADERS = unmodifiableSet("authorization", "accept");
    private static final Set<String> NTFY_HEADERS = unmodifiableSet("content-type", "title", "tags", "accept");
    private static final Set<String> BARK_HEADERS = unmodifiableSet("content-type", "accept");

    private NativeHttp() {
    }

    private static Set<String> unmodifiableSet(String... values) {
        return Collections.unmodifiableSet(new HashSet<>(Arrays.asList(values)));
    }

    static URI publicHttps(String rawUrl) throws IOException {
        if (rawUrl == null) {
            throw new IOException("URL is empty");
        }
        String trimmed = rawUrl.trim();
        if (trimmed.isEmpty() || trimmed.length() > MAX_URL_LENGTH) {
            throw new IOException("URL is empty or too long");
        }
        if (containsControlChar(trimmed)) {
            throw new IOException("URL contains invalid control characters");
        }
        URI uri;
        try {
            uri = new URI(trimmed);
        } catch (URISyntaxException e) {
            throw new IOException("Invalid URL syntax", e);
        }
        if (!"https".equalsIgnoreCase(uri.getScheme())) {
            throw new IOException("Only HTTPS URLs are allowed");
        }
        if (uri.getRawUserInfo() != null) {
            throw new IOException("URL userinfo is not allowed");
        }
        if (uri.getRawFragment() != null || uri.getFragment() != null) {
            throw new IOException("URL fragment is not allowed");
        }
        int port = uri.getPort();
        if (port != -1 && port != 443) {
            throw new IOException("Only default HTTPS port 443 is allowed");
        }
        String host = uri.getHost();
        if (host == null || host.isEmpty()) {
            throw new IOException("URL host is missing");
        }
        String normalizedHost = normalizeHost(host);
        if (normalizedHost.isEmpty()
                || "localhost".equals(normalizedHost)
                || normalizedHost.endsWith(".localhost")
                || normalizedHost.endsWith(".local")) {
            throw new IOException("Local hostnames are not allowed");
        }
        String dnsHost = normalizedHost;
        if (dnsHost.startsWith("[") && dnsHost.endsWith("]") && dnsHost.length() > 2) {
            dnsHost = dnsHost.substring(1, dnsHost.length() - 1);
        }
        InetAddress[] addresses = InetAddress.getAllByName(dnsHost);
        if (addresses == null || addresses.length == 0) {
            throw new IOException("Unable to resolve host");
        }
        for (InetAddress address : addresses) {
            if (isBlockedAddress(address)) {
                throw new IOException("Blocked non-public IP address");
            }
        }
        return uri;
    }

    static String normalizeHost(String host) {
        if (host == null) {
            return "";
        }
        String lower = host.trim().toLowerCase(Locale.US);
        while (lower.endsWith(".")) {
            lower = lower.substring(0, lower.length() - 1);
        }
        return lower;
    }

    private static boolean isBlockedAddress(InetAddress addr) {
        if (addr == null
                || addr.isAnyLocalAddress()
                || addr.isLoopbackAddress()
                || addr.isLinkLocalAddress()
                || addr.isSiteLocalAddress()
                || addr.isMulticastAddress()) {
            return true;
        }
        byte[] raw = addr.getAddress();
        if (raw == null) {
            return true;
        }
        if (raw.length == 4) {
            return isBlockedIpv4(raw, 0);
        }
        if (raw.length == 16) {
            // IPv6 ULA fc00::/7
            if ((raw[0] & 0xFE) == 0xFC) {
                return true;
            }
            // IPv6 link-local fe80::/10
            if ((raw[0] & 0xFF) == 0xFE && (raw[1] & 0xC0) == 0x80) {
                return true;
            }
            // IPv4-mapped IPv6 ::ffff:0:0/96
            boolean mapped = true;
            for (int i = 0; i < 10; i++) {
                if (raw[i] != 0) {
                    mapped = false;
                    break;
                }
            }
            if (mapped && (raw[10] & 0xFF) == 0xFF && (raw[11] & 0xFF) == 0xFF) {
                return isBlockedIpv4(raw, 12);
            }
        }
        return false;
    }

    private static boolean isBlockedIpv4(byte[] raw, int offset) {
        int b0 = raw[offset] & 0xFF;
        int b1 = raw[offset + 1] & 0xFF;
        if (b0 == 0 || b0 == 10 || b0 == 127) {
            return true;
        }
        if (b0 == 100 && b1 >= 64 && b1 <= 127) {
            return true;
        }
        if (b0 == 169 && b1 == 254) {
            return true;
        }
        if (b0 == 172 && b1 >= 16 && b1 <= 31) {
            return true;
        }
        if (b0 == 192 && b1 == 168) {
            return true;
        }
        return b0 >= 224;
    }

    static HttpsURLConnection openHttps(URI uri) throws IOException {
        return openHttps(uri, CONNECT_TIMEOUT_MS, READ_TIMEOUT_MS);
    }

    static HttpsURLConnection openHttps(URI uri, int connectTimeoutMs, int readTimeoutMs) throws IOException {
        URLConnection rawConn = uri.toURL().openConnection();
        if (!(rawConn instanceof HttpsURLConnection)) {
            throw new IOException("Expected HTTPS connection");
        }
        HttpsURLConnection conn = (HttpsURLConnection) rawConn;
        conn.setInstanceFollowRedirects(false);
        conn.setConnectTimeout(connectTimeoutMs);
        conn.setReadTimeout(readTimeoutMs);
        conn.setUseCaches(false);
        return conn;
    }

    static byte[] readBytes(InputStream in, int maxBytes) throws IOException {
        if (in == null) {
            return new byte[0];
        }
        try (InputStream stream = in) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[8192];
            int total = 0;
            int n;
            while ((n = stream.read(buf)) != -1) {
                total += n;
                if (total > maxBytes) {
                    throw new IOException("Response exceeds maximum allowed size");
                }
                out.write(buf, 0, n);
            }
            return out.toByteArray();
        }
    }

    static String read(InputStream in, int maxBytes) throws IOException {
        return new String(readBytes(in, maxBytes), StandardCharsets.UTF_8);
    }

    static JSONObject perform(
            String rawStateJson,
            String rawUrl,
            String method,
            String headersJson,
            String body) throws IOException, JSONException {
        URI target = publicHttps(rawUrl);
        String upperMethod = (method == null || method.trim().isEmpty())
                ? "GET"
                : method.trim().toUpperCase(Locale.US);
        String host = normalizeHost(target.getHost());

        Set<String> allowedHeaders;
        if (HOST_CANVAS.equals(host)) {
            if (!"GET".equals(upperMethod)) {
                throw new IOException("Canvas allowlist permits GET only");
            }
            allowedHeaders = CANVAS_HEADERS;
        } else if (HOST_NTFY.equals(host)) {
            if (!"POST".equals(upperMethod)) {
                throw new IOException("ntfy allowlist permits POST only");
            }
            allowedHeaders = NTFY_HEADERS;
        } else if (matchesSavedBarkUrl(rawStateJson, target)) {
            if (!"GET".equals(upperMethod) && !"POST".equals(upperMethod)) {
                throw new IOException("Bark allowlist permits GET or POST only");
            }
            allowedHeaders = BARK_HEADERS;
        } else {
            throw new IOException("Target URL is not in the native allowlist");
        }

        HttpsURLConnection conn = openHttps(target);
        try {
            conn.setRequestMethod(upperMethod);
            applyAllowedHeaders(conn, headersJson, allowedHeaders);

            if ("POST".equals(upperMethod) && body != null) {
                byte[] payload = body.getBytes(StandardCharsets.UTF_8);
                if (payload.length > MAX_REQUEST_BODY_BYTES) {
                    throw new IOException("Request body exceeds maximum allowed size");
                }
                conn.setDoOutput(true);
                conn.setFixedLengthStreamingMode(payload.length);
                try (OutputStream out = conn.getOutputStream()) {
                    out.write(payload);
                }
            }

            int status = conn.getResponseCode();
            String contentType = joinHeader(conn, "Content-Type");
            String link = joinHeader(conn, "Link");
            InputStream stream = status >= 400 ? conn.getErrorStream() : conn.getInputStream();
            String responseBody = read(stream, MAX_RESPONSE_BYTES);

            JSONObject respHeaders = new JSONObject();
            respHeaders.put("Content-Type", contentType);
            respHeaders.put("Link", link);

            JSONObject result = new JSONObject();
            result.put("status", status);
            result.put("headers", respHeaders);
            result.put("body", responseBody);
            return result;
        } finally {
            conn.disconnect();
        }
    }

    private static boolean matchesSavedBarkUrl(String rawStateJson, URI target) {
        if (rawStateJson == null || rawStateJson.trim().isEmpty()) {
            return false;
        }
        String savedBarkUrl;
        try {
            JSONObject state = new JSONObject(rawStateJson);
            JSONObject profile = state.optJSONObject("profile");
            if (profile == null) {
                return false;
            }
            JSONObject pushChannels = profile.optJSONObject("pushChannels");
            if (pushChannels == null) {
                return false;
            }
            savedBarkUrl = pushChannels.optString("barkUrl", "").trim();
        } catch (JSONException e) {
            return false;
        }
        if (savedBarkUrl.isEmpty()) {
            return false;
        }
        URI barkBase;
        try {
            barkBase = publicHttps(savedBarkUrl);
        } catch (IOException e) {
            return false;
        }
        String barkHost = normalizeHost(barkBase.getHost());
        String targetHost = normalizeHost(target.getHost());
        if (!barkHost.equals(targetHost)) {
            return false;
        }
        int barkPort = barkBase.getPort() == -1 ? 443 : barkBase.getPort();
        int targetPort = target.getPort() == -1 ? 443 : target.getPort();
        if (barkPort != targetPort) {
            return false;
        }
        if (hasPathTraversal(barkBase.getRawPath())
                || hasPathTraversal(target.getRawPath())
                || hasPathTraversal(barkBase.getPath())
                || hasPathTraversal(target.getPath())) {
            return false;
        }
        URI normalizedBase = barkBase.normalize();
        URI normalizedTarget = target.normalize();
        if (hasPathTraversal(normalizedBase.getRawPath())
                || hasPathTraversal(normalizedTarget.getRawPath())
                || hasPathTraversal(normalizedBase.getPath())
                || hasPathTraversal(normalizedTarget.getPath())) {
            return false;
        }
        String basePath = normalizePath(barkBase.getPath());
        String reqPath = normalizePath(target.getPath());
        String normBasePath = normalizePath(normalizedBase.getPath());
        String normReqPath = normalizePath(normalizedTarget.getPath());
        return isPathWithinPrefix(basePath, reqPath)
                && isPathWithinPrefix(normBasePath, normReqPath);
    }

    private static boolean isPathWithinPrefix(String basePath, String reqPath) {
        if ("/".equals(basePath)) {
            return reqPath.startsWith("/");
        }
        return reqPath.equals(basePath) || reqPath.startsWith(basePath + "/");
    }

    private static boolean hasPathTraversal(String rawPath) {
        if (rawPath == null || rawPath.isEmpty()) {
            return false;
        }
        String lower = rawPath.toLowerCase(Locale.US);
        if (lower.contains("\\")
                || lower.contains("%5c")
                || lower.contains("%255c")
                || lower.contains("%2e%2e")
                || lower.contains(".%2e")
                || lower.contains("%2e.")
                || lower.contains("%252e")
                || lower.contains("/%2e")
                || lower.contains("%2e/")
                || lower.contains("%2f%2e")
                || lower.contains("%2e%2f")
                || lower.equals("%2e")) {
            return true;
        }
        String unmasked = lower.replace("%2e", ".").replace("%2f", "/");
        if (unmasked.equals("..")
                || unmasked.equals("/..")
                || unmasked.startsWith("../")
                || unmasked.endsWith("/..")
                || unmasked.contains("/../")) {
            return true;
        }
        String[] segments = unmasked.split("/", -1);
        for (String segment : segments) {
            if ("..".equals(segment)
                    || segment.startsWith("..;")
                    || segment.endsWith(";..")) {
                return true;
            }
        }
        return false;
    }

    private static String normalizePath(String path) {
        if (path == null || path.isEmpty()) {
            return "/";
        }
        String p = path;
        if (!p.startsWith("/")) {
            p = "/" + p;
        }
        while (p.length() > 1 && p.endsWith("/")) {
            p = p.substring(0, p.length() - 1);
        }
        return p;
    }

    private static void applyAllowedHeaders(
            HttpsURLConnection conn,
            String headersJson,
            Set<String> allowedHeaders) throws IOException {
        if (headersJson == null || headersJson.trim().isEmpty()) {
            return;
        }
        JSONObject headers;
        try {
            headers = new JSONObject(headersJson);
        } catch (JSONException e) {
            throw new IOException("Invalid request headers JSON", e);
        }
        Iterator<String> keys = headers.keys();
        while (keys.hasNext()) {
            String key = keys.next();
            if (key == null) {
                continue;
            }
            String trimmedKey = key.trim();
            if (trimmedKey.isEmpty() || !allowedHeaders.contains(trimmedKey.toLowerCase(Locale.US))) {
                continue;
            }
            if (headers.isNull(key)) {
                continue;
            }
            String value = String.valueOf(headers.opt(key));
            if (containsControlChar(trimmedKey) || containsHeaderLineBreak(value)) {
                throw new IOException("Invalid HTTP header characters");
            }
            conn.setRequestProperty(trimmedKey, value);
        }
    }

    private static String joinHeader(HttpsURLConnection conn, String targetName) {
        Map<String, List<String>> all = conn.getHeaderFields();
        if (all != null) {
            StringBuilder sb = new StringBuilder();
            for (Map.Entry<String, List<String>> entry : all.entrySet()) {
                String k = entry.getKey();
                if (k != null && k.equalsIgnoreCase(targetName)) {
                    List<String> values = entry.getValue();
                    if (values != null) {
                        for (String v : values) {
                            if (v != null && !v.isEmpty()) {
                                if (sb.length() > 0) {
                                    sb.append(", ");
                                }
                                sb.append(v);
                            }
                        }
                    }
                }
            }
            if (sb.length() > 0) {
                return sb.toString();
            }
        }
        String single = conn.getHeaderField(targetName);
        return single != null ? single : "";
    }

    private static boolean containsControlChar(String s) {
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            if (c <= 0x1F || c == 0x7F) {
                return true;
            }
        }
        return false;
    }

    private static boolean containsHeaderLineBreak(String s) {
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            if (c == '\r' || c == '\n' || c == '\0') {
                return true;
            }
        }
        return false;
    }
}

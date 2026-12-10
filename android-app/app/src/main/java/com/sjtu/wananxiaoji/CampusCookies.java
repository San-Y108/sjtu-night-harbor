package com.sjtu.wananxiaoji;

import org.json.JSONException;
import org.json.JSONObject;

import java.net.CookieManager;
import java.net.CookiePolicy;
import java.net.HttpCookie;
import java.net.URI;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Iterator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Isolated per-host/path browser cookie jar with Set-Cookie updates.
 * Never touches global CookieHandler and never exposes cookies to app WebView.
 */
final class CampusCookies {

    static final String[] PATHS = {
            "/",
            "/base",
            "/app/",
            "/visit/",
            "/visit/stucoursemiddle",
            "/mooc2/",
            "/mooc2/work/",
            "/mooc-ans/",
            "/mooc-ans/mooc2/work/",
            "/mooc2-ans/",
            "/mooc2-ans/visit/",
            "/mycourse/",
            "/work/",
            "/apis/login/"
    };

    private final JSONObject seed;
    private final CookieManager updated = new CookieManager(null, CookiePolicy.ACCEPT_ORIGINAL_SERVER);
    private final List<HttpCookie> replaced = new ArrayList<>();

    CampusCookies(JSONObject seed) {
        this.seed = seed != null ? seed : new JSONObject();
    }

    String header(URI uri) throws Exception {
        String host = NativeHttp.normalizeHost(uri.getHost());
        String path = uri.getPath() == null ? "/" : uri.getPath();
        String base = CampusData.safeStr(seed, host);
        JSONObject all = seed.optJSONObject("_pathCookies");
        JSONObject scopes = all == null ? null : all.optJSONObject(host);
        int longest = 0;
        if (scopes != null) {
            Iterator<String> keys = scopes.keys();
            while (keys.hasNext()) {
                String p = keys.next();
                if (path.startsWith(p) && p.length() > longest) {
                    base = CampusData.safeStr(scopes, p);
                    longest = p.length();
                }
            }
        }
        LinkedHashMap<String, String> values = new LinkedHashMap<>();
        add(values, base);
        for (HttpCookie cookie : replaced) {
            if (matches(cookie, uri)) {
                values.remove(cookie.getName());
            }
        }
        Map<String, List<String>> dynamic = updated.get(uri, Collections.<String, List<String>>emptyMap());
        for (Map.Entry<String, List<String>> e : dynamic.entrySet()) {
            if (e.getKey() != null && e.getKey().equalsIgnoreCase("Cookie")) {
                for (String value : e.getValue()) {
                    add(values, value);
                }
            }
        }
        return String.join("; ", values.values());
    }

    private void add(Map<String, String> values, String raw) {
        if (raw == null || raw.isEmpty()) {
            return;
        }
        if (raw.contains("\r") || raw.contains("\n")) {
            throw new IllegalStateException("会话格式不可用。");
        }
        for (String pair : raw.split(";")) {
            String trimmed = pair.trim();
            int eq = trimmed.indexOf('=');
            if (eq > 0 && !trimmed.startsWith("$")) {
                values.put(trimmed.substring(0, eq), trimmed);
            }
        }
    }

    private boolean matches(HttpCookie cookie, URI uri) {
        String domain = cookie.getDomain();
        String path = cookie.getPath();
        String host = NativeHttp.normalizeHost(uri.getHost());
        if (domain == null || path == null) {
            return false;
        }
        domain = NativeHttp.normalizeHost(domain.replaceFirst("^\\.", ""));
        String actual = uri.getPath() == null ? "/" : uri.getPath();
        String normalizedPath = path.endsWith("/") ? path : path + "/";
        return (host.equals(domain) || host.endsWith("." + domain))
                && (actual.equals(path) || actual.startsWith(normalizedPath));
    }

    void receive(URI uri, Map<String, List<String>> headers) throws Exception {
        if (headers == null) {
            return;
        }
        updated.put(uri, headers);
        String host = NativeHttp.normalizeHost(uri.getHost());
        for (Map.Entry<String, List<String>> e : headers.entrySet()) {
            if (e.getKey() != null && e.getKey().equalsIgnoreCase("Set-Cookie") && e.getValue() != null) {
                for (String value : e.getValue()) {
                    if (value == null) {
                        continue;
                    }
                    try {
                        for (HttpCookie c : HttpCookie.parse(value)) {
                            if (c.getDomain() == null) {
                                c.setDomain(host);
                            }
                            if (c.getPath() == null) {
                                String p = uri.getPath() == null ? "/" : uri.getPath();
                                c.setPath(p.contains("/") ? p.substring(0, p.lastIndexOf('/') + 1) : "/");
                            }
                            String domain = NativeHttp.normalizeHost(c.getDomain().replaceFirst("^\\.", ""));
                            if (host.equals(domain) || host.endsWith("." + domain)) {
                                replaced.add(c);
                            }
                        }
                    } catch (IllegalArgumentException ignored) {
                        // Skip malformed cookie
                    }
                }
            }
        }
    }

    JSONObject snapshot() throws Exception {
        JSONObject out = new JSONObject(seed.toString());
        JSONObject paths = new JSONObject();
        for (String host : CampusHttp.HOSTS) {
            JSONObject scoped = new JSONObject();
            for (String path : PATHS) {
                scoped.put(path, header(URI.create("https://" + host + path)));
            }
            paths.put(host, scoped);
            out.put(host, CampusData.safeStr(scoped, "/"));
        }
        return out.put("_pathCookies", paths);
    }
}

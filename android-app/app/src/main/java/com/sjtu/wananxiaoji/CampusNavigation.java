package com.sjtu.wananxiaoji;

import java.net.URI;
import java.util.Locale;
import java.util.regex.Pattern;

/**
 * Strict navigation policy shared by the official campus login WebView and popup windows.
 */
final class CampusNavigation {

    private static final Pattern JACCOUNT_UUID_PATTERN =
            Pattern.compile("(?:^|&)uuid=[a-zA-Z0-9-]{20,80}(?:&|$)");

    private CampusNavigation() {
    }

    static String https(String raw) {
        if (raw == null || raw.trim().isEmpty()) {
            return "";
        }
        try {
            URI u = URI.create(raw.trim());
            String host = u.getHost();
            if (host == null || u.getRawUserInfo() != null) {
                return "";
            }
            String lowerHost = host.toLowerCase(Locale.ROOT);
            boolean official = "sjtu.edu.cn".equals(lowerHost)
                    || lowerHost.endsWith(".sjtu.edu.cn")
                    || "chaoxing.com".equals(lowerHost)
                    || lowerHost.endsWith(".chaoxing.com");
            if (!official) {
                return "";
            }
            String scheme = u.getScheme();
            if ("https".equalsIgnoreCase(scheme) && (u.getPort() == -1 || u.getPort() == 443)) {
                return raw.trim();
            }
            if ("http".equalsIgnoreCase(scheme) && (u.getPort() == -1 || u.getPort() == 80)) {
                return "https://" + lowerHost
                        + (u.getRawPath() == null ? "" : u.getRawPath())
                        + (u.getRawQuery() == null ? "" : "?" + u.getRawQuery())
                        + (u.getRawFragment() == null ? "" : "#" + u.getRawFragment());
            }
        } catch (Exception ignored) {
            return "";
        }
        return "";
    }

    static boolean appLogin(String current, String target) {
        if (current == null || target == null) {
            return false;
        }
        try {
            URI page = URI.create(current);
            URI app = URI.create(target);
            return "https".equalsIgnoreCase(page.getScheme())
                    && "jaccount.sjtu.edu.cn".equalsIgnoreCase(page.getHost())
                    && "jaccount".equalsIgnoreCase(app.getScheme())
                    && "login".equalsIgnoreCase(app.getHost())
                    && app.getRawUserInfo() == null
                    && app.getPort() == -1
                    && app.getRawQuery() != null
                    && JACCOUNT_UUID_PATTERN.matcher(app.getRawQuery()).find();
        } catch (Exception invalid) {
            return false;
        }
    }
}

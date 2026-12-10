package com.sjtu.wananxiaoji;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.URI;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;

import javax.net.ssl.HttpsURLConnection;

/**
 * SSRF-hardened read-only transport for campus sources.
 * Every outbound request and redirect hop is verified against BOTH the strict host allowlist
 * AND NativeHttp.publicHttps() DNS public-IP enforcement.
 */
final class CampusHttp {

    static final String[] HOSTS = {
            "j.sjtu.edu.cn",
            "jaccount.sjtu.edu.cn",
            "oc.sjtu.edu.cn",
            "courses.sjtu.edu.cn",
            "i.sjtu.edu.cn",
            "sports.sjtu.edu.cn",
            "passport2.chaoxing.com",
            "sso.chaoxing.com",
            "i.chaoxing.com",
            "mooc1-api.chaoxing.com",
            "mooc1.chaoxing.com",
            "mooc2-ans.chaoxing.com"
    };

    private static final Set<String> EXACT_ALLOWED_HOSTS = Collections.unmodifiableSet(
            new HashSet<>(Arrays.asList(
                    "j.sjtu.edu.cn",
                    "jaccount.sjtu.edu.cn",
                    "oc.sjtu.edu.cn",
                    "courses.sjtu.edu.cn",
                    "i.sjtu.edu.cn",
                    "sports.sjtu.edu.cn"
            )));

    private static final Pattern HOST_LABEL_SAFE = Pattern.compile("^[a-z0-9-]+(\\.[a-z0-9-]+)+$");
    private static final int TIMEOUT_MS = 18_000;
    private static final int MAX_CAMPUS_RESPONSE_BYTES = 4 * 1024 * 1024;
    private static final String DEFAULT_UA =
            "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36";

    interface Progress {
        void stage(String text);
    }

    private final JSONObject cookies;
    private final CampusCookies jar;
    private final Progress progress;

    CampusHttp(JSONObject cookies) {
        this(cookies, null);
    }

    CampusHttp(JSONObject cookies, Progress progress) {
        this.cookies = cookies != null ? cookies : new JSONObject();
        this.progress = progress;
        this.jar = new CampusCookies(this.cookies);
    }

    void stage(String message) {
        if (progress != null) {
            progress.stage(message);
        }
    }

    JSONObject session() throws Exception {
        return jar.snapshot();
    }

    static boolean isAllowedHost(String host) {
        String normalized = NativeHttp.normalizeHost(host);
        if (normalized.isEmpty() || !HOST_LABEL_SAFE.matcher(normalized).matches()) {
            return false;
        }
        if (EXACT_ALLOWED_HOSTS.contains(normalized)) {
            return true;
        }
        return normalized.endsWith(".chaoxing.com") && normalized.length() > ".chaoxing.com".length();
    }

    static boolean dataHost(String host) {
        return isAllowedHost(host);
    }

    static URI validateOutboundUrl(String rawUrl) throws IOException {
        URI uri = NativeHttp.publicHttps(rawUrl);
        String host = NativeHttp.normalizeHost(uri.getHost());
        if (!isAllowedHost(host)) {
            throw new IOException("来源跳转到未允许的地址，已停止读取。");
        }
        return uri;
    }

    static boolean loginUrl(String raw) {
        return !CampusNavigation.https(raw).isEmpty();
    }

    String get(String url) throws Exception {
        return request(url, null);
    }

    String post(String url, Map<String, String> fields) throws Exception {
        return request(url, fields);
    }

    static Map<String, String> fields(String... args) {
        Map<String, String> m = new LinkedHashMap<>();
        for (int i = 0; i + 1 < args.length; i += 2) {
            m.put(args[i], args[i + 1]);
        }
        return m;
    }

    static String query(Map<String, String> fields) throws Exception {
        StringBuilder s = new StringBuilder();
        for (Map.Entry<String, String> e : fields.entrySet()) {
            if (s.length() > 0) {
                s.append('&');
            }
            s.append(URLEncoder.encode(e.getKey(), "UTF-8"))
                    .append('=')
                    .append(URLEncoder.encode(e.getValue() == null ? "" : e.getValue(), "UTF-8"));
        }
        return s.toString();
    }

    private String request(String address, Map<String, String> form) throws Exception {
        String url = address;
        for (int redirect = 0; redirect < 6; redirect++) {
            URI uri = validateOutboundUrl(url);
            String host = NativeHttp.normalizeHost(uri.getHost());
            HttpsURLConnection c = NativeHttp.openHttps(uri, TIMEOUT_MS, TIMEOUT_MS);
            c.setRequestProperty("User-Agent", CampusData.safeStr(cookies, "_userAgent").isEmpty()
                    ? DEFAULT_UA
                    : CampusData.safeStr(cookies, "_userAgent"));
            c.setRequestProperty("Accept", "application/json,text/html;q=0.9,*/*;q=0.8");
            if ("i.sjtu.edu.cn".equals(host) || "/mooc2/work/list".equals(uri.getPath())) {
                c.setRequestProperty("X-Requested-With", "XMLHttpRequest");
            }
            c.setRequestProperty("Referer", "https://" + host + "/");
            String cookie = jar.header(uri);
            if (cookie.contains("\r") || cookie.contains("\n")) {
                throw new IOException("会话格式不可用。");
            }
            if (!cookie.isEmpty()) {
                c.setRequestProperty("Cookie", cookie);
            }
            if (form != null) {
                byte[] data = query(form).getBytes(StandardCharsets.UTF_8);
                c.setRequestMethod("POST");
                c.setDoOutput(true);
                c.setRequestProperty("Content-Type", "application/x-www-form-urlencoded; charset=UTF-8");
                c.setFixedLengthStreamingMode(data.length);
                try (OutputStream out = c.getOutputStream()) {
                    out.write(data);
                }
            }
            try {
                int code = c.getResponseCode();
                jar.receive(uri, c.getHeaderFields());
                if (code >= 300 && code < 400) {
                    String location = c.getHeaderField("Location");
                    if (location == null) {
                        throw new IOException("来源返回不完整跳转。");
                    }
                    String next = uri.resolve(location).toString();
                    String upgraded = CampusNavigation.https(next);
                    if (!upgraded.isEmpty()) {
                        next = upgraded;
                    }
                    if (next.contains("antispider")) {
                        throw new IOException("学习通要求人工验证，请在官方页面完成后重试。");
                    }
                    if (next.contains("jaccount")
                            || (!host.endsWith(".chaoxing.com") && next.matches(".*[/]login(?:[/?].*)?"))) {
                        throw new IOException("登录尚未完成或已经失效，请在官方页面重新登录。");
                    }
                    url = next;
                    form = null;
                    continue;
                }
                if (code == 401 || code == 403) {
                    throw new IOException("登录未验证，请打开官方页面重新登录。");
                }
                if (code < 200 || code >= 300) {
                    throw new IOException("来源暂时返回 " + code + "，原有数据已保留。");
                }
                InputStream in = c.getInputStream();
                return NativeHttp.read(in, MAX_CAMPUS_RESPONSE_BYTES);
            } finally {
                c.disconnect();
            }
        }
        throw new IOException("来源跳转过多，请重新登录。");
    }

    CampusData.Batch read(String source, JSONObject term) throws Exception {
        String canonical = CampusData.canonicalSourceId(source);
        JSONObject normTerm = CampusData.normalizeTerm(term, System.currentTimeMillis());
        if ((CampusData.SOURCE_COURSES.equals(canonical) || CampusData.SOURCE_EXAMS.equals(canonical))
                && "study".equals(CampusData.safeStr(cookies, "_academicRoute"))) {
            return StudyAtSjtu.read(this, canonical, normTerm);
        }
        String year = String.valueOf(normTerm.optInt("year"));
        String legacySemester = CampusData.legacySemesterCode(normTerm);
        if (CampusData.SOURCE_COURSES.equals(canonical)) {
            return CampusData.courses(
                    CampusData.object(post(
                            "https://i.sjtu.edu.cn/kbcx/xskbcx_cxXsgrkb.html?gnmkdm=N2151",
                            fields("xnm", year, "xqm", legacySemester, "kzlx", "ck", "xsdm", ""))),
                    normTerm);
        }
        if (CampusData.SOURCE_EXAMS.equals(canonical)) {
            JSONArray all = new JSONArray();
            boolean partial = false;
            for (int page = 1; page <= 10; page++) {
                JSONObject o = CampusData.object(post(
                        "https://i.sjtu.edu.cn/kwgl/kscx_cxXsksxxIndex.html?doType=query&gnmkdm=N358105",
                        fields(
                                "xnm", year,
                                "xqm", legacySemester,
                                "_search", "false",
                                "queryModel.showCount", "100",
                                "queryModel.currentPage", String.valueOf(page),
                                "queryModel.sortName", "",
                                "queryModel.sortOrder", "asc",
                                "time", "5")));
                JSONArray rows = o.optJSONArray("items");
                if (rows == null) {
                    throw new IOException("考试结构有变化，请重新登录后重试。");
                }
                for (int i = 0; i < rows.length(); i++) {
                    all.put(rows.getJSONObject(i));
                }
                int pages = o.optInt("totalPage", 0);
                if (rows.length() < 100 || (pages > 0 && page >= pages)) {
                    break;
                }
                if (page == 10) {
                    partial = true;
                }
            }
            CampusData.Batch b = CampusData.exams(all, normTerm);
            b.partial |= partial;
            return b;
        }
        if (CampusData.SOURCE_VENUE.equals(canonical)) {
            JSONArray all = new JSONArray();
            boolean partial = false;
            for (int page = 1; page <= 10; page++) {
                JSONObject o = CampusData.object(get(
                        "https://sports.sjtu.edu.cn/venue/personal/personalOrderlist?pageNo=" + page + "&pageSize=50"));
                JSONArray rows = o.optJSONArray("records");
                if (rows == null) {
                    throw new IOException("预约结构有变化，请在场馆平台完成登录。");
                }
                for (int i = 0; i < rows.length(); i++) {
                    all.put(rows.getJSONObject(i));
                }
                if (rows.length() < 50 || (o.optInt("pages", 0) > 0 && page >= o.optInt("pages"))) {
                    break;
                }
                if (page == 10) {
                    partial = true;
                }
            }
            CampusData.Batch b = CampusData.venues(all);
            b.partial |= partial;
            return b;
        }
        if (CampusData.SOURCE_CHAOXING.equals(canonical)) {
            return ChaoxingReader.read(this);
        }
        throw new IOException("未知校园来源。");
    }
}

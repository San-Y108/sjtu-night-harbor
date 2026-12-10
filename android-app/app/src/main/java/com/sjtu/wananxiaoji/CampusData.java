package com.sjtu.wananxiaoji;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.SortedSet;
import java.util.TreeSet;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Pure-Java campus data parsing, review-safe reconciliation, patch export,
 * and status projection. Zero Android Context or network dependencies.
 */
final class CampusData {

    static final java.time.ZoneId CN = java.time.ZoneId.of("Asia/Shanghai");

    static final String SOURCE_COURSES = "study_courses";
    static final String SOURCE_EXAMS = "study_exams";
    static final String SOURCE_VENUE = "venue";
    static final String SOURCE_CHAOXING = "chaoxing";

    static final String[] SOURCES = {
            SOURCE_COURSES,
            SOURCE_EXAMS,
            SOURCE_VENUE,
            SOURCE_CHAOXING
    };

    private CampusData() {
    }

    static final class Batch {
        final String source;
        final JSONArray events = new JSONArray();
        final JSONArray patterns = new JSONArray();
        final Set<String> successfulCourses = new HashSet<>();
        final ArrayList<String> warnings = new ArrayList<>();
        String termKey = "";
        boolean partial;
        JSONObject term;

        Batch(String source) {
            this.source = canonicalSourceId(source).isEmpty() ? source : canonicalSourceId(source);
        }

        int count() {
            return events.length() > 0 ? events.length() : patterns.length();
        }
    }

    static String canonicalSourceId(String raw) {
        if (raw == null) {
            return "";
        }
        String trimmed = raw.trim().toLowerCase(Locale.ROOT);
        if ("study_courses".equals(trimmed) || "courses".equals(trimmed)) {
            return SOURCE_COURSES;
        }
        if ("study_exams".equals(trimmed) || "exams".equals(trimmed)) {
            return SOURCE_EXAMS;
        }
        if ("venue".equals(trimmed) || "venues".equals(trimmed)) {
            return SOURCE_VENUE;
        }
        if ("chaoxing".equals(trimmed)) {
            return SOURCE_CHAOXING;
        }
        return "";
    }

    static String sourceLabel(String sourceId) {
        String id = canonicalSourceId(sourceId);
        if (SOURCE_COURSES.equals(id)) {
            return "早八课表 (学在交大)";
        }
        if (SOURCE_EXAMS.equals(id)) {
            return "我的考试 (学在交大)";
        }
        if (SOURCE_VENUE.equals(id)) {
            return "场馆预约 (交大体育)";
        }
        return "学习通作业";
    }

    static String safeStr(JSONObject o, String key) {
        if (o == null || key == null || o.isNull(key)) {
            return "";
        }
        String s = o.optString(key, "");
        return "null".equals(s) ? "" : s;
    }

    static String clean(String s) {
        if (s == null) {
            return "";
        }
        return s.replaceAll("(?is)<script\\b.*?</script>|<style\\b.*?</style>", " ")
                .replaceAll("<[^>]+>", " ")
                .replace("&nbsp;", " ")
                .replace("&amp;", "&")
                .replace("&quot;", "\"")
                .replace("&#39;", "'")
                .replace("&lt;", "<")
                .replace("&gt;", ">")
                .replace('\u00b7', ' ')
                .replaceAll("\\s+", " ")
                .trim();
    }

    static String text(JSONObject o, String... keys) {
        if (o == null) {
            return "";
        }
        for (String k : keys) {
            String s = safeStr(o, k);
            if (!s.isEmpty()) {
                return clean(s);
            }
        }
        return "";
    }

    static String id(String s) {
        try {
            byte[] b = MessageDigest.getInstance("SHA-256")
                    .digest((s == null ? "" : s).getBytes(StandardCharsets.UTF_8));
            StringBuilder out = new StringBuilder();
            for (int i = 0; i < 12; i++) {
                out.append(String.format(Locale.ROOT, "%02x", b[i] & 0xFF));
            }
            return out.toString();
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }

    static JSONObject object(String raw) throws JSONException {
        if (raw == null || !raw.trim().startsWith("{")) {
            throw new IllegalStateException("来源未返回有效数据，请在官方页面完成登录后重试。");
        }
        JSONObject o = new JSONObject(raw);
        if ((o.has("success") && !o.optBoolean("success"))
                || (o.has("errno") && o.optInt("errno") != 0)
                || (o.has("code") && Arrays.asList(401, 403, 500).contains(o.optInt("code")))) {
            throw new IllegalStateException("来源拒绝读取，请重新登录。");
        }
        return o;
    }

    static JSONObject defaultTerm(long now) throws JSONException {
        LocalDate day = Instant.ofEpochMilli(now).atZone(CN).toLocalDate();
        int startYear = day.getMonthValue() >= 9 ? day.getYear() : day.getYear() - 1;
        String schoolYear = startYear + "-" + (startYear + 1);
        String semester = (day.getMonthValue() >= 9 || day.getMonthValue() <= 2)
                ? "1"
                : (day.getMonthValue() <= 7 ? "2" : "3");
        return new JSONObject()
                .put("termStartDate", "")
                .put("schoolYear", schoolYear)
                .put("semester", semester)
                .put("weekOneMonday", "")
                .put("year", startYear)
                .put("confirmed", false);
    }

    static JSONObject normalizeTerm(JSONObject raw, long now) throws JSONException {
        JSONObject base = defaultTerm(now);
        if (raw == null) {
            return base;
        }
        String termStartDate = safeStr(raw, "termStartDate").trim();
        if (termStartDate.isEmpty()) {
            termStartDate = safeStr(raw, "weekOneMonday").trim();
        }
        String schoolYear = safeStr(raw, "schoolYear").trim();
        if (schoolYear.isEmpty()) {
            schoolYear = safeStr(raw, "studyYear").trim();
        }
        int year = raw.optInt("year", 0);
        if (schoolYear.matches("20\\d{2}-20\\d{2}")) {
            year = Integer.parseInt(schoolYear.substring(0, 4));
        } else if (year >= 2020 && year <= 2100) {
            schoolYear = year + "-" + (year + 1);
        } else {
            year = base.getInt("year");
            schoolYear = base.getString("schoolYear");
        }

        String semester = safeStr(raw, "semester").trim();
        if (semester.isEmpty()) {
            semester = safeStr(raw, "studySemester").trim();
        }
        if ("12".equals(semester) || "spring".equalsIgnoreCase(semester)) {
            semester = "2";
        } else if ("16".equals(semester) || "summer".equalsIgnoreCase(semester)) {
            semester = "3";
        } else if ("fall".equalsIgnoreCase(semester) || "autumn".equalsIgnoreCase(semester)) {
            semester = "1";
        } else if ("3".equals(semester) && safeStr(raw, "studySemester").isEmpty()
                && safeStr(raw, "schoolYear").isEmpty() && raw.has("year")) {
            // Legacy i.sjtu autumn code "3" when schoolYear/studySemester was absent
            semester = "1";
        }
        if (!Arrays.asList("1", "2", "3").contains(semester)) {
            semester = base.getString("semester");
        }

        boolean confirmedMonday = false;
        if (!termStartDate.isEmpty()) {
            try {
                LocalDate parsedStart = LocalDate.parse(termStartDate);
                confirmedMonday = parsedStart.getDayOfWeek() == DayOfWeek.MONDAY;
            } catch (Exception ignored) {
                termStartDate = "";
            }
        }

        JSONObject normalized = new JSONObject()
                .put("termStartDate", termStartDate)
                .put("schoolYear", schoolYear)
                .put("semester", semester)
                .put("weekOneMonday", confirmedMonday ? termStartDate : "")
                .put("year", year)
                .put("confirmed", confirmedMonday);

        if (raw.optJSONObject("periodTimes") != null) {
            normalized.put("periodTimes", new JSONObject(raw.getJSONObject("periodTimes").toString()));
        }
        if (raw.optJSONObject("dateOverrides") != null) {
            normalized.put("dateOverrides", new JSONObject(raw.getJSONObject("dateOverrides").toString()));
        }
        if (!safeStr(raw, "dateSource").isEmpty()) {
            normalized.put("dateSource", safeStr(raw, "dateSource"));
        }
        return normalized;
    }

    static String legacySemesterCode(JSONObject term) {
        String sem = safeStr(term, "semester").trim();
        if ("1".equals(sem)) {
            return "3";
        }
        if ("2".equals(sem)) {
            return "12";
        }
        if ("3".equals(sem)) {
            return "16";
        }
        if ("12".equals(sem) || "16".equals(sem)) {
            return sem;
        }
        return "3";
    }

    static String termKey(JSONObject term) {
        if (term == null) {
            return "";
        }
        String sy = safeStr(term, "schoolYear");
        String sem = safeStr(term, "semester");
        if (!sy.isEmpty() && !sem.isEmpty()) {
            return sy + "-" + sem;
        }
        return term.optInt("year") + "-" + sem;
    }

    static Batch courses(JSONObject payload, JSONObject term) throws JSONException {
        JSONArray list = payload.optJSONArray("kbList");
        if (list == null) {
            throw new IllegalStateException("课表结构有变化，原有记录已保留。");
        }
        JSONObject normTerm = normalizeTerm(term, System.currentTimeMillis());
        Batch b = new Batch(SOURCE_COURSES);
        b.termKey = termKey(normTerm);
        b.term = normTerm;
        for (int i = 0; i < list.length(); i++) {
            JSONObject row = list.optJSONObject(i);
            if (row == null) {
                continue;
            }
            String title = text(row, "kcmc", "courseName");
            String weeks = text(row, "zcd");
            String periods = text(row, "jcs", "jc");
            int weekday = row.optInt("xqj", 0);
            if (weekday == 0) {
                String d = text(row, "xqjmc");
                String[] ds = { "一", "二", "三", "四", "五", "六", "日" };
                for (int x = 0; x < 7; x++) {
                    if (d.contains(ds[x])) {
                        weekday = x + 1;
                    }
                }
            }
            if (title.isEmpty() || weekday < 1 || weekday > 7) {
                b.partial = true;
                b.warnings.add("有课表行缺少课程或星期信息");
                continue;
            }
            String sourceId = text(row, "jxb_id", "jxbmc", "kch_id", "kch");
            SortedSet<Integer> periodNums = numbers(periods, 18);
            String[] clock = periodNums.isEmpty()
                    ? null
                    : periodClock(periodNums.first(), periodNums.last(), normTerm);
            JSONObject pattern = new JSONObject()
                    .put("id", "course-pattern-" + id(sourceId + "|" + title + "|" + weeks + "|" + weekday + "|" + periods + "|" + b.termKey))
                    .put("origin", SOURCE_COURSES)
                    .put("kind", "course")
                    .put("sourceId", sourceId)
                    .put("termKey", b.termKey)
                    .put("title", title)
                    .put("weekday", weekday)
                    .put("weeks", weeks)
                    .put("periods", periods)
                    .put("startTime", clock != null ? clock[0] : "")
                    .put("endTime", clock != null ? clock[1] : "")
                    .put("location", text(row, "cdmc", "jxdd"))
                    .put("teacher", text(row, "xm", "jsxx"))
                    .put("status", "active");
            b.patterns.put(pattern);
        }
        JSONArray expanded = expand(b.patterns, normTerm);
        if (expanded.length() > 0) {
            for (int i = 0; i < expanded.length(); i++) {
                b.events.put(expanded.getJSONObject(i));
            }
        } else {
            for (int i = 0; i < b.patterns.length(); i++) {
                b.events.put(new JSONObject(b.patterns.getJSONObject(i).toString()));
            }
        }
        return b;
    }

    static SortedSet<Integer> numbers(String raw, int max) {
        SortedSet<Integer> result = new TreeSet<>();
        if (raw == null || raw.trim().isEmpty()) {
            return result;
        }
        for (String part : raw.split("[,，、;；]+")) {
            boolean odd = part.contains("单");
            boolean even = part.contains("双");
            Matcher m = Pattern.compile("(\\d+)(?:\\s*[-~～—]\\s*(\\d+))?").matcher(part);
            while (m.find()) {
                int from = Integer.parseInt(m.group(1));
                int to = m.group(2) == null ? from : Integer.parseInt(m.group(2));
                if (to < from || to - from > 100) {
                    continue;
                }
                for (int n = from; n <= to; n++) {
                    if (n >= 1 && n <= max && (!odd || n % 2 == 1) && (!even || n % 2 == 0)) {
                        result.add(n);
                    }
                }
            }
        }
        return result;
    }

    static JSONArray expand(JSONArray patterns, JSONObject term) throws JSONException {
        JSONArray out = new JSONArray();
        if (patterns == null || term == null) {
            return out;
        }
        String startStr = safeStr(term, "termStartDate");
        if (startStr.isEmpty()) {
            startStr = safeStr(term, "weekOneMonday");
        }
        if (startStr.isEmpty()) {
            return out;
        }
        LocalDate monday;
        try {
            monday = LocalDate.parse(startStr);
            if (monday.getDayOfWeek() != DayOfWeek.MONDAY && !term.optBoolean("confirmed", false)) {
                return out;
            }
        } catch (Exception e) {
            return out;
        }
        String expectedTermKey = termKey(term);
        for (int i = 0; i < patterns.length(); i++) {
            JSONObject p = patterns.optJSONObject(i);
            if (p == null) {
                continue;
            }
            String pTermKey = safeStr(p, "termKey");
            if (!pTermKey.isEmpty() && !pTermKey.equals(expectedTermKey)) {
                continue;
            }
            SortedSet<Integer> periods = numbers(safeStr(p, "periods"), 18);
            if (periods.isEmpty()) {
                continue;
            }
            String[] clock = periodClock(periods.first(), periods.last(), term);
            for (int week : numbers(safeStr(p, "weeks"), 40)) {
                LocalDate date = monday.plusWeeks(week - 1L).plusDays(p.optInt("weekday", 1) - 1L);
                JSONObject overrides = term.optJSONObject("dateOverrides");
                if (overrides != null && overrides.has(date.toString())) {
                    String mapped = safeStr(overrides, date.toString());
                    if (mapped.isEmpty()) {
                        continue;
                    }
                    try {
                        date = LocalDate.parse(mapped);
                    } catch (Exception e) {
                        continue;
                    }
                }
                JSONObject e = event(
                        "course-" + id(safeStr(p, "id") + "|" + date),
                        SOURCE_COURSES,
                        "course",
                        safeStr(p, "title"),
                        safeStr(p, "location"));
                e.put("patternId", safeStr(p, "id"))
                        .put("hidden", p.optBoolean("hidden", false))
                        .put("termKey", pTermKey)
                        .put("sourceId", safeStr(p, "sourceId"))
                        .put("weekday", p.optInt("weekday", 0))
                        .put("weeks", safeStr(p, "weeks"))
                        .put("periods", safeStr(p, "periods"))
                        .put("date", date.toString())
                        .put("timeText", "第" + safeStr(p, "periods") + "节 / 第" + week + "周");
                if (clock != null) {
                    e.put("startTime", clock[0])
                            .put("endTime", clock[1])
                            .put("startsAt", at(date, clock[0]))
                            .put("endsAt", at(date, clock[1]))
                            .put("timeConfirmed", true);
                } else {
                    e.put("timeConfirmed", false);
                }
                out.put(e);
            }
        }
        return out;
    }

    static String[] periodClock(int first, int last, JSONObject term) {
        JSONObject custom = term != null ? term.optJSONObject("periodTimes") : null;
        String[] starts = {
                "08:00", "08:55", "10:00", "10:55", "12:00", "12:55",
                "14:00", "14:55", "16:00", "16:55", "18:00", "18:55"
        };
        String[] ends = {
                "08:45", "09:40", "10:45", "11:40", "12:45", "13:40",
                "14:45", "15:40", "16:45", "17:40", "18:45", "19:40"
        };
        String a = custom == null ? "" : safeStr(custom, "start" + first);
        String z = custom == null ? "" : safeStr(custom, "end" + last);
        if (a.isEmpty() && first >= 1 && first <= 12) {
            a = starts[first - 1];
        }
        if (z.isEmpty() && last >= 1 && last <= 12) {
            z = ends[last - 1];
        }
        if (first == 11 && last == 13 && z.isEmpty()) {
            z = "20:20";
        }
        try {
            if (a.isEmpty() || z.isEmpty() || !LocalTime.parse(z).isAfter(LocalTime.parse(a))) {
                return null;
            }
            return new String[] { a, z };
        } catch (Exception e) {
            return null;
        }
    }

    static String at(LocalDate date, String clock) {
        return date.atTime(LocalTime.parse(clock)).atZone(CN).toInstant().toString();
    }

    static JSONObject event(String id, String origin, String kind, String title, String location)
            throws JSONException {
        return new JSONObject()
                .put("id", id)
                .put("origin", canonicalSourceId(origin).isEmpty() ? origin : canonicalSourceId(origin))
                .put("kind", kind)
                .put("title", title)
                .put("location", location)
                .put("status", "active")
                .put("timeConfirmed", false);
    }

    static String[] times(String raw) {
        if (raw == null) {
            return null;
        }
        Matcher m = Pattern.compile("(\\d{1,2}:\\d{2})(?::\\d{2})?").matcher(raw);
        List<String> list = new ArrayList<>();
        while (m.find()) {
            String c = m.group(1);
            if (c.charAt(1) == ':') {
                c = "0" + c;
            }
            list.add(c);
        }
        return list.size() >= 2 ? new String[] { list.get(0), list.get(1) } : null;
    }

    static LocalDate date(String raw) {
        if (raw == null) {
            return null;
        }
        Matcher m = Pattern.compile("(20\\d{2})[-/.年](\\d{1,2})[-/.月](\\d{1,2})").matcher(raw);
        try {
            return m.find()
                    ? LocalDate.of(
                            Integer.parseInt(m.group(1)),
                            Integer.parseInt(m.group(2)),
                            Integer.parseInt(m.group(3)))
                    : null;
        } catch (Exception e) {
            return null;
        }
    }

    static void setTime(JSONObject e, String dateTime) throws JSONException {
        LocalDate d = date(dateTime);
        String[] clock = times(dateTime);
        e.put("timeText", clean(dateTime));
        if (d != null) {
            e.put("date", d.toString());
        }
        if (d != null && clock != null) {
            try {
                String a = at(d, clock[0]);
                String z = at(d, clock[1]);
                if (Instant.parse(z).isAfter(Instant.parse(a))) {
                    e.put("startsAt", a).put("endsAt", z).put("timeConfirmed", true);
                }
            } catch (Exception ignored) {
                // Leave timeConfirmed false
            }
        }
    }

    static Batch exams(JSONArray items, JSONObject term) throws JSONException {
        JSONObject normTerm = normalizeTerm(term, System.currentTimeMillis());
        Batch b = new Batch(SOURCE_EXAMS);
        b.termKey = termKey(normTerm);
        b.term = normTerm;
        if (items == null) {
            return b;
        }
        for (int i = 0; i < items.length(); i++) {
            JSONObject row = items.optJSONObject(i);
            if (row == null) {
                continue;
            }
            String title = text(row, "kcmc", "ksmc");
            if (title.isEmpty()) {
                b.partial = true;
                continue;
            }
            String when = text(row, "kssj");
            String source = text(row, "jxbmc", "kch", "sjbh");
            JSONObject e = event(
                    "exam-" + id(source + "|" + title + "|" + b.termKey),
                    SOURCE_EXAMS,
                    "exam",
                    title,
                    text(row, "cdmc", "jxdd", "cdjc"));
            e.put("termKey", b.termKey).put("sourceId", source);
            setTime(e, when);
            b.events.put(e);
        }
        return b;
    }

    static Batch venues(JSONArray rows) throws JSONException {
        return VenueData.parse(rows);
    }

    static List<JSONObject> chaoxingCourses(JSONObject root) throws JSONException {
        JSONArray list = root.optJSONArray("channelList");
        if (list == null) {
            throw new IllegalStateException("学习通课程结构有变化，请重新登录后重试。");
        }
        List<JSONObject> result = new ArrayList<>();
        for (int i = 0; i < list.length(); i++) {
            JSONObject row = list.optJSONObject(i);
            if (row == null || !"100000002".equals(safeStr(row, "cataid"))) {
                continue;
            }
            JSONObject content = row.optJSONObject("content");
            if (content == null) {
                continue;
            }
            JSONObject info = content.optJSONObject("course");
            JSONArray data = info == null ? null : info.optJSONArray("data");
            JSONObject c = data == null ? null : data.optJSONObject(0);
            if (c == null || content.optInt("isFiled", 0) == 1) {
                continue;
            }
            String courseId = text(c, "id");
            String clazz = text(row, "key");
            if (courseId.isEmpty() || clazz.isEmpty()) {
                continue;
            }
            result.add(new JSONObject()
                    .put("id", courseId)
                    .put("classId", clazz)
                    .put("cpi", text(row, "cpi"))
                    .put("title", text(content, "name")));
        }
        return result;
    }

    static String attr(String tag, String key) {
        if (tag == null || key == null) {
            return "";
        }
        Matcher m = Pattern.compile("(?is)\\b" + Pattern.quote(key) + "\\s*=\\s*([\"'])(.*?)\\1").matcher(tag);
        return m.find() ? clean(m.group(2)) : "";
    }

    static String hidden(String html, String key) {
        if (html == null || key == null) {
            return "";
        }
        Matcher m = Pattern.compile("(?is)<input\\b[^>]*>").matcher(html);
        while (m.find()) {
            String tag = m.group();
            if (attr(tag, "id").equals(key) || attr(tag, "name").equals(key)) {
                return attr(tag, "value");
            }
        }
        return "";
    }

    static String absoluteDeadline(String html) {
        if (html == null || html.isEmpty()) {
            return "";
        }
        String s = clean(html);
        Matcher year = Pattern.compile(
                "(?s)(?:作答时间|截止时间|结束时间|截止日期).{0,40}?(20\\d{2}[-/.]\\d{1,2}[-/.]\\d{1,2}\\s+\\d{1,2}:\\d{2})(?:.{0,8}?(20\\d{2}[-/.]\\d{1,2}[-/.]\\d{1,2}\\s+\\d{1,2}:\\d{2}))?")
                .matcher(s);
        Set<String> dates = new HashSet<>();
        while (year.find()) {
            String stamp = year.group(2) == null ? year.group(1) : year.group(2);
            LocalDate d = date(stamp);
            Matcher clock = Pattern.compile("(\\d{1,2}:\\d{2})").matcher(stamp);
            try {
                if (d != null && clock.find()) {
                    String hhmm = clock.group(1);
                    dates.add(at(d, (hhmm.charAt(1) == ':' ? "0" : "") + hhmm));
                }
            } catch (Exception ignored) {
                // Skip invalid candidate
            }
        }
        if (!dates.isEmpty()) {
            return dates.size() == 1 ? dates.iterator().next() : "";
        }
        Matcher epoch = Pattern.compile(
                "(?i)(?:endTimeStamp|endTimestamp|endTime|workEndTime|deadline)[\"']?\\s*[:=]\\s*[\"']?(\\d{10,13})(?!\\d)")
                .matcher(html);
        while (epoch.find()) {
            try {
                long stamp = Long.parseLong(epoch.group(1));
                if (stamp < 10_000_000_000L) {
                    stamp *= 1000L;
                }
                if (stamp > 946_684_800_000L && stamp < 4_102_444_800_000L) {
                    dates.add(Instant.ofEpochMilli(stamp).toString());
                }
            } catch (Exception ignored) {
                // Ignore malformed timestamp
            }
        }
        return dates.size() == 1 ? dates.iterator().next() : "";
    }

    static JSONArray assignments(String html, JSONObject course) throws JSONException {
        if (html == null
                || html.contains("用户登录")
                || html.contains("没有此页面访问权限")
                || html.contains("请先登录")) {
            throw new IllegalStateException("学习通作业读取未获授权。");
        }
        Matcher li = Pattern.compile("(?is)<li\\b([^>]*)>(.*?)</li>").matcher(html);
        JSONArray out = new JSONArray();
        int recognized = 0;
        while (li.find()) {
            String tag = li.group(1);
            String block = li.group(2);
            if (!attr(tag, "onclick").contains("goTask")
                    && !attr(tag, "data").matches("(?is).*(?:work(?:%2[Ff]|/)(?:task|view|dowork)).*")) {
                continue;
            }
            String rawId = attr(tag, "data1");
            String link = attr(tag, "data");
            String decodedLink = ChaoxingData.link(link);
            Matcher title = Pattern.compile("(?is)<p\\b[^>]*>(.*?)</p>").matcher(block);
            String name = title.find() ? clean(title.group(1)) : "作业";
            if (rawId.isEmpty()) {
                Matcher work = Pattern.compile("(?i)[?&](?:workId|workid|taskId|workansId)=([a-zA-Z0-9_-]+)")
                        .matcher(decodedLink);
                if (!work.find()) {
                    throw new IllegalStateException("部分作业缺少稳定标识，原有记录已保留。");
                }
                rawId = work.group(1);
            }
            if (rawId.isEmpty()) {
                continue;
            }
            recognized++;
            String status = "";
            Matcher span = Pattern.compile("(?is)<(?:span|p)\\b([^>]*)>(.*?)</(?:span|p)>").matcher(block);
            while (span.find()) {
                String v = clean(span.group(2));
                if (v.matches(".*(未做|未交|未提交|已做|已交|已提交|待批阅|已批阅|已完成|被打回).*") && !v.equals(name)) {
                    status = v;
                    break;
                }
            }
            boolean done = status.matches(".*(已做|已交|已提交|待批阅|已批阅|已完成).*") && !status.contains("未");
            String dueAt = absoluteDeadline(block);
            JSONObject item = new JSONObject()
                    .put("id", "chaoxing-" + id(safeStr(course, "id") + "|" + safeStr(course, "classId") + "|" + rawId))
                    .put("origin", SOURCE_CHAOXING)
                    .put("kind", "assignment")
                    .put("source", SOURCE_CHAOXING)
                    .put("campusOrigin", SOURCE_CHAOXING)
                    .put("sourceId", rawId)
                    .put("sourceCourseId", safeStr(course, "id") + ":" + safeStr(course, "classId"))
                    .put("title", name)
                    .put("courseOrGroup", safeStr(course, "title"))
                    .put("location", safeStr(course, "title"))
                    .put("dueAt", dueAt)
                    .put("timeConfirmed", !dueAt.isEmpty())
                    .put("status", "active")
                    .put("sourceCompleted", done)
                    .put("completed", done)
                    .put("completedAt", JSONObject.NULL)
                    .put("scheduledToday", false)
                    .put("sourceStatus", status)
                    .put("sourceMissing", false);
            if (!decodedLink.isEmpty()) {
                item.put("readUrl", decodedLink).put("url", "https://i.chaoxing.com");
            }
            out.put(item);
        }
        if (recognized == 0 && !html.matches("(?s).*(暂无作业|没有作业|暂无数据|class=[\"']empty[\"']).*")) {
            throw new IllegalStateException("作业页面无法识别，原有记录已保留。");
        }
        return out;
    }

    /**
     * Merges a read-only campus scrape batch into campusEvents + campusCoursePatterns + campusTerm
     * without overwriting user's tonightPlan, profile, ddlItems, calendarDays, or bandit state.
     */
    static JSONObject merge(JSONObject current, Batch batch, JSONObject term, long now)
            throws JSONException {
        JSONObject activeTerm = normalizeTerm(batch.term != null ? batch.term : term, now);
        EarlyClasses.limit(batch);
        JSONObject root = current != null ? new JSONObject(current.toString()) : new JSONObject();
        EarlyClasses.normalize(root);
        ImportReview.normalize(root);

        String sourceId = canonicalSourceId(batch.source);
        String batchTermKey = batch.termKey.isEmpty() ? termKey(activeTerm) : batch.termKey;

        if (SOURCE_COURSES.equals(sourceId)) {
            JSONArray oldPatterns = root.optJSONArray("campusCoursePatterns");
            Map<String, JSONObject> prevPatterns = new HashMap<>();
            JSONArray retained = new JSONArray();
            if (oldPatterns != null) {
                for (int i = 0; i < oldPatterns.length(); i++) {
                    JSONObject p = oldPatterns.optJSONObject(i);
                    if (p == null) {
                        continue;
                    }
                    prevPatterns.put(safeStr(p, "id"), p);
                    if (batch.partial || !batchTermKey.equals(safeStr(p, "termKey"))) {
                        retained.put(p);
                    }
                }
            }
            Set<String> seen = new HashSet<>();
            JSONArray dedup = new JSONArray();
            for (int i = 0; i < batch.patterns.length(); i++) {
                JSONObject p = new JSONObject(batch.patterns.getJSONObject(i).toString());
                JSONObject prior = prevPatterns.get(safeStr(p, "id"));
                if (prior != null && prior.optBoolean("hidden", false)) {
                    p.put("hidden", true);
                }
                if (seen.add(safeStr(p, "id"))) {
                    dedup.put(p);
                }
            }
            for (int i = 0; i < retained.length(); i++) {
                JSONObject p = retained.getJSONObject(i);
                if (seen.add(safeStr(p, "id"))) {
                    dedup.put(p);
                }
            }
            root.put("campusCoursePatterns", dedup).put("campusTerm", activeTerm);
        }

        JSONArray oldEvents = root.optJSONArray("campusEvents");
        JSONArray nextEvents = new JSONArray();
        Set<String> incomingIds = new HashSet<>();
        Map<String, JSONObject> previousEvents = new HashMap<>();
        if (oldEvents != null) {
            for (int i = 0; i < oldEvents.length(); i++) {
                JSONObject e = oldEvents.optJSONObject(i);
                if (e != null) {
                    previousEvents.put(safeStr(e, "id"), e);
                }
            }
        }

        for (int i = 0; i < batch.events.length(); i++) {
            JSONObject e = new JSONObject(batch.events.getJSONObject(i).toString());
            e.remove("readUrl");
            JSONObject previous = previousEvents.get(safeStr(e, "id"));
            ImportReview.prepare(e, previous, now);
            if (previous != null) {
                if (SOURCE_CHAOXING.equals(sourceId)) {
                    if (safeStr(e, "dueAt").isEmpty() && !safeStr(previous, "dueAt").isEmpty()) {
                        e.put("dueAt", safeStr(previous, "dueAt"));
                    }
                    if (!e.optBoolean("sourceCompleted", false)
                            && previous.optBoolean("completed", false)
                            && !previous.optBoolean("sourceCompleted", false)) {
                        e.put("completed", true).put("completedAt", previous.opt("completedAt"));
                    }
                    e.put("scheduledToday", previous.optBoolean("scheduledToday", false))
                            .put("hidden", previous.optBoolean("hidden", false));
                    String[] chaoxingKeepKeys = {
                            "scheduledForDate", "parkedFromCycleDate", "parkedForMorningDate"
                    };
                    for (String key : chaoxingKeepKeys) {
                        if (previous.has(key)) {
                            e.put(key, previous.opt(key));
                        }
                    }
                } else {
                    String[] keepKeys = {
                            "completed", "completedAt", "hidden",
                            "scheduledToday", "scheduledForDate",
                            "parkedFromCycleDate", "parkedForMorningDate"
                    };
                    for (String key : keepKeys) {
                        if (previous.has(key)) {
                            e.put(key, previous.opt(key));
                        }
                    }
                }
            }
            if (e.optBoolean("completed", false) && e.isNull("completedAt")) {
                e.put("completedAt", Instant.ofEpochMilli(now).toString());
            }
            if (SOURCE_COURSES.equals(sourceId)) {
                JSONArray patterns = root.optJSONArray("campusCoursePatterns");
                if (patterns != null) {
                    for (int n = 0; n < patterns.length(); n++) {
                        JSONObject p = patterns.optJSONObject(n);
                        if (p != null
                                && safeStr(p, "id").equals(safeStr(e, "patternId"))
                                && p.optBoolean("hidden", false)) {
                            e.put("hidden", true);
                        }
                    }
                }
            }
            incomingIds.add(safeStr(e, "id"));
            nextEvents.put(e);
        }

        if (oldEvents != null) {
            for (int i = 0; i < oldEvents.length(); i++) {
                JSONObject e = oldEvents.optJSONObject(i);
                if (e == null || incomingIds.contains(safeStr(e, "id"))) {
                    continue;
                }
                String oldOrigin = canonicalSourceId(safeStr(e, "origin"));
                if (SOURCE_CHAOXING.equals(sourceId) && SOURCE_CHAOXING.equals(oldOrigin)) {
                    JSONObject copy = new JSONObject(e.toString());
                    if (batch.successfulCourses.contains(safeStr(copy, "sourceCourseId"))) {
                        copy.put("sourceMissing", true);
                    }
                    nextEvents.put(copy);
                    continue;
                }
                boolean sameSource = sourceId.equals(oldOrigin)
                        && ((!SOURCE_COURSES.equals(sourceId) && !SOURCE_EXAMS.equals(sourceId))
                                || batchTermKey.equals(safeStr(e, "termKey")));
                if (!sameSource || batch.partial || (batch.events.length() == 0 && !SOURCE_COURSES.equals(sourceId))) {
                    nextEvents.put(e);
                }
            }
        }

        root.put("campusEvents", nextEvents);
        if (!root.has("campusTerm")) {
            root.put("campusTerm", activeTerm);
        }
        EarlyClasses.normalize(root);
        ImportReview.normalize(root);
        String isoNow = Instant.ofEpochMilli(now).toString();
        root.put("campusUpdatedAt", isoNow);
        root.put("updatedAt", isoNow);
        return root;
    }

    static String campusPatchJson(JSONObject root) throws JSONException {
        if (root == null) {
            return "";
        }
        JSONArray events = root.optJSONArray("campusEvents");
        JSONObject term = root.optJSONObject("campusTerm");
        String updatedAt = safeStr(root, "campusUpdatedAt");
        if (events == null && term == null && updatedAt.isEmpty()) {
            return "";
        }
        JSONObject patch = new JSONObject();
        patch.put("campusEvents", events != null ? events : new JSONArray());
        if (term != null) {
            patch.put("campusTerm", term);
        } else {
            patch.put("campusTerm", defaultTerm(System.currentTimeMillis()));
        }
        patch.put("campusUpdatedAt", updatedAt);
        return patch.toString();
    }

    static JSONObject statusJson(
            JSONObject root,
            JSONObject perSourceMeta,
            boolean backgroundSyncEnabled,
            long now) throws JSONException {
        JSONObject termRaw = root != null ? root.optJSONObject("campusTerm") : null;
        JSONObject normTerm = normalizeTerm(termRaw, now);
        JSONObject termView = new JSONObject()
                .put("termStartDate", safeStr(normTerm, "termStartDate"))
                .put("schoolYear", safeStr(normTerm, "schoolYear"))
                .put("semester", safeStr(normTerm, "semester"));

        JSONArray events = root != null ? root.optJSONArray("campusEvents") : null;
        JSONArray patterns = root != null ? root.optJSONArray("campusCoursePatterns") : null;

        JSONArray sources = new JSONArray();
        for (String id : SOURCES) {
            JSONObject meta = perSourceMeta != null ? perSourceMeta.optJSONObject(id) : null;
            boolean connected = meta != null && meta.optBoolean("connected", false);
            String statusText = meta != null ? safeStr(meta, "statusText") : "";
            if (statusText.isEmpty()) {
                statusText = connected ? "已连接，等待同步" : "尚未连接，请前往官方页面登录";
            }
            String lastSyncAt = meta != null ? safeStr(meta, "lastSyncAt") : "";

            int itemCount = 0;
            int needsReviewCount = 0;
            if (events != null) {
                for (int i = 0; i < events.length(); i++) {
                    JSONObject e = events.optJSONObject(i);
                    if (e == null) {
                        continue;
                    }
                    String eOrigin = canonicalSourceId(safeStr(e, "origin"));
                    if (!id.equals(eOrigin)) {
                        continue;
                    }
                    if (e.optBoolean("hidden", false) || "cancelled".equals(safeStr(e, "status"))) {
                        continue;
                    }
                    itemCount++;
                    if (ImportReview.needsReview(e)) {
                        needsReviewCount++;
                    }
                }
            }
            if (SOURCE_COURSES.equals(id) && itemCount == 0 && patterns != null) {
                for (int i = 0; i < patterns.length(); i++) {
                    JSONObject p = patterns.optJSONObject(i);
                    if (p != null && !p.optBoolean("hidden", false)) {
                        itemCount++;
                    }
                }
            }

            sources.put(new JSONObject()
                    .put("id", id)
                    .put("label", sourceLabel(id))
                    .put("connected", connected)
                    .put("statusText", statusText)
                    .put("itemCount", itemCount)
                    .put("lastSyncAt", lastSyncAt)
                    .put("needsReviewCount", needsReviewCount));
        }

        return new JSONObject()
                .put("backgroundSyncEnabled", backgroundSyncEnabled)
                .put("campusUpdatedAt", root != null ? safeStr(root, "campusUpdatedAt") : "")
                .put("term", termView)
                .put("sources", sources);
    }

    static JSONObject changeItem(JSONObject current, String id, String action, long now)
            throws JSONException {
        if (!Arrays.asList("toggle", "delete", "schedule_today", "clear_completed").contains(action)) {
            return null;
        }
        JSONObject root = new JSONObject(current.toString());
        boolean found = "clear_completed".equals(action);
        String[] fields = { "campusEvents", "campusCoursePatterns" };
        for (String field : fields) {
            JSONArray list = root.optJSONArray(field);
            if (list == null) {
                continue;
            }
            for (int i = 0; i < list.length(); i++) {
                JSONObject e = list.getJSONObject(i);
                boolean pattern = "campusCoursePatterns".equals(field);
                if ("clear_completed".equals(action)) {
                    if (!pattern && e.optBoolean("completed", false)) {
                        e.put("hidden", true);
                    }
                    continue;
                }
                if (!id.equals(safeStr(e, "id"))) {
                    continue;
                }
                found = true;
                if (ImportReview.needsReview(e) && ("toggle".equals(action) || "schedule_today".equals(action))) {
                    return null;
                }
                if ("delete".equals(action)) {
                    e.put("hidden", true);
                    if (pattern) {
                        JSONArray events = root.optJSONArray("campusEvents");
                        if (events != null) {
                            for (int n = 0; n < events.length(); n++) {
                                JSONObject ev = events.getJSONObject(n);
                                if (id.equals(safeStr(ev, "patternId"))) {
                                    ev.put("hidden", true);
                                }
                            }
                        }
                    }
                } else if (pattern) {
                    return null;
                } else if ("toggle".equals(action)) {
                    boolean done = !e.optBoolean("completed", false);
                    e.put("completed", done)
                            .put("completedAt", done ? Instant.ofEpochMilli(now).toString() : JSONObject.NULL);
                    JSONObject profile = root.optJSONObject("profile");
                    if (done && profile != null && profile.optBoolean("ddlDeleteOnComplete", false)) {
                        e.put("hidden", true);
                    }
                } else if ("schedule_today".equals(action) && !e.optBoolean("completed", false)) {
                    String today = Instant.ofEpochMilli(now).atZone(CN).toLocalDate().toString();
                    boolean was = e.optBoolean("scheduledToday", false)
                            && today.equals(safeStr(e, "scheduledForDate"));
                    e.put("scheduledToday", !was).put("scheduledForDate", today);
                }
            }
        }
        return found ? root.put("updatedAt", Instant.ofEpochMilli(now).toString()) : null;
    }
}

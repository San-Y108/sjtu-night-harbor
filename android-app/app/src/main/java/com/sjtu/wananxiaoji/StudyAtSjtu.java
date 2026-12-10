package com.sjtu.wananxiaoji;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.util.Arrays;
import java.util.HashMap;
import java.util.Iterator;
import java.util.Map;
import java.util.SortedSet;

/**
 * Read adapter for the official 学在交大 (j.sjtu.edu.cn) frontend GET endpoints.
 */
final class StudyAtSjtu {

    static final String BASE = "https://j.sjtu.edu.cn/app";

    private StudyAtSjtu() {
    }

    static JSONObject envelope(String body) throws JSONException {
        JSONObject o = CampusData.object(body);
        if (!o.has("errno") || !"0".equals(CampusData.safeStr(o, "errno")) || !o.has("data")) {
            throw new IllegalStateException("学在交大尚未返回已授权的数据，请在官方页面重新登录。");
        }
        return o;
    }

    static CampusData.Batch read(CampusHttp http, String source, JSONObject configured)
            throws Exception {
        String canonical = CampusData.canonicalSourceId(source);
        JSONObject info = envelope(http.get(BASE + "/stu/school/calendar/info")).getJSONObject("data");
        String query = "?locale=zh&year=" + info.getString("year") + "&semester=" + info.getString("semester");
        JSONObject payload = new JSONObject().put("_study", true).put("info", info);
        if (CampusData.SOURCE_COURSES.equals(canonical)) {
            payload.put("rows", envelope(http.get(BASE + "/stu/lesson/listBySemester" + query)).getJSONArray("data"));
            payload.put("calendar", envelope(http.get(BASE + "/stu/school/semester/calendar")).getJSONArray("data"));
        } else {
            payload.put("rows", envelope(http.get(BASE + "/stu/exam/semester/list" + query)).getJSONObject("data"));
        }
        return parse(canonical, payload, configured);
    }

    static JSONObject term(JSONObject info, JSONObject configured) throws JSONException {
        String year = CampusData.safeStr(info, "year");
        String semester = CampusData.safeStr(info, "semester");
        if (!year.matches("20\\d{2}-20\\d{2}")
                || Integer.parseInt(year.substring(5)) != Integer.parseInt(year.substring(0, 4)) + 1
                || !Arrays.asList("1", "2", "3").contains(semester)) {
            throw new IllegalStateException("学校学年信息无法识别，已有记录保留。");
        }
        int startYear = Integer.parseInt(year.substring(0, 4));
        JSONObject t = new JSONObject()
                .put("year", startYear)
                .put("schoolYear", year)
                .put("semester", semester)
                .put("studyYear", year)
                .put("studySemester", semester)
                .put("dateSource", "study-calendar")
                .put("confirmed", false)
                .put("termStartDate", "")
                .put("weekOneMonday", "");
        if (configured != null && configured.optJSONObject("periodTimes") != null) {
            t.put("periodTimes", new JSONObject(configured.getJSONObject("periodTimes").toString()));
        }
        return t;
    }

    static CampusData.Batch parse(String source, JSONObject payload, JSONObject configured)
            throws JSONException {
        String canonical = CampusData.canonicalSourceId(source);
        JSONObject info = payload.getJSONObject("info");
        JSONObject t = term(info, configured);

        if (CampusData.SOURCE_EXAMS.equals(canonical)) {
            CampusData.Batch b = new CampusData.Batch(CampusData.SOURCE_EXAMS);
            b.termKey = CampusData.termKey(t);
            b.term = t;
            JSONObject groups = payload.getJSONObject("rows");
            Iterator<String> keys = groups.keys();
            while (keys.hasNext()) {
                String group = keys.next();
                JSONArray rows = groups.optJSONArray(group);
                if (rows == null) {
                    throw new IllegalStateException("考试分组结构有变化，已有记录保留。");
                }
                for (int i = 0; i < rows.length(); i++) {
                    JSONObject row = rows.getJSONObject(i);
                    String title = CampusData.text(row, "name");
                    String day = CampusData.text(row, "day");
                    String a = CampusData.text(row, "startTime");
                    String z = CampusData.text(row, "endTime");
                    if (title.isEmpty()) {
                        b.partial = true;
                        continue;
                    }
                    String key = CampusData.id(b.termKey + "|" + group + "|" + title + "|" + day + "|" + a + "|" + z);
                    JSONObject e = CampusData.event(
                            "study-exam-" + key,
                            CampusData.SOURCE_EXAMS,
                            "exam",
                            title,
                            CampusData.text(row, "address"));
                    e.put("termKey", b.termKey)
                            .put("sourceId", key)
                            .put("examType", group)
                            .put("sourceRoute", "study");
                    CampusData.setTime(e, day + " " + a + "-" + z);
                    b.events.put(e);
                }
            }
            return b;
        }

        JSONArray calendars = payload.getJSONArray("calendar");
        Map<String, String> days = new HashMap<>();
        LocalDate monday = null;
        for (int i = 0; i < calendars.length(); i++) {
            JSONObject d = calendars.getJSONObject(i);
            if (!CampusData.safeStr(info, "year").equals(CampusData.safeStr(d, "year"))
                    || !CampusData.safeStr(info, "semester").equals(CampusData.safeStr(d, "semester"))) {
                continue;
            }
            LocalDate date;
            try {
                date = LocalDate.parse(CampusData.safeStr(d, "day"));
            } catch (Exception invalid) {
                continue;
            }
            int week = d.optInt("week", -1);
            int weekday = d.optInt("weekDay", 0);
            if (week < 0 || week > 40 || weekday < 1 || weekday > 7) {
                continue;
            }
            String slot = week + "-" + weekday;
            if (days.containsKey(slot) && !days.get(slot).equals(date.toString())) {
                throw new IllegalStateException("校历的同一教学日对应多个日期，请先核对学校安排。");
            }
            days.put(slot, date.toString());
            if (week == 1 && weekday == 1) {
                monday = date;
            }
        }

        if (monday != null && monday.getDayOfWeek() == DayOfWeek.MONDAY) {
            t.put("termStartDate", monday.toString())
                    .put("weekOneMonday", monday.toString())
                    .put("confirmed", true);
            JSONObject overrides = new JSONObject();
            for (int week = 1; week <= 40; week++) {
                for (int weekday = 1; weekday <= 7; weekday++) {
                    LocalDate expected = monday.plusWeeks(week - 1L).plusDays(weekday - 1L);
                    String actual = days.get(week + "-" + weekday);
                    if (actual == null || !actual.equals(expected.toString())) {
                        overrides.put(expected.toString(), actual == null ? "" : actual);
                    }
                }
            }
            t.put("dateOverrides", overrides);
        }

        JSONArray rows = payload.getJSONArray("rows");
        JSONArray normalized = new JSONArray();
        for (int i = 0; i < rows.length(); i++) {
            JSONObject row = rows.getJSONObject(i);
            JSONArray duration = row.optJSONArray("duration");
            if (duration == null || duration.length() < 2) {
                throw new IllegalStateException("课表节次结构有变化，已有记录保留。");
            }
            int first = duration.optInt(0);
            int last = duration.optInt(duration.length() - 1);
            SortedSet<Integer> weeks = CampusData.numbers(CampusData.safeStr(row, "time"), 40);
            String suffix = row.isNull("suffix") ? "" : String.valueOf(row.opt("suffix"));
            if (suffix.contains("单周")) {
                weeks.removeIf(w -> w % 2 == 0);
            }
            if (suffix.contains("双周")) {
                weeks.removeIf(w -> w % 2 != 0);
            }
            StringBuilder list = new StringBuilder();
            for (int week : weeks) {
                if (list.length() > 0) {
                    list.append(',');
                }
                list.append(week);
            }
            JSONObject n = new JSONObject()
                    .put("kcmc", CampusData.safeStr(row, "name"))
                    .put("jxb_id", CampusData.safeStr(row, "jxbId") + ":" + CampusData.safeStr(row, "lessonClassCode"))
                    .put("zcd", list.toString())
                    .put("jcs", first + "-" + last)
                    .put("xqj", row.optInt("day"))
                    .put("cdmc", CampusData.safeStr(row, "address"));
            normalized.put(n);
        }
        CampusData.Batch b = CampusData.courses(new JSONObject().put("kbList", normalized), t);
        b.term = t;
        if (!t.optBoolean("confirmed", false)) {
            b.partial = true;
            b.warnings.add("学校校历暂缺教学第1周周一，只保留周次课表");
        }
        for (int i = 0; i < b.events.length(); i++) {
            b.events.getJSONObject(i).put("sourceRoute", "study");
        }
        return b;
    }
}

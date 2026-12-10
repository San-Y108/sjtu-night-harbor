package com.sjtu.wananxiaoji;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.temporal.ChronoUnit;
import java.util.SortedSet;

/**
 * Courses serve purely as bedtime context (early 08:00 classes), never as DDL tasks.
 * Supports both dated expanded events and weekly recurrence patterns resolved against
 * campusTerm.termStartDate (or legacy weekOneMonday).
 */
final class EarlyClasses {

    private EarlyClasses() {
    }

    static boolean isCourse(JSONObject e) {
        if (e == null) {
            return false;
        }
        String origin = CampusData.safeStr(e, "origin");
        String kind = CampusData.safeStr(e, "kind");
        String campusOrigin = CampusData.safeStr(e, "campusOrigin");
        String id = CampusData.safeStr(e, "id");
        return "course".equals(kind)
                || "class".equals(kind)
                || "study_courses".equals(origin)
                || "courses".equals(origin)
                || "study_courses".equals(campusOrigin)
                || "courses".equals(campusOrigin)
                || id.startsWith("course-")
                || id.startsWith("course-pattern-")
                || id.startsWith("study_courses-");
    }

    static boolean course(JSONObject e) {
        return isCourse(e);
    }

    static boolean isEightAm(JSONObject e) {
        if (e == null) {
            return false;
        }
        String startsAt = CampusData.safeStr(e, "startsAt");
        if (!startsAt.isEmpty()) {
            try {
                LocalTime clock = Instant.parse(startsAt).atZone(CampusData.CN).toLocalTime();
                return clock.getHour() == 8 && clock.getMinute() == 0;
            } catch (Exception ignored) {
                // Fall through to startTime / periods checks
            }
        }
        String startTime = CampusData.safeStr(e, "startTime").trim();
        if ("08:00".equals(startTime) || "8:00".equals(startTime)) {
            return true;
        }
        return firstPeriod(e);
    }

    static boolean eight(JSONObject e) {
        return isEightAm(e);
    }

    static boolean firstPeriod(JSONObject p) {
        if (p == null) {
            return false;
        }
        String startTime = CampusData.safeStr(p, "startTime").trim();
        if ("08:00".equals(startTime) || "8:00".equals(startTime)) {
            return true;
        }
        String periods = CampusData.safeStr(p, "periods");
        if (periods.isEmpty()) {
            return false;
        }
        SortedSet<Integer> nums = CampusData.numbers(periods, 18);
        return !nums.isEmpty() && nums.first() == 1;
    }

    static void limit(CampusData.Batch batch) {
        if (batch == null) {
            return;
        }
        if (!CampusData.SOURCE_COURSES.equals(CampusData.canonicalSourceId(batch.source))) {
            return;
        }
        for (int i = batch.events.length() - 1; i >= 0; i--) {
            if (!isEightAm(batch.events.optJSONObject(i))) {
                batch.events.remove(i);
            }
        }
        for (int i = batch.patterns.length() - 1; i >= 0; i--) {
            if (!firstPeriod(batch.patterns.optJSONObject(i))) {
                batch.patterns.remove(i);
            }
        }
    }

    static boolean normalize(JSONObject root) throws JSONException {
        if (root == null) {
            return false;
        }
        boolean changed = false;
        JSONArray events = root.optJSONArray("campusEvents");
        if (events != null) {
            JSONArray keep = new JSONArray();
            for (int i = 0; i < events.length(); i++) {
                JSONObject e = events.optJSONObject(i);
                if (e == null) {
                    changed = true;
                    continue;
                }
                if (isCourse(e) && !isEightAm(e)) {
                    changed = true;
                    continue;
                }
                if (isCourse(e)) {
                    if (!"course".equals(CampusData.safeStr(e, "kind"))) {
                        e.put("kind", "course");
                        changed = true;
                    }
                    String[] taskKeys = { "completed", "completedAt", "scheduledToday", "scheduledForDate" };
                    for (String k : taskKeys) {
                        if (e.has(k)) {
                            e.remove(k);
                            changed = true;
                        }
                    }
                }
                keep.put(e);
            }
            if (changed) {
                root.put("campusEvents", keep);
            }
        }
        JSONArray patterns = root.optJSONArray("campusCoursePatterns");
        if (patterns != null) {
            JSONArray keep = new JSONArray();
            for (int i = 0; i < patterns.length(); i++) {
                JSONObject p = patterns.optJSONObject(i);
                if (p != null && firstPeriod(p)) {
                    keep.put(p);
                } else {
                    changed = true;
                }
            }
            if (keep.length() != patterns.length()) {
                root.put("campusCoursePatterns", keep);
            }
        }
        return changed;
    }

    static JSONObject tomorrow(JSONObject root, LocalDate nightCycleDate) {
        if (root == null || nightCycleDate == null) {
            return null;
        }
        LocalDate nextDate = nightCycleDate.plusDays(1);
        JSONObject term = root.optJSONObject("campusTerm");

        JSONArray events = root.optJSONArray("campusEvents");
        if (events != null) {
            for (int i = 0; i < events.length(); i++) {
                JSONObject e = events.optJSONObject(i);
                if (!isActiveEarlyCourse(e)) {
                    continue;
                }
                if (matchesDatedEvent(e, nextDate) || matchesWeeklyEvent(e, term, nextDate)) {
                    return e;
                }
            }
        }

        JSONArray patterns = root.optJSONArray("campusCoursePatterns");
        if (patterns != null) {
            for (int i = 0; i < patterns.length(); i++) {
                JSONObject p = patterns.optJSONObject(i);
                if (!isActiveEarlyCourse(p)) {
                    continue;
                }
                if (matchesWeeklyEvent(p, term, nextDate)) {
                    return p;
                }
            }
        }
        return null;
    }

    private static boolean isActiveEarlyCourse(JSONObject e) {
        if (e == null || !isCourse(e) || !isEightAm(e)) {
            return false;
        }
        if (e.optBoolean("hidden", false) || e.optBoolean("userMuted", false)) {
            return false;
        }
        return !"cancelled".equals(CampusData.safeStr(e, "status"));
    }

    private static boolean matchesDatedEvent(JSONObject e, LocalDate targetDate) {
        String startsAt = CampusData.safeStr(e, "startsAt");
        if (!startsAt.isEmpty()) {
            try {
                LocalDate eventDate = Instant.parse(startsAt).atZone(CampusData.CN).toLocalDate();
                return eventDate.equals(targetDate);
            } catch (Exception ignored) {
                return false;
            }
        }
        String dateStr = CampusData.safeStr(e, "date");
        if (!dateStr.isEmpty()) {
            try {
                return LocalDate.parse(dateStr).equals(targetDate);
            } catch (Exception ignored) {
                return false;
            }
        }
        return false;
    }

    private static boolean matchesWeeklyEvent(JSONObject e, JSONObject term, LocalDate targetDate) {
        if (term == null) {
            return false;
        }
        // Only apply weekly recurrence when event specifies a weekday (and is not pinned to another dated startsAt).
        int weekday = e.optInt("weekday", 0);
        if (weekday == 0) {
            weekday = e.optInt("dayOfWeek", 0);
        }
        if (weekday < 1 || weekday > 7) {
            return false;
        }
        if (!CampusData.safeStr(e, "startsAt").isEmpty()) {
            return false;
        }

        String termStartStr = CampusData.safeStr(term, "termStartDate");
        if (termStartStr.isEmpty()) {
            termStartStr = CampusData.safeStr(term, "weekOneMonday");
        }
        if (termStartStr.isEmpty()) {
            return false;
        }
        LocalDate termStart;
        try {
            termStart = LocalDate.parse(termStartStr);
        } catch (Exception ignored) {
            return false;
        }

        // Check dateOverrides if present on term
        JSONObject overrides = term.optJSONObject("dateOverrides");
        if (overrides != null && overrides.has(targetDate.toString())) {
            String mapped = CampusData.safeStr(overrides, targetDate.toString());
            if (mapped.isEmpty()) {
                return false;
            }
        }

        long daysSinceStart = ChronoUnit.DAYS.between(termStart, targetDate);
        if (daysSinceStart < 0L) {
            return false;
        }
        int teachingWeek = (int) (daysSinceStart / 7L) + 1;
        int targetWeekday = targetDate.getDayOfWeek().getValue();
        if (weekday != targetWeekday) {
            return false;
        }

        JSONArray weekArray = e.optJSONArray("weekNumbers");
        if (weekArray != null && weekArray.length() > 0) {
            for (int i = 0; i < weekArray.length(); i++) {
                if (weekArray.optInt(i, -1) == teachingWeek) {
                    return true;
                }
            }
            return false;
        }

        String weeksText = CampusData.safeStr(e, "weeks");
        if (!weeksText.isEmpty()) {
            SortedSet<Integer> weekSet = CampusData.numbers(weeksText, 40);
            return weekSet.contains(teachingWeek);
        }

        return teachingWeek >= 1 && teachingWeek <= 20;
    }
}

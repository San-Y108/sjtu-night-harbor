package com.sjtu.wananxiaoji;

import org.json.JSONArray;
import org.json.JSONObject;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

/**
 * Pure-Java sleep-psychology-aware local reminder planner and widget agenda builder.
 * Zero Android Context dependencies so every guard can be unit-tested directly on JVM.
 */
final class ReminderPlan {

    static final ZoneId SHANGHAI = ZoneId.of("Asia/Shanghai");
    static final String NIGHT_QUIET_SUFFIX = " (晚间免打扰已提前)";

    private static final DateTimeFormatter EXAM_WHEN_FMT =
            DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm", Locale.US);
    private static final DateTimeFormatter AGENDA_MD_FMT =
            DateTimeFormatter.ofPattern("M/d", Locale.US);
    private static final DateTimeFormatter AGENDA_HM_FMT =
            DateTimeFormatter.ofPattern("HH:mm", Locale.US);

    private ReminderPlan() {
    }

    static final class Entry {
        final String key;
        final String kind;
        final String title;
        final String body;
        final String page;
        final long at;

        Entry(String key, String kind, String title, String body, String page, long at) {
            this.key = key;
            this.kind = kind;
            this.title = title;
            this.body = body;
            this.page = page;
            this.at = at;
        }
    }

    static LocalDate sleepCycleDate(long epochMs) {
        return Instant.ofEpochMilli(epochMs).atZone(SHANGHAI).minusHours(5).toLocalDate();
    }

    static long parseTime(String text) {
        if (text == null || text.trim().isEmpty()) {
            return -1L;
        }
        String trimmed = text.trim();
        try {
            return Instant.parse(trimmed).toEpochMilli();
        } catch (Exception ignored) {
            // Try offset timestamp
        }
        try {
            return OffsetDateTime.parse(trimmed).toInstant().toEpochMilli();
        } catch (Exception ignored) {
            return -1L;
        }
    }

    static long cycleClockMillis(LocalDate cycleDate, String clock) {
        LocalTime t = LocalTime.parse(clock.trim());
        LocalDate wallDate = t.getHour() < 5 ? cycleDate.plusDays(1) : cycleDate;
        return wallDate.atTime(t).atZone(SHANGHAI).toInstant().toEpochMilli();
    }

    static boolean isNightQuietLocalTime(ZonedDateTime shanghaiTime) {
        int minutes = shanghaiTime.getHour() * 60 + shanghaiTime.getMinute();
        return minutes >= (22 * 60 + 30) || minutes < (7 * 60 + 30);
    }

    static long shiftNightQuietMillis(long candidateMs) {
        ZonedDateTime zdt = Instant.ofEpochMilli(candidateMs).atZone(SHANGHAI);
        if (!isNightQuietLocalTime(zdt)) {
            return candidateMs;
        }
        LocalDate targetDate = zdt.getHour() < 8
                ? zdt.toLocalDate().minusDays(1)
                : zdt.toLocalDate();
        return targetDate.atTime(20, 0).atZone(SHANGHAI).toInstant().toEpochMilli();
    }

    static List<Entry> build(String records, JSONObject options, long now, ZoneId zone, long grace) {
        ArrayList<Entry> result = new ArrayList<>();
        if (records == null || records.trim().isEmpty()) {
            return result;
        }
        JSONObject opt = options != null ? options : new JSONObject();
        if (opt.has("enabled") && !opt.optBoolean("enabled", true)) {
            return result;
        }

        try {
            JSONObject root = new JSONObject(records);
            JSONObject profile = root.optJSONObject("profile");
            if (profile == null || profile.optBoolean("isDemoData", false)) {
                return result;
            }

            boolean winddownEnabled = opt.has("winddownEnabled")
                    ? opt.optBoolean("winddownEnabled", false)
                    : opt.optBoolean("sleepEnabled", false);
            boolean bedtimeEnabled = opt.optBoolean("bedtimeEnabled", false);
            boolean earlyClassEnabled = opt.optBoolean("earlyClassEnabled", true);
            boolean ddlAtDueEnabled = opt.has("ddlAtDueEnabled")
                    ? opt.optBoolean("ddlAtDueEnabled", false)
                    : (opt.optBoolean("ddlEnabled", false) && opt.optBoolean("atDue", true));
            boolean ddlBeforeEnabled = opt.has("ddlBeforeEnabled")
                    ? opt.optBoolean("ddlBeforeEnabled", false)
                    : (opt.optBoolean("ddlEnabled", false) && opt.optBoolean("beforeDue", true));
            int leadMinutes = opt.has("ddlBeforeMinutes")
                    ? opt.optInt("ddlBeforeMinutes", 15)
                    : opt.optInt("leadMinutes", 15);
            if (leadMinutes < 1 || leadMinutes > 2880) {
                leadMinutes = 15;
            }
            boolean examWeekEnabled = opt.optBoolean("examWeekEnabled", true);
            boolean nightQuietGuard = opt.optBoolean("nightQuietGuard", true);

            // Guard 1: 05:00 Asia/Shanghai sleep-cycle date
            LocalDate currentCycle = sleepCycleDate(now);
            String currentCycleStr = currentCycle.toString();
            JSONObject tonightPlan = root.optJSONObject("tonightPlan");
            boolean planMatchesCurrentCycle = tonightPlan != null
                    && currentCycleStr.equals(CampusData.safeStr(tonightPlan, "date"));
            boolean completedTonight = planMatchesCurrentCycle
                    && tonightPlan.optBoolean("completed", false);
            int gapIgnored = 0;
            String lastActiveStr = CampusData.safeStr(root, "lastActiveCycleDate").trim();
            if (lastActiveStr.matches("\\d{4}-\\d{2}-\\d{2}")) {
                try {
                    LocalDate lastActiveDate = LocalDate.parse(lastActiveStr);
                    if (lastActiveDate.isBefore(currentCycle)) {
                        gapIgnored = (int) Math.max(0L, ChronoUnit.DAYS.between(lastActiveDate, currentCycle) - 1L);
                    }
                } catch (Exception ignored) {
                    // Ignore malformed lastActiveCycleDate
                }
            }
            boolean silentBackoff = Math.max(Math.max(0, root.optInt("consecutiveIgnoredDays", 0)), gapIgnored) >= 2;
            long snoozedUntilMs = planMatchesCurrentCycle
                    ? parseTime(CampusData.safeStr(tonightPlan, "snoozedUntil"))
                    : -1L;
            long leisureUntilMs = planMatchesCurrentCycle
                    ? parseTime(CampusData.safeStr(tonightPlan, "leisureAllowanceUntil"))
                    : -1L;

            String windDownClock = CampusData.safeStr(profile, "windDownTime");
            if (windDownClock.isEmpty()) {
                windDownClock = "23:00";
            }
            String bedtimeClock = CampusData.safeStr(profile, "targetBedtime");
            if (bedtimeClock.isEmpty()) {
                bedtimeClock = "23:30";
            }

            int startOffset = grace > 0L ? -1 : 0;
            for (int dayOffset = startOffset; dayOffset <= 1; dayOffset++) {
                LocalDate cycleDay = currentCycle.plusDays(dayOffset);
                boolean isCurrentCycle = cycleDay.equals(currentCycle);
                String action = (tonightPlan != null
                        && cycleDay.toString().equals(CampusData.safeStr(tonightPlan, "date")))
                        ? CampusData.safeStr(tonightPlan, "actionLabel")
                        : "";
                boolean early = earlyClassEnabled && EarlyClasses.tomorrow(root, cycleDay) != null;
                String earlyCopy = early ? "明早8:00有课，今晚早点收尾。" : "";

                scheduleSleepEntry(
                        result,
                        winddownEnabled,
                        "winddown",
                        cycleDay,
                        windDownClock,
                        "一起收尾吧",
                        earlyCopy + (action.isEmpty()
                                ? "给今晚留一点收尾时间，慢慢准备休息。"
                                : "今晚的小动作: " + action),
                        isCurrentCycle,
                        completedTonight,
                        silentBackoff,
                        snoozedUntilMs,
                        leisureUntilMs,
                        now,
                        grace);

                scheduleSleepEntry(
                        result,
                        bedtimeEnabled,
                        "bedtime",
                        cycleDay,
                        bedtimeClock,
                        early ? "明早有早八，准备休息吧" : "到你预留的休息时间了",
                        earlyCopy + "今天可以先到这里。把还没做完的事留给明天。",
                        isCurrentCycle,
                        completedTonight,
                        silentBackoff,
                        snoozedUntilMs,
                        leisureUntilMs,
                        now,
                        grace);
            }

            // DDL items (manual + canvas)
            JSONArray ddlItems = root.optJSONArray("ddlItems");
            if ((ddlAtDueEnabled || ddlBeforeEnabled) && ddlItems != null) {
                for (int i = 0; i < ddlItems.length(); i++) {
                    JSONObject item = ddlItems.optJSONObject(i);
                    if (item == null
                            || EarlyClasses.isCourse(item)
                            || ImportReview.needsReview(item)
                            || item.optBoolean("completed", false)
                            || item.optBoolean("sourceMissing", false)
                            || item.optBoolean("hidden", false)) {
                        continue;
                    }
                    // Guard 3: Skip DDL reminders parked from current sleep-cycle date
                    if (currentCycleStr.equals(CampusData.safeStr(item, "parkedFromCycleDate"))) {
                        continue;
                    }
                    long due = parseTime(CampusData.safeStr(item, "dueAt"));
                    String id = CampusData.safeStr(item, "id");
                    String title = CampusData.safeStr(item, "title").trim();
                    if (due <= 0L || id.isEmpty() || title.isEmpty()) {
                        continue;
                    }
                    scheduleDdlPair(
                            result,
                            "ddl:" + id,
                            "日程到点提醒",
                            title,
                            due,
                            "ddl",
                            ddlAtDueEnabled,
                            ddlBeforeEnabled,
                            leadMinutes,
                            nightQuietGuard,
                            now,
                            grace);
                }
            }

            // Campus events (reviewed exams, reviewed venues, reviewed chaoxing assignments; NEVER courses)
            JSONArray campus = root.optJSONArray("campusEvents");
            if (campus != null) {
                for (int i = 0; i < campus.length(); i++) {
                    JSONObject e = campus.optJSONObject(i);
                    if (e == null
                            || EarlyClasses.isCourse(e)
                            || ImportReview.needsReview(e)
                            || e.optBoolean("hidden", false)
                            || e.optBoolean("completed", false)
                            || e.optBoolean("sourceMissing", false)
                            || !"active".equals(CampusData.safeStr(e, "status"))) {
                        continue;
                    }
                    String id = CampusData.safeStr(e, "id");
                    String kind = CampusData.safeStr(e, "kind");
                    String title = CampusData.safeStr(e, "title").trim();
                    if (id.isEmpty() || title.isEmpty()) {
                        continue;
                    }
                    // Guard 3: Skip campus reminders (assignment/exam/venue) parked from current sleep-cycle date
                    if (currentCycleStr.equals(CampusData.safeStr(e, "parkedFromCycleDate"))) {
                        continue;
                    }

                    if ("assignment".equals(kind)) {
                        long due = parseTime(CampusData.safeStr(e, "dueAt"));
                        if (due <= 0L) {
                            continue;
                        }
                        scheduleDdlPair(
                                result,
                                "campus:" + id,
                                "作业截止提醒",
                                title,
                                due,
                                "ddl",
                                ddlAtDueEnabled,
                                ddlBeforeEnabled,
                                leadMinutes,
                                nightQuietGuard,
                                now,
                                grace);
                        continue;
                    }

                    long start = parseTime(CampusData.safeStr(e, "startsAt"));
                    long end = parseTime(CampusData.safeStr(e, "endsAt"));
                    if (start <= 0L || (end > 0L && end < now)) {
                        continue;
                    }
                    String loc = CampusData.safeStr(e, "location").trim();
                    String body = loc.isEmpty() ? title : (title + " (" + loc + ")");

                    if ("exam".equals(kind) && examWeekEnabled) {
                        LocalDate examDay = Instant.ofEpochMilli(start).atZone(SHANGHAI).toLocalDate();
                        long weekReminderAt = examDay.minusDays(7)
                                .atTime(9, 0)
                                .atZone(SHANGHAI)
                                .toInstant()
                                .toEpochMilli();
                        String when = Instant.ofEpochMilli(start).atZone(SHANGHAI).format(EXAM_WHEN_FMT);
                        addEntry(
                                result,
                                new Entry(
                                        "exam:" + id + ":week:" + weekReminderAt,
                                        "exam",
                                        "考试提前一周提醒",
                                        body + " 考试开始: " + when,
                                        "campus",
                                        weekReminderAt),
                                now,
                                grace);
                    }

                    if (ddlAtDueEnabled || ddlBeforeEnabled) {
                        String atTitle = "exam".equals(kind) ? "考试开始提醒" : "场馆预约开始提醒";
                        scheduleDdlPair(
                                result,
                                "campus:" + id,
                                atTitle,
                                body,
                                start,
                                "campus",
                                ddlAtDueEnabled,
                                ddlBeforeEnabled,
                                leadMinutes,
                                nightQuietGuard,
                                now,
                                grace);
                    }
                }
            }
        } catch (Exception ignored) {
            // Return best-effort planned entries
        }

        result.sort(Comparator.comparingLong(e -> e.at));
        return (grace == 0L && result.size() > 240)
                ? new ArrayList<>(result.subList(0, 240))
                : result;
    }

    private static void scheduleSleepEntry(
            List<Entry> list,
            boolean enabled,
            String kind,
            LocalDate cycleDay,
            String clock,
            String title,
            String body,
            boolean isCurrentCycle,
            boolean completedTonight,
            boolean silentBackoff,
            long snoozedUntilMs,
            long leisureUntilMs,
            long now,
            long grace) {
        if (!enabled) {
            return;
        }
        try {
            long at = cycleClockMillis(cycleDay, clock);
            if (isCurrentCycle) {
                if (completedTonight || silentBackoff) {
                    return;
                }
                if ((snoozedUntilMs > 0L && snoozedUntilMs > at)
                        || (leisureUntilMs > 0L && leisureUntilMs > at)) {
                    return;
                }
            }
            addEntry(
                    list,
                    new Entry(kind + ":" + cycleDay + ":" + clock, kind, title, body, "tonight", at),
                    now,
                    grace);
        } catch (Exception ignored) {
            // Skip invalid HH:mm
        }
    }

    private static void scheduleDdlPair(
            List<Entry> list,
            String keyPrefix,
            String atTitle,
            String bodyBase,
            long targetMs,
            String page,
            boolean atDueEnabled,
            boolean beforeDueEnabled,
            int leadMinutes,
            boolean nightQuietGuard,
            long now,
            long grace) {
        Set<Long> emittedAtForItem = new HashSet<>();

        if (atDueEnabled) {
            long triggerAt = targetMs;
            String body = bodyBase;
            if (nightQuietGuard && isNightQuietLocalTime(Instant.ofEpochMilli(triggerAt).atZone(SHANGHAI))) {
                triggerAt = shiftNightQuietMillis(triggerAt);
                body = bodyBase + NIGHT_QUIET_SUFFIX;
            }
            if (triggerAt > now - grace && emittedAtForItem.add(triggerAt)) {
                list.add(new Entry(
                        keyPrefix + ":due:" + triggerAt,
                        "ddl",
                        atTitle,
                        body,
                        page,
                        triggerAt));
            }
        }

        if (beforeDueEnabled) {
            long rawBefore = targetMs - leadMinutes * 60_000L;
            long triggerAt = rawBefore;
            String body = bodyBase;
            if (nightQuietGuard && isNightQuietLocalTime(Instant.ofEpochMilli(triggerAt).atZone(SHANGHAI))) {
                triggerAt = shiftNightQuietMillis(triggerAt);
                body = bodyBase + NIGHT_QUIET_SUFFIX;
            }
            if (triggerAt > now - grace && emittedAtForItem.add(triggerAt)) {
                String label = leadMinutes == 1440 ? "1 天" : (leadMinutes + " 分钟");
                list.add(new Entry(
                        keyPrefix + ":before:" + triggerAt,
                        "ddl",
                        "还有 " + label,
                        body,
                        page,
                        triggerAt));
            }
        }
    }

    private static void addEntry(List<Entry> list, Entry item, long now, long grace) {
        if (item.at > now - grace) {
            list.add(item);
        }
    }

    /**
     * Builds display rows for the 4x2 home-screen AgendaWidget.
     * Strictly excludes courses ("course".equals(kind)) and unreviewed imported items.
     */
    static List<JSONObject> agenda(String records, long now) {
        ArrayList<JSONObject> future = new ArrayList<>();
        ArrayList<JSONObject> previous = new ArrayList<>();
        if (records == null || records.trim().isEmpty()) {
            return future;
        }
        try {
            JSONObject root = new JSONObject(records);
            JSONArray items = root.optJSONArray("ddlItems");
            if (items != null) {
                for (int i = 0; i < items.length(); i++) {
                    JSONObject item = items.optJSONObject(i);
                    if (item == null
                            || EarlyClasses.isCourse(item)
                            || ImportReview.needsReview(item)
                            || item.optBoolean("completed", false)
                            || item.optBoolean("sourceMissing", false)
                            || item.optBoolean("hidden", false)) {
                        continue;
                    }
                    long due = parseTime(CampusData.safeStr(item, "dueAt"));
                    if (due <= 0L) {
                        continue;
                    }
                    if (due >= now) {
                        future.add(item);
                    } else {
                        previous.add(item);
                    }
                }
            }

            JSONArray events = root.optJSONArray("campusEvents");
            if (events != null) {
                for (int i = 0; i < events.length(); i++) {
                    JSONObject e = events.optJSONObject(i);
                    if (e == null
                            || EarlyClasses.isCourse(e)
                            || ImportReview.needsReview(e)
                            || e.optBoolean("hidden", false)
                            || e.optBoolean("completed", false)
                            || e.optBoolean("sourceMissing", false)
                            || !"active".equals(CampusData.safeStr(e, "status"))) {
                        continue;
                    }
                    String kind = CampusData.safeStr(e, "kind");
                    if ("assignment".equals(kind)) {
                        long due = parseTime(CampusData.safeStr(e, "dueAt"));
                        if (due <= 0L) {
                            continue;
                        }
                        JSONObject item = new JSONObject(e.toString())
                                .put("campusEvent", false)
                                .put("title", "[作业] " + CampusData.safeStr(e, "title"));
                        if (due >= now) {
                            future.add(item);
                        } else {
                            previous.add(item);
                        }
                        continue;
                    }
                    long start = parseTime(CampusData.safeStr(e, "startsAt"));
                    long end = parseTime(CampusData.safeStr(e, "endsAt"));
                    if (start <= 0L || (end > 0L && end < now)) {
                        continue;
                    }
                    String tag = "exam".equals(kind) ? "[考试] " : "[预约] ";
                    JSONObject item = new JSONObject(e.toString())
                            .put("dueAt", CampusData.safeStr(e, "startsAt"))
                            .put("campusEvent", true)
                            .put("ongoing", start < now && end >= now)
                            .put("title", tag + CampusData.safeStr(e, "title"));
                    future.add(item);
                }
            }
        } catch (Exception ignored) {
            // Return collected rows
        }

        Comparator<JSONObject> byTime = Comparator.comparingLong(
                e -> parseTime(CampusData.safeStr(e, "dueAt")));
        future.sort(byTime);
        previous.sort(byTime.reversed());
        future.addAll(previous);
        return future;
    }

    static String agendaDate(long at, long now, ZoneId zone) {
        ZoneId effectiveZone = zone != null ? zone : SHANGHAI;
        ZonedDateTime time = Instant.ofEpochMilli(at).atZone(effectiveZone);
        LocalDate today = Instant.ofEpochMilli(now).atZone(effectiveZone).toLocalDate();
        String day;
        if (time.toLocalDate().equals(today)) {
            day = "今天";
        } else if (time.toLocalDate().equals(today.plusDays(1))) {
            day = "明天";
        } else {
            day = time.format(AGENDA_MD_FMT);
        }
        return (at < now ? "之前未完成 " : "") + day + " " + time.format(AGENDA_HM_FMT);
    }
}

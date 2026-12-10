package com.sjtu.wananxiaoji;

import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.Test;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZonedDateTime;
import java.util.List;
import java.util.Map;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

public class Wave9UnitTest {

    private static long shanghaiMs(int year, int month, int day, int hour, int minute) {
        return ZonedDateTime.of(year, month, day, hour, minute, 0, 0, ReminderPlan.SHANGHAI)
                .toInstant()
                .toEpochMilli();
    }

    private static JSONObject baseState() throws Exception {
        JSONObject profile = new JSONObject()
                .put("displayName", "SJTU Student")
                .put("windDownTime", "23:00")
                .put("targetBedtime", "23:30")
                .put("wakeTimeTarget", "07:30")
                .put("isDemoData", false);
        JSONObject tonightPlan = new JSONObject()
                .put("date", "2026-12-10")
                .put("actionLabel", "把手机放到书桌充电")
                .put("completed", false);
        return new JSONObject()
                .put("userId", "u-test")
                .put("profile", profile)
                .put("tonightPlan", tonightPlan)
                .put("calendarDays", new JSONArray())
                .put("ddlItems", new JSONArray())
                .put("campusEvents", new JSONArray())
                .put("consecutiveIgnoredDays", 0);
    }

    @Test
    public void testCampusParsers_StudyVenueChaoxing() throws Exception {
        // 1) StudyAtSjtu courses + semester calendar
        JSONObject coursePayload = new JSONObject()
                .put("_study", true)
                .put("info", new JSONObject().put("year", "2026-2027").put("semester", "1"))
                .put("calendar", new JSONArray()
                        .put(new JSONObject().put("year", "2026-2027").put("semester", "1").put("week", 1).put("weekDay", 1).put("day", "2026-09-07"))
                        .put(new JSONObject().put("year", "2026-2027").put("semester", "1").put("week", 1).put("weekDay", 2).put("day", "2026-09-08")))
                .put("rows", new JSONArray()
                        .put(new JSONObject()
                                .put("name", "高等数学")
                                .put("jxbId", "MATH101")
                                .put("lessonClassCode", "01")
                                .put("time", "1-16周")
                                .put("suffix", "")
                                .put("duration", new JSONArray().put(1).put(2))
                                .put("day", 2)
                                .put("address", "东上院101"))
                        .put(new JSONObject()
                                .put("name", "大学物理")
                                .put("jxbId", "PHYS101")
                                .put("lessonClassCode", "02")
                                .put("time", "1-16周")
                                .put("suffix", "")
                                .put("duration", new JSONArray().put(3).put(4))
                                .put("day", 2)
                                .put("address", "东中院202")));

        CampusData.Batch courseBatch = StudyAtSjtu.parse("study_courses", coursePayload, new JSONObject());
        EarlyClasses.limit(courseBatch);
        assertEquals("2026-09-07", courseBatch.term.getString("termStartDate"));
        assertEquals("2026-2027", courseBatch.term.getString("schoolYear"));
        assertEquals("1", courseBatch.term.getString("semester"));
        assertEquals(1, courseBatch.patterns.length());
        assertEquals("高等数学", courseBatch.patterns.getJSONObject(0).getString("title"));
        assertEquals(1, courseBatch.events.length());
        assertEquals("course", courseBatch.events.getJSONObject(0).getString("kind"));

        // 2) StudyAtSjtu exams
        JSONObject examPayload = new JSONObject()
                .put("_study", true)
                .put("info", new JSONObject().put("year", "2026-2027").put("semester", "1"))
                .put("rows", new JSONObject()
                        .put("期末考试", new JSONArray()
                                .put(new JSONObject()
                                        .put("name", "概率论与数理统计")
                                        .put("day", "2026-12-20")
                                        .put("startTime", "14:00")
                                        .put("endTime", "16:00")
                                        .put("address", "东中院1-105"))));

        CampusData.Batch examBatch = StudyAtSjtu.parse("study_exams", examPayload, new JSONObject());
        assertEquals(1, examBatch.events.length());
        JSONObject exam = examBatch.events.getJSONObject(0);
        assertEquals("exam", exam.getString("kind"));
        assertEquals("study_exams", exam.getString("origin"));
        assertTrue(exam.getBoolean("timeConfirmed"));

        // 3) VenueData bookings (active vs cancelled)
        JSONArray venueRows = new JSONArray()
                .put(new JSONObject()
                        .put("pOrderid", "ORD-1001")
                        .put("venuename", "霍英东体育中心")
                        .put("orderstateid", "1")
                        .put("venueAddress", "闵行校区")
                        .put("spaces", new JSONArray()
                                .put(new JSONObject()
                                        .put("scheduleId", "S1")
                                        .put("scheduleDate", "2026-12-12")
                                        .put("scheduleTime", "19:00-20:00")
                                        .put("subSitename", "羽毛球3号场"))))
                .put(new JSONObject()
                        .put("pOrderid", "ORD-1002")
                        .put("venuename", "气膜体育中心")
                        .put("orderstateid", "2")
                        .put("scDate", "2026-12-11")
                        .put("spaceInfo", "18:00-19:00"));

        CampusData.Batch venueBatch = VenueData.parse(venueRows);
        assertEquals(2, venueBatch.events.length());
        assertEquals("needs_confirmation", venueBatch.events.getJSONObject(0).getString("status"));
        assertEquals("霍英东体育中心 羽毛球3号场", venueBatch.events.getJSONObject(0).getString("title"));
        assertEquals("cancelled", venueBatch.events.getJSONObject(1).getString("status"));

        // 4) ChaoxingData course list + assignment list HTML
        String cxCourseHtml = "<div class='course-list'><a href='/visit/stucoursemiddle?courseid=22001&clazzid=88001&cpi=991'>"
                + "<span class='course-name' title='数据结构与算法'>数据结构与算法</span></a></div>";
        List<JSONObject> cxCourses = ChaoxingData.courses(cxCourseHtml);
        assertEquals(1, cxCourses.size());
        assertEquals("22001", cxCourses.get(0).getString("id"));
        assertEquals("数据结构与算法", cxCourses.get(0).getString("title"));

        String cxWorkHtml = "<ul><li onclick='goTask(this)' data1='W9001' "
                + "data='https://mooc1.chaoxing.com/mooc2/work/dowork?courseId=22001&classId=88001&workId=W9001'>"
                + "<p>实验四 红黑树实现</p><span>未交</span><span>截止时间: 2026-12-15 23:59</span></li></ul>";
        CampusData.Batch cxBatch = ChaoxingData.fromListHtml(cxWorkHtml);
        assertEquals(1, cxBatch.events.length());
        JSONObject task = cxBatch.events.getJSONObject(0);
        assertEquals("assignment", task.getString("kind"));
        assertEquals("chaoxing", task.getString("origin"));
        assertEquals("实验四 红黑树实现", task.getString("title"));
        assertFalse(task.getString("dueAt").isEmpty());
    }

    @Test
    public void testEarlyClassesDetectsTomorrow0800ViaTermStartDate() throws Exception {
        JSONObject root = baseState();
        root.put("campusTerm", new JSONObject()
                .put("termStartDate", "2026-09-07")
                .put("schoolYear", "2026-2027")
                .put("semester", "1"));
        root.put("campusEvents", new JSONArray()
                .put(new JSONObject()
                        .put("id", "weekly-early-1")
                        .put("origin", "study_courses")
                        .put("kind", "course")
                        .put("title", "线性代数")
                        .put("weekday", 2)
                        .put("weeks", "1-16")
                        .put("periods", "1-2")
                        .put("startTime", "08:00")
                        .put("status", "active"))
                .put(new JSONObject()
                        .put("id", "weekly-late-2")
                        .put("origin", "study_courses")
                        .put("kind", "course")
                        .put("title", "大学英语")
                        .put("weekday", 3)
                        .put("weeks", "1-16")
                        .put("periods", "3-4")
                        .put("startTime", "10:00")
                        .put("status", "active")));

        // Monday night (2026-09-07) -> tomorrow is Tuesday (weekday 2, week 1) with 08:00 class
        JSONObject hit = EarlyClasses.tomorrow(root, LocalDate.of(2026, 9, 7));
        assertNotNull(hit);
        assertEquals("线性代数", hit.getString("title"));

        // Tuesday night (2026-09-08) -> tomorrow is Wednesday with only 10:00 class
        JSONObject miss = EarlyClasses.tomorrow(root, LocalDate.of(2026, 9, 8));
        assertNull(miss);

        // Week 17 Monday night (2026-12-28) -> outside weeks 1-16
        assertNull(EarlyClasses.tomorrow(root, LocalDate.of(2026, 12, 28)));
    }

    @Test
    public void testImportReviewLifecycle_BlocksUnlocksRelocks() throws Exception {
        long t1 = shanghaiMs(2026, 12, 10, 10, 0);
        JSONObject term = CampusData.defaultTerm(t1);

        CampusData.Batch batch1 = new CampusData.Batch(CampusData.SOURCE_EXAMS);
        batch1.termKey = CampusData.termKey(term);
        JSONObject rawExam = CampusData.event("study-exam-abc", "study_exams", "exam", "计算机组成原理", "东上院201");
        rawExam.put("termKey", batch1.termKey);
        CampusData.setTime(rawExam, "2026-12-20 14:00-16:00");
        batch1.events.put(rawExam);

        // Step 1: Freshly scraped -> blocked
        JSONObject merged1 = CampusData.merge(baseState(), batch1, term, t1);
        JSONObject exam1 = merged1.getJSONArray("campusEvents").getJSONObject(0);
        assertTrue(exam1.getBoolean("reviewRequired"));
        assertTrue(ImportReview.needsReview(exam1));

        // Step 2: Owner confirms review -> unlocked
        JSONObject edits = new JSONObject()
                .put("reviewSource", exam1.getString("reviewSource"))
                .put("title", "计算机组成原理期末")
                .put("location", "东上院201")
                .put("startsAt", exam1.getString("startsAt"))
                .put("endsAt", exam1.getString("endsAt"));
        JSONObject confirmedState = ImportReview.confirm(merged1, "study-exam-abc", edits, t1 + 60_000L);
        JSONObject exam2 = confirmedState.getJSONArray("campusEvents").getJSONObject(0);
        assertFalse(exam2.getBoolean("reviewRequired"));
        assertFalse(ImportReview.needsReview(exam2));

        // Step 2b: Re-scrape with UNCHANGED upstream snapshot -> stays unlocked
        JSONObject mergedSame = CampusData.merge(confirmedState, batch1, term, t1 + 120_000L);
        JSONObject examSame = mergedSame.getJSONArray("campusEvents").getJSONObject(0);
        assertFalse(examSame.getBoolean("reviewRequired"));
        assertFalse(ImportReview.needsReview(examSame));
        assertEquals("计算机组成原理期末", examSame.getString("title"));

        // Step 3: Upstream time changes -> re-locks reviewRequired = true
        CampusData.Batch batchChanged = new CampusData.Batch(CampusData.SOURCE_EXAMS);
        batchChanged.termKey = CampusData.termKey(term);
        JSONObject changedExam = CampusData.event("study-exam-abc", "study_exams", "exam", "计算机组成原理", "东上院201");
        changedExam.put("termKey", batchChanged.termKey);
        CampusData.setTime(changedExam, "2026-12-21 09:00-11:00");
        batchChanged.events.put(changedExam);

        JSONObject mergedChanged = CampusData.merge(confirmedState, batchChanged, term, t1 + 180_000L);
        JSONObject examChanged = mergedChanged.getJSONArray("campusEvents").getJSONObject(0);
        assertTrue(examChanged.getBoolean("reviewRequired"));
        assertTrue(ImportReview.needsReview(examChanged));
    }

    @Test
    public void testReminderPlan_SleepPsychologyGuards() throws Exception {
        long now21 = shanghaiMs(2026, 12, 10, 21, 0);
        JSONObject opts = new JSONObject()
                .put("enabled", true)
                .put("winddownEnabled", true)
                .put("bedtimeEnabled", true)
                .put("earlyClassEnabled", true)
                .put("ddlAtDueEnabled", true)
                .put("ddlBeforeEnabled", true)
                .put("ddlBeforeMinutes", 30)
                .put("examWeekEnabled", true)
                .put("nightQuietGuard", true);

        // Guard 1 & 2a: Completed tonight -> skips 2026-12-10 winddown/bedtime, schedules 2026-12-11
        JSONObject completedState = baseState();
        completedState.getJSONObject("tonightPlan").put("completed", true);
        List<ReminderPlan.Entry> completedEntries = ReminderPlan.build(
                completedState.toString(), opts, now21, ReminderPlan.SHANGHAI, 0L);
        for (ReminderPlan.Entry e : completedEntries) {
            assertFalse("Tonight winddown/bedtime must be skipped when completed",
                    e.key.contains(":2026-12-10:"));
        }
        assertTrue(completedEntries.stream().anyMatch(e -> e.key.startsWith("winddown:2026-12-11:")));
        assertTrue(completedEntries.stream().anyMatch(e -> e.key.startsWith("bedtime:2026-12-11:")));

        // Guard 2b: consecutiveIgnoredDays >= 2 -> silent backoff skips tonight, schedules next cycle day
        JSONObject backoffState = baseState().put("consecutiveIgnoredDays", 2);
        List<ReminderPlan.Entry> backoffEntries = ReminderPlan.build(
                backoffState.toString(), opts, now21, ReminderPlan.SHANGHAI, 0L);
        for (ReminderPlan.Entry e : backoffEntries) {
            assertFalse("Silent backoff must skip tonight", e.key.contains(":2026-12-10:"));
        }
        assertTrue(backoffEntries.stream().anyMatch(e -> e.key.startsWith("winddown:2026-12-11:")));

        // Guard 2b-gap: consecutiveIgnoredDays == 0 with lastActiveCycleDate 3 days ago triggers silentBackoff
        JSONObject gapBackoffState = baseState()
                .put("consecutiveIgnoredDays", 0)
                .put("lastActiveCycleDate", "2026-12-07");
        List<ReminderPlan.Entry> gapBackoffEntries = ReminderPlan.build(
                gapBackoffState.toString(), opts, now21, ReminderPlan.SHANGHAI, 0L);
        for (ReminderPlan.Entry e : gapBackoffEntries) {
            assertFalse("Elapsed lastActiveCycleDate gap must skip tonight's sleep alarms",
                    e.key.contains(":2026-12-10:"));
        }
        assertTrue(gapBackoffEntries.stream().anyMatch(e -> e.key.startsWith("winddown:2026-12-11:")));

        // Active yesterday (2026-12-09) must NOT trigger silent backoff on 2026-12-10
        JSONObject recentActiveState = baseState()
                .put("consecutiveIgnoredDays", 0)
                .put("lastActiveCycleDate", "2026-12-09");
        List<ReminderPlan.Entry> recentActiveEntries = ReminderPlan.build(
                recentActiveState.toString(), opts, now21, ReminderPlan.SHANGHAI, 0L);
        assertTrue(recentActiveEntries.stream().anyMatch(e -> e.key.startsWith("winddown:2026-12-10:")));

        // Guard 2c: leisureAllowanceUntil after 23:00 skips winddown (23:00) but allows bedtime (23:30)
        JSONObject leisureState = baseState();
        leisureState.getJSONObject("tonightPlan")
                .put("leisureAllowanceUntil", Instant.ofEpochMilli(shanghaiMs(2026, 12, 10, 23, 15)).toString());
        List<ReminderPlan.Entry> leisureEntries = ReminderPlan.build(
                leisureState.toString(), opts, now21, ReminderPlan.SHANGHAI, 0L);
        assertFalse(leisureEntries.stream().anyMatch(e -> e.key.startsWith("winddown:2026-12-10:")));
        assertTrue(leisureEntries.stream().anyMatch(e -> e.key.startsWith("bedtime:2026-12-10:")));

        // Guard 3: parkedFromCycleDate == currentCycle skips DDL reminder
        long now18 = shanghaiMs(2026, 12, 10, 18, 0);
        JSONObject parkState = baseState();
        parkState.put("ddlItems", new JSONArray()
                .put(new JSONObject()
                        .put("id", "ddl-parked")
                        .put("title", "已停放的高数作业")
                        .put("dueAt", Instant.ofEpochMilli(shanghaiMs(2026, 12, 10, 21, 30)).toString())
                        .put("completed", false)
                        .put("parkedFromCycleDate", "2026-12-10"))
                .put(new JSONObject()
                        .put("id", "ddl-active")
                        .put("title", "今晚要交的实验报告")
                        .put("dueAt", Instant.ofEpochMilli(shanghaiMs(2026, 12, 10, 21, 30)).toString())
                        .put("completed", false)));
        List<ReminderPlan.Entry> parkEntries = ReminderPlan.build(
                parkState.toString(), opts, now18, ReminderPlan.SHANGHAI, 0L);
        assertFalse(parkEntries.stream().anyMatch(e -> e.key.contains("ddl-parked")));
        assertTrue(parkEntries.stream().anyMatch(e -> e.key.contains("ddl-active")));

        // Guard 4: Night Quiet Guard shifts 23:59 DDL to 20:00 with suffix when 20:00 is still ahead
        JSONObject quietState = baseState();
        quietState.put("ddlItems", new JSONArray()
                .put(new JSONObject()
                        .put("id", "ddl-midnight")
                        .put("title", "Canvas 深夜截止作业")
                        .put("dueAt", Instant.ofEpochMilli(shanghaiMs(2026, 12, 10, 23, 59)).toString())
                        .put("completed", false)));
        List<ReminderPlan.Entry> quietAt18 = ReminderPlan.build(
                quietState.toString(), opts, now18, ReminderPlan.SHANGHAI, 0L);
        long expected20 = shanghaiMs(2026, 12, 10, 20, 0);
        List<ReminderPlan.Entry> ddlAt18 = quietAt18.stream()
                .filter(e -> e.key.contains("ddl-midnight"))
                .toList();
        assertEquals(1, ddlAt18.size());
        assertEquals(expected20, ddlAt18.get(0).at);
        assertTrue(ddlAt18.get(0).body.endsWith(ReminderPlan.NIGHT_QUIET_SUFFIX));

        // Guard 4b: When 20:00 already passed (now = 21:00), skip 23:59 DDL instead of waking at midnight
        List<ReminderPlan.Entry> quietAt21 = ReminderPlan.build(
                quietState.toString(), opts, now21, ReminderPlan.SHANGHAI, 0L);
        assertFalse(quietAt21.stream().anyMatch(e -> e.key.contains("ddl-midnight")));

        // Guard 5: Unreviewed exam skipped vs reviewed exam triggers 7-day-ahead 09:00 reminder; course excluded
        JSONObject examState = baseState();
        JSONObject unreviewedExam = CampusData.event("exam-unrev", "study_exams", "exam", "未核对物理考试", "东中院");
        CampusData.setTime(unreviewedExam, "2026-12-20 14:00-16:00");
        ImportReview.prepare(unreviewedExam, null, now18);

        JSONObject reviewedExam = CampusData.event("exam-rev", "study_exams", "exam", "已核对线性代数考试", "东上院");
        CampusData.setTime(reviewedExam, "2026-12-20 14:00-16:00");
        ImportReview.prepare(reviewedExam, null, now18);
        reviewedExam.put("reviewRequired", false)
                .put("reviewedAt", Instant.ofEpochMilli(now18).toString())
                .put("reviewedSource", reviewedExam.getString("reviewSource"));

        JSONObject parkedExam = CampusData.event("exam-parked", "study_exams", "exam", "今晚已停放考试", "东上院");
        CampusData.setTime(parkedExam, "2026-12-20 16:00-18:00");
        ImportReview.prepare(parkedExam, null, now18);
        parkedExam.put("reviewRequired", false)
                .put("reviewedAt", Instant.ofEpochMilli(now18).toString())
                .put("reviewedSource", parkedExam.getString("reviewSource"))
                .put("parkedFromCycleDate", "2026-12-10");

        JSONObject courseEvt = CampusData.event("course-early", "study_courses", "course", "早八高数", "东上院101");
        CampusData.setTime(courseEvt, "2026-12-11 08:00-09:40");

        examState.put("campusEvents", new JSONArray()
                .put(unreviewedExam)
                .put(reviewedExam)
                .put(parkedExam)
                .put(courseEvt));

        List<ReminderPlan.Entry> examEntries = ReminderPlan.build(
                examState.toString(), opts, now18, ReminderPlan.SHANGHAI, 0L);
        assertFalse(examEntries.stream().anyMatch(e -> e.key.contains("exam-unrev")));
        assertFalse(examEntries.stream().anyMatch(e -> e.key.contains("exam-parked")));
        assertFalse(examEntries.stream().anyMatch(e -> e.key.contains("course-early")));
        long expectedExamWeekAt = shanghaiMs(2026, 12, 13, 9, 0);
        assertTrue(examEntries.stream().anyMatch(
                e -> e.key.startsWith("exam:exam-rev:week:") && e.at == expectedExamWeekAt));

        // Widget agenda also excludes unreviewed exam and course, includes reviewed exams
        List<JSONObject> agendaRows = ReminderPlan.agenda(examState.toString(), now18);
        assertEquals(2, agendaRows.size());
        assertEquals("[考试] 已核对线性代数考试", agendaRows.get(0).getString("title"));
    }

    @Test
    public void testXiaomiSleep_0500ShanghaiCycleAttribution() throws Exception {
        long startSec = shanghaiMs(2026, 12, 8, 0, 40) / 1000L;
        long endSec = shanghaiMs(2026, 12, 8, 8, 15) / 1000L;
        JSONArray rows = new JSONArray()
                .put(new JSONObject().put("value", new JSONObject()
                        .put("bedtime", startSec)
                        .put("wake_up_time", endSec)
                        .put("duration", 455)));

        Map<String, JSONObject> normalized = XiaomiSleep.normalize(rows);
        assertTrue("00:40 on 12-08 must attribute to 2026-12-07 cycle", normalized.containsKey("2026-12-07"));
        JSONObject night = normalized.get("2026-12-07");
        assertNotNull(night);
        assertEquals("00:40", night.getString("bedtime"));
        assertEquals("08:15", night.getString("wakeTime"));
        assertEquals(455, night.getInt("xiaomiSleepMinutes"));
    }

    @Test
    public void testCampusHttpAllowlistAndStatusContract() throws Exception {
        assertTrue(CampusHttp.isAllowedHost("j.sjtu.edu.cn"));
        assertTrue(CampusHttp.isAllowedHost("jaccount.sjtu.edu.cn"));
        assertTrue(CampusHttp.isAllowedHost("oc.sjtu.edu.cn"));
        assertTrue(CampusHttp.isAllowedHost("courses.sjtu.edu.cn"));
        assertTrue(CampusHttp.isAllowedHost("i.sjtu.edu.cn"));
        assertTrue(CampusHttp.isAllowedHost("sports.sjtu.edu.cn"));
        assertTrue(CampusHttp.isAllowedHost("mooc1.chaoxing.com"));
        assertFalse(CampusHttp.isAllowedHost("localhost"));
        assertFalse(CampusHttp.isAllowedHost("127.0.0.1"));
        assertFalse(CampusHttp.isAllowedHost("evil.com"));
        assertFalse(CampusHttp.isAllowedHost("sports.sjtu.edu.cn.evil.com"));
        assertFalse(CampusHttp.isAllowedHost("chaoxing.com.evil.com"));

        JSONObject status = CampusData.statusJson(baseState(), new JSONObject(), true, shanghaiMs(2026, 12, 10, 20, 0));
        assertTrue(status.getBoolean("backgroundSyncEnabled"));
        assertNotNull(status.getJSONObject("term"));
        assertEquals(4, status.getJSONArray("sources").length());
        assertEquals("study_courses", status.getJSONArray("sources").getJSONObject(0).getString("id"));
        assertEquals("study_exams", status.getJSONArray("sources").getJSONObject(1).getString("id"));
        assertEquals("venue", status.getJSONArray("sources").getJSONObject(2).getString("id"));
        assertEquals("chaoxing", status.getJSONArray("sources").getJSONObject(3).getString("id"));

        // normalizeTerm only marks Monday dates confirmed
        long now20 = shanghaiMs(2026, 12, 10, 20, 0);
        JSONObject mondayTerm = CampusData.normalizeTerm(
                new JSONObject().put("termStartDate", "2026-09-07"), now20);
        assertTrue(mondayTerm.getBoolean("confirmed"));
        JSONObject wednesdayTerm = CampusData.normalizeTerm(
                new JSONObject().put("termStartDate", "2026-09-09"), now20);
        assertFalse(wednesdayTerm.getBoolean("confirmed"));
    }
}

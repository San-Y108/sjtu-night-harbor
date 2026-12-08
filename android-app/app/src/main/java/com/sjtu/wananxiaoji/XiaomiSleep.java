package com.sjtu.wananxiaoji;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.time.Instant;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.util.Locale;
import java.util.Map;
import java.util.TreeMap;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Normalizes Xiaomi Mi Fitness daily_report sleep records using the Asia/Shanghai
 * 05:00 sleep-cycle boundary (matching web getSleepCycleDateStr) and merges them
 * cleanly into calendarDays and latestWakeEvent without losing user reflections.
 */
final class XiaomiSleep {

    static final ZoneId SHANGHAI = ZoneId.of("Asia/Shanghai");

    private static final DateTimeFormatter HHMM_FMT =
            DateTimeFormatter.ofPattern("HH:mm", Locale.US);
    private static final Pattern STRICT_HHMM =
            Pattern.compile("^([01]\\d|2[0-3]):([0-5]\\d)$");
    private static final Pattern STRICT_DATE =
            Pattern.compile("^\\d{4}-\\d{2}-\\d{2}$");

    private static final int MIN_SLEEP_MINUTES = 90;
    private static final int MAX_SLEEP_MINUTES = 960;
    private static final int EARLY_SLEEP_GRACE_MINUTES = 15;
    private static final int GOOD_SLEEP_MIN_MINUTES = 390;
    private static final int DEFAULT_TARGET_BED_MIN = 23 * 60 + 30;
    private static final String DEFAULT_EXPERIENCE_NOTE = "我们又积累了一次经验";

    private XiaomiSleep() {
    }

    static Map<String, JSONObject> normalize(JSONArray rows) {
        Map<String, JSONObject> bestByDate = new TreeMap<>();
        if (rows == null || rows.length() == 0) {
            return bestByDate;
        }
        for (int i = 0; i < rows.length(); i++) {
            JSONObject row = rows.optJSONObject(i);
            if (row == null || isDeleted(row)) {
                continue;
            }
            JSONObject value = extractValueObject(row);
            if (value == null || isDeleted(value)) {
                continue;
            }
            boolean addedFromSegments = false;
            JSONArray segments = value.optJSONArray("segment_details");
            if (segments != null && segments.length() > 0) {
                for (int j = 0; j < segments.length(); j++) {
                    JSONObject seg = segments.optJSONObject(j);
                    if (considerCandidate(bestByDate, seg)) {
                        addedFromSegments = true;
                    }
                }
            }
            if (!addedFromSegments) {
                considerCandidate(bestByDate, value);
            }
        }
        return bestByDate;
    }

    static int nightMinutes(String hhmm) {
        if (hhmm == null) {
            return -1;
        }
        Matcher m = STRICT_HHMM.matcher(hhmm.trim());
        if (!m.matches()) {
            return -1;
        }
        int hour = Integer.parseInt(m.group(1));
        int minute = Integer.parseInt(m.group(2));
        return hour < 5 ? (hour + 24) * 60 + minute : hour * 60 + minute;
    }

    static boolean isEarlyBedtime(String bedtime, String targetBedtime) {
        int bedMin = nightMinutes(bedtime);
        if (bedMin < 18 * 60) {
            return false;
        }
        int targetMin = nightMinutes(targetBedtime);
        if (targetMin < 0) {
            targetMin = DEFAULT_TARGET_BED_MIN;
        }
        return bedMin <= targetMin + EARLY_SLEEP_GRACE_MINUTES;
    }

    static String merge(String rawStateJson, Map<String, JSONObject> nights) throws JSONException {
        if (rawStateJson == null) {
            return "";
        }
        if (rawStateJson.trim().isEmpty() || nights == null || nights.isEmpty()) {
            return rawStateJson;
        }

        JSONObject state = new JSONObject(rawStateJson);
        JSONObject profile = state.optJSONObject("profile");
        String targetBedtime = profile != null
                ? profile.optString("targetBedtime", "23:30")
                : "23:30";
        if (nightMinutes(targetBedtime) < 0) {
            targetBedtime = "23:30";
        }
        JSONObject tonightPlan = state.optJSONObject("tonightPlan");

        TreeMap<String, JSONObject> byDate = new TreeMap<>();
        JSONArray existingDays = state.optJSONArray("calendarDays");
        if (existingDays != null) {
            for (int i = 0; i < existingDays.length(); i++) {
                JSONObject item = existingDays.optJSONObject(i);
                if (item == null) {
                    continue;
                }
                String d = item.optString("date", "").trim();
                if (!d.isEmpty()) {
                    byDate.put(d, item);
                }
            }
        }

        boolean changed = false;
        String latestSyncDate = "";

        for (Map.Entry<String, JSONObject> entry : nights.entrySet()) {
            String cycleDate = entry.getKey();
            JSONObject night = entry.getValue();
            if (cycleDate == null || !STRICT_DATE.matcher(cycleDate).matches() || night == null) {
                continue;
            }
            String bedtime = night.optString("bedtime", "").trim();
            String wakeTime = night.optString("wakeTime", "").trim();
            int minutes = night.optInt("xiaomiSleepMinutes", 0);
            long startSec = night.optLong("xiaomiStart", 0L);
            long endSec = night.optLong("xiaomiEnd", 0L);
            if (nightMinutes(bedtime) < 0
                    || !STRICT_HHMM.matcher(wakeTime).matches()
                    || minutes < MIN_SLEEP_MINUTES
                    || minutes > MAX_SLEEP_MINUTES) {
                continue;
            }

            if (latestSyncDate.isEmpty() || cycleDate.compareTo(latestSyncDate) > 0) {
                latestSyncDate = cycleDate;
            }

            boolean isEarlySleep = isEarlyBedtime(bedtime, targetBedtime);
            String sleepQuality = (minutes >= GOOD_SLEEP_MIN_MINUTES && isEarlySleep)
                    ? "good"
                    : "suboptimal";

            JSONObject existing = byDate.get(cycleDate);
            if (existing != null) {
                // Preserve user reflection and action fields verbatim:
                // actionId, actionLabel, actionShortTag, actionCompleted,
                // reasonId, experienceBlocker, morningEnergy, isGentleShiftWin, statusNote
                if (!bedtime.equals(existing.optString("bedtime", ""))
                        || !wakeTime.equals(existing.optString("wakeTime", ""))
                        || existing.optBoolean("isEarlySleep", false) != isEarlySleep
                        || !sleepQuality.equals(existing.optString("sleepQuality", ""))
                        || !"xiaomi_band".equals(existing.optString("wearableSource", ""))
                        || existing.optInt("xiaomiSleepMinutes", -1) != minutes
                        || existing.optLong("xiaomiStart", -1L) != startSec
                        || existing.optLong("xiaomiEnd", -1L) != endSec) {
                    changed = true;
                }
                existing.put("date", cycleDate);
                existing.put("bedtime", bedtime);
                existing.put("wakeTime", wakeTime);
                existing.put("isEarlySleep", isEarlySleep);
                existing.put("sleepQuality", sleepQuality);
                existing.put("wearableSource", "xiaomi_band");
                existing.put("xiaomiSleepMinutes", minutes);
                existing.put("xiaomiStart", startSec);
                existing.put("xiaomiEnd", endSec);
                if (!existing.has("statusNote") || existing.isNull("statusNote")) {
                    boolean completed = existing.optBoolean("actionCompleted", false);
                    existing.put("statusNote", completed ? "已完成" : DEFAULT_EXPERIENCE_NOTE);
                    changed = true;
                }
            } else {
                JSONObject rec = new JSONObject();
                rec.put("date", cycleDate);
                rec.put("bedtime", bedtime);
                rec.put("wakeTime", wakeTime);
                rec.put("isEarlySleep", isEarlySleep);
                rec.put("sleepQuality", sleepQuality);
                rec.put("wearableSource", "xiaomi_band");
                rec.put("xiaomiSleepMinutes", minutes);
                rec.put("xiaomiStart", startSec);
                rec.put("xiaomiEnd", endSec);

                boolean sameAsPlan = tonightPlan != null
                        && cycleDate.equals(tonightPlan.optString("date", ""));
                if (sameAsPlan) {
                    boolean done = tonightPlan.optBoolean("completed", false);
                    rec.put("reasonId", tonightPlan.optString("reasonId", "depleted_revenge"));
                    rec.put("actionId", tonightPlan.optString("actionId", ""));
                    rec.put("actionLabel", tonightPlan.optString("actionLabel", "睡前收尾小动作"));
                    rec.put("actionShortTag", tonightPlan.optString("actionShortTag", "睡前收尾"));
                    rec.put("actionCompleted", done);
                    rec.put("statusNote", done ? "已完成" : DEFAULT_EXPERIENCE_NOTE);
                } else {
                    rec.put("reasonId", "depleted_revenge");
                    rec.put("actionId", "");
                    rec.put("actionLabel", "小米运动健康自动同步");
                    rec.put("actionShortTag", "自动同步");
                    rec.put("actionCompleted", false);
                    rec.put("statusNote", DEFAULT_EXPERIENCE_NOTE);
                }
                rec.put("experienceBlocker", JSONObject.NULL);
                rec.put("morningEnergy", JSONObject.NULL);
                rec.put("isGentleShiftWin", false);
                byDate.put(cycleDate, rec);
                changed = true;
            }
        }

        if (latestSyncDate.isEmpty()) {
            return rawStateJson;
        }

        JSONObject latestRecord = byDate.get(latestSyncDate);
        JSONObject prevWake = state.optJSONObject("latestWakeEvent");
        String prevWakeDate = prevWake != null ? prevWake.optString("date", "").trim() : "";

        if (latestRecord != null
                && (prevWakeDate.isEmpty() || latestSyncDate.compareTo(prevWakeDate) >= 0)) {
            boolean sameDate = latestSyncDate.equals(prevWakeDate);
            boolean hadRecordEnergy = latestRecord.has("morningEnergy")
                    && !latestRecord.isNull("morningEnergy");
            JSONObject nextWake = buildWakeSummary(latestRecord, prevWake, sameDate);
            boolean hasRecordEnergyNow = latestRecord.has("morningEnergy")
                    && !latestRecord.isNull("morningEnergy");
            if (hasRecordEnergyNow != hadRecordEnergy) {
                changed = true;
            }
            if (!wakeEventsMatch(prevWake, nextWake)) {
                state.put("latestWakeEvent", nextWake);
                changed = true;
            }
        }

        if (!changed) {
            return rawStateJson;
        }

        JSONArray sortedDays = new JSONArray();
        for (JSONObject rec : byDate.values()) {
            sortedDays.put(rec);
        }
        state.put("calendarDays", sortedDays);
        state.put("updatedAt", Instant.now().toString());
        return state.toString();
    }

    private static boolean considerCandidate(Map<String, JSONObject> bestByDate, JSONObject obj) {
        if (obj == null || isDeleted(obj) || isExplicitNap(obj)) {
            return false;
        }
        long startSec = readEpochSeconds(
                obj,
                "bedtime",
                "fall_asleep_time",
                "sleep_time",
                "start_time",
                "start");
        long endSec = readEpochSeconds(
                obj,
                "wake_up_time",
                "wakeup_time",
                "wake_time",
                "end_time",
                "end");
        if (startSec <= 0L || endSec <= startSec) {
            return false;
        }
        int minutes = resolveSleepMinutes(obj, startSec, endSec);
        if (minutes < MIN_SLEEP_MINUTES || minutes > MAX_SLEEP_MINUTES) {
            return false;
        }
        ZonedDateTime startZdt = Instant.ofEpochSecond(startSec).atZone(SHANGHAI);
        ZonedDateTime endZdt = Instant.ofEpochSecond(endSec).atZone(SHANGHAI);
        String cycleDate = startZdt.minusHours(5).toLocalDate().toString();
        String bedtime = startZdt.format(HHMM_FMT);
        String wakeTime = endZdt.format(HHMM_FMT);

        JSONObject prev = bestByDate.get(cycleDate);
        if (prev != null) {
            int prevMinutes = prev.optInt("xiaomiSleepMinutes", 0);
            long prevEnd = prev.optLong("xiaomiEnd", 0L);
            if (minutes < prevMinutes || (minutes == prevMinutes && endSec <= prevEnd)) {
                return true;
            }
        }

        try {
            JSONObject normalized = new JSONObject();
            normalized.put("date", cycleDate);
            normalized.put("bedtime", bedtime);
            normalized.put("wakeTime", wakeTime);
            normalized.put("xiaomiSleepMinutes", minutes);
            normalized.put("xiaomiStart", startSec);
            normalized.put("xiaomiEnd", endSec);
            bestByDate.put(cycleDate, normalized);
            return true;
        } catch (JSONException e) {
            return false;
        }
    }

    private static JSONObject extractValueObject(JSONObject row) {
        if (!row.has("value") || row.isNull("value")) {
            return row;
        }
        Object raw = row.opt("value");
        if (raw instanceof JSONObject) {
            return (JSONObject) raw;
        }
        if (raw instanceof String) {
            String text = ((String) raw).trim();
            if (text.startsWith("{")) {
                try {
                    return new JSONObject(text);
                } catch (JSONException e) {
                    return null;
                }
            }
        }
        return null;
    }

    private static boolean isDeleted(JSONObject obj) {
        if (obj.optBoolean("deleted", false)) {
            return true;
        }
        return obj.optInt("is_deleted", 0) == 1;
    }

    private static boolean isExplicitNap(JSONObject obj) {
        if (obj.optBoolean("is_nap", false) || obj.optBoolean("is_daytime_sleep", false)) {
            return true;
        }
        String sleepType = obj.optString("sleep_type", "").trim().toLowerCase(Locale.US);
        return "nap".equals(sleepType) || "daytime".equals(sleepType);
    }

    private static long readEpochSeconds(JSONObject obj, String... keys) {
        for (String key : keys) {
            if (!obj.has(key) || obj.isNull(key)) {
                continue;
            }
            Object raw = obj.opt(key);
            long val = -1L;
            if (raw instanceof Number) {
                val = ((Number) raw).longValue();
            } else if (raw instanceof String) {
                String text = ((String) raw).trim();
                if (!text.isEmpty()) {
                    try {
                        val = Long.parseLong(text);
                    } catch (NumberFormatException ignored) {
                        val = -1L;
                    }
                }
            }
            if (val > 0L) {
                if (val > 10_000_000_000L) {
                    val = val / 1000L;
                }
                return val;
            }
        }
        return -1L;
    }

    private static int resolveSleepMinutes(JSONObject obj, long startSec, long endSec) {
        long spanSec = endSec - startSec;
        long spanMin = Math.round(spanSec / 60.0);
        String[] durationKeys = {
                "duration",
                "sleep_duration",
                "total_duration",
                "night_duration"
        };
        for (String key : durationKeys) {
            if (!obj.has(key) || obj.isNull(key)) {
                continue;
            }
            Object raw = obj.opt(key);
            long dur = -1L;
            if (raw instanceof Number) {
                dur = Math.round(((Number) raw).doubleValue());
            } else if (raw instanceof String) {
                try {
                    dur = Math.round(Double.parseDouble(((String) raw).trim()));
                } catch (NumberFormatException ignored) {
                    dur = -1L;
                }
            }
            if (dur > 0L) {
                if (dur > 1440L && Math.abs(dur - spanSec) <= 3600L) {
                    return (int) Math.round(dur / 60.0);
                }
                if (dur <= spanMin + 30L) {
                    return (int) dur;
                }
            }
        }
        return spanMin > Integer.MAX_VALUE ? Integer.MAX_VALUE : (int) spanMin;
    }

    private static JSONObject buildWakeSummary(
            JSONObject record,
            JSONObject prevWake,
            boolean sameDate) throws JSONException {
        String date = record.optString("date", "");
        String bedtime = record.optString("bedtime", "");
        String wakeTime = record.optString("wakeTime", "");
        boolean isEarlySleep = record.optBoolean("isEarlySleep", false);
        String sleepQuality = record.optString("sleepQuality", "suboptimal");
        String actionLabel = record.optString("actionLabel", "");
        boolean actionCompleted = record.optBoolean("actionCompleted", false);

        String headline;
        String supportingCopy;
        String achievementTag;
        if ("good".equals(sleepQuality)) {
            String extraEffort = (actionCompleted && !actionLabel.isEmpty())
                    ? "昨晚也顺利做到了「" + actionLabel + "」，"
                    : "";
            headline = "早安，昨晚睡得很好";
            supportingCopy = "昨晚睡得很好，给你点个赞。" + extraEffort + "今天按自己的节奏来就好。";
            achievementTag = "我已经做到了";
        } else if (actionCompleted && !actionLabel.isEmpty()) {
            headline = "恭喜你，昨晚做到了";
            supportingCopy = "恭喜你昨晚完成了「" + actionLabel
                    + "」的小动作。虽然昨晚睡得偏晚或不够沉，但你愿意在睡前为自己收个尾，已经很棒了。";
            achievementTag = "我已经做到了";
        } else {
            headline = "早安，今天也继续加油";
            supportingCopy = "昨晚睡得比较晚，没关系，我们又积累了一次经验。昨晚尝试过准备睡前动作也是我自己的努力，今天不着急。";
            achievementTag = "经验 +1";
        }

        Object morningEnergy = JSONObject.NULL;
        if (record.has("morningEnergy") && !record.isNull("morningEnergy")) {
            morningEnergy = record.opt("morningEnergy");
        } else if (sameDate && prevWake != null
                && prevWake.has("morningEnergy")
                && !prevWake.isNull("morningEnergy")) {
            morningEnergy = prevWake.opt("morningEnergy");
            record.put("morningEnergy", morningEnergy);
        }

        JSONObject wake = new JSONObject();
        wake.put("date", date);
        wake.put("wakeTime", wakeTime);
        wake.put("bedtime", bedtime);
        wake.put("isEarlySleep", isEarlySleep);
        wake.put("sleepQuality", sleepQuality);
        wake.put("wearableSource", "xiaomi_band");
        wake.put("sourceDeviceLabel", "小米手环");
        wake.put("yesterdayActionLabel", actionLabel);
        wake.put("yesterdayActionCompleted", actionCompleted);
        wake.put("headline", headline);
        wake.put("supportingCopy", supportingCopy);
        wake.put("achievementTag", achievementTag);
        wake.put("morningEnergy", morningEnergy);
        return wake;
    }

    private static boolean wakeEventsMatch(JSONObject a, JSONObject b) {
        if (a == null || b == null) {
            return false;
        }
        String aEnergy = a.isNull("morningEnergy") ? "" : a.optString("morningEnergy", "");
        String bEnergy = b.isNull("morningEnergy") ? "" : b.optString("morningEnergy", "");
        return a.optString("date", "").equals(b.optString("date", ""))
                && a.optString("bedtime", "").equals(b.optString("bedtime", ""))
                && a.optString("wakeTime", "").equals(b.optString("wakeTime", ""))
                && a.optBoolean("isEarlySleep", false) == b.optBoolean("isEarlySleep", false)
                && a.optString("sleepQuality", "").equals(b.optString("sleepQuality", ""))
                && a.optString("wearableSource", "").equals(b.optString("wearableSource", ""))
                && a.optBoolean("yesterdayActionCompleted", false)
                        == b.optBoolean("yesterdayActionCompleted", false)
                && a.optString("yesterdayActionLabel", "").equals(b.optString("yesterdayActionLabel", ""))
                && aEnergy.equals(bEnergy);
    }
}

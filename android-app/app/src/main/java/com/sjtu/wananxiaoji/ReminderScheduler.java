package com.sjtu.wananxiaoji;

import android.Manifest;
import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.media.AudioAttributes;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;

import org.json.JSONException;
import org.json.JSONObject;

import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/**
 * Schedules and delivers local Android notifications backed by AlarmManager
 * and sleep-psychology-aware ReminderPlan rules. Zero startup permission prompts.
 */
final class ReminderScheduler {

    private static final String STATE_PREFS = "wanan-state";
    private static final String REMINDER_PREFS = "wanan-reminders";
    private static final String ACTION_REMIND = "com.sjtu.wananxiaoji.REMIND";
    private static final String ACTION_OPEN = "com.sjtu.wananxiaoji.OPEN";
    private static final String EXTRA_OPEN_PAGE = "open_page";

    private ReminderScheduler() {
    }

    static SharedPreferences data(Context c) {
        return c.getApplicationContext().getSharedPreferences(STATE_PREFS, Context.MODE_PRIVATE);
    }

    static SharedPreferences preferences(Context c) {
        return c.getApplicationContext().getSharedPreferences(REMINDER_PREFS, Context.MODE_PRIVATE);
    }

    static JSONObject options(Context c) {
        JSONObject opt = new JSONObject();
        try {
            String raw = preferences(c).getString("options", "");
            if (raw != null && !raw.trim().isEmpty()) {
                opt = new JSONObject(raw);
            }
        } catch (Exception ignored) {
            opt = new JSONObject();
        }
        return normalizeOptions(opt);
    }

    static JSONObject normalizeOptions(JSONObject raw) {
        JSONObject out = new JSONObject();
        JSONObject src = raw != null ? raw : new JSONObject();
        boolean winddown = src.has("winddownEnabled")
                ? src.optBoolean("winddownEnabled", true)
                : src.optBoolean("sleepEnabled", true);
        boolean bedtime = src.optBoolean("bedtimeEnabled", true);
        boolean earlyClass = src.optBoolean("earlyClassEnabled", true);
        boolean ddlAtDue = src.has("ddlAtDueEnabled")
                ? src.optBoolean("ddlAtDueEnabled", true)
                : src.optBoolean("atDue", true);
        boolean ddlBefore = src.has("ddlBeforeEnabled")
                ? src.optBoolean("ddlBeforeEnabled", true)
                : src.optBoolean("beforeDue", true);
        int ddlBeforeMinutes = src.has("ddlBeforeMinutes")
                ? src.optInt("ddlBeforeMinutes", 30)
                : src.optInt("leadMinutes", 30);
        if (ddlBeforeMinutes < 1 || ddlBeforeMinutes > 2880) {
            ddlBeforeMinutes = 30;
        }
        boolean examWeek = src.optBoolean("examWeekEnabled", true);
        boolean nightQuiet = src.optBoolean("nightQuietGuard", true);
        boolean enabled;
        if (src.has("enabled") && !src.isNull("enabled")) {
            enabled = src.optBoolean("enabled", false);
        } else if (src.has("winddownEnabled")
                || src.has("bedtimeEnabled")
                || src.has("earlyClassEnabled")
                || src.has("ddlAtDueEnabled")
                || src.has("ddlBeforeEnabled")
                || src.has("examWeekEnabled")
                || src.has("sleepEnabled")
                || src.has("ddlEnabled")) {
            enabled = src.optBoolean("winddownEnabled", false)
                    || src.optBoolean("bedtimeEnabled", false)
                    || src.optBoolean("earlyClassEnabled", false)
                    || src.optBoolean("ddlAtDueEnabled", false)
                    || src.optBoolean("ddlBeforeEnabled", false)
                    || src.optBoolean("examWeekEnabled", false)
                    || src.optBoolean("sleepEnabled", false)
                    || src.optBoolean("ddlEnabled", false);
        } else {
            enabled = false;
        }
        boolean sound = src.optBoolean("sound", true);
        try {
            out.put("enabled", enabled)
                    .put("winddownEnabled", winddown)
                    .put("bedtimeEnabled", bedtime)
                    .put("earlyClassEnabled", earlyClass)
                    .put("ddlAtDueEnabled", ddlAtDue)
                    .put("ddlBeforeEnabled", ddlBefore)
                    .put("ddlBeforeMinutes", ddlBeforeMinutes)
                    .put("examWeekEnabled", examWeek)
                    .put("nightQuietGuard", nightQuiet)
                    .put("sound", sound);
        } catch (JSONException ignored) {
            // Unreachable for primitive JSON puts
        }
        return out;
    }

    static JSONObject saveOptions(Context c, String optionsJson) {
        JSONObject merged = options(c);
        if (optionsJson != null && !optionsJson.trim().isEmpty()) {
            try {
                JSONObject patch = new JSONObject(optionsJson);
                String[] boolKeys = {
                        "enabled",
                        "winddownEnabled",
                        "bedtimeEnabled",
                        "earlyClassEnabled",
                        "ddlAtDueEnabled",
                        "ddlBeforeEnabled",
                        "examWeekEnabled",
                        "nightQuietGuard",
                        "sound"
                };
                for (String key : boolKeys) {
                    if (patch.has(key) && !patch.isNull(key)) {
                        merged.put(key, patch.optBoolean(key));
                    }
                }
                if (!patch.has("enabled") || patch.isNull("enabled")) {
                    String[] subToggleKeys = {
                            "winddownEnabled",
                            "bedtimeEnabled",
                            "earlyClassEnabled",
                            "ddlAtDueEnabled",
                            "ddlBeforeEnabled",
                            "examWeekEnabled"
                    };
                    for (String key : subToggleKeys) {
                        if (patch.has(key) && !patch.isNull(key) && patch.optBoolean(key, false)) {
                            merged.put("enabled", true);
                            break;
                        }
                    }
                }
                if (patch.has("ddlBeforeMinutes") && !patch.isNull("ddlBeforeMinutes")) {
                    int m = patch.optInt("ddlBeforeMinutes", 30);
                    if (m >= 1 && m <= 2880) {
                        merged.put("ddlBeforeMinutes", m);
                    }
                }
            } catch (JSONException ignored) {
                // Keep existing valid options on malformed input
            }
        }
        JSONObject normalized = normalizeOptions(merged);
        preferences(c).edit().putString("options", normalized.toString()).apply();
        reschedule(c);
        return normalized;
    }

    static boolean permitted(Context c) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null || !nm.areNotificationsEnabled()) {
            return false;
        }
        if (Build.VERSION.SDK_INT >= 33) {
            return c.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)
                    == PackageManager.PERMISSION_GRANTED;
        }
        return true;
    }

    static boolean exact(Context c) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        if (am == null) {
            return false;
        }
        return Build.VERSION.SDK_INT < 31 || am.canScheduleExactAlarms();
    }

    static String statusJson(Context c) {
        JSONObject opt = options(c);
        boolean enabled = opt.optBoolean("enabled", false);
        boolean notifGranted = permitted(c);
        boolean exactGranted = exact(c);

        long now = System.currentTimeMillis();
        List<ReminderPlan.Entry> planned = enabled
                ? ReminderPlan.build(CampusSync.readStateJson(c), opt, now, ReminderPlan.SHANGHAI, 0L)
                : Collections.<ReminderPlan.Entry>emptyList();

        int scheduledCount = notifGranted ? planned.size() : 0;
        String nextSummary;
        if (!enabled) {
            nextSummary = "未开启本地提醒";
        } else if (!notifGranted) {
            nextSummary = "已开启提醒开关，等待允许系统通知权限";
        } else if (planned.isEmpty()) {
            nextSummary = "当前暂无待触发的本地提醒";
        } else {
            ReminderPlan.Entry first = planned.get(0);
            nextSummary = "下一条: "
                    + ReminderPlan.agendaDate(first.at, now, ReminderPlan.SHANGHAI)
                    + " " + first.title;
        }

        JSONObject status = new JSONObject();
        try {
            status.put("enabled", enabled)
                    .put("winddownEnabled", opt.optBoolean("winddownEnabled", true))
                    .put("bedtimeEnabled", opt.optBoolean("bedtimeEnabled", true))
                    .put("earlyClassEnabled", opt.optBoolean("earlyClassEnabled", true))
                    .put("ddlAtDueEnabled", opt.optBoolean("ddlAtDueEnabled", true))
                    .put("ddlBeforeEnabled", opt.optBoolean("ddlBeforeEnabled", true))
                    .put("ddlBeforeMinutes", opt.optInt("ddlBeforeMinutes", 30))
                    .put("examWeekEnabled", opt.optBoolean("examWeekEnabled", true))
                    .put("nightQuietGuard", opt.optBoolean("nightQuietGuard", true))
                    .put("notificationsGranted", notifGranted)
                    .put("exactAlarmGranted", exactGranted)
                    .put("nextSummary", nextSummary)
                    .put("scheduledCount", scheduledCount);
        } catch (JSONException ignored) {
            // Unreachable for primitive JSON puts
        }
        return status.toString();
    }

    private static PendingIntent alarm(Context c, String key) {
        Intent i = new Intent(c, ReminderReceiver.class)
                .setAction(ACTION_REMIND)
                .setData(new Uri.Builder().scheme("wanan").authority("reminder").appendPath(key).build())
                .putExtra("key", key);
        return PendingIntent.getBroadcast(
                c,
                0,
                i,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static synchronized void reschedule(Context c) {
        AlarmManager manager = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        if (manager == null) {
            return;
        }
        SharedPreferences prefs = preferences(c);
        Set<String> existing = new HashSet<>(
                prefs.getStringSet("scheduled", Collections.<String>emptySet()));
        for (String key : existing) {
            manager.cancel(alarm(c, key));
        }

        Set<String> scheduled = new HashSet<>();
        JSONObject opt = options(c);
        if (opt.optBoolean("enabled", false) && permitted(c)) {
            List<ReminderPlan.Entry> entries = ReminderPlan.build(
                    CampusSync.readStateJson(c),
                    opt,
                    System.currentTimeMillis(),
                    ReminderPlan.SHANGHAI,
                    0L);
            for (ReminderPlan.Entry e : entries) {
                try {
                    setAlarm(manager, c, e.at, alarm(c, e.key));
                    scheduled.add(e.key);
                } catch (RuntimeException ignored) {
                    // Best effort when ROM throttles alarm quota
                }
            }
        }
        prefs.edit().putStringSet("scheduled", scheduled).apply();
    }

    private static void setAlarm(AlarmManager manager, Context c, long at, PendingIntent intent) {
        if (exact(c)) {
            try {
                manager.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, intent);
                return;
            } catch (SecurityException ignored) {
                // Fall back to inexact alarm
            }
        }
        manager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, intent);
    }

    static void testAfterSeconds(Context c, int delaySeconds) {
        if (!permitted(c)) {
            return;
        }
        int clamped = Math.max(1, Math.min(300, delaySeconds));
        long at = System.currentTimeMillis() + clamped * 1000L;
        preferences(c).edit().putLong("test-at", at).apply();
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        if (am != null) {
            setAlarm(am, c, at, alarm(c, "test"));
        }
    }

    static void receive(Context c, String key) {
        long now = System.currentTimeMillis();
        if ("test".equals(key)) {
            long at = preferences(c).getLong("test-at", 0L);
            if (at > 0L && now >= at - 3000L && now < at + 86_400_000L) {
                preferences(c).edit().remove("test-at").apply();
                notify(c, new ReminderPlan.Entry(
                        "test:" + at,
                        "winddown",
                        "晚安小记测试通知",
                        "后台本地提醒已送达，锁屏和桌面等待状态都能正常收到。",
                        "tonight",
                        at));
            }
            return;
        }

        List<ReminderPlan.Entry> entries = ReminderPlan.build(
                CampusSync.readStateJson(c),
                options(c),
                now,
                ReminderPlan.SHANGHAI,
                86_400_000L);
        for (ReminderPlan.Entry e : entries) {
            if (!e.key.equals(key) || e.at > now + 3000L) {
                continue;
            }
            Set<String> delivered = new HashSet<>(
                    preferences(c).getStringSet("delivered", Collections.<String>emptySet()));
            if (!delivered.contains(key) && permitted(c)) {
                notify(c, e);
                delivered.add(key);
                if (delivered.size() > 500) {
                    delivered.clear();
                    delivered.add(key);
                }
                preferences(c).edit().putStringSet("delivered", delivered).apply();
            }
            break;
        }
        reschedule(c);
        AgendaWidget.updateAll(c);
    }

    static void notify(Context c, ReminderPlan.Entry entry) {
        if (!permitted(c) || entry == null) {
            return;
        }
        JSONObject opt = options(c);
        boolean sound = opt.optBoolean("sound", true);
        String group = ("ddl".equals(entry.kind) || "exam".equals(entry.kind)) ? "ddl" : "sleep";
        String channelId = "wanan-" + group + "-" + (sound ? "s" : "q");

        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) {
            return;
        }
        NotificationChannel channel = new NotificationChannel(
                channelId,
                "ddl".equals(group) ? "日程与考试提醒" : "睡前温柔提醒",
                NotificationManager.IMPORTANCE_HIGH);
        channel.setDescription(sound ? "开启提示音" : "静音通知");
        channel.setLockscreenVisibility(Notification.VISIBILITY_PRIVATE);
        channel.setSound(
                sound ? RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION) : null,
                new AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_NOTIFICATION)
                        .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                        .build());
        nm.createNotificationChannel(channel);

        Intent open = new Intent(c, MainActivity.class)
                .setAction(ACTION_OPEN)
                .setData(new Uri.Builder().scheme("wanan").authority("open").appendPath(entry.page).build())
                .putExtra(EXTRA_OPEN_PAGE, entry.page)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent click = PendingIntent.getActivity(
                c,
                0,
                open,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        Notification publicVersion = new Notification.Builder(c, channelId)
                .setSmallIcon(R.drawable.ic_notification)
                .setContentTitle("晚安小记")
                .setContentText("有一条" + ("ddl".equals(group) ? "日程" : "睡前") + "提醒")
                .build();

        Notification notification = new Notification.Builder(c, channelId)
                .setSmallIcon(R.drawable.ic_notification)
                .setContentTitle(entry.title)
                .setContentText(entry.body)
                .setStyle(new Notification.BigTextStyle().bigText(entry.body))
                .setCategory(Notification.CATEGORY_REMINDER)
                .setVisibility(Notification.VISIBILITY_PRIVATE)
                .setPublicVersion(publicVersion)
                .setAutoCancel(true)
                .setContentIntent(click)
                .setShowWhen(true)
                .setWhen(entry.at)
                .build();

        try {
            nm.notify(entry.key, 1, notification);
        } catch (SecurityException ignored) {
            // Notification permission revoked between check and notify
        }
    }
}

package com.sjtu.wananxiaoji;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.os.Bundle;
import android.view.View;
import android.widget.RemoteViews;

import org.json.JSONObject;

import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Locale;

/**
 * 4x2 home-screen agenda widget displaying upcoming incomplete DDLs and reviewed exams/venues.
 * Excludes courses and unreviewed imported items. Zero U+00B7 characters.
 */
public final class AgendaWidget extends AppWidgetProvider {

    private static final String ACTION_WIDGET_REFRESH = "com.sjtu.wananxiaoji.WIDGET_REFRESH";
    private static final String EXTRA_OPEN_PAGE = "open_page";

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        if (ids == null) {
            return;
        }
        for (int id : ids) {
            update(context, manager, id);
        }
    }

    @Override
    public void onAppWidgetOptionsChanged(
            Context context,
            AppWidgetManager manager,
            int id,
            Bundle options) {
        update(context, manager, id);
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        super.onReceive(context, intent);
        if (intent != null && ACTION_WIDGET_REFRESH.equals(intent.getAction())) {
            updateAll(context);
            ReminderScheduler.reschedule(context);
        }
    }

    static void updateAll(Context context) {
        if (context == null) {
            return;
        }
        try {
            AppWidgetManager manager = AppWidgetManager.getInstance(context);
            if (manager == null) {
                return;
            }
            int[] ids = manager.getAppWidgetIds(new ComponentName(context, AgendaWidget.class));
            if (ids != null) {
                for (int id : ids) {
                    update(context, manager, id);
                }
            }
        } catch (RuntimeException ignored) {
            // Best-effort widget update
        }
    }

    private static void update(Context context, AppWidgetManager manager, int id) {
        long now = System.currentTimeMillis();
        ZoneId zone = ReminderPlan.SHANGHAI;
        List<JSONObject> items = ReminderPlan.agenda(CampusSync.readStateJson(context), now);

        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_agenda);
        views.setTextViewText(
                R.id.widget_date,
                Instant.ofEpochMilli(now)
                        .atZone(zone)
                        .format(DateTimeFormatter.ofPattern("M月d日 E", Locale.SIMPLIFIED_CHINESE)));
        views.setTextViewText(
                R.id.widget_count,
                items.isEmpty() ? "留一点空白" : "日程与未完成事项 " + items.size());
        views.setViewVisibility(R.id.widget_empty, items.isEmpty() ? View.VISIBLE : View.GONE);
        views.setTextViewText(
                R.id.widget_empty,
                "没有待办事项\n可在 App 中连接校园日程或添加 DDL");

        Bundle widgetOptions = manager.getAppWidgetOptions(id);
        int height = widgetOptions != null
                ? widgetOptions.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, 160)
                : 160;
        float scale = context.getResources().getConfiguration().fontScale;
        if (scale <= 0f) {
            scale = 1.0f;
        }
        int rowHeight = Math.max(24, (int) (34 * scale + 10));
        int headerHeight = (int) (42 * scale + 28);
        int count = Math.max(1, Math.min(5, (height - headerHeight) / rowHeight));

        int[] rows = { R.id.row1, R.id.row2, R.id.row3, R.id.row4, R.id.row5 };
        int[] titles = { R.id.title1, R.id.title2, R.id.title3, R.id.title4, R.id.title5 };
        int[] dates = { R.id.date1, R.id.date2, R.id.date3, R.id.date4, R.id.date5 };

        Intent openDdl = new Intent(context, MainActivity.class)
                .setAction("com.sjtu.wananxiaoji.OPEN")
                .putExtra(EXTRA_OPEN_PAGE, "ddl")
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent ddlClick = PendingIntent.getActivity(
                context,
                72,
                openDdl,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        Intent openCampus = new Intent(context, MainActivity.class)
                .setAction("com.sjtu.wananxiaoji.OPEN_CAMPUS")
                .putExtra(EXTRA_OPEN_PAGE, "campus")
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent campusClick = PendingIntent.getActivity(
                context,
                74,
                openCampus,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        views.setOnClickPendingIntent(R.id.widget_root, ddlClick);

        for (int i = 0; i < rows.length; i++) {
            boolean show = i < count && i < items.size();
            views.setViewVisibility(rows[i], show ? View.VISIBLE : View.GONE);
            if (!show) {
                continue;
            }
            JSONObject item = items.get(i);
            views.setTextViewText(titles[i], CampusData.safeStr(item, "title"));
            String when = item.optBoolean("ongoing", false)
                    ? "进行中"
                    : ReminderPlan.agendaDate(
                            ReminderPlan.parseTime(CampusData.safeStr(item, "dueAt")),
                            now,
                            zone);
            String loc = CampusData.safeStr(item, "location").trim();
            views.setTextViewText(dates[i], loc.isEmpty() ? when : (when + " " + loc));
            views.setOnClickPendingIntent(
                    rows[i],
                    item.optBoolean("campusEvent", false) ? campusClick : ddlClick);
        }

        Intent refresh = new Intent(context, AgendaWidget.class)
                .setAction(ACTION_WIDGET_REFRESH);
        PendingIntent refreshIntent = PendingIntent.getBroadcast(
                context,
                73,
                refresh,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        views.setOnClickPendingIntent(R.id.widget_refresh, refreshIntent);

        manager.updateAppWidget(id, views);
    }
}

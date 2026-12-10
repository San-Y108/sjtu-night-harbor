package com.sjtu.wananxiaoji;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/**
 * Restores local reminders, agenda widget, and optional campus sync job after reboot or upgrade.
 */
public final class ReminderRestoreReceiver extends BroadcastReceiver {

    @Override
    public void onReceive(Context context, Intent intent) {
        ReminderScheduler.reschedule(context);
        AgendaWidget.updateAll(context);
        CampusSync.scheduleJob(context);
    }
}

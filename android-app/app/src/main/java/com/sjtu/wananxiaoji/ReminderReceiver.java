package com.sjtu.wananxiaoji;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/**
 * Alarm broadcast receiver: revalidates against latest sleep state before notifying.
 */
public final class ReminderReceiver extends BroadcastReceiver {

    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null) {
            return;
        }
        String key = intent.getStringExtra("key");
        if (key != null && !key.isEmpty()) {
            ReminderScheduler.receive(context, key);
        }
    }
}

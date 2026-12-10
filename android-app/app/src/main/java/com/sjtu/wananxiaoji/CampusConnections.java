package com.sjtu.wananxiaoji;

import android.app.Activity;
import android.content.Intent;

/**
 * Helper for launching isolated campus login sessions with canonical source IDs.
 */
final class CampusConnections {

    static final int REQ_CAMPUS_LOGIN = 4201;

    private final Activity activity;

    CampusConnections(Activity activity) {
        this.activity = activity;
    }

    @SuppressWarnings("deprecation")
    void login(String sourceId) {
        String canonical = CampusData.canonicalSourceId(sourceId);
        if (canonical.isEmpty()) {
            return;
        }
        Intent intent = new Intent(activity, CampusLoginActivity.class)
                .putExtra("source", canonical);
        activity.startActivityForResult(intent, REQ_CAMPUS_LOGIN);
    }
}

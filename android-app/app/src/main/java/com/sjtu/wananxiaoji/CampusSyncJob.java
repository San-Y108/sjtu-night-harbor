package com.sjtu.wananxiaoji;

import android.app.job.JobParameters;
import android.app.job.JobService;
import android.os.Handler;
import android.os.Looper;

import java.util.concurrent.Future;

/**
 * Optional hourly background refresh job for connected campus sources.
 */
public final class CampusSyncJob extends JobService {

    private Future<?> current;

    @Override
    public boolean onStartJob(final JobParameters params) {
        current = CampusSync.sync(this, null, null, new CampusSync.Done() {
            @Override
            public void done(String message) {
                new Handler(Looper.getMainLooper()).post(new Runnable() {
                    @Override
                    public void run() {
                        if (current != null) {
                            current = null;
                            jobFinished(params, false);
                        }
                    }
                });
            }
        });
        return current != null;
    }

    @Override
    public boolean onStopJob(JobParameters params) {
        Future<?> task = current;
        current = null;
        if (task != null) {
            task.cancel(true);
        }
        return true;
    }
}

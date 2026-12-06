package com.fittrackr.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

public class RestTimerReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        RestTimerNotification.handleAction(context, intent);
    }
}

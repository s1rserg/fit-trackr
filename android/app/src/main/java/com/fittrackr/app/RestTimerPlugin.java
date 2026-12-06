package com.fittrackr.app;

import android.Manifest;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.SharedPreferences;
import android.os.Build;
import androidx.core.content.ContextCompat;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

@CapacitorPlugin(
    name = "WorkoutRestTimer",
    permissions = @Permission(alias = "notifications", strings = Manifest.permission.POST_NOTIFICATIONS)
)
public class RestTimerPlugin extends Plugin {
    private boolean requestingNotifications;

    private final BroadcastReceiver changes = new BroadcastReceiver() {
        @Override
        public void onReceive(Context context, Intent intent) {
            emitState();
        }
    };

    @Override
    public void load() {
        ContextCompat.registerReceiver(getContext(), changes,
            new IntentFilter(RestTimerNotification.CHANGED), ContextCompat.RECEIVER_NOT_EXPORTED);
    }

    @Override
    protected void handleOnDestroy() {
        getContext().unregisterReceiver(changes);
    }

    @Override
    protected void handleOnResume() {
        emitState();
    }

    @PluginMethod
    public void sync(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            Context context = getContext();
            SharedPreferences saved = RestTimerNotification.preferences(context);
            long revision = saved.getLong("revision", 0);
            if (revision != call.getData().optLong("revision", 0)) {
                call.resolve(RestTimerNotification.snapshot(context));
                return;
            }

            boolean visible = call.getBoolean("visible", false);
            saved.edit()
                .putBoolean("visible", visible)
                .putLong("endTime", call.getData().optLong("endTime", 0))
                .putInt("duration", call.getInt("duration", 120))
                .putString("exercise", call.getString("exercise", ""))
                .putBoolean("sound", call.getBoolean("sound", true))
                .apply();

            if (visible && !requestingNotifications && Build.VERSION.SDK_INT >= 33
                && getPermissionState("notifications") == PermissionState.PROMPT) {
                requestingNotifications = true;
                requestPermissionForAlias("notifications", call, "notificationPermission");
                return;
            }
            RestTimerNotification.refresh(context);
            call.resolve(RestTimerNotification.snapshot(context));
        });
    }

    @PermissionCallback
    private void notificationPermission(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            requestingNotifications = false;
            RestTimerNotification.refresh(getContext());
            call.resolve(RestTimerNotification.snapshot(getContext()));
        });
    }

    private void emitState() {
        notifyListeners("timerChanged", RestTimerNotification.snapshot(getContext()));
    }
}

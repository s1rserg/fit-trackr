package com.fittrackr.app;

import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.view.View;
import android.widget.RemoteViews;
import androidx.core.app.NotificationCompat;
import com.getcapacitor.JSObject;

final class RestTimerNotification {
    static final String CHANGED = "com.fittrackr.app.REST_TIMER_CHANGED";

    private static final String ONGOING_CHANNEL = "rest_timer";
    private static final String FINISHED_CHANNEL = "rest_finished";
    private static final int NOTIFICATION_ID = 34;
    private static final int FINISHED_ID = 35;
    private static final String EXPIRE = "expire";
    private static final String STOP = "stop";
    private static final int[] BUTTONS = {
        R.id.rest_first, R.id.rest_second, R.id.rest_third, R.id.rest_fourth
    };
    private static final int[] PRESETS = { 60, 120, 150, 180 };
    private static final String[] LABELS = { "1 min", "2 min", "2:30", "3 min" };
    private static final Handler handler = new Handler(Looper.getMainLooper());
    private static Runnable expiryCallback;

    private RestTimerNotification() {}

    static SharedPreferences preferences(Context context) {
        return context.getSharedPreferences("rest_timer", Context.MODE_PRIVATE);
    }

    static JSObject snapshot(Context context) {
        SharedPreferences saved = preferences(context);
        return new JSObject()
            .put("revision", saved.getLong("revision", 0))
            .put("endTime", saved.getLong("endTime", 0))
            .put("duration", saved.getInt("duration", 120));
    }

    static void handleAction(Context context, Intent intent) {
        SharedPreferences saved = preferences(context);
        if (!saved.getBoolean("visible", false)) return;
        String action = intent.getAction();
        if (action == null) return;

        long now = System.currentTimeMillis();
        long endTime = saved.getLong("endTime", 0);
        int duration = saved.getInt("duration", 120);
        boolean finished = false;

        switch (action) {
            case EXPIRE:
                if (endTime == 0 || endTime > now) return;
                finished = true;
                endTime = 0;
                break;
            case STOP:
                if (endTime == 0) return;
                endTime = 0;
                break;
            case "subtract":
            case "extend":
                if (endTime <= now) return;
                endTime += action.equals("subtract") ? -10_000 : 30_000;
                finished = endTime <= now;
                if (finished) endTime = 0;
                duration = Math.max(duration, (int) Math.ceil((endTime - now) / 1000.0));
                break;
            case "60":
            case "120":
            case "150":
            case "180":
                if (endTime > now) return;
                duration = Integer.parseInt(action);
                endTime = now + duration * 1000L;
                break;
            default:
                return;
        }

        saved.edit()
            .putLong("revision", saved.getLong("revision", 0) + 1)
            .putLong("endTime", endTime)
            .putInt("duration", duration)
            .apply();
        refresh(context);
        if (finished && saved.getBoolean("sound", true)) showFinished(context);
        context.sendBroadcast(new Intent(CHANGED).setPackage(context.getPackageName()));
    }

    static void refresh(Context context) {
        SharedPreferences saved = preferences(context);
        NotificationManager notifications = context.getSystemService(NotificationManager.class);
        AlarmManager alarms = context.getSystemService(AlarmManager.class);
        PendingIntent expiry = actionIntent(context, EXPIRE);

        alarms.cancel(expiry);
        if (expiryCallback != null) handler.removeCallbacks(expiryCallback);
        expiryCallback = null;

        if (!saved.getBoolean("visible", false) || !notifications.areNotificationsEnabled()) {
            notifications.cancel(NOTIFICATION_ID);
            notifications.cancel(FINISHED_ID);
            return;
        }

        createChannels(notifications);
        long endTime = saved.getLong("endTime", 0);
        long remaining = endTime - System.currentTimeMillis();
        boolean running = remaining > 0;
        String exercise = saved.getString("exercise", "");
        String title = exercise.isEmpty() ? "Rest timer" : exercise;
        PendingIntent openApp = PendingIntent.getActivity(context, 0,
            new Intent(context, MainActivity.class), PendingIntent.FLAG_IMMUTABLE);
        RemoteViews expanded = new RemoteViews(context.getPackageName(), R.layout.rest_timer_notification);
        expanded.setTextViewText(R.id.rest_exercise, title);
        expanded.setViewVisibility(R.id.rest_countdown, running ? View.VISIBLE : View.GONE);
        if (running) {
            expanded.setChronometer(R.id.rest_countdown, SystemClock.elapsedRealtime() + remaining, null, true);
            expanded.setChronometerCountDown(R.id.rest_countdown, true);
            button(context, expanded, 0, "−10 sec", "subtract");
            button(context, expanded, 1, "Stop", STOP);
            button(context, expanded, 2, "+30 sec", "extend");
            expanded.setViewVisibility(BUTTONS[3], View.GONE);
        } else {
            for (int i = 0; i < PRESETS.length; i++) {
                button(context, expanded, i, LABELS[i], Integer.toString(PRESETS[i]));
            }
        }

        NotificationCompat.Builder card = new NotificationCompat.Builder(context, ONGOING_CHANNEL)
            .setSmallIcon(R.drawable.ic_rest_timer)
            .setContentTitle(title)
            .setContentIntent(openApp)
            .setStyle(new NotificationCompat.DecoratedCustomViewStyle())
            .setCustomBigContentView(expanded)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setOngoing(true)
            .setSilent(true)
            .setShowWhen(running);
        if (running) {
            notifications.cancel(FINISHED_ID);
            card.setWhen(endTime).setUsesChronometer(true).setChronometerCountDown(true);
            Context application = context.getApplicationContext();
            expiryCallback = () -> handleAction(application, new Intent(EXPIRE));
            handler.postDelayed(expiryCallback, remaining);
            long deadline = SystemClock.elapsedRealtime() + remaining;
            if (Build.VERSION.SDK_INT < 31 || alarms.canScheduleExactAlarms()) {
                try {
                    alarms.setExactAndAllowWhileIdle(AlarmManager.ELAPSED_REALTIME_WAKEUP, deadline, expiry);
                } catch (SecurityException ignored) {
                    alarms.setAndAllowWhileIdle(AlarmManager.ELAPSED_REALTIME_WAKEUP, deadline, expiry);
                }
            } else {
                alarms.setAndAllowWhileIdle(AlarmManager.ELAPSED_REALTIME_WAKEUP, deadline, expiry);
            }
        }
        notifications.notify(NOTIFICATION_ID, card.build());
    }

    private static void createChannels(NotificationManager notifications) {
        notifications.createNotificationChannel(
            new NotificationChannel(ONGOING_CHANNEL, "Workout rest timer", NotificationManager.IMPORTANCE_LOW));
        notifications.createNotificationChannel(
            new NotificationChannel(FINISHED_CHANNEL, "Rest finished", NotificationManager.IMPORTANCE_DEFAULT));
    }

    private static void showFinished(Context context) {
        NotificationManager notifications = context.getSystemService(NotificationManager.class);
        if (!notifications.areNotificationsEnabled()) return;
        String exercise = preferences(context).getString("exercise", "");
        notifications.notify(FINISHED_ID, new NotificationCompat.Builder(context, FINISHED_CHANNEL)
            .setSmallIcon(R.drawable.ic_rest_timer)
            .setContentTitle("Rest finished")
            .setContentText(exercise)
            .setAutoCancel(true)
            .build());
    }

    private static void button(Context context, RemoteViews views, int index, String label, String action) {
        views.setTextViewText(BUTTONS[index], label);
        views.setOnClickPendingIntent(BUTTONS[index], actionIntent(context, action));
    }

    private static PendingIntent actionIntent(Context context, String action) {
        return PendingIntent.getBroadcast(context, 0,
            new Intent(context, RestTimerReceiver.class).setAction(action), PendingIntent.FLAG_IMMUTABLE);
    }
}

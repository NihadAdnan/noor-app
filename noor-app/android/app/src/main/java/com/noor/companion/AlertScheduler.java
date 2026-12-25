package com.noor.companion;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Sets one system alarm per alert and shows the notification when it fires, also when the app is
 * closed. The list is saved because Android forgets alarms on a restart or an app update.
 *
 * An alert is a JSON object: id, at and until (ms), channelId, title, text, summary, quote, ref, image.
 */
public class AlertScheduler extends BroadcastReceiver {
    private static final String ACTION_ALERT = "com.noor.companion.ALERT";
    private static final String EXTRA_ALERT = "alert";
    private static final String STORE = "noor_alerts";
    private static final String KEY = "alerts";
    /** After a restart, an alert that was missed by less than this is still worth showing */
    private static final long GRACE_MS = 10 * 60 * 1000;

    @Override
    public void onReceive(Context context, Intent intent) {
        try {
            if (ACTION_ALERT.equals(intent.getAction())) {
                String alert = intent.getStringExtra(EXTRA_ALERT);
                if (alert != null) AlertNotification.show(context, new JSONObject(alert));
            } else {
                setAlarms(context, saved(context));
            }
        } catch (JSONException ignored) {
            // Only unreadable data gets here; the next time the app opens it is written again
        }
    }

    /** Replaces every scheduled alert. */
    static void replaceAll(Context context, JSONArray alerts) throws JSONException {
        AlarmManager alarms = context.getSystemService(AlarmManager.class);
        JSONArray old = saved(context);
        for (int i = 0; i < old.length(); i++) {
            PendingIntent pending = PendingIntent.getBroadcast(
                context, old.getJSONObject(i).getInt("id"), alarmIntent(context),
                PendingIntent.FLAG_NO_CREATE | PendingIntent.FLAG_IMMUTABLE);
            if (pending != null) {
                alarms.cancel(pending);
                pending.cancel();
            }
        }
        store(context).edit().putString(KEY, alerts.toString()).apply();
        setAlarms(context, alerts);
    }

    /** Sets a single alert without touching the others (used for the test alert). */
    static void setAlarm(Context context, JSONObject alert) throws JSONException {
        AlarmManager alarms = context.getSystemService(AlarmManager.class);
        PendingIntent pending = PendingIntent.getBroadcast(
            context, alert.getInt("id"), alarmIntent(context).putExtra(EXTRA_ALERT, alert.toString()),
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        long at = alert.getLong("at");
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S || alarms.canScheduleExactAlarms()) {
            alarms.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pending);
        } else {
            alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pending);
        }
    }

    private static void setAlarms(Context context, JSONArray alerts) throws JSONException {
        long oldest = System.currentTimeMillis() - GRACE_MS;
        for (int i = 0; i < alerts.length(); i++) {
            JSONObject alert = alerts.getJSONObject(i);
            if (alert.getLong("at") > oldest) setAlarm(context, alert);
        }
    }

    private static Intent alarmIntent(Context context) {
        return new Intent(context, AlertScheduler.class).setAction(ACTION_ALERT);
    }

    private static JSONArray saved(Context context) throws JSONException {
        return new JSONArray(store(context).getString(KEY, "[]"));
    }

    private static SharedPreferences store(Context context) {
        return context.getSharedPreferences(STORE, Context.MODE_PRIVATE);
    }
}

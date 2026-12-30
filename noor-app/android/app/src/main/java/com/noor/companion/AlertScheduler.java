package com.noor.companion;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import android.util.AtomicFile;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Shows every alert at its time, also when the app is closed. The list reaches a year ahead and is kept in a
 * file. Android allows an app only some hundred alarms, so only the next ones are set; each one that fires sets those
 * after it. They are also set again after a restart or an app update, when Android has forgotten them.
 *
 * An alert is a JSON object: id, at and until (ms), channelId, title, text, summary, quote, ref, image. In the file, text,
 * quote and ref are kept once for all alerts that use them: "t" is their number in the list "texts".
 */
public class AlertScheduler extends BroadcastReceiver {
    private static final String ACTION_ALERT = "com.noor.companion.ALERT";
    private static final String EXTRA_ALERT = "alert";
    private static final String OLD_STORE = "noor_alerts";
    /** After a restart, an alert that was missed by less than this is still worth showing */
    private static final long GRACE_MS = 10 * 60 * 1000;
    /** Alarms that are set at the same time: about a week of them */
    private static final int AT_ONCE = 60;
    private static final Object LOCK = new Object();

    @Override
    public void onReceive(Context context, Intent intent) {
        try {
            if (ACTION_ALERT.equals(intent.getAction())) {
                String text = intent.getStringExtra(EXTRA_ALERT);
                if (text == null) return;
                JSONObject alert = new JSONObject(text);
                AlertNotification.show(context, alert);
                setNext(context, Math.max(System.currentTimeMillis(), alert.getLong("at") + 1));
            } else {
                setNext(context, System.currentTimeMillis() - GRACE_MS);
            }
        } catch (JSONException | IOException ignored) {
            // Only unreadable data gets here; the next time the app opens it is written again
        }
    }

    /** Replaces every scheduled alert. */
    static void replaceAll(Context context, JSONArray alerts, JSONArray texts) throws JSONException, IOException {
        synchronized (LOCK) {
            AlarmManager alarms = context.getSystemService(AlarmManager.class);
            JSONArray old;
            try {
                old = saved(context).getJSONArray("alerts");
            } catch (JSONException | IOException e) {
                old = new JSONArray();
            }
            for (int i = 0; i < old.length(); i++) {
                PendingIntent pending = PendingIntent.getBroadcast(
                    context, old.getJSONObject(i).getInt("id"), alarmIntent(context),
                    PendingIntent.FLAG_NO_CREATE | PendingIntent.FLAG_IMMUTABLE);
                if (pending != null) {
                    alarms.cancel(pending);
                    pending.cancel();
                }
            }
            AtomicFile file = file(context);
            FileOutputStream out = file.startWrite();
            try {
                out.write(new JSONObject().put("alerts", alerts).put("texts", texts).toString().getBytes(StandardCharsets.UTF_8));
                file.finishWrite(out);
            } catch (IOException e) {
                file.failWrite(out);
                throw e;
            }
            // Up to version 2.6 the list was kept here
            context.getSharedPreferences(OLD_STORE, Context.MODE_PRIVATE).edit().clear().apply();
            setNext(context, System.currentTimeMillis() - GRACE_MS);
        }
    }

    static void resume(Context context) throws JSONException, IOException {
        setNext(context, System.currentTimeMillis());
    }

    /** Sets the alarms of the first alerts after this moment */
    private static void setNext(Context context, long after) throws JSONException, IOException {
        synchronized (LOCK) {
            JSONObject list = saved(context);
            JSONArray alerts = list.getJSONArray("alerts");
            JSONArray texts = list.optJSONArray("texts");
            List<JSONObject> coming = new ArrayList<>();
            for (int i = 0; i < alerts.length(); i++) {
                JSONObject alert = alerts.getJSONObject(i);
                if (alert.getLong("at") > after) coming.add(alert);
            }
            coming.sort((a, b) -> Long.compare(a.optLong("at"), b.optLong("at")));
            for (JSONObject alert : coming.subList(0, Math.min(AT_ONCE, coming.size()))) {
                JSONObject words = texts == null || !alert.has("t") ? null : texts.getJSONObject(alert.getInt("t"));
                if (words != null) {
                    for (String key : new String[] { "text", "quote", "ref" }) alert.put(key, words.optString(key));
                }
                setAlarm(context, alert);
            }
        }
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

    private static Intent alarmIntent(Context context) {
        return new Intent(context, AlertScheduler.class).setAction(ACTION_ALERT);
    }

    private static AtomicFile file(Context context) {
        return new AtomicFile(new File(context.getFilesDir(), "alerts.json"));
    }

    private static JSONObject saved(Context context) throws JSONException, IOException {
        AtomicFile file = file(context);
        if (file.getBaseFile().exists()) return new JSONObject(new String(file.readFully(), StandardCharsets.UTF_8));
        String old = context.getSharedPreferences(OLD_STORE, Context.MODE_PRIVATE).getString("alerts", "[]");
        return new JSONObject().put("alerts", new JSONArray(old));
    }
}

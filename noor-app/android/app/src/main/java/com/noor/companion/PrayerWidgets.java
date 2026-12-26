package com.noor.companion;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.BroadcastReceiver;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import android.os.SystemClock;
import android.view.View;
import android.widget.RemoteViews;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * The "Today's prayers" and "Next prayer" widgets. The web app works out what they show for the
 * coming weeks (src/lib/widgets.ts); this class picks the part for the present moment.
 *
 * The countdown is a Chronometer, so it runs without waking the phone. An alarm redraws the rest
 * when a period ends, and every few minutes for the ring. It never wakes a sleeping phone: Android
 * delivers it when the screen comes on.
 */
public class PrayerWidgets extends BroadcastReceiver {
    private static final String ACTION_REFRESH = "com.noor.companion.REFRESH_WIDGETS";
    private static final String STORE = "noor_widgets";
    private static final String KEY = "schedule";
    private static final long RING_STEP_MS = 5 * 60 * 1000;
    private static final int[] CELLS = {
        R.id.cell_fajr, R.id.cell_dhuhr, R.id.cell_asr, R.id.cell_maghrib, R.id.cell_isha
    };

    /** All five prayer times */
    public static class Today extends AppWidgetProvider {
        @Override
        public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
            refresh(context);
        }
    }

    /** Ring with the time left until the next prayer */
    public static class Next extends AppWidgetProvider {
        @Override
        public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
            refresh(context);
        }
    }

    /** The refresh alarm, and changes of the phone's clock or time zone. */
    @Override
    public void onReceive(Context context, Intent intent) {
        refresh(context);
    }

    static void setSchedule(Context context, JSONObject schedule) {
        store(context).edit().putString(KEY, schedule.toString()).apply();
        refresh(context);
    }

    static void refresh(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        ComponentName today = new ComponentName(context, Today.class);
        ComponentName next = new ComponentName(context, Next.class);
        boolean hasToday = manager.getAppWidgetIds(today).length > 0;
        boolean hasNext = manager.getAppWidgetIds(next).length > 0;
        if (!hasToday && !hasNext) return;

        long now = System.currentTimeMillis();
        JSONObject schedule = null;
        JSONObject segment = null;
        try {
            schedule = new JSONObject(store(context).getString(KEY, "{}"));
            segment = segmentAt(schedule, now);
        } catch (JSONException ignored) {
            // Shown as "Open Noor", which writes it again
        }
        if (hasToday) manager.updateAppWidget(today, todayViews(context, schedule, segment, now));
        if (hasNext) manager.updateAppWidget(next, nextViews(context, schedule, segment, now));
        if (segment != null) {
            long end = segment.optLong("end");
            setAlarm(context, hasNext ? Math.min(end, now + RING_STEP_MS) : end);
        }
    }

    /** The part of the schedule for this moment, or null when there is none (any more). */
    static JSONObject segmentAt(JSONObject schedule, long now) throws JSONException {
        JSONArray segments = schedule.optJSONArray("segments");
        if (segments == null) return null;
        for (int i = 0; i < segments.length(); i++) {
            JSONObject segment = segments.getJSONObject(i);
            if (segment.getLong("start") <= now && now < segment.getLong("end")) return segment;
        }
        return null;
    }

    static RemoteViews todayViews(Context context, JSONObject schedule, JSONObject segment, long now) {
        if (segment == null) return emptyViews(context, schedule);
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_today);
        JSONArray names = schedule.optJSONArray("names");
        JSONObject day = schedule.optJSONArray("days").optJSONObject(segment.optInt("day"));
        JSONArray times = day.optJSONArray("times");
        String states = segment.optString("cells");
        for (int i = 0; i < CELLS.length; i++) {
            char state = states.charAt(i);
            // One layout per state, so that the colours follow the phone's light or dark mode
            RemoteViews cell = new RemoteViews(context.getPackageName(),
                state == 'o' ? R.layout.widget_cell_now : state == 'p' ? R.layout.widget_cell_past : R.layout.widget_cell_coming);
            cell.setTextViewText(R.id.cell_name, names == null ? "" : names.optString(i));
            cell.setTextViewText(R.id.cell_time, times.optString(i));
            views.removeAllViews(CELLS[i]);
            views.addView(CELLS[i], cell);
        }
        views.setTextViewText(R.id.title, segment.optString("title"));
        views.setTextViewText(R.id.hijri, day.optString("hijri"));
        views.setTextViewText(R.id.warn, segment.optString("warn"));
        setCountdown(views, segment, now, segment.optString("countdown", "%s"));
        views.setOnClickPendingIntent(android.R.id.background, open(context, "noor://today"));
        return views;
    }

    static RemoteViews nextViews(Context context, JSONObject schedule, JSONObject segment, long now) {
        if (segment == null) return emptyViews(context, schedule);
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_next);
        long from = segment.optLong("from");
        long at = segment.optLong("nextAt");
        views.setTextViewText(R.id.title, segment.optString("next"));
        views.setTextViewText(R.id.time, segment.optString("nextTime"));
        // Empties as the time runs out, like the ring in the app
        views.setImageViewBitmap(R.id.ring, WidgetRing.draw((float) (at - now) / Math.max(1, at - from)));
        setCountdown(views, segment, now, "%s");
        views.setOnClickPendingIntent(android.R.id.background, open(context, "noor://today"));
        return views;
    }

    private static RemoteViews emptyViews(Context context, JSONObject schedule) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_empty);
        // In the language of the app; before the first schedule in that of the phone
        String text = schedule == null ? "" : schedule.optString("empty");
        if (!text.isEmpty()) views.setTextViewText(R.id.empty_text, text);
        views.setOnClickPendingIntent(android.R.id.background, open(context, "noor://today"));
        return views;
    }

    private static void setCountdown(RemoteViews views, JSONObject segment, long now, String format) {
        long left = segment.optLong("nextAt") - now;
        views.setChronometer(R.id.countdown, SystemClock.elapsedRealtime() + left, format, true);
        views.setChronometerCountDown(R.id.countdown, true);
        views.setViewVisibility(R.id.countdown, View.VISIBLE);
    }

    /** Opens the app on a page; App.tsx handles the address. */
    static PendingIntent open(Context context, String url) {
        Intent intent = new Intent(Intent.ACTION_VIEW, android.net.Uri.parse(url), context, MainActivity.class)
            .setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return PendingIntent.getActivity(context, 0, intent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static void setAlarm(Context context, long at) {
        AlarmManager alarms = context.getSystemService(AlarmManager.class);
        PendingIntent pending = PendingIntent.getBroadcast(
            context, 0, new Intent(context, PrayerWidgets.class).setAction(ACTION_REFRESH),
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S || alarms.canScheduleExactAlarms()) {
            alarms.setExact(AlarmManager.RTC, at, pending);
        } else {
            alarms.set(AlarmManager.RTC, at, pending);
        }
    }

    private static SharedPreferences store(Context context) {
        return context.getSharedPreferences(STORE, Context.MODE_PRIVATE);
    }
}

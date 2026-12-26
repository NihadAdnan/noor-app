package com.noor.companion;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.media.AudioAttributes;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.widget.RemoteViews;
import org.json.JSONException;

/** Tasbih counter: a tap anywhere counts, the small arrow opens the tasbih page in the app. */
public class TasbihWidget extends AppWidgetProvider {
    private static final String ACTION_TAP = "com.noor.companion.TASBIH_TAP";

    @Override
    public void onReceive(Context context, Intent intent) {
        if (!ACTION_TAP.equals(intent.getAction())) {
            super.onReceive(context, intent);
            return;
        }
        try {
            boolean reached = TasbihStore.tap(context, System.currentTimeMillis());
            vibrate(context, reached);
        } catch (JSONException ignored) {
            // Unreadable data is written again when the app opens
        }
        refresh(context);
    }

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        refresh(context);
    }

    static void refresh(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        ComponentName widget = new ComponentName(context, TasbihWidget.class);
        if (manager.getAppWidgetIds(widget).length > 0) manager.updateAppWidget(widget, views(context));
    }

    static RemoteViews views(Context context) {
        TasbihStore.Counter counter = TasbihStore.read(context);
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_tasbih);
        views.setTextViewText(R.id.title, counter.label);
        views.setTextViewText(R.id.count, String.valueOf(counter.count));
        views.setTextViewText(R.id.goal, counter.goal > 0 ? "of " + counter.goal : "free count");
        // Without a goal the ring fills once every 33, as in the app
        views.setImageViewBitmap(R.id.ring, WidgetRing.draw(
            counter.goal > 0 ? (float) counter.count / counter.goal : (counter.count % 33) / 33f));
        views.setContentDescription(R.id.count, "Count " + counter.label + ", now " + counter.count);
        // In the foreground queue, so that quick taps are not held back
        Intent tap = new Intent(context, TasbihWidget.class).setAction(ACTION_TAP).addFlags(Intent.FLAG_RECEIVER_FOREGROUND);
        views.setOnClickPendingIntent(android.R.id.background, PendingIntent.getBroadcast(
            context, 0, tap, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
        views.setOnClickPendingIntent(R.id.open, PrayerWidgets.open(context, "noor://tasbih"));
        return views;
    }

    private static void vibrate(Context context, boolean reached) {
        Vibrator vibrator = context.getSystemService(Vibrator.class);
        if (vibrator == null || !vibrator.hasVibrator()) return;
        VibrationEffect effect = reached
            ? VibrationEffect.createWaveform(new long[] { 0, 40, 60, 40 }, -1)
            : VibrationEffect.createOneShot(18, VibrationEffect.DEFAULT_AMPLITUDE);
        // Android ignores plain touch vibration from an app that is not open
        vibrator.vibrate(effect, new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_NOTIFICATION).build());
    }
}

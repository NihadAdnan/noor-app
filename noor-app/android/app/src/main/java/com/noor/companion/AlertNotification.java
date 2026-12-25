package com.noor.companion;

import android.app.Notification;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Typeface;
import android.text.Layout;
import android.text.StaticLayout;
import android.text.TextPaint;
import org.json.JSONObject;

/**
 * Turns one scheduled alert into a notification: a picture for the time of day with a verse or
 * hadith about salah written on it. Everything is drawn when the alert fires, so nothing heavy is
 * kept while it waits.
 */
final class AlertNotification {
    /** One id for all alerts: a new one replaces the previous one instead of piling up. */
    private static final int NOTIFICATION_ID = 1;
    private static final int GOLD = Color.parseColor("#F1D592");

    // The pictures are 1024 x 512, with the left side kept calm for the text
    private static final int TEXT_LEFT = 48;
    private static final int TEXT_WIDTH = 548;
    private static final int TEXT_HEIGHT = 420;

    private AlertNotification() {}

    static void show(Context context, JSONObject alert) {
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        if (manager != null) manager.notify(NOTIFICATION_ID, build(context, alert));
    }

    static Notification build(Context context, JSONObject alert) {
        Intent open = new Intent(context, MainActivity.class)
            .setAction(Intent.ACTION_MAIN)
            .addCategory(Intent.CATEGORY_LAUNCHER)
            .setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        String title = alert.optString("title");
        String text = alert.optString("text");

        Notification.Builder builder = new Notification.Builder(context, alert.optString("channelId"))
            .setSmallIcon(R.drawable.ic_stat_noor)
            .setColor(Color.parseColor("#414E9E"))
            .setContentTitle(title)
            .setContentText(text)
            .setCategory(Notification.CATEGORY_REMINDER)
            .setVisibility(Notification.VISIBILITY_PUBLIC)
            .setShowWhen(true)
            .setAutoCancel(true)
            .setContentIntent(PendingIntent.getActivity(context, 0, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT));

        // A forbidden-time alert removes itself when that time is over
        long until = alert.optLong("until");
        if (until > System.currentTimeMillis()) builder.setTimeoutAfter(until - System.currentTimeMillis());

        Bitmap scene = scene(context, alert.optString("image"));
        if (scene != null) {
            Bitmap thumbnail = Bitmap.createScaledBitmap(Bitmap.createBitmap(scene, 580, 88, 424, 424), 256, 256, true);
            builder.setLargeIcon(thumbnail);
            builder.setStyle(new Notification.BigPictureStyle()
                .bigPicture(picture(scene, alert.optString("quote"), alert.optString("ref")))
                .bigLargeIcon((Bitmap) null)
                .setSummaryText(alert.optString("summary", text)));
        } else {
            builder.setStyle(new Notification.BigTextStyle().bigText(text + "\n" + alert.optString("ref")));
        }
        return builder.build();
    }

    private static Bitmap scene(Context context, String name) {
        int id = context.getResources().getIdentifier(name, "drawable", context.getPackageName());
        return id == 0 ? null : BitmapFactory.decodeResource(context.getResources(), id);
    }

    static Bitmap picture(Bitmap scene, String quote, String ref) {
        Bitmap out = scene.copy(Bitmap.Config.ARGB_8888, true);
        Canvas canvas = new Canvas(out);

        TextPaint refPaint = paint(27, GOLD, Typeface.BOLD);
        StaticLayout refLayout = layout(ref, refPaint, 1f);
        int space = TEXT_HEIGHT - refLayout.getHeight() - 24;

        // The largest size at which the whole text fits
        StaticLayout quoteLayout;
        float size = 46;
        do {
            quoteLayout = layout(quote, paint(size, Color.WHITE, Typeface.NORMAL), 1.12f);
            size -= 1;
        } while (quoteLayout.getHeight() > space && size >= 22);

        int top = (scene.getHeight() - quoteLayout.getHeight() - 24 - refLayout.getHeight()) / 2;
        canvas.translate(TEXT_LEFT, top);
        quoteLayout.draw(canvas);
        canvas.translate(0, quoteLayout.getHeight() + 24);
        refLayout.draw(canvas);
        return out;
    }

    private static TextPaint paint(float size, int color, int style) {
        TextPaint paint = new TextPaint(TextPaint.ANTI_ALIAS_FLAG);
        paint.setTextSize(size);
        paint.setColor(color);
        paint.setTypeface(Typeface.create("sans-serif-medium", style));
        paint.setShadowLayer(6, 0, 1, 0x80000000);
        return paint;
    }

    private static StaticLayout layout(String text, TextPaint paint, float lineSpacing) {
        return StaticLayout.Builder.obtain(text, 0, text.length(), paint, TEXT_WIDTH)
            .setAlignment(Layout.Alignment.ALIGN_NORMAL)
            .setLineSpacing(0, lineSpacing)
            .build();
    }
}

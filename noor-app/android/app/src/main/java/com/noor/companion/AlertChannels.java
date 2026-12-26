package com.noor.companion;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.ContentResolver;
import android.content.Context;
import android.media.AudioAttributes;
import android.net.Uri;
import android.provider.Settings;

/**
 * The notification channels, one set per choice of sound in the app's settings. Android fixes the
 * sound of a channel when it is made, so each choice needs channels of its own; only the set in use
 * exists. The app picks the channel of an alert (channelFor in src/lib/prayerAlerts.ts).
 * To change a sound later, give its channel a new id.
 */
final class AlertChannels {
    private static final String[] ALL = {
        "prayer-times", // up to version 1.7
        "prayer-noor", "forbidden-noor", "tahajjud-noor", "alerts-phone", "alerts-vibrate"
    };

    private AlertChannels() {}

    /** Makes the channels for "noor", "phone" or "vibrate" and removes the others. */
    static void use(Context context, String choice) {
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        if (manager == null) return;
        String kept;
        switch (choice) {
            case "phone":
                kept = "alerts-phone";
                add(manager, kept, "Prayer times", Settings.System.DEFAULT_NOTIFICATION_URI, 0, 250, 150, 250);
                break;
            case "vibrate":
                kept = "alerts-vibrate";
                add(manager, kept, "Prayer times", null, 0, 250, 150, 250);
                break;
            default:
                kept = "-noor";
                add(manager, "prayer-noor", "Prayer times", sound(context, "alert_prayer"), 0, 250, 150, 250);
                add(manager, "forbidden-noor", "Forbidden times", sound(context, "alert_forbidden"), 0, 180);
                add(manager, "tahajjud-noor", "Tahajjud", sound(context, "alert_tahajjud"), 0, 120);
        }
        for (String id : ALL) if (!id.endsWith(kept)) manager.deleteNotificationChannel(id);
    }

    private static Uri sound(Context context, String name) {
        // By name: the number of a resource can change with every version
        return Uri.parse(ContentResolver.SCHEME_ANDROID_RESOURCE + "://" + context.getPackageName() + "/raw/" + name);
    }

    private static void add(NotificationManager manager, String id, String name, Uri sound, long... vibration) {
        NotificationChannel channel = new NotificationChannel(id, name, NotificationManager.IMPORTANCE_HIGH);
        channel.setDescription("Reminders for prayer times, forbidden times and Tahajjud");
        channel.setLockscreenVisibility(android.app.Notification.VISIBILITY_PUBLIC);
        channel.enableLights(true);
        channel.enableVibration(true);
        channel.setVibrationPattern(vibration);
        channel.setSound(sound, sound == null ? null : new AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_NOTIFICATION)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
            .build());
        manager.createNotificationChannel(channel);
    }
}

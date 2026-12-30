package com.noor.companion;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.graphics.drawable.Icon;
import android.media.MediaMetadata;
import android.media.session.MediaSession;
import android.media.session.PlaybackState;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import java.util.function.Consumer;

/**
 * Keeps the recitation going while the screen is locked, and shows it there with its buttons. The web view plays the
 * sound; this only tells Android that something is playing, and hands the buttons to the web app (NoorPlaybackPlugin).
 */
public class RecitationService extends Service {
    private static final String CHANNEL = "recitation";
    private static final int NOTIFICATION_ID = 2;
    /** Paused for so long, it is over */
    private static final long PAUSE_MS = 10 * 60 * 1000;
    /** Longer than any surah lasts: if something goes wrong, the phone may sleep again */
    private static final long AWAKE_MS = 4 * 60 * 60 * 1000;

    /** What is shown now */
    private static String title = "";
    private static String reciter = "";
    private static boolean playing;
    private static boolean bangla;

    private static boolean wanted;
    private static RecitationService running;
    /** Gets "play", "pause", "next", "previous" or "stop" */
    static Consumer<String> onCommand = command -> {};

    private final Handler handler = new Handler(Looper.getMainLooper());
    private final Runnable giveUp = this::end;
    private MediaSession session;
    private PowerManager.WakeLock awake;

    static void show(Context context, String newTitle, String newReciter, boolean isPlaying, boolean isBangla) {
        title = newTitle;
        reciter = newReciter;
        playing = isPlaying;
        bangla = isBangla;
        wanted = true;
        if (running != null) running.draw();
        // A service may only begin while Noor is on the screen, and only a recitation that plays needs one
        else if (isPlaying) context.startForegroundService(new Intent(context, RecitationService.class));
    }

    static void hide() {
        wanted = false;
        if (running != null) running.end();
    }

    @Override
    public void onCreate() {
        super.onCreate();
        running = this;
        NotificationChannel channel = new NotificationChannel(CHANNEL, bangla ? "তিলাওয়াত" : "Recitation", NotificationManager.IMPORTANCE_LOW);
        channel.setShowBadge(false);
        channel.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        getSystemService(NotificationManager.class).createNotificationChannel(channel);

        session = new MediaSession(this, "Noor");
        session.setCallback(new MediaSession.Callback() {
            @Override public void onPlay() { onCommand.accept("play"); }
            @Override public void onPause() { onCommand.accept("pause"); }
            @Override public void onSkipToNext() { onCommand.accept("next"); }
            @Override public void onSkipToPrevious() { onCommand.accept("previous"); }
            @Override public void onStop() { onCommand.accept("stop"); }
        });
        session.setActive(true);
        awake = getSystemService(PowerManager.class).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "noor:recitation");
        awake.setReferenceCounted(false);
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        String command = intent == null ? null : intent.getAction();
        if (command != null) onCommand.accept(command);
        draw();
        // Closed again before it had begun
        if (!wanted) end();
        return START_NOT_STICKY;
    }

    private void draw() {
        long can = PlaybackState.ACTION_PLAY | PlaybackState.ACTION_PAUSE | PlaybackState.ACTION_PLAY_PAUSE
            | PlaybackState.ACTION_SKIP_TO_NEXT | PlaybackState.ACTION_SKIP_TO_PREVIOUS | PlaybackState.ACTION_STOP;
        session.setPlaybackState(new PlaybackState.Builder()
            .setActions(can)
            .setState(playing ? PlaybackState.STATE_PLAYING : PlaybackState.STATE_PAUSED, PlaybackState.PLAYBACK_POSITION_UNKNOWN, playing ? 1 : 0)
            .build());
        session.setMetadata(new MediaMetadata.Builder()
            .putString(MediaMetadata.METADATA_KEY_TITLE, title)
            .putString(MediaMetadata.METADATA_KEY_ARTIST, reciter)
            .build());

        Intent open = new Intent(this, MainActivity.class)
            .setAction(Intent.ACTION_MAIN)
            .addCategory(Intent.CATEGORY_LAUNCHER)
            .setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        Notification shown = new Notification.Builder(this, CHANNEL)
            .setSmallIcon(R.drawable.ic_stat_noor)
            .setContentTitle(title)
            .setContentText(reciter)
            .setContentIntent(PendingIntent.getActivity(this, 2, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT))
            .setVisibility(Notification.VISIBILITY_PUBLIC)
            .setCategory(Notification.CATEGORY_TRANSPORT)
            .setShowWhen(false)
            .setOngoing(playing)
            .addAction(button("previous", android.R.drawable.ic_media_previous, bangla ? "আগের আয়াত" : "Previous ayah"))
            .addAction(playing
                ? button("pause", android.R.drawable.ic_media_pause, bangla ? "থামান" : "Pause")
                : button("play", android.R.drawable.ic_media_play, bangla ? "চালান" : "Play"))
            .addAction(button("next", android.R.drawable.ic_media_next, bangla ? "পরের আয়াত" : "Next ayah"))
            .setStyle(new Notification.MediaStyle().setMediaSession(session.getSessionToken()).setShowActionsInCompactView(0, 1, 2))
            .build();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) startForeground(NOTIFICATION_ID, shown, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
        else startForeground(NOTIFICATION_ID, shown);

        handler.removeCallbacks(giveUp);
        if (playing) awake.acquire(AWAKE_MS);
        else {
            awake.release();
            handler.postDelayed(giveUp, PAUSE_MS);
        }
    }

    private Notification.Action button(String command, int icon, String name) {
        PendingIntent tap = PendingIntent.getService(this, 0, new Intent(this, RecitationService.class).setAction(command), PendingIntent.FLAG_IMMUTABLE);
        return new Notification.Action.Builder(Icon.createWithResource(this, icon), name, tap).build();
    }

    private void end() {
        stopForeground(STOP_FOREGROUND_REMOVE);
        stopSelf();
    }

    /** Noor was closed, and the sound with it */
    @Override
    public void onTaskRemoved(Intent rootIntent) {
        end();
    }

    @Override
    public void onDestroy() {
        running = null;
        handler.removeCallbacks(giveUp);
        awake.release();
        session.release();
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}

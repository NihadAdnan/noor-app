package com.noor.companion;

import android.content.Context;
import android.media.AudioAttributes;
import android.media.AudioManager;
import android.media.SoundPool;
import android.os.Build;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.HashMap;
import java.util.Map;

/**
 * Sounds and vibration for taps in the web app (src/lib/feedback.ts):
 *   registerPlugin('NoorFeedback').play({ sound: 'ui_mark', haptic: 'click' })   // both optional
 * Sounds are files in res/raw. They stay quiet while the phone is on silent or vibrate, and they do
 * not interrupt music that is playing.
 */
@CapacitorPlugin(name = "NoorFeedback")
public class NoorFeedbackPlugin extends Plugin {
    private static final String[] NAMES = {
        "ui_bead", "ui_mark", "ui_unmark", "ui_goal", "ui_complete", "ui_error",
        "alert_prayer", "alert_forbidden", "alert_tahajjud"
    };

    private final Map<String, Integer> sounds = new HashMap<>();
    private SoundPool pool;

    @Override
    public void load() {
        pool = new SoundPool.Builder()
            .setMaxStreams(4)
            .setAudioAttributes(new AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_MEDIA)
                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                .build())
            .build();
        // Loaded now, so that the first tap is heard without a delay
        String home = getContext().getPackageName();
        for (String name : NAMES) {
            int res = getContext().getResources().getIdentifier(name, "raw", home);
            if (res != 0) sounds.put(name, pool.load(getContext(), res, 1));
        }
    }

    @Override
    protected void handleOnDestroy() {
        if (pool != null) pool.release();
        pool = null;
    }

    @PluginMethod
    public void play(PluginCall call) {
        try {
            String sound = call.getString("sound");
            Integer id = sounds.get(sound);
            if (id != null && pool != null && !isSilent()) pool.play(id, 1, 1, 1, 0, 1);
            String haptic = call.getString("haptic");
            if (haptic != null) vibrate(haptic);
        } catch (Exception ignored) {
            // Only a nicety; never fail the call.
        }
        call.resolve();
    }

    /** The bars of the phone take the colours of the page */
    @PluginMethod
    public void setBars(PluginCall call) {
        boolean isLight = Boolean.TRUE.equals(call.getBoolean("light", false));
        getBridge().executeOnMainThread(() -> {
            if (getActivity() instanceof MainActivity) ((MainActivity) getActivity()).paintBars(isLight);
            call.resolve();
        });
    }

    private boolean isSilent() {
        AudioManager audio = getContext().getSystemService(AudioManager.class);
        return audio == null || audio.getRingerMode() != AudioManager.RINGER_MODE_NORMAL;
    }

    private void vibrate(String kind) {
        Vibrator vibrator = vibrator();
        if (vibrator == null || !vibrator.hasVibrator()) return;
        switch (kind) {
            case "done":
                vibrator.vibrate(VibrationEffect.createWaveform(new long[] { 0, 40, 60, 40 }, -1));
                break;
            case "complete":
                vibrator.vibrate(VibrationEffect.createWaveform(new long[] { 0, 40, 60, 40, 60, 80 }, -1));
                break;
            case "error":
                vibrator.vibrate(VibrationEffect.createWaveform(new long[] { 0, 70, 70, 70 }, -1));
                break;
            case "click":
                vibrator.vibrate(shortEffect(vibrator, 0.8f, 20, 140));
                break;
            default:
                vibrator.vibrate(shortEffect(vibrator, 0.45f, 14, 70));
        }
    }

    /** A crisp click where the phone can make one, else a very short vibration. */
    private static VibrationEffect shortEffect(Vibrator vibrator, float scale, int ms, int amplitude) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R
                && vibrator.areAllPrimitivesSupported(VibrationEffect.Composition.PRIMITIVE_CLICK)) {
            return VibrationEffect.startComposition()
                .addPrimitive(VibrationEffect.Composition.PRIMITIVE_CLICK, scale)
                .compose();
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            return VibrationEffect.createPredefined(scale > 0.5f ? VibrationEffect.EFFECT_CLICK : VibrationEffect.EFFECT_TICK);
        }
        return VibrationEffect.createOneShot(ms, vibrator.hasAmplitudeControl() ? amplitude : VibrationEffect.DEFAULT_AMPLITUDE);
    }

    private Vibrator vibrator() {
        Context context = getContext();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            VibratorManager manager = context.getSystemService(VibratorManager.class);
            return manager != null ? manager.getDefaultVibrator() : null;
        }
        return context.getSystemService(Vibrator.class);
    }
}

package com.noor.companion;

import android.content.Context;
import android.os.Build;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Qibla screen helpers for the web app:
 *   registerPlugin('NoorCompass').setActive({ active: true })  // run compass sensors only while open
 *   registerPlugin('NoorCompass').softTick()                   // gentle haptic when Qibla is found
 */
@CapacitorPlugin(name = "NoorCompass")
public class NoorCompassPlugin extends Plugin {
    @PluginMethod
    public void setActive(PluginCall call) {
        boolean active = Boolean.TRUE.equals(call.getBoolean("active", false));
        if (getActivity() instanceof MainActivity) {
            ((MainActivity) getActivity()).setCompassWanted(active);
        }
        JSObject ret = new JSObject();
        ret.put("active", active);
        call.resolve(ret);
    }

    /** A short, light "click" — much softer than a plain vibration. */
    @PluginMethod
    public void softTick(PluginCall call) {
        try {
            Vibrator vibrator = vibrator();
            if (vibrator != null && vibrator.hasVibrator()) {
                vibrator.vibrate(softEffect(vibrator));
            }
        } catch (Exception ignored) {
            // Haptics are a nicety; never fail the call.
        }
        call.resolve();
    }

    private Vibrator vibrator() {
        Context ctx = getContext();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            VibratorManager vm = (VibratorManager) ctx.getSystemService(Context.VIBRATOR_MANAGER_SERVICE);
            return vm != null ? vm.getDefaultVibrator() : null;
        }
        return (Vibrator) ctx.getSystemService(Context.VIBRATOR_SERVICE);
    }

    private static VibrationEffect softEffect(Vibrator vibrator) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R
                && vibrator.areAllPrimitivesSupported(VibrationEffect.Composition.PRIMITIVE_CLICK)) {
            return VibrationEffect.startComposition()
                .addPrimitive(VibrationEffect.Composition.PRIMITIVE_CLICK, 0.45f)
                .compose();
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            return VibrationEffect.createPredefined(VibrationEffect.EFFECT_TICK);
        }
        int amplitude = vibrator.hasAmplitudeControl() ? 70 : VibrationEffect.DEFAULT_AMPLITUDE;
        return VibrationEffect.createOneShot(14, amplitude);
    }
}

package com.noor.companion;

import android.content.Intent;
import android.provider.Settings;
import com.getcapacitor.JSArray;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.IOException;
import org.json.JSONException;

/**
 * Prayer alerts with a picture, for the web app (src/lib/prayerAlerts.ts):
 *   registerPlugin('NoorAlerts').replaceAll({ alerts, texts, sound, lang })   // every alert of the coming year
 *   registerPlugin('NoorAlerts').resume()                        // sets the next alarms again
 *   registerPlugin('NoorAlerts').show({ alert, sound, lang })          // one extra alert, for the Test button
 *   registerPlugin('NoorAlerts').openSettings()                  // the phone's notification settings for Noor
 * sound: "noor", "phone" or "vibrate"; lang: "en" or "bn" (see AlertChannels)
 */
@CapacitorPlugin(name = "NoorAlerts")
public class NoorAlertsPlugin extends Plugin {
    @PluginMethod
    public void replaceAll(PluginCall call) {
        try {
            AlertChannels.use(getContext(), call.getString("sound", "noor"), "bn".equals(call.getString("lang")));
            AlertScheduler.replaceAll(getContext(), call.getArray("alerts", new JSArray()), call.getArray("texts", new JSArray()));
            call.resolve();
        } catch (JSONException | IOException e) {
            call.reject("Could not schedule the alerts", e);
        }
    }

    @PluginMethod
    public void resume(PluginCall call) {
        try {
            AlertScheduler.resume(getContext());
            call.resolve();
        } catch (JSONException | IOException e) {
            call.reject("Could not schedule the alerts", e);
        }
    }

    @PluginMethod
    public void openSettings(PluginCall call) {
        getActivity().startActivity(
            new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                .putExtra(Settings.EXTRA_APP_PACKAGE, getContext().getPackageName())
        );
        call.resolve();
    }

    @PluginMethod
    public void show(PluginCall call) {
        try {
            AlertChannels.use(getContext(), call.getString("sound", "noor"), "bn".equals(call.getString("lang")));
            AlertScheduler.setAlarm(getContext(), call.getObject("alert"));
            call.resolve();
        } catch (JSONException | NullPointerException e) {
            call.reject("Could not schedule the alert", new Exception(e));
        }
    }
}

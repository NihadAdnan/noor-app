package com.noor.companion;

import com.getcapacitor.JSArray;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import org.json.JSONException;

/**
 * Prayer alerts with a picture, for the web app (src/lib/prayerAlerts.ts):
 *   registerPlugin('NoorAlerts').replaceAll({ alerts })   // every alert for the coming days
 *   registerPlugin('NoorAlerts').show({ alert })          // one extra alert, for the Test button
 */
@CapacitorPlugin(name = "NoorAlerts")
public class NoorAlertsPlugin extends Plugin {
    @PluginMethod
    public void replaceAll(PluginCall call) {
        try {
            AlertScheduler.replaceAll(getContext(), call.getArray("alerts", new JSArray()));
            call.resolve();
        } catch (JSONException e) {
            call.reject("Could not schedule the alerts", e);
        }
    }

    @PluginMethod
    public void show(PluginCall call) {
        try {
            AlertScheduler.setAlarm(getContext(), call.getObject("alert"));
            call.resolve();
        } catch (JSONException | NullPointerException e) {
            call.reject("Could not schedule the alert", new Exception(e));
        }
    }
}

package com.noor.companion;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import org.json.JSONException;

/**
 * Home screen widgets, for the web app (src/lib/widgets.ts):
 *   registerPlugin('NoorWidgets').setSchedule({ schedule })  // what the prayer widgets show, and when
 *   registerPlugin('NoorWidgets').setTasbih({ tasbih })      // the app's current count
 *   registerPlugin('NoorWidgets').takeTaps()                 // { taps } counted on the widget
 */
@CapacitorPlugin(name = "NoorWidgets")
public class NoorWidgetsPlugin extends Plugin {
    @PluginMethod
    public void setSchedule(PluginCall call) {
        JSObject schedule = call.getObject("schedule");
        if (schedule == null) {
            call.reject("No schedule");
            return;
        }
        PrayerWidgets.setSchedule(getContext(), schedule);
        call.resolve();
    }

    @PluginMethod
    public void setTasbih(PluginCall call) {
        JSObject tasbih = call.getObject("tasbih");
        if (tasbih == null) {
            call.reject("No tasbih");
            return;
        }
        TasbihStore.setCounter(getContext(), tasbih);
        TasbihWidget.refresh(getContext());
        call.resolve();
    }

    @PluginMethod
    public void takeTaps(PluginCall call) {
        try {
            JSObject result = new JSObject();
            result.put("taps", TasbihStore.takeTaps(getContext()));
            call.resolve(result);
        } catch (JSONException e) {
            call.reject("Could not read the taps", e);
        }
    }
}

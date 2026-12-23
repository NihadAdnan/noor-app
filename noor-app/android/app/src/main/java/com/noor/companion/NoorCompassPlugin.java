package com.noor.companion;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Lets the web app turn the hardware compass on only while the Qibla screen is open:
 *   registerPlugin('NoorCompass').setActive({ active: true })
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
}

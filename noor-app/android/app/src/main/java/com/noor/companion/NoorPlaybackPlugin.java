package com.noor.companion;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * The recitation on the lock screen, for the web app (src/lib/playback.ts):
 *   registerPlugin('NoorPlayback').show({ title, reciter, playing, lang })
 *   registerPlugin('NoorPlayback').hide()
 * Its buttons come back as the event "command": { command: "play" | "pause" | "next" | "previous" | "stop" }
 */
@CapacitorPlugin(name = "NoorPlayback")
public class NoorPlaybackPlugin extends Plugin {
    @Override
    public void load() {
        RecitationService.onCommand = command -> {
            JSObject data = new JSObject();
            data.put("command", command);
            notifyListeners("command", data);
        };
    }

    @PluginMethod
    public void show(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            try {
                RecitationService.show(
                    getContext(), call.getString("title", "Noor"), call.getString("reciter", ""),
                    Boolean.TRUE.equals(call.getBoolean("playing", false)), "bn".equals(call.getString("lang")));
                call.resolve();
            } catch (IllegalStateException e) {
                // Android does not let it begin while Noor is in the background. The sound goes on for as long as the phone lets it
                call.reject("Not allowed now", e);
            }
        });
    }

    @PluginMethod
    public void hide(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            RecitationService.hide();
            call.resolve();
        });
    }

    @Override
    protected void handleOnDestroy() {
        RecitationService.onCommand = command -> {};
        RecitationService.hide();
    }
}

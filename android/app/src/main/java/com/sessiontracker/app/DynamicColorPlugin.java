/*
 * Il plugin Capacitor "DynamicColor": dà all'app web il colore di base dello sfondo del telefono (il colore dinamico,
 * o Material You, di Android 12 e successivi). Da quel colore src/core/theme.ts ricava tutto lo schema di Material 3;
 * lo chiama src/platform/dynamicColor.ts all'avvio. Si registra in MainActivity.
 */
package com.sessiontracker.app;

import android.os.Build;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import org.json.JSONObject;

@CapacitorPlugin(name = "DynamicColor")
public class DynamicColorPlugin extends Plugin {

    /** Risponde { seed: "#RRGGBB" } con il colore d'accento del sistema, o { seed: null } prima di Android 12. */
    @PluginMethod
    public void getSeed(PluginCall call) {
        JSObject result = new JSObject();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            // system_accent1_500: il tono medio della tavolozza d'accento che Android ricava dallo sfondo.
            int color = getContext().getColor(android.R.color.system_accent1_500);
            result.put("seed", String.format("#%06X", 0xFFFFFF & color));
        } else {
            result.put("seed", JSONObject.NULL);
        }
        call.resolve(result);
    }
}

/*
 * Il plugin Capacitor "AppIcon": il colore dello sfondo dell'icona dell'app, scelto nelle Impostazioni.
 * Un'icona è fissata nell'APK, quindi AndroidManifest.xml ha una voce del launcher (activity-alias) per ogni colore, tutte verso
 * MainActivity: qui se ne accende una e si spengono le altre. Lo stato lo conserva Android, anche dopo un aggiornamento dell'app.
 * Lo chiama src/platform/appIcon.ts; si registra in MainActivity.
 */
package com.sessiontracker.app;

import android.content.ComponentName;
import android.content.pm.PackageManager;
import android.os.Build;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

@CapacitorPlugin(name = "AppIcon")
public class AppIconPlugin extends Plugin {

    /** I colori, con gli stessi nomi di APP_ICON_COLORS in src/platform/appIcon.ts: l'alias di "menta" è ".Icon_menta". */
    private static final List<String> COLORS = Arrays.asList("lilla", "rosa", "pesca", "giallo", "menta", "cielo");
    /** L'unico acceso nel manifest: è quello di chi non ha mai scelto. */
    private static final String DEFAULT_COLOR = "menta";

    private ComponentName alias(String color) {
        return new ComponentName(getContext().getPackageName(), MainActivity.class.getPackage().getName() + ".Icon_" + color);
    }

    private boolean isOn(String color) {
        int state = getContext().getPackageManager().getComponentEnabledSetting(alias(color));
        if (state == PackageManager.COMPONENT_ENABLED_STATE_DEFAULT) return color.equals(DEFAULT_COLOR);
        return state == PackageManager.COMPONENT_ENABLED_STATE_ENABLED;
    }

    private String current() {
        for (String color : COLORS) if (isOn(color)) return color;
        return DEFAULT_COLOR;
    }

    /** Risponde { color }: il colore dell'icona di adesso. */
    @PluginMethod
    public void get(PluginCall call) {
        JSObject result = new JSObject();
        result.put("color", current());
        call.resolve(result);
    }

    /** Accende l'icona di { color } e spegne le altre. Il processo resta vivo (DONT_KILL_APP), quindi un audio in
     *  ascolto continua; ma Android toglie la schermata aperta con l'icona spenta e torna alla Home (Pixel 8a, Android 17). */
    @PluginMethod
    public void set(PluginCall call) {
        String color = call.getString("color");
        if (color == null || !COLORS.contains(color)) {
            call.reject("Colore sconosciuto");
            return;
        }
        PackageManager pm = getContext().getPackageManager();
        // Prima la nuova, poi le altre: l'app non resta mai senza icona, nemmeno se qualcosa si interrompe a metà.
        List<String> order = new ArrayList<>(COLORS);
        order.remove(color);
        order.add(0, color);
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                // Tutte insieme: il launcher vede un cambio solo.
                List<PackageManager.ComponentEnabledSetting> settings = new ArrayList<>();
                for (String c : order) settings.add(new PackageManager.ComponentEnabledSetting(alias(c), state(c, color), PackageManager.DONT_KILL_APP));
                pm.setComponentEnabledSettings(settings);
            } else {
                for (String c : order) pm.setComponentEnabledSetting(alias(c), state(c, color), PackageManager.DONT_KILL_APP);
            }
            call.resolve();
        } catch (RuntimeException e) {
            call.reject("Icona non cambiata", e);
        }
    }

    private static int state(String color, String chosen) {
        return color.equals(chosen) ? PackageManager.COMPONENT_ENABLED_STATE_ENABLED : PackageManager.COMPONENT_ENABLED_STATE_DISABLED;
    }
}

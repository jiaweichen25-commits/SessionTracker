/*
 * Il plugin Capacitor "ImportantChannel", per gli avvisi delle task importanti (spec 1.1 §7.5): crea il canale di notifica
 * «Importante», dice se i suoi avvisi possono suonare con «Non disturbare» e apre le impostazioni di Android che servono.
 * Gli avvisi li programma il plugin ufficiale @capacitor/local-notifications, sul canale con id "important".
 * Lo chiama src/platform/reminders.ts; si registra in MainActivity.
 *
 * «Non disturbare»: un'app non può scavalcarlo da sola. setBypassDnd(true) sul canale vale solo se l'app ha l'accesso a
 * «Non disturbare» (ACCESS_NOTIFICATION_POLICY, concesso dall'utente nelle Impostazioni di Android) quando il canale si crea,
 * oppure quando si ricrea e l'utente non ne ha ancora cambiato le opzioni. Per questo openDndSettings apre la pagina di quell'accesso
 * (ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS, che c'è da Android 6 ad Android 17), e il canale si ricrea ogni volta che l'app
 * torna in primo piano. Se la pagina non esiste sul telefono, si aprono le impostazioni del canale, dove alcune versioni hanno
 * l'opzione «Ignora Non disturbare». Da verificare sul Pixel 8a (Task 9 del piano).
 */
package com.sessiontracker.app;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.provider.Settings;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "ImportantChannel")
public class ImportantChannelPlugin extends Plugin {

    /** L'id del canale: lo stesso di IMPORTANT_CHANNEL in src/platform/reminders.ts. */
    static final String CHANNEL_ID = "important";

    private NotificationManager manager() {
        return (NotificationManager) getContext().getSystemService(Context.NOTIFICATION_SERVICE);
    }

    /** Crea il canale, o lo aggiorna: ad alta priorità (compare in alto sullo schermo), con il permesso di scavalcare «Non disturbare» se Android lo concede. */
    private void createImportantChannel() {
        NotificationChannel channel = new NotificationChannel(CHANNEL_ID, "Importante", NotificationManager.IMPORTANCE_HIGH);
        channel.setDescription("Avvisi il giorno prima della scadenza delle task importanti");
        channel.setBypassDnd(true);
        channel.enableVibration(true);
        manager().createNotificationChannel(channel);
    }

    /** Al ritorno in primo piano (anche dalle Impostazioni di Android) il canale si ricrea: se l'accesso a «Non disturbare» è arrivato ora, il canale lo prende. */
    @Override
    protected void handleOnResume() {
        super.handleOnResume();
        try {
            createImportantChannel();
        } catch (RuntimeException e) {
            // Un errore qui non deve fermare l'app: il prossimo createChannel riprova.
        }
    }

    @PluginMethod
    public void createChannel(PluginCall call) {
        try {
            createImportantChannel();
            call.resolve();
        } catch (RuntimeException e) {
            call.reject("Canale non creato", e);
        }
    }

    /** Risponde { allowed: true } se gli avvisi del canale possono suonare con «Non disturbare» attivo. */
    @PluginMethod
    public void isDndAllowed(PluginCall call) {
        NotificationManager nm = manager();
        NotificationChannel channel = nm.getNotificationChannel(CHANNEL_ID);
        boolean allowed = nm.isNotificationPolicyAccessGranted() || (channel != null && channel.canBypassDnd());
        JSObject result = new JSObject();
        result.put("allowed", allowed);
        call.resolve(result);
    }

    /** Apre la pagina dell'accesso a «Non disturbare»; se il telefono non ce l'ha, le impostazioni del canale «Importante». */
    @PluginMethod
    public void openDndSettings(PluginCall call) {
        Intent access = new Intent(Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS);
        Intent channel = new Intent(Settings.ACTION_CHANNEL_NOTIFICATION_SETTINGS)
            .putExtra(Settings.EXTRA_APP_PACKAGE, getContext().getPackageName())
            .putExtra(Settings.EXTRA_CHANNEL_ID, CHANNEL_ID);
        open(call, access, channel);
    }

    /** Apre le impostazioni delle notifiche dell'app (per riaccenderle se l'utente le ha negate). */
    @PluginMethod
    public void openNotificationSettings(PluginCall call) {
        Intent app = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
            .putExtra(Settings.EXTRA_APP_PACKAGE, getContext().getPackageName());
        open(call, app, null);
    }

    /** Apre la prima pagina che il telefono sa aprire; se nessuna, rifiuta la chiamata (l'app scrive l'errore nella console). */
    private void open(PluginCall call, Intent first, Intent fallback) {
        try {
            getActivity().startActivity(first);
            call.resolve();
        } catch (ActivityNotFoundException e) {
            if (fallback == null) {
                call.reject("Impostazioni non disponibili", e);
                return;
            }
            try {
                getActivity().startActivity(fallback);
                call.resolve();
            } catch (ActivityNotFoundException e2) {
                call.reject("Impostazioni non disponibili", e2);
            }
        }
    }
}

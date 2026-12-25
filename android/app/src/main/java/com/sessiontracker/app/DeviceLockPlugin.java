/*
 * Il plugin Capacitor "DeviceLock", per i contenuti riservati (note, PDF, immagini, audio): dice se il telefono ha un blocco schermo, chiede impronta
 * o PIN con la richiesta di sistema di Android (BiometricPrompt di AndroidX) e protegge lo schermo (FLAG_SECURE: niente
 * screenshot, anteprima coperta tra le app recenti). Lo chiama src/platform/deviceLock.ts; si registra in MainActivity.
 */
package com.sessiontracker.app;

import android.app.KeyguardManager;
import android.content.Context;
import android.view.WindowManager;
import androidx.annotation.NonNull;
import androidx.biometric.BiometricManager;
import androidx.biometric.BiometricPrompt;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "DeviceLock")
public class DeviceLockPlugin extends Plugin {

    /**
     * Impronta o volto (BIOMETRIC_WEAK), oppure PIN, sequenza o password (DEVICE_CREDENTIAL): il PIN vale sempre.
     * È la combinazione che AndroidX ammette su tutte le versioni di Android supportate dall'app (8.0 e successive);
     * sotto Android 9 la libreria usa la schermata di conferma del blocco schermo al posto della richiesta biometrica.
     */
    private static final int AUTHENTICATORS =
        BiometricManager.Authenticators.BIOMETRIC_WEAK | BiometricManager.Authenticators.DEVICE_CREDENTIAL;

    /** Risponde { available: true } se il telefono ha un blocco schermo (PIN, sequenza o password; l'impronta li richiede). */
    @PluginMethod
    public void isAvailable(PluginCall call) {
        KeyguardManager keyguard = (KeyguardManager) getContext().getSystemService(Context.KEYGUARD_SERVICE);
        JSObject result = new JSObject();
        result.put("available", keyguard != null && keyguard.isDeviceSecure());
        call.resolve(result);
    }

    /** Mostra la richiesta di sistema con `reason` come titolo; risponde { ok: true } se riconosciuto, { ok: false } se annullato o fallito. */
    @PluginMethod
    public void authenticate(PluginCall call) {
        String reason = call.getString("reason", "SessionTracker");
        getActivity().runOnUiThread(() -> {
            // Con l'app già in secondo piano BiometricPrompt non mostra niente e non risponde mai: l'app resterebbe ad aspettare.
            if (getActivity().getSupportFragmentManager().isStateSaved()) {
                resolveOk(call, false);
                return;
            }
            BiometricPrompt.AuthenticationCallback callback = new BiometricPrompt.AuthenticationCallback() {
                @Override
                public void onAuthenticationSucceeded(@NonNull BiometricPrompt.AuthenticationResult result) {
                    resolveOk(call, true);
                }

                @Override
                public void onAuthenticationError(int errorCode, @NonNull CharSequence errString) {
                    // Annullato, troppi tentativi o nessun blocco: il contenuto resta chiuso.
                    resolveOk(call, false);
                }
                // onAuthenticationFailed (un dito non riconosciuto) non chiude la richiesta: l'utente può riprovare.
            };
            BiometricPrompt prompt = new BiometricPrompt(getActivity(), ContextCompat.getMainExecutor(getContext()), callback);
            // Con DEVICE_CREDENTIAL non si mette il pulsante negativo: il sistema offre già "Usa PIN".
            BiometricPrompt.PromptInfo info = new BiometricPrompt.PromptInfo.Builder()
                .setTitle(reason)
                .setAllowedAuthenticators(AUTHENTICATORS)
                .build();
            prompt.authenticate(info);
        });
    }

    /** Attiva ({ on: true }) o toglie FLAG_SECURE sulla finestra dell'app. */
    @PluginMethod
    public void setSecure(PluginCall call) {
        boolean on = Boolean.TRUE.equals(call.getBoolean("on", false));
        getActivity().runOnUiThread(() -> {
            if (on) getActivity().getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
            else getActivity().getWindow().clearFlags(WindowManager.LayoutParams.FLAG_SECURE);
            call.resolve();
        });
    }

    private static void resolveOk(PluginCall call, boolean ok) {
        JSObject result = new JSObject();
        result.put("ok", ok);
        call.resolve(result);
    }
}

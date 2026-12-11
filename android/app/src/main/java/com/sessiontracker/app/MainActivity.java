/*
 * L'unica schermata Android dell'app: la WebView di Capacitor che carica il sito in dist/.
 * Registra il plugin DynamicColor (il colore dello sfondo del telefono) e fa disegnare l'app fino ai bordi dello schermo;
 * lo spazio delle barre di sistema lo lasciano gli stili (--status-h e --nav-h in src/styles/tokens.css).
 */
package com.sessiontracker.app;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // I plugin scritti nell'app vanno registrati prima che parta Capacitor (super.onCreate).
        registerPlugin(DynamicColorPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
    }
}

/*
 * Gli indirizzi dei video dentro la WebView (spec Video §9): /_video_/file/<nome> è un video importato, nella cartella privata;
 * /_video_/picked/<token> un originale appena scelto, finché VideoPlugin non lo libera. Tutto il resto lo serve Capacitor, come prima.
 * Serve perché il lettore di file di Capacitor non apre quelli oltre 2 GB, e un'ora di ripresa li supera.
 * Lo installa VideoPlugin; gli indirizzi li scrive src/platform/videos.ts.
 */
package com.sessiontracker.app;

import android.content.res.AssetFileDescriptor;
import android.net.Uri;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import com.getcapacitor.Bridge;
import com.getcapacitor.BridgeWebViewClient;
import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FilterInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;
import java.util.Map;

final class VideoFiles extends BridgeWebViewClient {

    private static final String ROOT = "/_video_/";
    private static final String FILE = ROOT + "file/";
    private static final String PICKED = ROOT + "picked/";
    /** Vale per tutti, anche MKV e WebM: il formato vero la WebView lo capisce dai primi byte (provato). */
    private static final String MIME = "video/mp4";

    private final Bridge bridge;
    private final File dir;
    /** Gli originali scelti, per token: la tiene aggiornata VideoPlugin, e qui la leggono i thread della WebView. */
    private final Map<String, Uri> picked;

    VideoFiles(Bridge bridge, File dir, Map<String, Uri> picked) {
        super(bridge);
        this.bridge = bridge;
        this.dir = dir;
        this.picked = picked;
    }

    @Override
    public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
        String path = request.getUrl().getPath();
        if (path == null || !path.startsWith(ROOT)) return super.shouldInterceptRequest(view, request);
        try {
            String range = null;
            for (Map.Entry<String, String> header : request.getRequestHeaders().entrySet()) {
                if (header.getKey().equalsIgnoreCase("Range")) range = header.getValue();
            }
            return open(path, range);
        } catch (IOException | RuntimeException e) {
            // Un originale può sparire, o il suo permesso scadere: per la pagina è un file che non c'è.
            return empty(404, "Not Found", null);
        }
    }

    private WebResourceResponse open(String path, String range) throws IOException {
        if (path.startsWith(FILE)) {
            String name = path.substring(FILE.length());
            File file = new File(dir, name);
            // Solo un file di quella cartella, mai uno raggiunto con una barra o con i due punti.
            if (name.contains("/") || !file.isFile()) return empty(404, "Not Found", null);
            return slice(new FileInputStream(file), file.length(), range);
        }
        Uri uri = path.startsWith(PICKED) ? picked.get(path.substring(PICKED.length())) : null;
        AssetFileDescriptor original = uri == null ? null : bridge.getContext().getContentResolver().openAssetFileDescriptor(uri, "r");
        if (original == null) return empty(404, "Not Found", null);
        return slice(original.createInputStream(), original.getLength(), range);
    }

    /** La risposta con la fetta chiesta: `bytes=a-b`, `bytes=a-` o niente, che è quello che chiede un <video>. Senza la dimensione si dà tutto. */
    private static WebResourceResponse slice(FileInputStream in, long size, String range) throws IOException {
        Map<String, String> headers = new HashMap<>();
        if (size < 0) return new WebResourceResponse(MIME, null, 200, "OK", headers, in);
        headers.put("Accept-Ranges", "bytes");
        long from = 0;
        long to = size - 1;
        if (range != null) {
            try {
                String[] ends = range.replace("bytes=", "").split("-", 2);
                from = Long.parseLong(ends[0].trim());
                if (!ends[1].trim().isEmpty()) to = Math.min(to, Long.parseLong(ends[1].trim()));
            } catch (RuntimeException e) {
                from = size;
            }
            if (from > to) {
                in.close();
                return empty(416, "Range Not Satisfiable", "bytes */" + size);
            }
            headers.put("Content-Range", "bytes " + from + "-" + to + "/" + size);
        }
        headers.put("Content-Length", String.valueOf(to - from + 1));
        // L'inizio della fetta lo salta la WebView, chiamando skip().
        return new WebResourceResponse(MIME, null, range == null ? 200 : 206, range == null ? "OK" : "Partial Content", headers, new BigStream(in, to + 1));
    }

    private static WebResourceResponse empty(int status, String reason, String contentRange) {
        Map<String, String> headers = new HashMap<>();
        if (contentRange != null) headers.put("Content-Range", contentRange);
        return new WebResourceResponse("text/plain", null, status, reason, headers, new ByteArrayInputStream(new byte[0]));
    }

    /**
     * Un file letto come lo legge la WebView, che conta i byte con numeri fino a 2 GB. Due accorgimenti, trovati provando con un file da 2,6 GB:
     * finché non ha saltato, available() dice 0, altrimenti la WebView crede che il file finisca lì e rifiuta le fette più avanti;
     * e un salto è di 1 GB al massimo, perché di uno più lungo legge un risultato negativo. I salti che mancano li richiede lei.
     * Si ferma a `end`, la fine della fetta: la WebView leggerebbe fino in fondo al file.
     */
    private static final class BigStream extends FilterInputStream {

        private static final long SKIP_MAX = 1L << 30;
        private final long end;
        private long position = 0;
        private boolean skipped = false;

        BigStream(InputStream in, long end) {
            super(in);
            this.end = end;
        }

        private int left() {
            return (int) Math.min(Integer.MAX_VALUE, end - position);
        }

        @Override
        public int available() {
            return skipped ? left() : 0;
        }

        @Override
        public long skip(long n) throws IOException {
            long done = super.skip(Math.min(n, SKIP_MAX));
            position += done;
            skipped = true;
            return done;
        }

        @Override
        public int read() throws IOException {
            int one = left() == 0 ? -1 : super.read();
            if (one >= 0) position++;
            return one;
        }

        @Override
        public int read(byte[] buffer, int offset, int length) throws IOException {
            if (length > 0 && left() == 0) return -1;
            int done = super.read(buffer, offset, Math.min(length, left()));
            if (done > 0) position += done;
            return done;
        }
    }
}

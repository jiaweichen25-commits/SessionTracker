/*
 * Il plugin Capacitor "Video" (spec Video §9): sceglie i video, li copia nella cartella privata, gira lo schermo e avvisa delle cuffie.
 * La copia sta qui e non nella pagina perché un video pesa anche qualche GB: va su un thread suo, dice a che punto è (evento "progress"), si può
 * annullare, e lascia sempre 200 MB liberi. Se non finisce, il pezzo copiato si cancella subito.
 * Lo chiamano src/platform/videos.ts e orientation.ts; si registra in MainActivity. Gli indirizzi dei video li serve VideoFiles.
 */
package com.sessiontracker.app;

import android.app.Activity;
import android.content.BroadcastReceiver;
import android.content.ClipData;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.ActivityInfo;
import android.content.res.AssetFileDescriptor;
import android.database.Cursor;
import android.media.AudioManager;
import android.net.Uri;
import android.os.CancellationSignal;
import android.os.SystemClock;
import android.provider.OpenableColumns;
import android.system.ErrnoException;
import android.system.OsConstants;
import androidx.activity.result.ActivityResult;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileNotFoundException;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

@CapacitorPlugin(name = "Video")
public class VideoPlugin extends Plugin {

    /** Lo spazio che resta sempre libero, lo stesso di FREE_BYTES in src/core/video.ts. */
    private static final long FREE_BYTES = 200_000_000;
    private static final int CHUNK = 1 << 20;
    private static final long PROGRESS_MS = 200;

    /** Gli originali scelti e non ancora liberati, per token. */
    private final Map<String, Uri> picked = new ConcurrentHashMap<>();
    /** La copia in corso, per annullarla; null se non ce n'è. */
    private volatile CancellationSignal copying;
    private volatile boolean destroyed = false;

    private final Runnable headphoneButton = () -> notifyListeners("headphoneButton", new JSObject());
    /** Android avvisa così quando il suono sta per passare all'altoparlante: cuffie staccate, o Bluetooth perso. */
    private final BroadcastReceiver headphonesOut = new BroadcastReceiver() {
        @Override
        public void onReceive(Context context, Intent intent) {
            notifyListeners("headphonesOut", new JSObject());
        }
    };
    private boolean watching = false;
    /** Vero mentre l'app non è in vista: allora il tasto delle cuffie torna all'audio. */
    private boolean paused = false;

    @Override
    public void load() {
        getBridge().setWebViewClient(new VideoFiles(getBridge(), dir(), picked));
    }

    /** La cartella dei file importati: la stessa di DOCUMENTS_DIR in src/platform/documentFiles.ts. */
    private File dir() {
        return new File(getContext().getFilesDir(), "documents");
    }

    @Override
    protected void handleOnPause() {
        super.handleOnPause();
        paused = true;
        aimButton();
    }

    @Override
    protected void handleOnResume() {
        super.handleOnResume();
        paused = false;
        aimButton();
    }

    @Override
    protected void handleOnDestroy() {
        destroyed = true;
        // L'audio può tenere vivo il processo: senza questo la copia andrebbe avanti per un'app che non c'è più.
        CancellationSignal current = copying;
        if (current != null) current.cancel();
        watch(false);
        super.handleOnDestroy();
    }

    @PluginMethod
    public void pick(PluginCall call) {
        Intent intent = new Intent(Intent.ACTION_GET_CONTENT)
            .addCategory(Intent.CATEGORY_OPENABLE)
            .setType("video/*")
            .putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
        startActivityForResult(call, intent, "onPicked");
    }

    @ActivityCallback
    private void onPicked(PluginCall call, ActivityResult result) {
        if (call == null) return;
        List<Uri> uris = new ArrayList<>();
        Intent data = result.getResultCode() == Activity.RESULT_OK ? result.getData() : null;
        ClipData several = data == null ? null : data.getClipData();
        if (several != null) for (int i = 0; i < several.getItemCount(); i++) uris.add(several.getItemAt(i).getUri());
        else if (data != null && data.getData() != null) uris.add(data.getData());
        // Nomi e dimensioni li dice un'altra app: non sul thread principale.
        execute(() -> {
            JSArray files = new JSArray();
            for (Uri uri : uris) files.put(describe(uri));
            call.resolve(new JSObject().put("files", files));
        });
    }

    /** Il nome e la dimensione di un originale, che da qui in poi ha un token. */
    private JSObject describe(Uri uri) {
        String token = UUID.randomUUID().toString();
        picked.put(token, uri);
        JSObject file = new JSObject().put("token", token).put("name", "");
        try (Cursor row = getContext().getContentResolver().query(uri, new String[] { OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE }, null, null, null)) {
            if (row != null && row.moveToFirst()) {
                if (!row.isNull(0)) file.put("name", row.getString(0));
                if (!row.isNull(1)) file.put("size", row.getLong(1));
            }
        } catch (RuntimeException e) {
            // Senza nome e dimensione si importa lo stesso.
        }
        return file;
    }

    /** Dice se un originale è un file del telefono. Se non lo è arriva da un'altra app un pezzo alla volta, e <video> non sa spostarcisi. */
    @PluginMethod
    public void isLocal(PluginCall call) {
        Uri uri = picked.get(call.getString("token", ""));
        execute(() -> {
            boolean local = false;
            try (AssetFileDescriptor original = uri == null ? null : getContext().getContentResolver().openAssetFileDescriptor(uri, "r")) {
                local = original != null && original.getLength() >= 0;
            } catch (IOException | RuntimeException e) {
                // Non si apre: lo dirà la copia, con il messaggio giusto.
            }
            call.resolve(new JSObject().put("local", local));
        });
    }

    @PluginMethod
    public void releasePicked(PluginCall call) {
        picked.remove(call.getString("token", ""));
        call.resolve();
    }

    @PluginMethod
    public void freeSpace(PluginCall call) {
        call.resolve(new JSObject().put("bytes", getContext().getFilesDir().getUsableSpace()));
    }

    @PluginMethod
    public void copy(PluginCall call) {
        Uri uri = picked.get(call.getString("token", ""));
        String fileName = call.getString("fileName", "");
        if (uri == null || fileName.isEmpty() || fileName.contains("/")) {
            call.reject("Video sconosciuto");
            return;
        }
        // Quella detta dal selettore: serve quando l'originale non sa dire la sua. Dal JSON un numero piccolo non arriva come long.
        long toldSize = call.getData().optLong("size", -1);
        // Si segna prima di partire: un cancelCopy arrivato subito dopo trova già la sua copia.
        CancellationSignal signal = new CancellationSignal();
        copying = signal;
        new Thread(() -> copy(call, uri, fileName, toldSize, signal), "video-copy").start();
    }

    private void copy(PluginCall call, Uri uri, String fileName, long toldSize, CancellationSignal signal) {
        File dir = dir();
        File target = new File(dir, fileName);
        String failure = null;
        Exception error = null;
        long done = 0;
        dir.mkdirs();
        try (
            AssetFileDescriptor original = getContext().getContentResolver().openAssetFileDescriptor(uri, "r", signal);
            InputStream in = open(original);
            FileOutputStream out = new FileOutputStream(target)
        ) {
            long length = original.getLength();
            long size = length >= 0 ? length : toldSize;
            long told = 0;
            byte[] chunk = new byte[CHUNK];
            for (int read; failure == null && (read = in.read(chunk)) >= 0; ) {
                if (signal.isCanceled()) failure = "CANCELLED";
                else if (dir.getUsableSpace() < FREE_BYTES) failure = "NO_SPACE";
                else {
                    out.write(chunk, 0, read);
                    done += read;
                    long now = SystemClock.elapsedRealtime();
                    if (size > 0 && now - told >= PROGRESS_MS) {
                        told = now;
                        notifyListeners("progress", new JSObject().put("fileName", fileName).put("fraction", Math.min(1.0, (double) done / size)));
                    }
                }
            }
            // Un originale tagliato, per esempio perché è caduta la rete, finisce come uno intero: senza questo l'utente cancellerebbe quello buono.
            if (failure == null) {
                if (length < 0) original.getParcelFileDescriptor().checkError();
                else if (done != length) throw new IOException("Copiati " + done + " byte su " + length);
            }
            // Sul disco davvero prima di dire che è fatto: l'utente può cancellare l'originale un attimo dopo.
            if (failure == null) out.getFD().sync();
        } catch (Exception e) {
            error = e;
            failure = isFull(e) ? "NO_SPACE" : "FAILED";
        }
        if (signal.isCanceled()) failure = "CANCELLED";
        if (failure != null) target.delete();
        if (copying == signal) copying = null;
        if (destroyed) return;
        if (failure == null) call.resolve(new JSObject().put("size", done));
        else call.reject("Copia non riuscita", failure, error);
    }

    private static InputStream open(AssetFileDescriptor original) throws IOException {
        if (original == null) throw new FileNotFoundException("L'originale non si apre");
        return original.createInputStream();
    }

    private static boolean isFull(Exception e) {
        return e.getCause() instanceof ErrnoException && ((ErrnoException) e.getCause()).errno == OsConstants.ENOSPC;
    }

    @PluginMethod
    public void cancelCopy(PluginCall call) {
        CancellationSignal current = copying;
        if (current != null) current.cancel();
        call.resolve();
    }

    @PluginMethod
    public void orient(PluginCall call) {
        String to = call.getString("to", "free");
        int orientation = to.equals("landscape")
            ? ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
            : to.equals("portrait") ? ActivityInfo.SCREEN_ORIENTATION_PORTRAIT : ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED;
        getBridge().executeOnMainThread(() -> {
            getActivity().setRequestedOrientation(orientation);
            call.resolve();
        });
    }

    @PluginMethod
    public void watching(PluginCall call) {
        boolean on = Boolean.TRUE.equals(call.getBoolean("on", false));
        getBridge().executeOnMainThread(() -> {
            if (!destroyed) watch(on);
            call.resolve();
        });
    }

    /** Ascolta le cuffie mentre il lettore dei video è aperto. Solo dal thread principale. */
    private void watch(boolean on) {
        if (on == watching) return;
        watching = on;
        if (on) {
            ContextCompat.registerReceiver(getContext(), headphonesOut, new IntentFilter(AudioManager.ACTION_AUDIO_BECOMING_NOISY), ContextCompat.RECEIVER_NOT_EXPORTED);
        } else {
            getContext().unregisterReceiver(headphonesOut);
        }
        aimButton();
    }

    /** Il tasto delle cuffie va al video solo mentre lo si guarda, con l'app in vista. */
    private void aimButton() {
        if (watching && !paused) AudioService.videoButton = headphoneButton;
        else if (AudioService.videoButton == headphoneButton) AudioService.videoButton = null;
    }
}

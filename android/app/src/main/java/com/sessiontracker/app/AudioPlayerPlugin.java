/*
 * Il plugin Capacitor "AudioPlayer": il ponte tra l'app e AudioService, che suona gli audio (spec Audio §9). Riceve i comandi, manda a
 * ogni cambiamento l'evento "state", e legge i punti salvati anche quando il servizio non c'è. Con duration() dice quanto dura un file
 * appena importato, e rifiuta (codice REFUSED) quelli che il telefono non sa suonare.
 * Lo chiama src/platform/audioPlayer.ts; si registra in MainActivity.
 */
package com.sessiontracker.app;

import android.content.ComponentName;
import android.content.SharedPreferences;
import androidx.core.content.ContextCompat;
import androidx.media3.common.C;
import androidx.media3.common.MediaItem;
import androidx.media3.common.PlaybackException;
import androidx.media3.common.Player;
import androidx.media3.common.util.UnstableApi;
import androidx.media3.exoplayer.ExoPlayer;
import androidx.media3.session.MediaController;
import androidx.media3.session.SessionToken;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.common.util.concurrent.ListenableFuture;
import java.util.ArrayList;
import java.util.Iterator;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ExecutionException;
import java.util.function.Consumer;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

@UnstableApi
@CapacitorPlugin(name = "AudioPlayer")
public class AudioPlayerPlugin extends Plugin {

    /** Il collegamento che fa nascere il servizio e lo tiene vivo finché l'app è aperta; null finché non si ascolta niente. */
    private ListenableFuture<MediaController> controller;
    private final Consumer<JSObject> onState = state -> notifyListeners("state", state);

    @Override
    public void load() {
        AudioService.listener = onState;
    }

    @Override
    protected void handleOnDestroy() {
        if (AudioService.listener == onState) AudioService.listener = null;
        if (controller != null) MediaController.releaseFuture(controller);
        controller = null;
        super.handleOnDestroy();
    }

    /** Il lettore vive sul thread principale: i comandi si danno solo da lì. */
    private void onMain(PluginCall call, Runnable action) {
        getBridge().executeOnMainThread(() -> {
            try {
                action.run();
            } catch (RuntimeException e) {
                call.reject("Comando non riuscito", e);
            }
        });
    }

    /** Un comando per l'audio che suona; senza servizio non c'è niente da fare. */
    private void command(PluginCall call, Consumer<AudioService> action) {
        onMain(call, () -> {
            if (AudioService.current != null) action.accept(AudioService.current);
            call.resolve();
        });
    }

    /** Si collega al servizio, facendolo nascere se non c'è, e poi fa `action`. Lo si fa con l'app visibile: è così che Android lascia suonare in sottofondo. */
    private void withService(PluginCall call, Consumer<AudioService> action) {
        if (controller == null || lost(controller)) {
            SessionToken token = new SessionToken(getContext(), new ComponentName(getContext(), AudioService.class));
            controller = new MediaController.Builder(getContext(), token).buildAsync();
        }
        ListenableFuture<MediaController> connecting = controller;
        connecting.addListener(
            () -> {
                try {
                    connecting.get();
                    action.accept(AudioService.current);
                    call.resolve();
                } catch (ExecutionException | InterruptedException | RuntimeException e) {
                    if (controller == connecting) controller = null;
                    call.reject("Lettore non disponibile", new Exception(e));
                }
            },
            ContextCompat.getMainExecutor(getContext())
        );
    }

    /** Vero se il collegamento è fallito, o se intanto il servizio è stato chiuso. */
    private static boolean lost(ListenableFuture<MediaController> controller) {
        if (!controller.isDone()) return false;
        try {
            return !controller.get().isConnected();
        } catch (ExecutionException | InterruptedException | RuntimeException e) {
            return true;
        }
    }

    private static List<AudioService.Track> queue(PluginCall call) {
        List<AudioService.Track> tracks = new ArrayList<>();
        try {
            JSONArray queue = call.getData().getJSONArray("queue");
            for (int i = 0; i < queue.length(); i++) {
                JSONObject o = queue.getJSONObject(i);
                AudioService.Track t = new AudioService.Track();
                t.id = o.getString("id");
                t.fileName = o.getString("fileName");
                t.title = o.getString("title");
                t.reserved = o.getBoolean("reserved");
                t.speed = (float) o.getDouble("speed");
                t.positionMs = o.getLong("positionMs");
                t.durationMs = o.isNull("durationMs") ? C.TIME_UNSET : o.getLong("durationMs");
                tracks.add(t);
            }
        } catch (JSONException e) {
            throw new IllegalArgumentException(e);
        }
        return tracks;
    }

    @PluginMethod
    public void play(PluginCall call) {
        onMain(call, () -> {
            List<AudioService.Track> tracks = queue(call);
            withService(call, service -> service.play(tracks, call.getString("id")));
        });
    }

    @PluginMethod
    public void setQueue(PluginCall call) {
        command(call, service -> service.setQueue(queue(call)));
    }

    @PluginMethod
    public void pause(PluginCall call) {
        command(call, AudioService::pause);
    }

    @PluginMethod
    public void resume(PluginCall call) {
        command(call, AudioService::resume);
    }

    @PluginMethod
    public void seek(PluginCall call) {
        command(call, service -> service.seek(call.getData().optLong("positionMs")));
    }

    @PluginMethod
    public void skip(PluginCall call) {
        command(call, service -> service.skip(call.getData().optInt("step")));
    }

    @PluginMethod
    public void replaySlow(PluginCall call) {
        command(call, AudioService::replaySlow);
    }

    @PluginMethod
    public void setSpeed(PluginCall call) {
        command(call, service -> service.setSpeed((float) call.getData().optDouble("speed", 1)));
    }

    @PluginMethod
    public void close(PluginCall call) {
        command(call, service -> service.close(false));
    }

    @PluginMethod
    public void state(PluginCall call) {
        onMain(call, () -> call.resolve(AudioService.state(AudioService.current, false)));
    }

    /** I punti da riportare nelle schede, compreso quello dell'audio che suona adesso. */
    @PluginMethod
    public void savedPositions(PluginCall call) {
        onMain(call, () -> {
            if (AudioService.current != null) AudioService.current.save(false);
            JSObject positions = new JSObject();
            for (Map.Entry<String, ?> e : AudioService.positions(getContext()).getAll().entrySet()) positions.put(e.getKey(), e.getValue());
            JSObject result = new JSObject();
            result.put("positions", positions);
            call.resolve(result);
        });
    }

    /** Dimentica i punti già riportati, ma solo se sono ancora quelli letti: intanto il servizio può averne scritto uno più nuovo. */
    @PluginMethod
    public void forget(PluginCall call) {
        onMain(call, () -> {
            JSObject read = call.getObject("positions", new JSObject());
            SharedPreferences saved = AudioService.positions(getContext());
            SharedPreferences.Editor edit = saved.edit();
            for (Iterator<String> ids = read.keys(); ids.hasNext();) {
                String id = ids.next();
                if (saved.contains(id) && saved.getLong(id, 0) == read.optLong(id)) edit.remove(id);
            }
            edit.apply();
            call.resolve();
        });
    }

    /** Apre un file senza farlo suonare e dice quanto dura (null se il file non lo dice); lo rifiuta se il telefono non lo sa suonare. */
    @PluginMethod
    public void duration(PluginCall call) {
        onMain(call, () -> {
            MediaItem item = MediaItem.fromUri(AudioService.fileUri(getContext(), call.getString("fileName", "")));
            ExoPlayer probe = new ExoPlayer.Builder(getContext()).setMediaSourceFactory(AudioService.sources(getContext())).build();
            probe.addListener(
                new Player.Listener() {
                    @Override
                    public void onPlaybackStateChanged(int state) {
                        if (state != Player.STATE_READY && state != Player.STATE_ENDED) return;
                        boolean playable = probe.getCurrentTracks().isTypeSupported(C.TRACK_TYPE_AUDIO);
                        long duration = probe.getDuration();
                        probe.release();
                        if (!playable) {
                            call.reject("File non supportato", "REFUSED");
                            return;
                        }
                        JSObject result = new JSObject();
                        result.put("durationMs", duration == C.TIME_UNSET ? JSONObject.NULL : (Object) duration);
                        call.resolve(result);
                    }

                    @Override
                    public void onPlayerError(PlaybackException error) {
                        probe.release();
                        call.reject("File non supportato", "REFUSED", error);
                    }
                }
            );
            probe.setMediaItem(item);
            probe.prepare();
        });
    }
}

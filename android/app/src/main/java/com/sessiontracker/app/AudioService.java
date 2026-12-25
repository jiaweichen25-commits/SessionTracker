/*
 * Il servizio che suona gli audio (spec Audio §7.5-7.10, §8, §9): un MediaSessionService di Media3, che va avanti a schermo spento, con
 * l'app chiusa e nelle altre app. Android 17 zittisce chi suona in sottofondo senza un servizio così. Notifica, schermata di blocco,
 * telefonate e cuffie le gestisce Media3; qui ci sono la playlist, «Riascolta piano» e il salvataggio del punto.
 *
 * La playlist e i punti raggiunti stanno qui, e non nell'app, perché a schermo spento la pagina web può essere ferma: il passaggio al
 * prossimo audio non può dipendere da lei. Nel lettore di Media3 c'è un audio alla volta, così ognuno parte dal suo punto.
 *
 * Lo comanda AudioPlayerPlugin, sul thread principale. Le stesse regole, per il browser, stanno in src/platform/webAudioPlayer.ts:
 * chi ne cambia una cambia anche l'altra.
 */
package com.sessiontracker.app;

import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.media.AudioManager;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.KeyEvent;
import androidx.core.content.IntentCompat;
import androidx.media3.common.AudioAttributes;
import androidx.media3.common.C;
import androidx.media3.common.ForwardingSimpleBasePlayer;
import androidx.media3.common.MediaItem;
import androidx.media3.common.MediaMetadata;
import androidx.media3.common.PlaybackException;
import androidx.media3.common.PlaybackParameters;
import androidx.media3.common.Player;
import androidx.media3.common.Tracks;
import androidx.media3.common.util.UnstableApi;
import androidx.media3.exoplayer.DefaultLoadControl;
import androidx.media3.exoplayer.ExoPlayer;
import androidx.media3.exoplayer.PlayerMessage;
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory;
import androidx.media3.extractor.DefaultExtractorsFactory;
import androidx.media3.extractor.mp3.Mp3Extractor;
import androidx.media3.session.CommandButton;
import androidx.media3.session.DefaultMediaNotificationProvider;
import androidx.media3.session.MediaSession;
import androidx.media3.session.MediaSessionService;
import androidx.media3.session.SessionCommand;
import androidx.media3.session.SessionResult;
import com.getcapacitor.JSObject;
import com.google.common.collect.ImmutableList;
import com.google.common.util.concurrent.Futures;
import com.google.common.util.concurrent.ListenableFuture;
import java.io.File;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicLong;
import java.util.function.Consumer;
import org.json.JSONObject;

@UnstableApi
public class AudioService extends MediaSessionService {

    /** Un audio della playlist, come lo manda l'app. */
    static final class Track {
        String id;
        String fileName;
        /** Quello che si legge nella notifica; per uno riservato non è il suo nome. */
        String title;
        /** Riservato: fuori dall'app si vede solo `title`. */
        boolean reserved;
        float speed;
        long positionMs;
        /** C.TIME_UNSET se non si sa. */
        long durationMs;
    }

    /** Di quanto torna indietro «Riascolta piano», a che velocità, e ogni quanto si salva il punto: gli stessi numeri di src/core/audio.ts. */
    private static final long REPLAY_MS = 2000;
    private static final float SLOW = 0.5f;
    private static final long SAVE_MS = 5000;
    /** Quanto audio già sentito resta in memoria: «Riascolta piano» torna indietro lì dentro, esatto con ogni formato. */
    private static final int BACK_BUFFER_MS = 30_000;
    private static final SessionCommand REPLAY_SLOW = new SessionCommand("replaySlow", Bundle.EMPTY);

    /** Il servizio vivo, se c'è: il plugin gira nello stesso processo e gli parla direttamente. */
    static AudioService current;
    /** Chi riceve ogni nuovo stato: il plugin, finché l'app è aperta. */
    static Consumer<JSObject> listener;
    /** Mentre si guarda un video il tasto delle cuffie è suo, anche con un audio caricato (VideoPlugin); null se non se ne guarda nessuno. */
    static Runnable videoButton;
    /** Cresce a ogni stato e non riparte se il servizio rinasce: l'app butta gli stati più vecchi dell'ultimo. */
    private static final AtomicLong seq = new AtomicLong();

    private final Handler handler = new Handler(Looper.getMainLooper());
    private ExoPlayer player;
    /** Il lettore come lo vedono notifica, schermata di blocco e cuffie: precedente e prossimo passano dalla playlist. */
    private SessionPlayer sessionPlayer;
    private MediaSession session;

    private List<Track> queue = new ArrayList<>();
    /** L'audio caricato; null se non ce n'è. */
    private Track track;
    private long durationMs = C.TIME_UNSET;
    /** Vero quando il file si è aperto: prima il suo punto non si salva, o un file rotto lo azzererebbe. */
    private boolean ready;
    /** Vero se l'audio è arrivato in fondo. Non basta chiederlo al lettore: dopo una pausa lunga torna «fermo» e non lo sa più. */
    private boolean finished;
    /** In che verso si sta passando a un altro audio (1 o -1); 0 se è stato chiesto proprio questo, o se si è già aperto. */
    private int moving;
    /** Il punto in cui la velocità torna normale; C.TIME_UNSET se non si va piano. */
    private long slowUntil = C.TIME_UNSET;
    private PlayerMessage slowEnd;

    /* ---------- Punti salvati e file: servono anche al plugin quando il servizio non c'è ---------- */

    /** I punti raggiunti, per id, che l'app non ha ancora riportato nelle schede. */
    static SharedPreferences positions(Context context) {
        return context.getSharedPreferences("audio_positions", MODE_PRIVATE);
    }

    /** Il file di un audio: la stessa cartella di src/platform/documentFiles.ts (Directory.Data è getFilesDir). */
    static Uri fileUri(Context context, String fileName) {
        if (fileName.contains("/")) throw new IllegalArgumentException("Nome di file non valido");
        return Uri.fromFile(new File(new File(context.getFilesDir(), "documents"), fileName));
    }

    /**
     * Come si leggono i file. Nei formati senza un indice (AAC, AMR, alcuni MP3) si salta calcolando il punto dalla velocità del file;
     * un MP3 che nemmeno così si può saltare si legge costruendo l'indice.
     */
    static DefaultMediaSourceFactory sources(Context context) {
        return new DefaultMediaSourceFactory(
            context,
            new DefaultExtractorsFactory().setConstantBitrateSeekingEnabled(true).setMp3ExtractorFlags(Mp3Extractor.FLAG_ENABLE_INDEX_SEEKING)
        );
    }

    /* ---------- Vita del servizio ---------- */

    @Override
    public void onCreate() {
        super.onCreate();
        player = new ExoPlayer.Builder(this)
            .setMediaSourceFactory(sources(this))
            .setLoadControl(new DefaultLoadControl.Builder().setBackBuffer(BACK_BUFFER_MS, true).build())
            // «Parlato»: per un suono breve di un'altra app fa pausa, invece di abbassare il volume e coprire le parole.
            .setAudioAttributes(new AudioAttributes.Builder().setUsage(C.USAGE_MEDIA).setContentType(C.AUDIO_CONTENT_TYPE_SPEECH).build(), true)
            .setHandleAudioBecomingNoisy(true)
            .setWakeMode(C.WAKE_MODE_LOCAL)
            // Di alcuni MP3 e AAC la durata è una stima: se il parlato va oltre, di suo Media3 dopo un minuto lo fermerebbe con un errore.
            .setStuckPlayingNotEndingTimeoutMs(Integer.MAX_VALUE)
            .build();
        player.addListener(new Events());
        sessionPlayer = new SessionPlayer(player);
        DefaultMediaNotificationProvider notifications = new DefaultMediaNotificationProvider.Builder(this)
            .setChannelId("audio")
            .setChannelName(R.string.audio_channel)
            .build();
        notifications.setSmallIcon(R.drawable.ic_stat_audio);
        setMediaNotificationProvider(notifications);
        CommandButton replay = new CommandButton.Builder(CommandButton.ICON_UNDEFINED)
            .setCustomIconResId(R.drawable.ic_replay_2)
            .setDisplayName(getString(R.string.audio_replay_slow))
            .setSessionCommand(REPLAY_SLOW)
            .setSlots(CommandButton.SLOT_FORWARD_SECONDARY, CommandButton.SLOT_OVERFLOW)
            .build();
        Intent open = new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP);
        session = new MediaSession.Builder(this, sessionPlayer)
            .setSessionActivity(PendingIntent.getActivity(this, 0, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT))
            .setMediaButtonPreferences(ImmutableList.of(replay))
            .setCallback(new Commands())
            .build();
        handler.postDelayed(saver, SAVE_MS);
        current = this;
    }

    /** Il salvataggio ogni 5 secondi: se Android chiude tutto, si perde al massimo questo. */
    private final Runnable saver = new Runnable() {
        @Override
        public void run() {
            if (player.isPlaying()) save(false);
            handler.postDelayed(this, SAVE_MS);
        }
    };

    @Override
    public MediaSession onGetSession(MediaSession.ControllerInfo controller) {
        return session;
    }

    /** L'app è stata tolta dalle recenti: se suona continua, altrimenti si chiude, con il punto salvo. */
    @Override
    public void onTaskRemoved(Intent rootIntent) {
        if (!playing()) close(false);
    }

    @Override
    public void onDestroy() {
        handler.removeCallbacksAndMessages(null);
        if (track != null) {
            save(true);
            track = null;
            emit(false);
        }
        if (current == this) current = null;
        session.release();
        player.release();
        super.onDestroy();
    }

    /* ---------- I comandi, dall'app e dalla notifica ---------- */

    void play(List<Track> tracks, String id) {
        save(false);
        for (Track t : tracks) {
            if (!t.id.equals(id)) continue;
            queue = tracks;
            load(t, 0);
            return;
        }
    }

    /** Titoli, ordine e velocità nuovi; l'audio che suona tiene il suo punto e la sua velocità, e non si interrompe. */
    void setQueue(List<Track> tracks) {
        if (track == null) return;
        Map<String, Track> known = new HashMap<>();
        for (Track t : queue) known.put(t.id, t);
        Track same = null;
        for (Track t : tracks) if (t.id.equals(track.id)) same = t;
        if (same == null) return;
        for (Track t : tracks) if (known.containsKey(t.id)) t.positionMs = known.get(t.id).positionMs;
        same.speed = track.speed;
        boolean renamed = !same.title.equals(track.title);
        queue = tracks;
        track = same;
        if (renamed && player.getMediaItemCount() > 0) player.replaceMediaItem(0, item(track));
        sessionPlayer.refresh();
    }

    void pause() {
        player.pause();
    }

    void resume() {
        if (track == null) return;
        if (finished) player.seekTo(0);
        finished = false;
        prepareAgain();
        player.play();
    }

    void seek(long positionMs) {
        if (track == null) return;
        normalSpeed();
        finished = false;
        player.seekTo(Math.max(0, positionMs));
        save(false);
    }

    /** Passa al prossimo (1) o al precedente (-1); se non c'è non fa niente, e il punto resta. */
    void skip(int step) {
        Track next = neighbour(step);
        if (next == null) return;
        save(false);
        load(next, step);
    }

    /** Torna indietro di 2 secondi e va piano fino al punto in cui si era; premuto ancora torna più indietro, ma quel punto resta il primo. */
    void replaySlow() {
        if (track == null) return;
        long now = player.getCurrentPosition();
        if (slowUntil == C.TIME_UNSET) slowUntil = now;
        if (slowEnd != null) slowEnd.cancel();
        finished = false;
        prepareAgain();
        player.seekTo(Math.max(0, now - REPLAY_MS));
        player.setPlaybackSpeed(SLOW);
        slowEnd = player
            .createMessage((type, payload) -> {
                normalSpeed();
                emit(false);
            })
            .setLooper(Looper.getMainLooper())
            .setPosition(slowUntil)
            .send();
        player.play();
        save(false);
    }

    void setSpeed(float speed) {
        if (track == null) return;
        track.speed = speed;
        normalSpeed();
        // Se si andava già a questa velocità Media3 non manda nessun evento.
        emit(false);
    }

    /** Ferma e toglie l'audio; il punto è già scritto quando finisce. `failed`: perché il file non si legge. */
    void close(boolean failed) {
        save(true);
        cancelSlow();
        track = null;
        queue = new ArrayList<>();
        ready = false;
        player.stop();
        player.clearMediaItems();
        sessionPlayer.refresh();
        emit(failed);
        stopSelf();
    }

    /* ---------- Dentro ---------- */

    private Track neighbour(int step) {
        int i = track == null ? -1 : queue.indexOf(track);
        return i < 0 || i + step < 0 || i + step >= queue.size() ? null : queue.get(i + step);
    }

    private MediaItem item(Track t) {
        return new MediaItem.Builder()
            .setMediaId(t.id)
            .setUri(fileUri(this, t.fileName))
            .setMediaMetadata(new MediaMetadata.Builder().setTitle(t.title).build())
            .build();
    }

    /** Carica un audio e lo fa partire dal suo punto: quello salvato qui, se c'è, altrimenti quello della scheda. */
    private void load(Track next, int direction) {
        cancelSlow();
        track = next;
        moving = direction;
        ready = false;
        finished = false;
        durationMs = next.durationMs;
        long start = positions(this).getLong(next.id, next.positionMs);
        if (durationMs != C.TIME_UNSET && start >= durationMs) start = 0;
        player.setPlaybackSpeed(next.speed);
        // Il punto si dà insieme al file, non con un salto dopo.
        player.setMediaItem(item(next), start);
        player.prepare();
        player.play();
        sessionPlayer.refresh();
        emit(false);
    }

    /** Dopo una pausa lunga il lettore torna «fermo» pur avendo ancora l'audio: va preparato di nuovo, o «riprendi» non farebbe niente. */
    private void prepareAgain() {
        if (player.getPlaybackState() == Player.STATE_IDLE) player.prepare();
    }

    /** Toglie il ritorno alla velocità normale, senza cambiare velocità. */
    private void cancelSlow() {
        slowUntil = C.TIME_UNSET;
        if (slowEnd != null) slowEnd.cancel();
        slowEnd = null;
    }

    private void normalSpeed() {
        cancelSlow();
        player.setPlaybackSpeed(track.speed);
    }

    private boolean ended() {
        return track != null && finished;
    }

    /** Vero se si sente, o si sentirà appena il file è pronto; falso durante una telefonata. */
    private boolean playing() {
        int state = player.getPlaybackState();
        return (
            track != null &&
            player.getPlayWhenReady() &&
            player.getPlaybackSuppressionReason() == Player.PLAYBACK_SUPPRESSION_REASON_NONE &&
            (state == Player.STATE_READY || state == Player.STATE_BUFFERING)
        );
    }

    /**
     * Vero se un'altra app l'ha zittito per un momento (un avviso, il navigatore) e Media3 lo farà ripartire da solo.
     * Una telefonata, anche solo che squilla, non conta: dura, e l'audio vale come in pausa.
     */
    private boolean interrupted() {
        return (
            track != null &&
            player.getPlayWhenReady() &&
            player.getPlaybackSuppressionReason() == Player.PLAYBACK_SUPPRESSION_REASON_TRANSIENT_AUDIO_FOCUS_LOSS &&
            getSystemService(AudioManager.class).getMode() == AudioManager.MODE_NORMAL
        );
    }

    /** Scrive il punto dell'audio caricato, 0 se è finito. `now`: aspetta che sia sul disco. */
    void save(boolean now) {
        if (track == null || !ready) return;
        track.positionMs = ended() ? 0 : player.getCurrentPosition();
        SharedPreferences.Editor edit = positions(this).edit().putLong(track.id, track.positionMs);
        if (now) edit.commit();
        else edit.apply();
    }

    /** Lo stato per l'app: è il PlayerState di src/platform/audioPlayer.ts. */
    static JSObject state(AudioService service, boolean failed) {
        Track track = service == null ? null : service.track;
        JSObject s = new JSObject();
        s.put("seq", seq.incrementAndGet());
        s.put("id", track == null ? JSONObject.NULL : track.id);
        s.put("playing", track != null && service.playing());
        s.put("interrupted", track != null && service.interrupted());
        s.put("positionMs", track == null ? 0 : service.player.getCurrentPosition());
        s.put("at", System.currentTimeMillis());
        s.put("durationMs", track == null || service.durationMs == C.TIME_UNSET ? JSONObject.NULL : (Object) service.durationMs);
        // Un float di Java come 1.1 in JavaScript sarebbe 1.10000002.
        s.put("speed", track == null ? 1.0 : Math.round(track.speed * 100) / 100.0);
        s.put("slow", track != null && service.slowUntil != C.TIME_UNSET);
        s.put("ended", track != null && service.ended());
        s.put("failed", failed);
        return s;
    }

    private void emit(boolean failed) {
        if (listener != null) listener.accept(state(this, failed));
    }

    /** Vero se l'errore è del file: non c'è, è rovinato, o il telefono non lo sa leggere (i codici di Media3 da 2000 a 4999). */
    private static boolean fileFault(PlaybackException error) {
        return error.errorCode >= 2000 && error.errorCode < 5000 && error.errorCode != PlaybackException.ERROR_CODE_DECODING_RESOURCES_RECLAIMED;
    }

    /** Quello che succede nel lettore: il file si apre, finisce, si rompe, si ferma per una telefonata o per le cuffie. */
    private final class Events implements Player.Listener {

        @Override
        public void onPlaybackStateChanged(int state) {
            if (track == null) return;
            if (state == Player.STATE_READY) {
                ready = true;
                moving = 0;
            } else if (state == Player.STATE_ENDED) {
                finished = true;
                normalSpeed();
                save(false);
                Track next = neighbour(1);
                // Senza un prossimo si resta in fondo, in pausa: «Riascolta piano» fa ancora risentire l'ultima parola.
                if (next != null) load(next, 1);
                else player.pause();
            }
        }

        @Override
        public void onIsPlayingChanged(boolean isPlaying) {
            if (!isPlaying) save(false);
        }

        /**
         * Il file non si legge: se ci si stava solo passando si va oltre, altrimenti ci si ferma e lo si dice. Se invece suonava e il
         * guasto non è del file (l'uscita audio, un'attesa), l'audio resta caricato e in pausa: «riprendi» lo prepara di nuovo.
         */
        @Override
        public void onPlayerError(PlaybackException error) {
            if (track == null) return;
            save(false);
            if (ready && !fileFault(error)) {
                normalSpeed();
                player.pause();
                emit(false);
                return;
            }
            Track next = moving == 0 ? null : neighbour(moving);
            if (next != null) load(next, moving);
            else close(true);
        }

        @Override
        public void onEvents(Player p, Player.Events events) {
            if (track == null) return;
            if (ready && p.getDuration() != C.TIME_UNSET) durationMs = p.getDuration();
            if (
                events.containsAny(
                    Player.EVENT_PLAYBACK_STATE_CHANGED,
                    Player.EVENT_PLAY_WHEN_READY_CHANGED,
                    Player.EVENT_PLAYBACK_SUPPRESSION_REASON_CHANGED,
                    Player.EVENT_POSITION_DISCONTINUITY,
                    Player.EVENT_PLAYBACK_PARAMETERS_CHANGED,
                    Player.EVENT_TIMELINE_CHANGED
                )
            ) emit(false);
        }
    }

    /** I comandi che arrivano da fuori dell'app oltre a quelli del lettore: «Riascolta piano». */
    private final class Commands implements MediaSession.Callback {

        @Override
        public MediaSession.ConnectionResult onConnect(MediaSession s, MediaSession.ControllerInfo controller) {
            return new MediaSession.ConnectionResult.AcceptedResultBuilder(s)
                .setAvailableSessionCommands(MediaSession.ConnectionResult.DEFAULT_SESSION_COMMANDS.buildUpon().add(REPLAY_SLOW).build())
                .build();
        }

        @Override
        public ListenableFuture<SessionResult> onCustomCommand(MediaSession s, MediaSession.ControllerInfo controller, SessionCommand command, Bundle args) {
            if (!command.equals(REPLAY_SLOW)) return Futures.immediateFuture(new SessionResult(SessionResult.RESULT_ERROR_NOT_SUPPORTED));
            replaySlow();
            return Futures.immediateFuture(new SessionResult(SessionResult.RESULT_SUCCESS));
        }

        /** Un tasto delle cuffie: play e pausa vanno al video che si sta guardando, se c'è; il resto, e senza video tutto, fa quello che ha sempre fatto. */
        @Override
        public boolean onMediaButtonEvent(MediaSession s, MediaSession.ControllerInfo controller, Intent intent) {
            KeyEvent key = videoButton == null ? null : IntentCompat.getParcelableExtra(intent, Intent.EXTRA_KEY_EVENT, KeyEvent.class);
            if (key == null) return false;
            switch (key.getKeyCode()) {
                case KeyEvent.KEYCODE_HEADSETHOOK:
                case KeyEvent.KEYCODE_MEDIA_PLAY:
                case KeyEvent.KEYCODE_MEDIA_PAUSE:
                case KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE:
                    if (key.getAction() == KeyEvent.ACTION_DOWN && key.getRepeatCount() == 0) videoButton.run();
                    return true;
                default:
                    return false;
            }
        }
    }

    /**
     * Il lettore visto da notifica, schermata di blocco, cuffie, auto e orologio. Nel lettore vero c'è un audio alla volta: qui
     * «precedente» e «prossimo» si accendono quando la playlist li ha, e ogni comando passa dalle regole di questo servizio.
     * Di un audio riservato si vede solo il titolo che ha scelto l'app: Media3 ci aggiungerebbe autore, album e copertina scritti nel file.
     */
    private final class SessionPlayer extends ForwardingSimpleBasePlayer {

        SessionPlayer(Player wrapped) {
            super(wrapped);
        }

        void refresh() {
            invalidateState();
        }

        @Override
        protected State getState() {
            State state = super.getState();
            Player.Commands commands = state.availableCommands
                .buildUpon()
                .addIf(Player.COMMAND_SEEK_TO_NEXT, neighbour(1) != null)
                .addIf(Player.COMMAND_SEEK_TO_NEXT_MEDIA_ITEM, neighbour(1) != null)
                .removeIf(Player.COMMAND_SEEK_TO_NEXT, neighbour(1) == null)
                .removeIf(Player.COMMAND_SEEK_TO_NEXT_MEDIA_ITEM, neighbour(1) == null)
                .addIf(Player.COMMAND_SEEK_TO_PREVIOUS, neighbour(-1) != null)
                .addIf(Player.COMMAND_SEEK_TO_PREVIOUS_MEDIA_ITEM, neighbour(-1) != null)
                .removeIf(Player.COMMAND_SEEK_TO_PREVIOUS, neighbour(-1) == null)
                .removeIf(Player.COMMAND_SEEK_TO_PREVIOUS_MEDIA_ITEM, neighbour(-1) == null)
                .build();
            State.Builder seen = state.buildUpon().setAvailableCommands(commands);
            // Niente tracce: portano anche loro i dati del file.
            if (track != null && track.reserved) seen.setPlaylist(state.timeline, Tracks.EMPTY, new MediaMetadata.Builder().setTitle(track.title).build());
            return seen.build();
        }

        @Override
        protected ListenableFuture<?> handleSetPlayWhenReady(boolean playWhenReady) {
            // Con il nome del servizio davanti: anche il lettore ha un pause(), e chiamerebbe di nuovo questo metodo senza fine.
            if (playWhenReady) AudioService.this.resume();
            else AudioService.this.pause();
            return Futures.immediateVoidFuture();
        }

        @Override
        protected ListenableFuture<?> handleSeek(int mediaItemIndex, long positionMs, int seekCommand) {
            switch (seekCommand) {
                case Player.COMMAND_SEEK_TO_NEXT:
                case Player.COMMAND_SEEK_TO_NEXT_MEDIA_ITEM:
                    AudioService.this.skip(1);
                    break;
                case Player.COMMAND_SEEK_TO_PREVIOUS:
                case Player.COMMAND_SEEK_TO_PREVIOUS_MEDIA_ITEM:
                    AudioService.this.skip(-1);
                    break;
                default:
                    AudioService.this.seek(positionMs == C.TIME_UNSET ? 0 : positionMs);
            }
            return Futures.immediateVoidFuture();
        }

        @Override
        protected ListenableFuture<?> handleSetPlaybackParameters(PlaybackParameters parameters) {
            AudioService.this.setSpeed(parameters.speed);
            return Futures.immediateVoidFuture();
        }
    }
}

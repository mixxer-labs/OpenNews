package io.opennews.app;

import android.app.Activity;
import android.content.Context;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.os.Build;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.Locale;

@CapacitorPlugin(name = "BriefingSpeech")
public class BriefingSpeech extends Plugin {
    static final int FOCUS_ACTION_NONE = 0;
    static final int FOCUS_ACTION_PAUSE_RESUME = 1;
    static final int FOCUS_ACTION_PAUSE_PERMANENT = 2;
    static final int FOCUS_ACTION_RESUME = 3;

    private TextToSpeech engine;
    private boolean ready;
    private PluginCall pending;
    private String pendingText;
    private float pendingRate = 1.0f;
    private Locale pendingLocale = Locale.GERMANY;
    private boolean paused;
    private boolean pausedByFocusLoss;
    private boolean hasAudioFocus;
    private AudioManager audioManager;
    private AudioFocusRequest focusRequest;
    private int position;
    private int utteranceStart;
    private int sequence;
    private String utteranceId;

    private final AudioManager.OnAudioFocusChangeListener focusListener = focusChange -> runOnActiveUiThread(() -> {
        int action = resolveFocusAction(focusChange);
        if (action == FOCUS_ACTION_PAUSE_RESUME && pending != null && !paused) {
            paused = true;
            pausedByFocusLoss = true;
            utteranceId = null;
            if (ready && engine != null) engine.stop();
        } else if (action == FOCUS_ACTION_PAUSE_PERMANENT && pending != null) {
            paused = true;
            pausedByFocusLoss = false;
            utteranceId = null;
            if (ready && engine != null) engine.stop();
            abandonAudioFocus();
        } else if (action == FOCUS_ACTION_RESUME && shouldAutoResume(focusChange, pausedByFocusLoss)) {
            pausedByFocusLoss = false;
            paused = false;
            startSpeech();
        }
    });

    private void runOnActiveUiThread(Runnable task) {
        Activity activity = getActivity();
        if (activity == null || activity.isFinishing() || activity.isDestroyed()) return;
        activity.runOnUiThread(task);
    }

    static int clampPosition(int position, int textLength) {
        return Math.max(0, Math.min(position, Math.max(0, textLength)));
    }

    static float clampSpeechRate(float rate) {
        if (Float.isNaN(rate)) return 1.0f;
        return Math.max(0.5f, Math.min(2.0f, rate));
    }

    static int resolveFocusAction(int focusChange) {
        if (focusChange == AudioManager.AUDIOFOCUS_GAIN) {
            return FOCUS_ACTION_RESUME;
        }
        if (focusChange == AudioManager.AUDIOFOCUS_LOSS_TRANSIENT
            || focusChange == AudioManager.AUDIOFOCUS_LOSS_TRANSIENT_CAN_DUCK) {
            return FOCUS_ACTION_PAUSE_RESUME;
        }
        if (focusChange == AudioManager.AUDIOFOCUS_LOSS) {
            return FOCUS_ACTION_PAUSE_PERMANENT;
        }
        return FOCUS_ACTION_NONE;
    }

    static boolean shouldAutoResume(int focusChange, boolean pausedByFocusLoss) {
        return pausedByFocusLoss && focusChange == AudioManager.AUDIOFOCUS_GAIN;
    }

    private AudioManager getAudioManager() {
        if (audioManager == null && getContext() != null) {
            audioManager = (AudioManager) getContext().getSystemService(Context.AUDIO_SERVICE);
        }
        return audioManager;
    }

    private boolean requestAudioFocus() {
        if (hasAudioFocus) return true;
        AudioManager manager = getAudioManager();
        if (manager == null) return true;
        int result;
        if (Build.VERSION.SDK_INT >= 26) {
            AudioAttributes attrs = new AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_MEDIA)
                .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                .build();
            focusRequest = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK)
                .setAudioAttributes(attrs)
                .setOnAudioFocusChangeListener(focusListener)
                .build();
            result = manager.requestAudioFocus(focusRequest);
        } else {
            result = manager.requestAudioFocus(
                focusListener,
                AudioManager.STREAM_MUSIC,
                AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK
            );
        }
        hasAudioFocus = (result == AudioManager.AUDIOFOCUS_REQUEST_GRANTED);
        return hasAudioFocus;
    }

    private void abandonAudioFocus() {
        AudioManager manager = getAudioManager();
        if (manager != null) {
            if (Build.VERSION.SDK_INT >= 26 && focusRequest != null) {
                manager.abandonAudioFocusRequest(focusRequest);
                focusRequest = null;
            } else if (hasAudioFocus) {
                manager.abandonAudioFocus(focusListener);
            }
        }
        hasAudioFocus = false;
    }

    private static boolean applyLocaleSafely(TextToSpeech tts, Locale requested) {
        int langResult = tts.setLanguage(requested);
        if (langResult >= 0) return true;
        return tts.setLanguage(Locale.getDefault()) >= 0;
    }

    private static Locale resolveLocale(String code) {
        if (code == null || code.isBlank()) return Locale.getDefault();
        switch (code.trim().toLowerCase(Locale.ROOT)) {
            case "de": return Locale.GERMANY;
            case "en": return Locale.US;
            case "fr": return Locale.FRANCE;
            case "es": return new Locale("es", "ES");
            case "it": return Locale.ITALY;
            case "pt": return new Locale("pt", "PT");
            default: return Locale.forLanguageTag(code.trim());
        }
    }

    @PluginMethod
    public void speak(PluginCall call) {
        String text = call.getString("text", "");
        if (text.isBlank() || text.length() > TextToSpeech.getMaxSpeechInputLength()) {
            call.reject("Ungültiger Vorlesetext.");
            return;
        }
        Locale requestedLocale = resolveLocale(call.getString("language", ""));
        float requestedRate = clampSpeechRate(call.getFloat("rate", 1.0f));
        runOnActiveUiThread(() -> {
            stopPending();
            pending = call;
            pendingText = text;
            pendingRate = requestedRate;
            pendingLocale = requestedLocale;
            if (ready) {
                applyLocaleSafely(engine, pendingLocale);
                engine.setSpeechRate(pendingRate);
                startSpeech();
            } else if (engine == null) {
                engine = new TextToSpeech(getContext(), status -> runOnActiveUiThread(() -> {
                    if (engine == null) return;
                    if (status == TextToSpeech.SUCCESS) {
                        engine.setSpeechRate(pendingRate);
                    }
                    if (status != TextToSpeech.SUCCESS || !applyLocaleSafely(engine, pendingLocale)) {
                        if (pending != null) pending.reject("Systemstimme nicht verfügbar.");
                        pending = null;
                        abandonAudioFocus();
                        engine.shutdown();
                        engine = null;
                        return;
                    }
                    ready = true;
                    engine.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                        @Override public void onStart(String id) {}
                        @Override public void onRangeStart(String id, int start, int end, int frame) {
                            runOnActiveUiThread(() -> {
                                if (id.equals(utteranceId)) position = utteranceStart + start;
                            });
                        }
                        @Override public void onDone(String id) { finish(id, false); }
                        @Override public void onError(String id) { finish(id, true); }
                        @Override public void onError(String id, int errorCode) { finish(id, true); }
                    });
                    startSpeech();
                }));
            }
        });
    }

    private void startSpeech() {
        if (pending == null || paused || !ready || engine == null || pendingText == null) return;
        if (!requestAudioFocus()) {
            paused = true;
            pausedByFocusLoss = true;
            return;
        }
        // OEM engines can report positions outside [0, length]; clamping
        // prevents StringIndexOutOfBoundsException on the main thread.
        position = clampPosition(position, pendingText.length());
        if (position >= pendingText.length()) {
            abandonAudioFocus();
            pending.resolve();
            pending = null;
            return;
        }
        utteranceStart = position;
        utteranceId = "briefing-" + (++sequence);
        if (engine.speak(pendingText.substring(position), TextToSpeech.QUEUE_FLUSH, null, utteranceId) == TextToSpeech.ERROR) {
            abandonAudioFocus();
            pending.reject("Vorlesen konnte nicht gestartet werden.");
            pending = null;
        }
    }

    private void finish(String id, boolean failed) {
        runOnActiveUiThread(() -> {
            if (pending == null || !id.equals(utteranceId)) return;
            abandonAudioFocus();
            pausedByFocusLoss = false;
            if (failed) pending.reject("Wiedergabe fehlgeschlagen.");
            else pending.resolve();
            pending = null;
        });
    }

    private void stopPending() {
        utteranceId = null;
        position = 0;
        paused = false;
        pausedByFocusLoss = false;
        abandonAudioFocus();
        if (engine != null) engine.stop();
        if (pending != null) pending.resolve();
        pending = null;
    }

    @PluginMethod
    public void stop(PluginCall call) {
        runOnActiveUiThread(() -> {
            stopPending();
            call.resolve();
        });
    }

    @PluginMethod
    public void pause(PluginCall call) {
        runOnActiveUiThread(() -> {
            if (pending == null) {
                call.reject("Keine laufende Wiedergabe.");
                return;
            }
            paused = true;
            pausedByFocusLoss = false;
            utteranceId = null;
            abandonAudioFocus();
            if (ready && engine != null) engine.stop();
            call.resolve();
        });
    }

    @PluginMethod
    public void resume(PluginCall call) {
        runOnActiveUiThread(() -> {
            if (paused) {
                paused = false;
                pausedByFocusLoss = false;
                startSpeech();
            }
            call.resolve();
        });
    }

    @Override
    protected void handleOnDestroy() {
        stopPending();
        if (engine != null) engine.shutdown();
        engine = null;
        ready = false;
    }
}

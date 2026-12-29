package io.opennews.app;

import android.content.Context;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.gms.tasks.Task;
import com.google.android.gms.tasks.Tasks;
import com.google.mlkit.common.model.DownloadConditions;
import com.google.mlkit.common.model.RemoteModelManager;
import com.google.mlkit.nl.translate.TranslateLanguage;
import com.google.mlkit.nl.translate.TranslateRemoteModel;
import com.google.mlkit.nl.translate.Translation;
import com.google.mlkit.nl.translate.Translator;
import com.google.mlkit.nl.translate.TranslatorOptions;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;

@CapacitorPlugin(name = "LocalTranslation")
public class LocalTranslation extends Plugin {
    static final int MAX_SEGMENTS = 150;

    static String resolveLanguageCode(String raw, String defaultCode) {
        if (raw == null || raw.trim().isEmpty()) {
            return defaultCode;
        }
        String normalized = raw.trim().replace('_', '-').toLowerCase(Locale.ROOT);
        String resolved = TranslateLanguage.fromLanguageTag(normalized);
        if (resolved != null) return resolved;
        int dash = normalized.indexOf('-');
        if (dash > 0) {
            return TranslateLanguage.fromLanguageTag(normalized.substring(0, dash));
        }
        return null;
    }

    private boolean isWifiConnected() {
        Context context = getContext();
        if (context == null) return false;
        try {
            ConnectivityManager cm = (ConnectivityManager) context.getSystemService(Context.CONNECTIVITY_SERVICE);
            if (cm == null) return false;
            Network active = cm.getActiveNetwork();
            if (active == null) return false;
            NetworkCapabilities caps = cm.getNetworkCapabilities(active);
            return caps != null && (caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)
                || caps.hasTransport(NetworkCapabilities.TRANSPORT_ETHERNET));
        } catch (Exception ignored) {
            return false;
        }
    }

    private Task<Boolean> areModelsDownloaded(String sourceLang, String targetLang) {
        RemoteModelManager modelManager = RemoteModelManager.getInstance();
        TranslateRemoteModel sourceModel = new TranslateRemoteModel.Builder(sourceLang).build();
        TranslateRemoteModel targetModel = new TranslateRemoteModel.Builder(targetLang).build();
        return Tasks.whenAllSuccess(
            modelManager.isModelDownloaded(sourceModel),
            modelManager.isModelDownloaded(targetModel)
        ).onSuccessTask(results -> {
            boolean sourceReady = results.size() > 0 && Boolean.TRUE.equals(results.get(0));
            boolean targetReady = results.size() > 1 && Boolean.TRUE.equals(results.get(1));
            return Tasks.forResult(sourceReady && targetReady);
        });
    }

    private void runTranslations(Translator translator, JSArray texts, PluginCall call) {
        List<Task<String>> translations = new ArrayList<>(texts.length());
        for (int i = 0; i < texts.length(); i++) {
            String text = texts.isNull(i) ? "" : texts.optString(i, "");
            translations.add(text.trim().isEmpty() ? Tasks.forResult(text) : translator.translate(text));
        }
        Tasks.whenAllSuccess(translations).addOnCompleteListener(task -> {
            translator.close();
            if (!task.isSuccessful()) {
                call.reject("translation_failed", task.getException());
                return;
            }
            JSObject result = new JSObject();
            result.put("texts", new JSArray(task.getResult()));
            call.resolve(result);
        });
    }

    @PluginMethod
    public void checkAvailability(PluginCall call) {
        String sourceLang = resolveLanguageCode(call.getString("sourceLanguage", "en"), TranslateLanguage.ENGLISH);
        String targetLang = resolveLanguageCode(call.getString("targetLanguage", "de"), TranslateLanguage.GERMAN);
        if (sourceLang == null || targetLang == null) {
            call.resolve(new JSObject()
                .put("supported", false)
                .put("downloaded", false)
                .put("state", "unavailable"));
            return;
        }
        if (sourceLang.equals(targetLang)) {
            call.resolve(new JSObject()
                .put("supported", true)
                .put("downloaded", true)
                .put("state", "available"));
            return;
        }
        try {
            areModelsDownloaded(sourceLang, targetLang).addOnCompleteListener(task -> {
                boolean downloaded = task.isSuccessful() && Boolean.TRUE.equals(task.getResult());
                call.resolve(new JSObject()
                    .put("supported", true)
                    .put("downloaded", downloaded)
                    .put("state", downloaded ? "available" : "downloadable"));
            });
        } catch (Exception | LinkageError err) {
            call.reject("translation_unavailable", err instanceof Exception ? (Exception) err : new RuntimeException(err));
        }
    }

    @PluginMethod
    public void translate(PluginCall call) {
        JSArray texts = call.getArray("texts");
        if (texts == null || texts.length() > MAX_SEGMENTS) {
            call.reject("Zu viele Textabschnitte.");
            return;
        }
        if (texts.length() == 0) {
            call.resolve(new JSObject().put("texts", new JSArray()));
            return;
        }
        String sourceLang = resolveLanguageCode(call.getString("sourceLanguage", "en"), TranslateLanguage.ENGLISH);
        String targetLang = resolveLanguageCode(call.getString("targetLanguage", "de"), TranslateLanguage.GERMAN);
        if (sourceLang == null || targetLang == null) {
            call.reject("translation_language_unsupported");
            return;
        }
        if (sourceLang.equals(targetLang)) {
            String[] passthrough = new String[texts.length()];
            for (int i = 0; i < texts.length(); i++) {
                passthrough[i] = texts.isNull(i) ? "" : texts.optString(i, "");
            }
            call.resolve(new JSObject().put("texts", new JSArray(Arrays.asList(passthrough))));
            return;
        }

        boolean allowDownload = Boolean.TRUE.equals(call.getBoolean("allowDownload", true));
        boolean wifiOnly = Boolean.TRUE.equals(call.getBoolean("wifiOnly", true));

        final Translator translator;
        try {
            translator = Translation.getClient(new TranslatorOptions.Builder()
                .setSourceLanguage(sourceLang)
                .setTargetLanguage(targetLang)
                .build());
        } catch (Exception | LinkageError err) {
            call.reject("translation_unavailable", err instanceof Exception ? (Exception) err : new RuntimeException(err));
            return;
        }

        try {
            areModelsDownloaded(sourceLang, targetLang).addOnCompleteListener(checkTask -> {
                boolean readyOffline = checkTask.isSuccessful() && Boolean.TRUE.equals(checkTask.getResult());
                if (readyOffline) {
                    runTranslations(translator, texts, call);
                    return;
                }
                if (!allowDownload) {
                    translator.close();
                    call.reject("translation_model_missing");
                    return;
                }
                if (wifiOnly && !isWifiConnected()) {
                    translator.close();
                    call.reject("translation_wifi_required");
                    return;
                }
                DownloadConditions.Builder conditions = new DownloadConditions.Builder();
                if (wifiOnly) conditions.requireWifi();
                translator.downloadModelIfNeeded(conditions.build())
                    .addOnCompleteListener(downloadTask -> {
                        if (!downloadTask.isSuccessful()) {
                            translator.close();
                            call.reject("Das Übersetzungsmodell ist noch nicht verfügbar.", downloadTask.getException());
                            return;
                        }
                        runTranslations(translator, texts, call);
                    });
            });
        } catch (Exception | LinkageError err) {
            translator.close();
            call.reject("translation_unavailable", err instanceof Exception ? (Exception) err : new RuntimeException(err));
        }
    }
}

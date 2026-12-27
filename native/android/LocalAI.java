package io.opennews.app;

import android.content.Context;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.os.Build;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.mlkit.genai.common.FeatureStatus;
import com.google.mlkit.genai.summarization.Summarization;
import com.google.mlkit.genai.summarization.SummarizationRequest;
import com.google.mlkit.genai.summarization.Summarizer;
import com.google.mlkit.genai.summarization.SummarizerOptions;
import java.lang.reflect.Method;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

@CapacitorPlugin(name = "LocalAI")
public class LocalAI extends Plugin {
    static final int MIN_GENAI_SDK = 26;
    static final int MIN_TEXT_CHARS = 400;
    static final int MAX_TEXT_CHARS = 6000;
    static final int MAX_PROMPT_CHARS = 16000;

    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private final Map<String, Future<?>> inFlight = new ConcurrentHashMap<>();

    static String mapFeatureStatus(int status) {
        if (status == FeatureStatus.AVAILABLE) return "available";
        if (status == FeatureStatus.DOWNLOADABLE) return "downloadable";
        if (status == FeatureStatus.DOWNLOADING) return "downloading";
        return "unavailable";
    }

    static boolean isSummarizationLanguageSupported(String language) {
        if (language == null) return false;
        String base = language.trim().toLowerCase(Locale.ROOT).split("[-_]")[0];
        return "en".equals(base);
    }

    static String mapGenAIErrorCode(Throwable error) {
        if (error == null) return "ai_device_unavailable";
        String msg = String.valueOf(error.getMessage()).toLowerCase(Locale.ROOT);
        if (msg.contains("quota") || msg.contains("rate") || msg.contains("busy")) {
            return "ai_device_busy";
        }
        if (msg.contains("background") || msg.contains("foreground")) {
            return "ai_device_foreground_required";
        }
        if (msg.contains("cancel")) {
            return "ai_cancelled";
        }
        return "ai_device_unavailable";
    }

    static boolean canCancelRequest(Map<String, ?> map, String requestId) {
        return map != null && requestId != null && !requestId.trim().isEmpty() && map.containsKey(requestId);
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

    private Summarizer createSummarizer() {
        return Summarization.getClient(SummarizerOptions.builder(getContext())
            .setInputType(SummarizerOptions.InputType.ARTICLE)
            .setOutputType(SummarizerOptions.OutputType.ONE_BULLET)
            .setLanguage(SummarizerOptions.Language.ENGLISH)
            .build());
    }

    private String checkPromptApiStatus() {
        // Reflection keeps builds green until genai-prompt Maven coordinates are pinned on an Android SDK host.
        try {
            Class<?> generationClass = Class.forName("com.google.mlkit.genai.prompt.Generation");
            Method getClient = generationClass.getMethod("getClient");
            Object client = getClient.invoke(null);
            if (client == null) return "unavailable";
            Method checkStatus = client.getClass().getMethod("checkStatus");
            Object futureOrStatus = checkStatus.invoke(client);
            int status = resolveStatusValue(futureOrStatus);
            closeQuietly(client);
            return mapFeatureStatus(status);
        } catch (Exception | LinkageError ignored) {
            return "unavailable";
        }
    }

    private static int resolveStatusValue(Object raw) throws Exception {
        if (raw instanceof Integer) return (Integer) raw;
        if (raw instanceof Future<?>) {
            Object value = ((Future<?>) raw).get();
            if (value instanceof Integer) return (Integer) value;
        }
        return FeatureStatus.UNAVAILABLE;
    }

    private static void closeQuietly(Object client) {
        try {
            Method close = client.getClass().getMethod("close");
            close.invoke(client);
        } catch (Exception ignored) {
            // Best-effort cleanup
        }
    }

    private String runPromptApi(String prompt) throws Exception {
        Class<?> generationClass = Class.forName("com.google.mlkit.genai.prompt.Generation");
        Object client = generationClass.getMethod("getClient").invoke(null);
        if (client == null) {
            throw new IllegalStateException("Prompt API unavailable");
        }
        try {
            Method generate = client.getClass().getMethod("generateContent", String.class);
            Object raw = generate.invoke(client, prompt);
            Object response = raw instanceof Future<?> ? ((Future<?>) raw).get() : raw;
            if (response == null) return "";
            try {
                Method getCandidates = response.getClass().getMethod("getCandidates");
                Object candidates = getCandidates.invoke(response);
                if (candidates instanceof java.util.List<?> && !((java.util.List<?>) candidates).isEmpty()) {
                    Object first = ((java.util.List<?>) candidates).get(0);
                    Method getText = first.getClass().getMethod("getText");
                    Object text = getText.invoke(first);
                    if (text instanceof String) return (String) text;
                }
            } catch (Exception ignored) {
                // Fall back to toString if SDK shape differs
            }
            return "";
        } finally {
            closeQuietly(client);
        }
    }

    @PluginMethod
    public void status(PluginCall call) {
        String feature = call.getString("feature", "summarize");
        String language = call.getString("language", "de");
        worker.execute(() -> {
            String state = "unavailable";
            if (Build.VERSION.SDK_INT >= MIN_GENAI_SDK) {
                if ("summarize".equals(feature) && isSummarizationLanguageSupported(language)) {
                    Summarizer summarizer = null;
                    try {
                        summarizer = createSummarizer();
                        state = mapFeatureStatus(summarizer.checkFeatureStatus().get());
                    } catch (Exception | LinkageError ignored) {
                        state = "unavailable";
                    } finally {
                        if (summarizer != null) summarizer.close();
                    }
                } else {
                    state = checkPromptApiStatus();
                }
            }
            JSObject result = new JSObject()
                .put("state", state)
                .put("supported", !"unavailable".equals(state))
                .put("feature", feature)
                .put("language", language);
            call.resolve(result);
        });
    }

    @PluginMethod
    public void availability(PluginCall call) {
        status(call);
    }

    @PluginMethod
    public void download(PluginCall call) {
        String feature = call.getString("feature", "summarize");
        boolean wifiOnly = call.getBoolean("wifiOnly", true);
        if (Build.VERSION.SDK_INT < MIN_GENAI_SDK) {
            call.reject("ai_device_unavailable");
            return;
        }
        if (wifiOnly && !isWifiConnected()) {
            call.reject("ai_wifi_required");
            return;
        }
        worker.execute(() -> {
            JSObject progress = new JSObject().put("feature", feature).put("progress", 0);
            notifyListeners("downloadProgress", progress);
            if ("summarize".equals(feature)) {
                Summarizer summarizer = null;
                try {
                    summarizer = createSummarizer();
                    int status = summarizer.checkFeatureStatus().get();
                    if (status == FeatureStatus.UNAVAILABLE) {
                        call.reject("ai_device_unavailable");
                        return;
                    }
                    notifyListeners("downloadProgress", new JSObject().put("feature", feature).put("progress", 100));
                    call.resolve(new JSObject().put("state", mapFeatureStatus(status)));
                } catch (Exception | LinkageError err) {
                    call.reject(mapGenAIErrorCode(err));
                } finally {
                    if (summarizer != null) summarizer.close();
                }
                return;
            }
            String state = checkPromptApiStatus();
            if ("unavailable".equals(state)) {
                call.reject("ai_device_unavailable");
                return;
            }
            notifyListeners("downloadProgress", new JSObject().put("feature", feature).put("progress", 100));
            call.resolve(new JSObject().put("state", state));
        });
    }

    @PluginMethod
    public void summarize(PluginCall call) {
        String text = call.getString("text", "");
        String language = call.getString("language", "en");
        String requestId = call.getString("requestId", "summarize-" + System.nanoTime());
        if (Build.VERSION.SDK_INT < MIN_GENAI_SDK) {
            call.reject("ai_device_unavailable");
            return;
        }
        if (text.length() <= MIN_TEXT_CHARS) {
            call.reject("ai_text_too_short");
            return;
        }
        if (text.length() > MAX_TEXT_CHARS) {
            text = text.substring(0, MAX_TEXT_CHARS);
        }
        final String boundedText = text;
        if (!isSummarizationLanguageSupported(language)) {
            call.reject("ai_use_prompt_api");
            return;
        }
        Future<?> task = worker.submit(() -> {
            Summarizer summarizer = null;
            try {
                summarizer = createSummarizer();
                if (summarizer.checkFeatureStatus().get() == FeatureStatus.UNAVAILABLE) {
                    call.reject("ai_device_unavailable");
                    return;
                }
                if (Thread.currentThread().isInterrupted()) {
                    call.reject("ai_cancelled");
                    return;
                }
                String summary = summarizer.runInference(SummarizationRequest.builder(boundedText).build()).get().getSummary();
                call.resolve(new JSObject().put("summary", summary));
            } catch (Exception | LinkageError err) {
                call.reject(mapGenAIErrorCode(err));
            } finally {
                inFlight.remove(requestId);
                if (summarizer != null) summarizer.close();
            }
        });
        inFlight.put(requestId, task);
    }

    @PluginMethod
    public void generate(PluginCall call) {
        String prompt = call.getString("prompt", "");
        String requestId = call.getString("requestId", "generate-" + System.nanoTime());
        if (Build.VERSION.SDK_INT < MIN_GENAI_SDK) {
            call.reject("ai_device_unavailable");
            return;
        }
        if (prompt.trim().isEmpty() || prompt.length() > MAX_PROMPT_CHARS) {
            call.reject("ai_prompt_too_long");
            return;
        }
        Future<?> task = worker.submit(() -> {
            try {
                if (Thread.currentThread().isInterrupted()) {
                    call.reject("ai_cancelled");
                    return;
                }
                String text = runPromptApi(prompt);
                if (text.trim().isEmpty()) {
                    call.reject("ai_device_unavailable");
                    return;
                }
                call.resolve(new JSObject().put("text", text));
            } catch (Exception | LinkageError err) {
                call.reject(mapGenAIErrorCode(err));
            } finally {
                inFlight.remove(requestId);
            }
        });
        inFlight.put(requestId, task);
    }

    @PluginMethod
    public void cancel(PluginCall call) {
        String requestId = call.getString("requestId", "");
        boolean cancelled = false;
        if (canCancelRequest(inFlight, requestId)) {
            Future<?> task = inFlight.remove(requestId);
            if (task != null) {
                cancelled = task.cancel(true);
            }
        }
        call.resolve(new JSObject().put("cancelled", cancelled));
    }

    @Override
    protected void handleOnDestroy() {
        for (Future<?> task : inFlight.values()) {
            task.cancel(true);
        }
        inFlight.clear();
        worker.shutdownNow();
    }
}

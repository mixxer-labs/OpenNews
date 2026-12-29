package io.opennews.app;

import android.app.ActivityManager;
import android.content.Context;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.os.StatFs;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.ai.edge.litertlm.Backend;
import com.google.ai.edge.litertlm.Conversation;
import com.google.ai.edge.litertlm.ConversationConfig;
import com.google.ai.edge.litertlm.Engine;
import com.google.ai.edge.litertlm.EngineConfig;
import com.google.ai.edge.litertlm.Message;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * On-device LiteRT-LM model manager & inference plugin.
 * Stores verified `.litertlm` files app-internally in filesDir/models/ with
 * pinned Hugging Face commit URLs, SHA-256 verification, Wi-Fi-only default,
 * Range resume, pause/cancel/delete, off-main-thread inference, and auto-unload.
 */
@CapacitorPlugin(name = "LiteRtLm")
public class LiteRtLmPlugin extends Plugin {
    static final long STORAGE_SAFETY_MARGIN_BYTES = 512L * 1024L * 1024L;
    static final long MIN_RAM_E2B_BYTES = 5L * 1024L * 1024L * 1024L;
    static final long MIN_RAM_E4B_BYTES = 10L * 1024L * 1024L * 1024L;
    static final int MAX_PROMPT_CHARS = 16000;
    private static final int CONNECT_TIMEOUT_MS = 15000;
    private static final int READ_TIMEOUT_MS = 30000;

    static final class ModelSpec {
        final String id;
        final String fileName;
        final String url;
        final long expectedBytes;
        final String sha256;
        final String license;
        final long minRamBytes;

        ModelSpec(String id, String fileName, String url, long expectedBytes, String sha256, String license, long minRamBytes) {
            this.id = id;
            this.fileName = fileName;
            this.url = url;
            this.expectedBytes = expectedBytes;
            this.sha256 = sha256;
            this.license = license;
            this.minRamBytes = minRamBytes;
        }
    }

    static final Map<String, ModelSpec> ALLOWED_MODELS;
    static {
        Map<String, ModelSpec> map = new LinkedHashMap<>();
        map.put("gemma-4-e2b-it", new ModelSpec(
            "gemma-4-e2b-it",
            "gemma-4-E2B-it.litertlm",
            "https://huggingface.co/litert-community/gemma-4-E2B-it-litert-lm/resolve/c6a1202a829ddd234650c1adaebfa7215c935c8b/gemma-4-E2B-it.litertlm",
            2481831936L,
            "3bbd6af6e175fec302cf1a0ebbbf13a0dd15a446215e20abec980042d9f27415",
            "Apache-2.0",
            MIN_RAM_E2B_BYTES
        ));
        map.put("gemma-4-e4b-it", new ModelSpec(
            "gemma-4-e4b-it",
            "gemma-4-E4B-it.litertlm",
            "https://huggingface.co/litert-community/gemma-4-E4B-it-litert-lm/resolve/b36a48015f01c40eb6f973fc4dd3b7e67d1f734e/gemma-4-E4B-it.litertlm",
            3486040064L,
            "5fe10535721076d52470ace26f54952b1648fbbaf5e56f707e5432a74dc5bd1d",
            "Apache-2.0",
            MIN_RAM_E4B_BYTES
        ));
        ALLOWED_MODELS = Collections.unmodifiableMap(map);
    }

    private final ExecutorService downloadExecutor = Executors.newSingleThreadExecutor();
    private final ExecutorService inferenceExecutor = Executors.newSingleThreadExecutor();
    private final AtomicBoolean pauseRequested = new AtomicBoolean(false);
    private final AtomicBoolean cancelDownloadRequested = new AtomicBoolean(false);
    private final AtomicBoolean downloading = new AtomicBoolean(false);

    private volatile Engine activeEngine;
    private volatile String activeModelId;
    private volatile String activeBackendName;
    private volatile Conversation activeConversation;
    private volatile boolean gpuUnsupported;

    static String[] resolveBackendOrder(String preferredBackend, boolean gpuFailed) {
        if ("cpu".equalsIgnoreCase(preferredBackend) || gpuFailed) {
            return new String[] { "cpu" };
        }
        return new String[] { "gpu", "cpu" };
    }

    static boolean isAllowedModelId(String modelId) {
        return modelId != null && ALLOWED_MODELS.containsKey(modelId);
    }

    static boolean hasEnoughStorage(long freeBytes, long requiredBytes) {
        return freeBytes >= requiredBytes + STORAGE_SAFETY_MARGIN_BYTES;
    }

    static String computeSha256(File file) throws Exception {
        MessageDigest digest = MessageDigest.getInstance("SHA-256");
        byte[] buffer = new byte[64 * 1024];
        try (FileInputStream in = new FileInputStream(file)) {
            int read;
            while ((read = in.read(buffer)) != -1) {
                digest.update(buffer, 0, read);
            }
        }
        StringBuilder sb = new StringBuilder(64);
        for (byte b : digest.digest()) {
            sb.append(String.format(Locale.ROOT, "%02x", b & 0xff));
        }
        return sb.toString();
    }

    static String recommendedModelId(long totalRamBytes, long freeStorageBytes) {
        ModelSpec e2b = ALLOWED_MODELS.get("gemma-4-e2b-it");
        if (e2b == null || totalRamBytes < e2b.minRamBytes || !hasEnoughStorage(freeStorageBytes, e2b.expectedBytes)) {
            return null;
        }
        return e2b.id;
    }

    private File modelsDir() {
        File dir = new File(getContext().getFilesDir(), "models");
        if (!dir.exists()) {
            //noinspection ResultOfMethodCallIgnored
            dir.mkdirs();
        }
        return dir;
    }

    private long getTotalRamBytes() {
        try {
            ActivityManager am = (ActivityManager) getContext().getSystemService(Context.ACTIVITY_SERVICE);
            if (am == null) return 0L;
            ActivityManager.MemoryInfo info = new ActivityManager.MemoryInfo();
            am.getMemoryInfo(info);
            return info.totalMem;
        } catch (Exception ignored) {
            return 0L;
        }
    }

    private long getFreeStorageBytes() {
        try {
            StatFs stat = new StatFs(modelsDir().getAbsolutePath());
            return stat.getAvailableBytes();
        } catch (Exception ignored) {
            return 0L;
        }
    }

    private boolean isWifiConnected() {
        try {
            ConnectivityManager cm = (ConnectivityManager) getContext().getSystemService(Context.CONNECTIVITY_SERVICE);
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

    @PluginMethod
    public void getDeviceCapabilities(PluginCall call) {
        long ramBytes = getTotalRamBytes();
        long freeBytes = getFreeStorageBytes();
        boolean isWifi = isWifiConnected();
        String recommended = recommendedModelId(ramBytes, freeBytes);
        File dir = modelsDir();

        JSArray models = new JSArray();
        for (ModelSpec spec : ALLOWED_MODELS.values()) {
            File target = new File(dir, spec.fileName);
            File part = new File(dir, spec.fileName + ".part");
            boolean installed = target.isFile() && target.length() == spec.expectedBytes;
            long partialBytes = part.isFile() ? part.length() : 0L;
            models.put(new JSObject()
                .put("id", spec.id)
                .put("fileName", spec.fileName)
                .put("expectedBytes", spec.expectedBytes)
                .put("license", spec.license)
                .put("sha256", spec.sha256)
                .put("minRamBytes", spec.minRamBytes)
                .put("eligible", ramBytes >= spec.minRamBytes)
                .put("installed", installed)
                .put("partialBytes", partialBytes)
                .put("recommended", spec.id.equals(recommended)));
        }

        call.resolve(new JSObject()
            .put("supported", ramBytes >= MIN_RAM_E2B_BYTES)
            .put("totalRamBytes", ramBytes)
            .put("freeStorageBytes", freeBytes)
            .put("isWifi", isWifi)
            .put("loadedModelId", activeModelId)
            .put("backend", activeBackendName)
            .put("downloading", downloading.get())
            .put("models", models));
    }

    @PluginMethod
    public void downloadModel(PluginCall call) {
        String modelId = call.getString("modelId", "");
        boolean wifiOnly = call.getBoolean("wifiOnly", true);
        ModelSpec spec = ALLOWED_MODELS.get(modelId);
        if (spec == null) {
            call.reject("ai_invalid_model");
            return;
        }
        if (wifiOnly && !isWifiConnected()) {
            call.reject("ai_wifi_required");
            return;
        }
        File dir = modelsDir();
        File target = new File(dir, spec.fileName);
        if (target.isFile() && target.length() == spec.expectedBytes) {
            call.resolve(new JSObject().put("modelId", modelId).put("state", "installed").put("bytes", target.length()));
            return;
        }
        File part = new File(dir, spec.fileName + ".part");
        long existingBytes = part.isFile() ? part.length() : 0L;
        long remainingNeeded = Math.max(0L, spec.expectedBytes - existingBytes);
        if (!hasEnoughStorage(getFreeStorageBytes(), remainingNeeded)) {
            call.reject("ai_insufficient_storage");
            return;
        }
        if (!downloading.compareAndSet(false, true)) {
            call.reject("ai_download_in_progress");
            return;
        }

        pauseRequested.set(false);
        cancelDownloadRequested.set(false);

        downloadExecutor.execute(() -> {
            HttpURLConnection conn = null;
            try {
                long offset = part.isFile() ? part.length() : 0L;
                if (offset > spec.expectedBytes) {
                    //noinspection ResultOfMethodCallIgnored
                    part.delete();
                    offset = 0L;
                }
                URL currentUrl = new URL(spec.url);
                int redirects = 0;
                while (redirects < 6) {
                    conn = (HttpURLConnection) currentUrl.openConnection();
                    conn.setConnectTimeout(CONNECT_TIMEOUT_MS);
                    conn.setReadTimeout(READ_TIMEOUT_MS);
                    conn.setInstanceFollowRedirects(false);
                    if (offset > 0L) {
                        conn.setRequestProperty("Range", "bytes=" + offset + "-");
                    }
                    int code = conn.getResponseCode();
                    if (code == HttpURLConnection.HTTP_MOVED_PERM
                        || code == HttpURLConnection.HTTP_MOVED_TEMP
                        || code == HttpURLConnection.HTTP_SEE_OTHER
                        || code == 307 || code == 308) {
                        String loc = conn.getHeaderField("Location");
                        conn.disconnect();
                        if (loc == null || loc.isEmpty()) throw new IllegalStateException("Empty redirect");
                        URL next = new URL(currentUrl, loc);
                        if (!"https".equalsIgnoreCase(next.getProtocol())) {
                            throw new SecurityException("Non-HTTPS redirect blocked");
                        }
                        currentUrl = next;
                        redirects++;
                        continue;
                    }
                    boolean resumed = (code == HttpURLConnection.HTTP_PARTIAL && offset > 0L);
                    if (!resumed && code != HttpURLConnection.HTTP_OK) {
                        throw new IllegalStateException("HTTP " + code);
                    }
                    if (!resumed) {
                        offset = 0L;
                    }

                    long lastEmitMs = 0L;
                    long total = offset;
                    try (InputStream in = conn.getInputStream();
                         FileOutputStream out = new FileOutputStream(part, resumed)) {
                        byte[] buf = new byte[64 * 1024];
                        int read;
                        while ((read = in.read(buf)) != -1) {
                            if (cancelDownloadRequested.get()) {
                                out.flush();
                                //noinspection ResultOfMethodCallIgnored
                                part.delete();
                                emitProgress(modelId, 0L, spec.expectedBytes, "cancelled");
                                call.resolve(new JSObject().put("modelId", modelId).put("state", "cancelled"));
                                return;
                            }
                            if (pauseRequested.get()) {
                                out.flush();
                                emitProgress(modelId, total, spec.expectedBytes, "paused");
                                call.resolve(new JSObject().put("modelId", modelId).put("state", "paused").put("bytes", total));
                                return;
                            }
                            out.write(buf, 0, read);
                            total += read;
                            long now = System.currentTimeMillis();
                            if (now - lastEmitMs >= 250L || total == spec.expectedBytes) {
                                emitProgress(modelId, total, spec.expectedBytes, "downloading");
                                lastEmitMs = now;
                            }
                        }
                        out.flush();
                    }
                    break;
                }
                if (redirects >= 6) {
                    throw new IllegalStateException("Too many redirects");
                }

                if (part.length() != spec.expectedBytes) {
                    emitProgress(modelId, part.length(), spec.expectedBytes, "error");
                    call.reject("ai_size_mismatch");
                    return;
                }
                emitProgress(modelId, spec.expectedBytes, spec.expectedBytes, "verifying");
                String actualHash = computeSha256(part);
                if (!spec.sha256.equalsIgnoreCase(actualHash)) {
                    //noinspection ResultOfMethodCallIgnored
                    part.delete();
                    emitProgress(modelId, 0L, spec.expectedBytes, "error");
                    call.reject("ai_hash_mismatch");
                    return;
                }
                if (target.exists()) {
                    //noinspection ResultOfMethodCallIgnored
                    target.delete();
                }
                if (!part.renameTo(target)) {
                    throw new IllegalStateException("Failed to finalize model file");
                }
                emitProgress(modelId, spec.expectedBytes, spec.expectedBytes, "installed");
                call.resolve(new JSObject()
                    .put("modelId", modelId)
                    .put("state", "installed")
                    .put("bytes", target.length())
                    .put("sha256", actualHash));
            } catch (Exception err) {
                NativeDiagnostics.record(getContext(), "litertlm_download", err);
                call.reject("ai_download_failed");
            } finally {
                if (conn != null) conn.disconnect();
                downloading.set(false);
            }
        });
    }

    @PluginMethod
    public void pauseDownload(PluginCall call) {
        pauseRequested.set(true);
        call.resolve(new JSObject().put("paused", true));
    }

    @PluginMethod
    public void cancelDownload(PluginCall call) {
        cancelDownloadRequested.set(true);
        String modelId = call.getString("modelId", "");
        ModelSpec spec = ALLOWED_MODELS.get(modelId);
        if (spec != null && !downloading.get()) {
            File part = new File(modelsDir(), spec.fileName + ".part");
            if (part.exists()) {
                //noinspection ResultOfMethodCallIgnored
                part.delete();
            }
        }
        call.resolve(new JSObject().put("cancelled", true));
    }

    @PluginMethod
    public void deleteModel(PluginCall call) {
        String modelId = call.getString("modelId", "");
        ModelSpec spec = ALLOWED_MODELS.get(modelId);
        if (spec == null) {
            call.reject("ai_invalid_model");
            return;
        }
        if (modelId.equals(activeModelId)) {
            unloadEngine();
        }
        File dir = modelsDir();
        boolean removed = false;
        File target = new File(dir, spec.fileName);
        File part = new File(dir, spec.fileName + ".part");
        if (target.exists()) removed = target.delete() || removed;
        if (part.exists()) removed = part.delete() || removed;
        call.resolve(new JSObject().put("deleted", removed));
    }

    private void emitProgress(String modelId, long bytes, long totalBytes, String state) {
        int pct = totalBytes > 0L ? (int) Math.min(100L, Math.round((bytes * 100.0) / totalBytes)) : 0;
        notifyListeners("downloadProgress", new JSObject()
            .put("modelId", modelId)
            .put("bytes", bytes)
            .put("totalBytes", totalBytes)
            .put("progress", pct)
            .put("state", state));
    }

    private void unloadEngine() {
        Conversation conv = activeConversation;
        activeConversation = null;
        if (conv != null) {
            try {
                conv.cancelProcess();
            } catch (Exception ignored) {
                // Best-effort
            }
            try {
                conv.close();
            } catch (Exception ignored) {
                // Best-effort
            }
        }
        Engine eng = activeEngine;
        activeEngine = null;
        activeModelId = null;
        activeBackendName = null;
        if (eng != null) {
            try {
                eng.close();
            } catch (Exception ignored) {
                // Best-effort
            }
        }
    }

    private Engine ensureEngine(ModelSpec spec, String preferredBackend) {
        if (activeEngine != null && spec.id.equals(activeModelId)) {
            return activeEngine;
        }
        unloadEngine();
        File modelFile = new File(modelsDir(), spec.fileName);
        if (!modelFile.isFile() || modelFile.length() != spec.expectedBytes) {
            throw new IllegalStateException("ai_model_missing");
        }
        String cachePath = new File(getContext().getCacheDir(), "litertlm").getAbsolutePath();
        //noinspection ResultOfMethodCallIgnored
        new File(cachePath).mkdirs();

        String[] backendOrder = resolveBackendOrder(preferredBackend, gpuUnsupported);

        RuntimeException lastError = null;
        for (String name : backendOrder) {
            Engine candidate = null;
            try {
                Backend backend = "gpu".equals(name) ? new Backend.GPU() : new Backend.CPU();
                EngineConfig config = new EngineConfig(
                    modelFile.getAbsolutePath(),
                    backend,
                    null,
                    null,
                    2048,
                    null,
                    cachePath
                );
                candidate = new Engine(config);
                candidate.initialize();
                activeEngine = candidate;
                activeModelId = spec.id;
                activeBackendName = name;
                return candidate;
            } catch (RuntimeException err) {
                lastError = err;
                if ("gpu".equals(name)) {
                    gpuUnsupported = true;
                }
                if (candidate != null) {
                    try {
                        candidate.close();
                    } catch (Exception ignored) {
                        // Best-effort cleanup
                    }
                }
            }
        }
        throw lastError != null ? lastError : new IllegalStateException("ai_device_unavailable");
    }

    private String runInferenceOnce(Engine engine, String prompt) {
        Conversation conv = null;
        try {
            conv = engine.createConversation(new ConversationConfig());
            activeConversation = conv;
            Message reply = conv.sendMessage(prompt);
            return reply == null || reply.getContents() == null ? "" : reply.getContents().toString();
        } finally {
            if (conv != null) {
                if (activeConversation == conv) activeConversation = null;
                try {
                    conv.close();
                } catch (Exception ignored) {
                    // Best-effort
                }
            }
        }
    }

    @PluginMethod
    public void generate(PluginCall call) {
        String modelId = call.getString("modelId", "gemma-4-e2b-it");
        String prompt = call.getString("prompt", "");
        String backend = call.getString("backend", "gpu");
        ModelSpec spec = ALLOWED_MODELS.get(modelId);
        if (spec == null) {
            call.reject("ai_invalid_model");
            return;
        }
        if (prompt == null || prompt.trim().isEmpty() || prompt.length() > MAX_PROMPT_CHARS) {
            call.reject("ai_prompt_too_long");
            return;
        }
        final String boundedPrompt = prompt.trim();
        inferenceExecutor.execute(() -> {
            long startMs = System.currentTimeMillis();
            try {
                Engine engine = ensureEngine(spec, backend);
                long afterLoadMs = System.currentTimeMillis();
                String text;
                try {
                    text = runInferenceOnce(engine, boundedPrompt);
                } catch (Exception | LinkageError gpuErr) {
                    if (!"gpu".equals(activeBackendName)) {
                        throw gpuErr;
                    }
                    // GPU initialized cleanly but failed during inference (observed on Honor Magic 9 Pro Max / API 37).
                    NativeDiagnostics.record(getContext(), "litertlm_gpu_fallback", gpuErr);
                    gpuUnsupported = true;
                    unloadEngine();
                    Engine cpuEngine = ensureEngine(spec, "cpu");
                    afterLoadMs = System.currentTimeMillis();
                    text = runInferenceOnce(cpuEngine, boundedPrompt);
                }
                long totalMs = System.currentTimeMillis() - startMs;
                call.resolve(new JSObject()
                    .put("text", text)
                    .put("modelId", spec.id)
                    .put("backend", activeBackendName)
                    .put("loadMs", afterLoadMs - startMs)
                    .put("latencyMs", totalMs));
            } catch (OutOfMemoryError oom) {
                unloadEngine();
                NativeDiagnostics.record(getContext(), "litertlm_oom", oom);
                call.reject("ai_oom");
            } catch (Exception | LinkageError err) {
                NativeDiagnostics.record(getContext(), "litertlm_generate", err);
                call.reject("ai_device_unavailable");
            }
        });
    }

    @PluginMethod
    public void cancel(PluginCall call) {
        Conversation conv = activeConversation;
        boolean cancelled = false;
        if (conv != null) {
            try {
                conv.cancelProcess();
                cancelled = true;
            } catch (Exception ignored) {
                // Best-effort
            }
        }
        call.resolve(new JSObject().put("cancelled", cancelled));
    }

    @PluginMethod
    public void unload(PluginCall call) {
        inferenceExecutor.execute(() -> {
            unloadEngine();
            call.resolve(new JSObject().put("unloaded", true));
        });
    }

    @Override
    protected void handleOnStop() {
        super.handleOnStop();
        inferenceExecutor.execute(this::unloadEngine);
    }

    @Override
    protected void handleOnDestroy() {
        pauseRequested.set(true);
        unloadEngine();
        downloadExecutor.shutdownNow();
        inferenceExecutor.shutdownNow();
        super.handleOnDestroy();
    }
}

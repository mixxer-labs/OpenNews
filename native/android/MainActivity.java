package io.opennews.app;

import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import android.view.Display;
import android.view.Window;
import android.view.WindowManager;
import java.net.URI;
import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.json.JSONObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    private static final Pattern FIRST_HTTP_URL = Pattern.compile("https?://[^\\s<>\"')]+", Pattern.CASE_INSENSITIVE);

    static String extractSafeSharedUrl(String raw) {
        if (raw == null || raw.trim().isEmpty()) return null;
        Matcher matcher = FIRST_HTTP_URL.matcher(raw.trim());
        if (!matcher.find()) return null;
        String candidate = matcher.group();
        if (candidate.length() > 2000) return null;
        try {
            URI uri = new URI(candidate);
            String scheme = uri.getScheme() == null ? "" : uri.getScheme().toLowerCase(Locale.ROOT);
            if (!"http".equals(scheme) && !"https".equals(scheme)) return null;
            if (uri.getUserInfo() != null && !uri.getUserInfo().isEmpty()) return null;
            String host = uri.getHost() == null ? "" : uri.getHost().toLowerCase(Locale.ROOT);
            if (host.isEmpty() || "localhost".equals(host) || host.endsWith(".localhost") || host.endsWith(".local")) {
                return null;
            }
            if (host.equals("0.0.0.0") || host.equals("::1") || host.startsWith("127.")
                || host.startsWith("10.") || host.startsWith("192.168.") || host.startsWith("169.254.")
                || host.matches("^172\\.(1[6-9]|2[0-9]|3[0-1])\\..*")) {
                return null;
            }
            return uri.toASCIIString();
        } catch (Exception ignored) {
            return null;
        }
    }

    private Runnable pendingShareDispatch;
    private WebView pendingShareWebView;

    private void clearPendingShareDispatch() {
        if (pendingShareWebView != null && pendingShareDispatch != null) {
            pendingShareWebView.removeCallbacks(pendingShareDispatch);
        }
        pendingShareDispatch = null;
        pendingShareWebView = null;
    }

    private void dispatchShareIntent(Intent intent) {
        if (isFinishing() || isDestroyed()) return;
        if (intent == null || !Intent.ACTION_SEND.equals(intent.getAction())) return;
        String type = intent.getType();
        if (type == null || !type.startsWith("text/")) return;
        String safeUrl = extractSafeSharedUrl(intent.getStringExtra(Intent.EXTRA_TEXT));
        if (safeUrl == null) return;
        String subject = intent.getStringExtra(Intent.EXTRA_SUBJECT);
        WebView view = getBridge() == null ? null : getBridge().getWebView();
        if (view == null) return;
        clearPendingShareDispatch();
        String js = "window.dispatchEvent(new CustomEvent('opennews-share-target',{detail:{url:"
            + JSONObject.quote(safeUrl)
            + (subject != null && !subject.isEmpty() ? ",title:" + JSONObject.quote(subject) : "")
            + "}}));";
        pendingShareWebView = view;
        pendingShareDispatch = () -> {
            pendingShareDispatch = null;
            pendingShareWebView = null;
            if (isFinishing() || isDestroyed()) return;
            view.evaluateJavascript(js, null);
        };
        view.postDelayed(pendingShareDispatch, 600);
    }

    @Override
    protected void onCreate(Bundle state) {
        registerPlugin(ArticleShare.class);
        registerPlugin(LocalTranslation.class);
        registerPlugin(LocalSummary.class);
        registerPlugin(LocalAI.class);
        registerPlugin(LiteRtLmPlugin.class);
        registerPlugin(NewsPush.class);
        registerPlugin(NewsWidget.class);
        registerPlugin(BriefingSpeech.class);
        registerPlugin(DailyBriefing.class);
        registerPlugin(AndroidAutoSync.class);
        registerPlugin(NativeAudioPlayer.class);
        registerPlugin(SafeFetch.class);
        registerPlugin(OpenNewsHaptics.class);
        super.onCreate(state);
        enableHighRefreshRate();
        // Only dispatch the launch share intent on fresh creation so rotation,
        // foldable posture changes, and process-death recreation do not replay it.
        if (state == null) {
            dispatchShareIntent(getIntent());
        }
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                WebView view = getBridge() == null ? null : getBridge().getWebView();
                if (view == null) {
                    fallBack();
                    return;
                }
                view.evaluateJavascript(
                    "Boolean(window.history.state?.openNews) && (window.history.back(), true)",
                    handled -> {
                        if (isFinishing() || isDestroyed()) return;
                        if (!"true".equals(handled)) fallBack();
                    }
                );
            }

            private void fallBack() {
                if (isFinishing() || isDestroyed()) return;
                setEnabled(false);
                getOnBackPressedDispatcher().onBackPressed();
                setEnabled(true);
            }
        });
    }

    private void enableHighRefreshRate() {
        try {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) return;
            Window window = getWindow();
            if (window == null) return;
            Display display = Build.VERSION.SDK_INT >= Build.VERSION_CODES.R
                ? getDisplay()
                : getWindowManager().getDefaultDisplay();
            if (display == null) return;
            Display.Mode current = display.getMode();
            Display.Mode best = current;
            for (Display.Mode mode : display.getSupportedModes()) {
                if (mode.getPhysicalWidth() == current.getPhysicalWidth()
                    && mode.getPhysicalHeight() == current.getPhysicalHeight()
                    && mode.getRefreshRate() > best.getRefreshRate()) {
                    best = mode;
                }
            }
            if (best.getModeId() != current.getModeId()) {
                WindowManager.LayoutParams lp = window.getAttributes();
                lp.preferredDisplayModeId = best.getModeId();
                window.setAttributes(lp);
            }
        } catch (Throwable ignored) {
            // Leave system refresh-rate policy intact on unsupported devices.
        }
    }

    @Override
    public void onDestroy() {
        clearPendingShareDispatch();
        super.onDestroy();
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        dispatchShareIntent(intent);
    }

    @CapacitorPlugin(name = "ArticleShare")
    public static class ArticleShare extends Plugin {
        @PluginMethod
        public void share(PluginCall call) {
            String title = call.getString("title", "");
            String url = call.getString("url", "");
            if (url.isEmpty()) {
                call.reject("Artikel-Link fehlt");
                return;
            }
            android.app.Activity activity = getActivity();
            if (activity == null || activity.isFinishing() || activity.isDestroyed()) {
                call.reject("Teilen gerade nicht möglich");
                return;
            }
            activity.runOnUiThread(() -> {
                if (activity.isFinishing() || activity.isDestroyed()) {
                    call.reject("Teilen gerade nicht möglich");
                    return;
                }
                Intent send = new Intent(Intent.ACTION_SEND)
                    .setType("text/plain")
                    .putExtra(Intent.EXTRA_SUBJECT, title)
                    .putExtra(Intent.EXTRA_TEXT, url);
                try {
                    activity.startActivity(Intent.createChooser(send, null));
                    call.resolve();
                } catch (RuntimeException error) {
                    call.reject("Teilen gerade nicht möglich", error);
                }
            });
        }
    }
}

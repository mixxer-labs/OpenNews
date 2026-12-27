package io.opennews.app;

import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Backwards-compatible alias for {@link LocalAI}.
 */
@CapacitorPlugin(name = "LocalSummary")
public class LocalSummary extends LocalAI {
    @Override
    @PluginMethod
    public void availability(PluginCall call) {
        super.status(call);
    }

    @Override
    @PluginMethod
    public void summarize(PluginCall call) {
        super.summarize(call);
    }
}

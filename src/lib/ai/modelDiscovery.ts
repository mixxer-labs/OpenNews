import type { AIProviderId } from '../../types/news';

export type ModelTier = 'fast' | 'balanced' | 'best';

export interface DiscoveredModel {
  id: string;
  label: string;
  tier?: ModelTier;
}

const EXCLUDED_MODEL_RE = /(embed|tts|whisper|audio|realtime|moderation|dall-e|image|imagen|veo|sora|rerank|transcribe)/i;

function classifyTier(id: string): ModelTier | undefined {
  const lower = id.toLowerCase();
  if (/(?:^|[-_/:.])(lite|mini|nano|haiku|small|flash-lite|3b|7b|8b)(?:$|[-_/:.])/.test(lower)) return 'fast';
  if (/(?:^|[-_/:.])(opus|large|pro|ultra|astra|sol|70b|72b)(?:$|[-_/:.])/.test(lower)) return 'best';
  if (/(?:^|[-_/:.])(flash|sonnet|medium|terra|luna|chat|instruct)(?:$|[-_/:.])/.test(lower)) return 'balanced';
  return undefined;
}

export function tagRecommendedModels(models: DiscoveredModel[]): DiscoveredModel[] {
  const used = new Set<ModelTier>();
  return models.map(model => {
    const candidate = classifyTier(model.id);
    if (candidate && !used.has(candidate)) {
      used.add(candidate);
      return { ...model, tier: candidate };
    }
    return { ...model };
  });
}

export function parseProviderModelsResponse(provider: AIProviderId, payload: unknown): DiscoveredModel[] {
  if (!payload || typeof payload !== 'object') return [];
  const obj = payload as Record<string, unknown>;
  let rawItems: Array<{ id: string; label?: string }> = [];

  if (provider === 'google' && Array.isArray(obj.models)) {
    rawItems = obj.models
      .filter((m): m is Record<string, unknown> => Boolean(m && typeof m === 'object'))
      .filter(m => {
        const methods = m.supportedGenerationMethods;
        return !Array.isArray(methods) || methods.includes('generateContent');
      })
      .map(m => ({
        id: String(m.name ?? '').replace(/^models\//, ''),
        label: typeof m.displayName === 'string' && m.displayName.trim() ? m.displayName.trim() : undefined,
      }));
  } else if (Array.isArray(obj.models)) {
    // Ollama /api/tags shape
    rawItems = obj.models
      .filter((m): m is Record<string, unknown> => Boolean(m && typeof m === 'object'))
      .map(m => ({
        id: String(m.name ?? m.model ?? m.id ?? ''),
        label: typeof m.name === 'string' ? m.name : undefined,
      }));
  } else if (Array.isArray(obj.data)) {
    rawItems = obj.data
      .filter((m): m is Record<string, unknown> => Boolean(m && typeof m === 'object'))
      .map(m => ({
        id: String(m.id ?? ''),
        label: typeof m.display_name === 'string' && m.display_name.trim() ? m.display_name.trim() : undefined,
      }));
  }

  const seen = new Set<string>();
  const filtered: DiscoveredModel[] = [];
  for (const item of rawItems) {
    const id = item.id.trim();
    if (!id || seen.has(id) || EXCLUDED_MODEL_RE.test(id)) continue;
    seen.add(id);
    filtered.push({ id, label: item.label ?? id });
  }
  return tagRecommendedModels(filtered);
}

export function resolveModelsListEndpoint(provider: AIProviderId, customEndpoint?: string): string | null {
  switch (provider) {
    case 'google': return 'https://generativelanguage.googleapis.com/v1beta/models';
    case 'openai': return 'https://api.openai.com/v1/models';
    case 'anthropic': return 'https://api.anthropic.com/v1/models';
    case 'mistral': return 'https://api.mistral.ai/v1/models';
    case 'custom': {
      const base = (customEndpoint ?? '').trim();
      if (!base) return null;
      try {
        const url = new URL(base);
        if (url.pathname.endsWith('/chat/completions')) {
          url.pathname = url.pathname.replace(/\/chat\/completions$/, '/models');
        } else if (url.pathname.endsWith('/api/chat') || url.pathname.endsWith('/api/generate')) {
          url.pathname = '/api/tags';
        } else {
          url.pathname = '/v1/models';
        }
        return url.toString();
      } catch {
        return null;
      }
    }
    case 'device': return null;
  }
}

export async function fetchProviderModels(
  provider: AIProviderId,
  apiKey: string,
  customEndpoint?: string,
  signal?: AbortSignal,
): Promise<DiscoveredModel[]> {
  const endpoint = resolveModelsListEndpoint(provider, customEndpoint);
  if (!endpoint) return [];
  const headers: Record<string, string> = {};
  const trimmedKey = apiKey.trim();
  if (provider === 'google' && trimmedKey) {
    headers['x-goog-api-key'] = trimmedKey;
  } else if (provider === 'anthropic' && trimmedKey) {
    headers['x-api-key'] = trimmedKey;
    headers['anthropic-version'] = '2023-06-01';
    headers['anthropic-dangerous-direct-browser-access'] = 'true';
  } else if (trimmedKey) {
    headers.Authorization = `Bearer ${trimmedKey}`;
  }

  const res = await fetch(endpoint, { method: 'GET', headers, signal });
  if (!res.ok) throw new Error('ai_upstream_failed');
  const json: unknown = await res.json();
  return parseProviderModelsResponse(provider, json);
}

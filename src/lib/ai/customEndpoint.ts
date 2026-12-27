import { isSafeClientHttpUrl } from '../api/clientHttpUrl';

export type CustomEndpointPresetId = 'ollama' | 'lmstudio' | 'openai-compat';

export interface CustomEndpointPreset {
  id: CustomEndpointPresetId;
  label: string;
  desktopUrl: string;
  defaultModel: string;
  corsHint: string;
}

export const CUSTOM_ENDPOINT_PRESETS: readonly CustomEndpointPreset[] = [
  {
    id: 'ollama',
    label: 'Ollama',
    desktopUrl: 'http://localhost:11434/v1/chat/completions',
    defaultModel: 'qwen2.5:7b',
    corsHint: 'Starte Ollama mit OLLAMA_ORIGINS="*" (oder deiner App-Domain), damit der Browser direkt zugreifen darf.',
  },
  {
    id: 'lmstudio',
    label: 'LM Studio',
    desktopUrl: 'http://localhost:1234/v1/chat/completions',
    defaultModel: 'local-model',
    corsHint: 'Aktiviere im LM-Studio-Server die Option „Enable CORS“, damit OpenNews den Endpunkt direkt erreicht.',
  },
  {
    id: 'openai-compat',
    label: 'OpenAI-kompatibel',
    desktopUrl: 'https://openrouter.ai/api/v1/chat/completions',
    defaultModel: 'google/gemini-3.8-flash',
    corsHint: 'Nutze einen OpenAI-kompatiblen HTTPS-Endpunkt (/v1/chat/completions).',
  },
];

const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '::1']);

export function isPrivateLanIpv4(hostname: string): boolean {
  const clean = hostname.trim().toLowerCase().replace(/^\[|\]$/g, '').replace(/\.$/, '');
  const parts = clean.split('.');
  if (parts.length !== 4) return false;
  const nums = parts.map(p => (/^\d{1,3}$/.test(p) ? Number(p) : -1));
  if (nums.some(n => n < 0 || n > 255)) return false;
  if (nums[0] === 10) return true;
  if (nums[0] === 192 && nums[1] === 168) return true;
  if (nums[0] === 172 && nums[1] >= 16 && nums[1] <= 31) return true;
  return false;
}

export type EndpointValidationReason =
  | 'ok'
  | 'empty'
  | 'invalid_url'
  | 'has_credentials'
  | 'android_localhost'
  | 'android_lan_requires_opt_in'
  | 'http_not_allowed';

export interface EndpointValidationResult {
  allowed: boolean;
  reason: EndpointValidationReason;
  warning?: string;
}

export function validateCustomAIEndpoint(
  endpoint: string,
  options: { isAndroid?: boolean; allowLanHttpOnAndroid?: boolean } = {},
): EndpointValidationResult {
  const trimmed = endpoint.trim();
  if (!trimmed) return { allowed: false, reason: 'empty' };

  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return { allowed: false, reason: 'invalid_url' };
  }
  if (url.username || url.password) {
    return { allowed: false, reason: 'has_credentials' };
  }

  const rawHost = url.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (!rawHost || rawHost.includes('..')) {
    return { allowed: false, reason: 'invalid_url' };
  }
  const host = rawHost.replace(/\.$/, '');

  if (url.protocol === 'https:') {
    if (options.isAndroid && LOOPBACK_HOSTS.has(host)) {
      return {
        allowed: false,
        reason: 'android_localhost',
        warning: 'Auf Android zeigt localhost auf das Telefon selbst. Nutze eine LAN- oder HTTPS-Adresse deines Servers.',
      };
    }
    return isSafeClientHttpUrl(trimmed)
      ? { allowed: true, reason: 'ok' }
      : { allowed: false, reason: 'invalid_url' };
  }

  if (url.protocol === 'http:') {
    if (LOOPBACK_HOSTS.has(host)) {
      if (options.isAndroid) {
        return {
          allowed: false,
          reason: 'android_localhost',
          warning: 'Auf Android zeigt localhost auf das Telefon selbst. Nutze die HTTPS- oder LAN-Adresse deines Computers.',
        };
      }
      return { allowed: true, reason: 'ok' };
    }
    if (options.isAndroid && isPrivateLanIpv4(host)) {
      if (options.allowLanHttpOnAndroid) {
        return {
          allowed: true,
          reason: 'ok',
          warning: 'Unverschlüsseltes HTTP im lokalen Netzwerk: nur im vertrauenswürdigen Heim-WLAN verwenden.',
        };
      }
      return {
        allowed: false,
        reason: 'android_lan_requires_opt_in',
        warning: 'Privates LAN-HTTP ist standardmäßig aus Sicherheitsgründen blockiert. Nutze HTTPS oder aktiviere die LAN-Ausnahme.',
      };
    }
    return { allowed: false, reason: 'http_not_allowed' };
  }

  return { allowed: false, reason: 'invalid_url' };
}

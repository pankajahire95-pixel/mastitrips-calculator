import { MasterHotel } from '../types';

export type CloudProviderType = 'none' | 'firebase' | 'supabase' | 'custom';

export interface CloudSyncConfig {
  provider: CloudProviderType;
  url: string;
  apiKey?: string;
}

export type CloudSyncStatus = 'local' | 'syncing' | 'synced' | 'error';

const CLOUD_CONFIG_KEY = 'mastitrips_cloud_sync_config_v1';

export function loadCloudSyncConfig(): CloudSyncConfig {
  // 1. Check build-time environment variables first (for deployed multi-device access)
  const envProvider = import.meta.env.VITE_CLOUD_SYNC_PROVIDER as CloudProviderType | undefined;
  const envUrl = import.meta.env.VITE_CLOUD_SYNC_URL as string | undefined;
  const envKey = import.meta.env.VITE_CLOUD_SYNC_KEY as string | undefined;

  try {
    const raw = localStorage.getItem(CLOUD_CONFIG_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as CloudSyncConfig;
      if (parsed && parsed.provider && parsed.provider !== 'none' && parsed.url?.trim()) {
        return parsed;
      }
    }
  } catch (err) {
    console.error('Failed to read cloud sync config:', err);
  }

  if (envProvider && envProvider !== 'none' && envUrl) {
    return {
      provider: envProvider,
      url: envUrl,
      apiKey: envKey || '',
    };
  }

  return { provider: 'none', url: '', apiKey: '' };
}

export function saveCloudSyncConfig(config: CloudSyncConfig): void {
  try {
    localStorage.setItem(CLOUD_CONFIG_KEY, JSON.stringify(config));
  } catch (err) {
    console.error('Failed to save cloud sync config:', err);
  }
}

export function isCloudConfigured(config: CloudSyncConfig): boolean {
  return config.provider !== 'none' && Boolean(config.url.trim());
}

function normalizeFirebaseUrl(baseUrl: string, apiKey?: string): string {
  const clean = baseUrl.trim().replace(/\/+$/, '');
  const endpoint = clean.endsWith('.json') ? clean : `${clean}/mastitrips/hotel_master.json`;
  if (apiKey && apiKey.trim()) {
    const sep = endpoint.includes('?') ? '&' : '?';
    return `${endpoint}${sep}auth=${encodeURIComponent(apiKey.trim())}`;
  }
  return endpoint;
}

export async function pullMasterHotelsFromCloud(config: CloudSyncConfig): Promise<MasterHotel[] | null> {
  if (!isCloudConfigured(config)) return null;

  if (config.provider === 'firebase') {
    const res = await fetch(normalizeFirebaseUrl(config.url, config.apiKey));
    if (!res.ok) throw new Error(`Firebase pull failed (${res.status})`);
    const data = await res.json();
    if (!data) return [];
    if (Array.isArray(data)) return data;
    if (Array.isArray(data.hotels)) return data.hotels;
    return Object.values(data);
  }

  if (config.provider === 'supabase') {
    const cleanUrl = config.url.trim().replace(/\/+$/, '');
    const key = (config.apiKey || '').trim();
    const res = await fetch(`${cleanUrl}/rest/v1/mastitrips_store?id=eq.hotel_master&select=data`, {
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
      },
    });
    if (!res.ok) throw new Error(`Supabase pull failed (${res.status})`);
    const rows = await res.json();
    if (Array.isArray(rows) && rows.length > 0 && Array.isArray(rows[0].data)) {
      return rows[0].data;
    }
    return [];
  }

  // Custom REST / Google Apps Script endpoint
  const headers: Record<string, string> = {};
  if (config.apiKey?.trim()) {
    headers['Authorization'] = `Bearer ${config.apiKey.trim()}`;
  }
  const res = await fetch(config.url.trim(), { headers });
  if (!res.ok) throw new Error(`Cloud pull failed (${res.status})`);
  const data = await res.json();
  if (Array.isArray(data)) return data;
  if (data && Array.isArray(data.hotels)) return data.hotels;
  return null;
}

export async function pushMasterHotelsToCloud(
  config: CloudSyncConfig,
  hotels: MasterHotel[]
): Promise<void> {
  if (!isCloudConfigured(config)) return;

  if (config.provider === 'firebase') {
    const res = await fetch(normalizeFirebaseUrl(config.url, config.apiKey), {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(hotels),
    });
    if (!res.ok) throw new Error(`Firebase push failed (${res.status})`);
    return;
  }

  if (config.provider === 'supabase') {
    const cleanUrl = config.url.trim().replace(/\/+$/, '');
    const key = (config.apiKey || '').trim();
    const res = await fetch(`${cleanUrl}/rest/v1/mastitrips_store`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: key,
        Authorization: `Bearer ${key}`,
        Prefer: 'resolution=merge-duplicates',
      },
      body: JSON.stringify({
        id: 'hotel_master',
        data: hotels,
        updated_at: new Date().toISOString(),
      }),
    });
    if (!res.ok) throw new Error(`Supabase push failed (${res.status})`);
    return;
  }

  // Custom REST / Google Apps Script endpoint
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (config.apiKey?.trim()) {
    headers['Authorization'] = `Bearer ${config.apiKey.trim()}`;
  }
  const res = await fetch(config.url.trim(), {
    method: 'POST',
    headers,
    body: JSON.stringify({ hotels, updatedAt: new Date().toISOString() }),
  });
  if (!res.ok) throw new Error(`Cloud push failed (${res.status})`);
}

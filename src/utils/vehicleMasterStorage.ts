import { MasterVehicleRoute, VehicleType } from '../types';
import { getSeedMasterVehicles } from '../demo/vehicleMasterSeed';
import { CloudSyncConfig, isCloudConfigured } from './hotelMasterCloud';

const VEHICLE_MASTER_KEY = 'mastitrips_vehicle_master_v1';

export type MasterVehicleSlot = 'sedan' | 'muv' | 'crysta' | 'tt12' | 'tt17' | 'urbania';

export const VEHICLE_SLOT_META: Record<
  MasterVehicleSlot,
  { label: string; shortLabel: string; vehicleType: VehicleType; vehicleName: string; seats: string }
> = {
  sedan: { label: 'Sedan', shortLabel: 'Sedan', vehicleType: 'Sedan', vehicleName: 'Sedan (Dzire / Etios)', seats: '4 Pax' },
  muv: { label: 'MUV (Ertiga)', shortLabel: 'MUV', vehicleType: 'Ertiga', vehicleName: 'MUV / Ertiga', seats: '6 Pax' },
  crysta: { label: 'Innova Crysta', shortLabel: 'Crysta', vehicleType: 'Innova Crysta', vehicleName: 'Innova Crysta', seats: '6-7 Pax' },
  tt12: { label: 'T.T 12 Seater', shortLabel: 'T.T 12', vehicleType: 'Tempo Traveller', vehicleName: 'Tempo Traveller 12 Seater', seats: '12 Pax' },
  tt17: { label: 'T.T 17 Seater', shortLabel: 'T.T 17', vehicleType: 'Tempo Traveller', vehicleName: 'Tempo Traveller 17 Seater', seats: '17 Pax' },
  urbania: { label: 'Force Urbania', shortLabel: 'Urbania', vehicleType: 'Urbania', vehicleName: 'Force Urbania', seats: '12-17 Pax' },
};

export function loadMasterVehicles(): MasterVehicleRoute[] {
  try {
    const raw = localStorage.getItem(VEHICLE_MASTER_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch (err) {
    console.error('Error loading vehicle master database:', err);
  }
  const seeded = getSeedMasterVehicles();
  saveMasterVehicles(seeded);
  return seeded;
}

export function saveMasterVehicles(routes: MasterVehicleRoute[]): void {
  try {
    localStorage.setItem(VEHICLE_MASTER_KEY, JSON.stringify(routes));
  } catch (err) {
    console.error('Error saving vehicle master database:', err);
  }
}

export function upsertMasterVehicle(
  routes: MasterVehicleRoute[],
  route: MasterVehicleRoute
): MasterVehicleRoute[] {
  const now = new Date().toISOString();
  const idx = routes.findIndex((r) => r.id === route.id);
  const updated: MasterVehicleRoute = {
    ...route,
    updatedAt: now,
    createdAt: idx >= 0 ? routes[idx].createdAt : route.createdAt || now,
  };
  const next = [...routes];
  if (idx >= 0) {
    next[idx] = updated;
  } else {
    next.unshift(updated);
  }
  saveMasterVehicles(next);
  return next;
}

export function deleteMasterVehicle(routes: MasterVehicleRoute[], id: string): MasterVehicleRoute[] {
  const next = routes.filter((r) => r.id !== id);
  saveMasterVehicles(next);
  return next;
}

export function toggleMasterVehicleActive(routes: MasterVehicleRoute[], id: string): MasterVehicleRoute[] {
  const now = new Date().toISOString();
  const next = routes.map((r) => (r.id === id ? { ...r, isActive: !r.isActive, updatedAt: now } : r));
  saveMasterVehicles(next);
  return next;
}

export function parseDurationDays(duration: string, fallback = 1): number {
  const dayMatch = duration.match(/(\d+)\s*D(?:AY)?/i);
  if (dayMatch) return Math.max(1, parseInt(dayMatch[1], 10));
  const nightMatch = duration.match(/(\d+)\s*N/i);
  if (nightMatch) return Math.max(1, parseInt(nightMatch[1], 10) + 1);
  return fallback;
}

/**
 * Smart IQ-200 route scorer: ranks routes matching the package destination & days first.
 */
export function scoreVehicleRouteMatch(
  route: MasterVehicleRoute,
  packageDestination: string,
  packageDays: number
): number {
  let score = 0;
  const destTokens = packageDestination
    .toLowerCase()
    .split(/[\s,\-/–&]+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 3);

  const routeText = `${route.destination} ${route.pickupPoint} ${route.dropPoint} ${route.region}`.toLowerCase();
  for (const token of destTokens) {
    if (routeText.includes(token)) score += 10;
  }

  const routeDays = parseDurationDays(route.duration, 0);
  if (routeDays > 0 && packageDays > 0) {
    if (routeDays === packageDays) score += 8;
    else if (Math.abs(routeDays - packageDays) === 1) score += 3;
  }
  return score;
}

function getVehicleFirebaseUrl(config: CloudSyncConfig): string {
  const base = config.url.trim().replace(/\/+$/, '').replace(/\.json$/, '');
  const endpoint = `${base}/mastitrips/vehicle_master.json`;
  if (config.apiKey?.trim()) {
    return `${endpoint}?auth=${encodeURIComponent(config.apiKey.trim())}`;
  }
  return endpoint;
}

export async function pullMasterVehiclesFromCloud(
  config: CloudSyncConfig
): Promise<MasterVehicleRoute[] | null> {
  if (!isCloudConfigured(config) || config.provider !== 'firebase') return null;
  const res = await fetch(getVehicleFirebaseUrl(config));
  if (!res.ok) throw new Error(`Vehicle Master pull failed (${res.status})`);
  const data = await res.json();
  if (!data) return [];
  if (Array.isArray(data)) return data;
  return Object.values(data);
}

export async function pushMasterVehiclesToCloud(
  config: CloudSyncConfig,
  routes: MasterVehicleRoute[]
): Promise<void> {
  if (!isCloudConfigured(config) || config.provider !== 'firebase') return;
  const res = await fetch(getVehicleFirebaseUrl(config), {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(routes),
  });
  if (!res.ok) throw new Error(`Vehicle Master push failed (${res.status})`);
}

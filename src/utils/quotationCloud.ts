import { PackageData } from '../types';
import { CloudSyncConfig, isCloudConfigured, loadCloudSyncConfig } from './hotelMasterCloud';

function getFirebaseQuotationBaseUrl(config: CloudSyncConfig): string {
  return config.url.trim().replace(/\/+$/, '').replace(/\.json$/, '');
}

function buildFirebaseUrl(baseUrl: string, path: string, apiKey?: string): string {
  const endpoint = `${baseUrl}${path}.json`;
  if (apiKey && apiKey.trim()) {
    return `${endpoint}?auth=${encodeURIComponent(apiKey.trim())}`;
  }
  return endpoint;
}

/**
 * Strip empty arrays, empty strings, and redundant fields so each quotation
 * consumes minimal Firebase Realtime Database storage (~0.5–1.5 KB).
 */
export function compactPackageForCloud(pkg: PackageData): Record<string, unknown> {
  const compactHotels = (pkg.hotels || []).map((h) => {
    const out: Record<string, unknown> = {
      id: h.id,
      destination: h.destination,
      nights: h.nights,
      hotelName: h.hotelName,
      roomCategory: h.roomCategory,
      mealPlan: h.mealPlan,
      doubleRate: h.doubleRate,
      extraBedRate: h.extraBedRate,
    };
    if (h.supplier) out.supplier = h.supplier;
    if (h.notes) out.notes = h.notes;
    if (h.selectedOptionId) out.selectedOptionId = h.selectedOptionId;
    if (h.options && h.options.length > 0) {
      out.options = h.options.map((o) => {
        const opt: Record<string, unknown> = {
          id: o.id,
          hotelName: o.hotelName,
          roomCategory: o.roomCategory,
          mealPlan: o.mealPlan,
          doubleRate: o.doubleRate,
          extraBedRate: o.extraBedRate,
        };
        if (o.supplier) opt.supplier = o.supplier;
        if (o.notes) opt.notes = o.notes;
        if (o.masterHotelId) opt.masterHotelId = o.masterHotelId;
        if (o.masterSeasonName) opt.masterSeasonName = o.masterSeasonName;
        if (o.rateSource) opt.rateSource = o.rateSource;
        return opt;
      });
    }
    return out;
  });

  const compact: Record<string, unknown> = {
    id: pkg.id,
    packageDetails: pkg.packageDetails,
    pax: pkg.pax,
    roomAllocation: pkg.roomAllocation,
    pricingSettings: pkg.pricingSettings,
  };

  if (compactHotels.length > 0) compact.hotels = compactHotels;
  if (pkg.vehicles && pkg.vehicles.length > 0) compact.vehicles = pkg.vehicles;
  if (pkg.meals && pkg.meals.length > 0) compact.meals = pkg.meals;
  if (pkg.activities && pkg.activities.length > 0) compact.activities = pkg.activities;
  if (pkg.flightTrainFares && pkg.flightTrainFares.length > 0) compact.flightTrainFares = pkg.flightTrainFares;
  if (pkg.otherServices && pkg.otherServices.length > 0) compact.otherServices = pkg.otherServices;

  return compact;
}

/**
 * Restore omitted empty arrays/defaults when reading a compact quotation from Firebase.
 */
export function expandPackageFromCloud(raw: Partial<PackageData>): PackageData {
  return {
    id: raw.id || '',
    packageDetails: raw.packageDetails!,
    pax: raw.pax || { adults: 2, children: 0, infants: 0, childPercentage: 70, infantPercentage: 0 },
    roomAllocation: raw.roomAllocation || { doubleRooms: 1, tripleRooms: 0, quadRooms: 0 },
    hotels: raw.hotels || [],
    vehicles: raw.vehicles || [],
    meals: raw.meals || [],
    activities: raw.activities || [],
    flightTrainFares: raw.flightTrainFares || [],
    otherServices: raw.otherServices || [],
    pricingSettings: raw.pricingSettings || { markupType: 'percentage', markupValue: 15, rounding: '500' },
  };
}

export async function pullQuotationsFromCloud(
  config: CloudSyncConfig = loadCloudSyncConfig()
): Promise<PackageData[] | null> {
  if (!isCloudConfigured(config) || config.provider !== 'firebase') return null;

  const baseUrl = getFirebaseQuotationBaseUrl(config);
  const res = await fetch(buildFirebaseUrl(baseUrl, '/mastitrips/quotations', config.apiKey));
  if (!res.ok) throw new Error(`Quotation pull failed (${res.status})`);

  const data = await res.json();
  if (!data) return [];

  const rawList: Partial<PackageData>[] = Array.isArray(data) ? data : Object.values(data);
  return rawList
    .filter((item) => item && item.id && item.packageDetails)
    .map(expandPackageFromCloud)
    .sort((a, b) =>
      (b.packageDetails.updatedAt || '').localeCompare(a.packageDetails.updatedAt || '')
    );
}

export async function pushQuotationToCloud(
  pkg: PackageData,
  config: CloudSyncConfig = loadCloudSyncConfig()
): Promise<void> {
  if (!isCloudConfigured(config) || config.provider !== 'firebase') return;

  const baseUrl = getFirebaseQuotationBaseUrl(config);
  const safeId = encodeURIComponent(pkg.id.replace(/[.#$[\]/]/g, '_'));
  const res = await fetch(
    buildFirebaseUrl(baseUrl, `/mastitrips/quotations/${safeId}`, config.apiKey),
    {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(compactPackageForCloud(pkg)),
    }
  );
  if (!res.ok) throw new Error(`Quotation push failed (${res.status})`);
}

export async function deleteQuotationFromCloud(
  id: string,
  config: CloudSyncConfig = loadCloudSyncConfig()
): Promise<void> {
  if (!isCloudConfigured(config) || config.provider !== 'firebase') return;

  const baseUrl = getFirebaseQuotationBaseUrl(config);
  const safeId = encodeURIComponent(id.replace(/[.#$[\]/]/g, '_'));
  const res = await fetch(
    buildFirebaseUrl(baseUrl, `/mastitrips/quotations/${safeId}`, config.apiKey),
    { method: 'DELETE' }
  );
  if (!res.ok) throw new Error(`Quotation delete failed (${res.status})`);
}

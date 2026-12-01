import { HotelStarCategory, MasterHotel, MasterRoomCategory, MealPlanType, RateHistoryEntry, SeasonRateEntry } from '../types';
import { getSeedMasterHotels } from '../demo/hotelMasterSeed';
import { generateUniqueId } from './formatters';

const HOTEL_MASTER_KEY = 'mastitrips_hotel_master_v1';

export function loadMasterHotels(): MasterHotel[] {
  try {
    const raw = localStorage.getItem(HOTEL_MASTER_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed;
      }
    }
  } catch (err) {
    console.error('Error loading hotel master database:', err);
  }
  const seeded = getSeedMasterHotels();
  saveMasterHotels(seeded);
  return seeded;
}

export function saveMasterHotels(hotels: MasterHotel[]): void {
  try {
    localStorage.setItem(HOTEL_MASTER_KEY, JSON.stringify(hotels));
  } catch (err) {
    console.error('Error saving hotel master database:', err);
  }
}

/**
 * Compute rate history entries by comparing previous hotel state vs incoming hotel state.
 */
function collectRateHistoryDiff(prev: MasterHotel | undefined, next: MasterHotel): RateHistoryEntry[] {
  const now = new Date().toISOString();
  const additions: RateHistoryEntry[] = [];

  for (const cat of next.roomCategories) {
    const prevCat = prev?.roomCategories.find((c) => c.id === cat.id || c.name.toLowerCase() === cat.name.toLowerCase());
    for (const rate of cat.rates) {
      const prevRate = prevCat?.rates.find(
        (r) =>
          r.id === rate.id ||
          (r.mealPlan === rate.mealPlan && r.seasonName.toLowerCase() === rate.seasonName.toLowerCase())
      );

      if (
        !prevRate ||
        prevRate.doubleRate !== rate.doubleRate ||
        prevRate.extraBedRate !== rate.extraBedRate
      ) {
        additions.push({
          id: generateUniqueId('rh'),
          recordedAt: now,
          roomCategory: cat.name,
          mealPlan: rate.mealPlan,
          seasonName: rate.seasonName,
          doubleRate: rate.doubleRate,
          extraBedRate: rate.extraBedRate,
          note: prevRate ? 'Rate updated' : 'Rate added',
        });
      }
    }
  }

  return additions;
}

export function upsertMasterHotel(hotels: MasterHotel[], hotel: MasterHotel): MasterHotel[] {
  const now = new Date().toISOString();
  const existingIndex = hotels.findIndex((h) => h.id === hotel.id);
  const prev = existingIndex >= 0 ? hotels[existingIndex] : undefined;
  const historyDiff = collectRateHistoryDiff(prev, hotel);

  const updated: MasterHotel = {
    ...hotel,
    updatedAt: now,
    createdAt: prev?.createdAt || hotel.createdAt || now,
    rateHistory: [...historyDiff, ...(prev?.rateHistory || hotel.rateHistory || [])].slice(0, 50),
  };

  const nextList = [...hotels];
  if (existingIndex >= 0) {
    nextList[existingIndex] = updated;
  } else {
    nextList.unshift(updated);
  }
  saveMasterHotels(nextList);
  return nextList;
}

/**
 * Save or update a hotel + rate directly from a calculator row into the Master Database.
 */
export function saveHotelRateToMaster(
  hotels: MasterHotel[],
  params: {
    masterHotelId?: string;
    destination: string;
    hotelName: string;
    roomCategory: string;
    mealPlan: MealPlanType;
    doubleRate: number;
    extraBedRate: number;
    supplier?: string;
  }
): { nextHotels: MasterHotel[]; savedHotel: MasterHotel; isNew: boolean } {
  const cleanDest = params.destination.trim();
  const cleanName = params.hotelName.trim().replace(/\s*\((2 Star|3 Star|4 Star|5 Star|Heritage|Boutique|Resort|Homestay)\)\s*$/i, '').trim();
  const cleanRoom = params.roomCategory.trim() || 'Deluxe Room';
  const now = new Date().toISOString();

  const existing = hotels.find(
    (h) =>
      (params.masterHotelId && h.id === params.masterHotelId) ||
      (h.destination.trim().toLowerCase() === cleanDest.toLowerCase() &&
        h.hotelName.trim().toLowerCase() === cleanName.toLowerCase())
  );

  if (!existing) {
    const newHotel: MasterHotel = {
      id: generateUniqueId('mh'),
      destination: cleanDest,
      hotelName: cleanName,
      starCategory: '3 Star',
      location: '',
      supplierName: params.supplier?.trim() || '',
      isActive: true,
      createdAt: now,
      updatedAt: now,
      rateHistory: [],
      roomCategories: [
        {
          id: generateUniqueId('rc'),
          name: cleanRoom,
          rates: [
            {
              id: generateUniqueId('sr'),
              seasonName: 'Standard',
              validFrom: '',
              validTo: '',
              mealPlan: params.mealPlan,
              doubleRate: params.doubleRate,
              extraBedRate: params.extraBedRate,
            },
          ],
        },
      ],
    };
    const nextHotels = upsertMasterHotel(hotels, newHotel);
    return { nextHotels, savedHotel: nextHotels[0], isNew: true };
  }

  const cloned: MasterHotel = structuredClone(existing);
  if (params.supplier?.trim()) {
    cloned.supplierName = params.supplier.trim();
  }
  let cat = cloned.roomCategories.find((c) => c.name.toLowerCase() === cleanRoom.toLowerCase());
  if (!cat) {
    cat = { id: generateUniqueId('rc'), name: cleanRoom, rates: [] };
    cloned.roomCategories.push(cat);
  }
  const rateIdx = cat.rates.findIndex(
    (r) => r.mealPlan === params.mealPlan && r.seasonName.toLowerCase() === 'standard'
  );
  if (rateIdx >= 0) {
    cat.rates[rateIdx] = {
      ...cat.rates[rateIdx],
      doubleRate: params.doubleRate,
      extraBedRate: params.extraBedRate,
    };
  } else {
    cat.rates.push({
      id: generateUniqueId('sr'),
      seasonName: 'Standard',
      validFrom: '',
      validTo: '',
      mealPlan: params.mealPlan,
      doubleRate: params.doubleRate,
      extraBedRate: params.extraBedRate,
    });
  }

  const nextHotels = upsertMasterHotel(hotels, cloned);
  const savedHotel = nextHotels.find((h) => h.id === cloned.id) || cloned;
  return { nextHotels, savedHotel, isNew: false };
}

export function toggleMasterHotelActive(hotels: MasterHotel[], id: string): MasterHotel[] {
  const next = hotels.map((h) =>
    h.id === id ? { ...h, isActive: !h.isActive, updatedAt: new Date().toISOString() } : h
  );
  saveMasterHotels(next);
  return next;
}

export function deleteMasterHotel(hotels: MasterHotel[], id: string): MasterHotel[] {
  const next = hotels.filter((h) => h.id !== id);
  saveMasterHotels(next);
  return next;
}

export function getMasterDestinations(hotels: MasterHotel[], activeOnly = true): string[] {
  const seen = new Map<string, string>();
  for (const h of hotels) {
    if (activeOnly && !h.isActive) continue;
    const trimmed = h.destination.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (!seen.has(key)) {
      seen.set(key, trimmed);
    }
  }
  return Array.from(seen.values()).sort((a, b) => a.localeCompare(b));
}

export function findMasterHotelsByDestination(hotels: MasterHotel[], destination: string): MasterHotel[] {
  const query = destination.trim().toLowerCase();
  if (!query) return [];
  return hotels.filter((h) => {
    if (!h.isActive) return false;
    const dest = h.destination.trim().toLowerCase();
    return dest === query || dest.includes(query) || query.includes(dest);
  });
}

function escapeCsvField(val: string | number | boolean | undefined): string {
  const str = String(val ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportMasterHotelsCSV(hotels: MasterHotel[]): string {
  const headers = [
    'Destination',
    'Hotel Name',
    'Star Category',
    'Location',
    'Supplier Name',
    'Supplier Contact',
    'Active',
    'Room Category',
    'Season',
    'Valid From',
    'Valid To',
    'Meal Plan',
    'Double Rate',
    'Extra Bed Rate',
    'Notes',
  ];

  const rows: string[] = [headers.join(',')];

  for (const h of hotels) {
    if (h.roomCategories.length === 0) {
      rows.push(
        [
          h.destination,
          h.hotelName,
          h.starCategory,
          h.location,
          h.supplierName,
          h.supplierContact || '',
          h.isActive ? 'Yes' : 'No',
          '',
          '',
          '',
          '',
          'CP',
          0,
          0,
          h.notes || '',
        ]
          .map(escapeCsvField)
          .join(',')
      );
      continue;
    }

    for (const cat of h.roomCategories) {
      for (const r of cat.rates) {
        rows.push(
          [
            h.destination,
            h.hotelName,
            h.starCategory,
            h.location,
            h.supplierName,
            h.supplierContact || '',
            h.isActive ? 'Yes' : 'No',
            cat.name,
            r.seasonName,
            r.validFrom,
            r.validTo,
            r.mealPlan,
            r.doubleRate,
            r.extraBedRate,
            h.notes || '',
          ]
            .map(escapeCsvField)
            .join(',')
        );
      }
    }
  }

  return rows.join('\n');
}

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        current += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

const VALID_MEAL_PLANS: MealPlanType[] = ['EP', 'CP', 'MAP', 'AP', 'Custom'];
const VALID_STARS: HotelStarCategory[] = ['2 Star', '3 Star', '4 Star', '5 Star', 'Heritage', 'Boutique', 'Resort', 'Homestay'];

export function importMasterHotelsFromCSV(existing: MasterHotel[], csvText: string): { hotels: MasterHotel[]; importedCount: number } {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    return { hotels: existing, importedCount: 0 };
  }

  const now = new Date().toISOString();
  const byKey = new Map<string, MasterHotel>();
  for (const h of existing) {
    byKey.set(`${h.destination.trim().toLowerCase()}::${h.hotelName.trim().toLowerCase()}`, structuredClone(h));
  }

  let importedRows = 0;

  for (let i = 1; i < lines.length; i++) {
    const cols = parseCsvLine(lines[i]);
    if (cols.length < 2) continue;

    const [
      destination = '',
      hotelName = '',
      starRaw = '3 Star',
      location = '',
      supplierName = '',
      supplierContact = '',
      activeRaw = 'Yes',
      roomCategoryName = 'Deluxe Room',
      seasonName = 'Standard',
      validFrom = '',
      validTo = '',
      mealPlanRaw = 'CP',
      doubleRateRaw = '0',
      extraBedRateRaw = '0',
      notes = '',
    ] = cols;

    if (!destination || !hotelName) continue;

    const starCategory: HotelStarCategory = VALID_STARS.includes(starRaw as HotelStarCategory)
      ? (starRaw as HotelStarCategory)
      : '3 Star';
    const mealPlan: MealPlanType = VALID_MEAL_PLANS.includes(mealPlanRaw as MealPlanType)
      ? (mealPlanRaw as MealPlanType)
      : 'CP';
    const doubleRate = Math.max(0, Number(doubleRateRaw) || 0);
    const extraBedRate = Math.max(0, Number(extraBedRateRaw) || 0);
    const isActive = activeRaw.toLowerCase() !== 'no' && activeRaw.toLowerCase() !== 'false';

    const key = `${destination.toLowerCase()}::${hotelName.toLowerCase()}`;
    let hotel = byKey.get(key);
    if (!hotel) {
      hotel = {
        id: generateUniqueId('mh'),
        destination,
        hotelName,
        starCategory,
        location,
        supplierName,
        supplierContact,
        notes,
        isActive,
        roomCategories: [],
        rateHistory: [],
        createdAt: now,
        updatedAt: now,
      };
      byKey.set(key, hotel);
    } else {
      hotel.starCategory = starCategory;
      if (location) hotel.location = location;
      if (supplierName) hotel.supplierName = supplierName;
      if (supplierContact) hotel.supplierContact = supplierContact;
      if (notes) hotel.notes = notes;
      hotel.isActive = isActive;
      hotel.updatedAt = now;
    }

    const catName = roomCategoryName || 'Deluxe Room';
    let cat: MasterRoomCategory | undefined = hotel.roomCategories.find(
      (c) => c.name.toLowerCase() === catName.toLowerCase()
    );
    if (!cat) {
      cat = { id: generateUniqueId('rc'), name: catName, rates: [] };
      hotel.roomCategories.push(cat);
    }

    const rateEntry: SeasonRateEntry = {
      id: generateUniqueId('sr'),
      seasonName: seasonName || 'Standard',
      validFrom,
      validTo,
      mealPlan,
      doubleRate,
      extraBedRate,
    };

    const existingRateIdx = cat.rates.findIndex(
      (r) => r.seasonName.toLowerCase() === rateEntry.seasonName.toLowerCase() && r.mealPlan === rateEntry.mealPlan
    );
    if (existingRateIdx >= 0) {
      cat.rates[existingRateIdx] = { ...cat.rates[existingRateIdx], ...rateEntry, id: cat.rates[existingRateIdx].id };
    } else {
      cat.rates.push(rateEntry);
    }

    hotel.rateHistory.unshift({
      id: generateUniqueId('rh'),
      recordedAt: now,
      roomCategory: catName,
      mealPlan,
      seasonName: rateEntry.seasonName,
      doubleRate,
      extraBedRate,
      note: 'Imported via CSV',
    });

    importedRows++;
  }

  const result = Array.from(byKey.values());
  saveMasterHotels(result);
  return { hotels: result, importedCount: importedRows };
}

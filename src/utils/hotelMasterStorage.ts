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

/**
 * Filter a room category's rates for a given Travel Date.
 * When a narrower / Peak Season date range covers the travelDate, broader
 * overlapping season ranges for the same meal plan are excluded.
 */
export function filterRatesForTravelDate(rates: SeasonRateEntry[], travelDate?: string): SeasonRateEntry[] {
  if (!travelDate) return rates;

  const matching = rates.filter(
    (r) => (!r.validFrom || travelDate >= r.validFrom) && (!r.validTo || travelDate <= r.validTo)
  );
  if (matching.length <= 1) return matching;

  const getSpanMs = (r: SeasonRateEntry): number => {
    if (!r.validFrom || !r.validTo) return Number.MAX_SAFE_INTEGER;
    const from = Date.parse(r.validFrom);
    const to = Date.parse(r.validTo);
    if (Number.isNaN(from) || Number.isNaN(to)) return Number.MAX_SAFE_INTEGER;
    return Math.max(0, to - from);
  };

  const minSpanByPlan = new Map<MealPlanType, number>();
  for (const r of matching) {
    const span = getSpanMs(r);
    const prev = minSpanByPlan.get(r.mealPlan);
    if (prev === undefined || span < prev) {
      minSpanByPlan.set(r.mealPlan, span);
    }
  }

  return matching.filter((r) => getSpanMs(r) === minSpanByPlan.get(r.mealPlan));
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

function escapeXml(val: string | number | boolean | undefined): string {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

const EXCEL_COL_WIDTHS = [100, 185, 75, 145, 195, 70, 95, 95];
const EXCEL_HEADERS = [
  'Destination',
  'Hotel Name',
  'Star',
  'Room Category',
  'Season',
  'Meal Plan',
  'Double Rate',
  'Extra Bed',
];

function isSeasonOrPeakRate(seasonName: string, validFrom: string): boolean {
  const s = seasonName.toLowerCase();
  if (s.includes('off-season') || s.includes('off season')) return false;
  if (
    s.includes('peak') ||
    s.includes('summer') ||
    s.includes('season') ||
    s.includes('diwali') ||
    s.includes('new year') ||
    s.includes('weekend')
  ) {
    return true;
  }
  return validFrom.startsWith('2026-04') || validFrom.startsWith('2026-10');
}

function buildCityGroupedWorksheetXml(
  sheetName: string,
  subtitle: string,
  hotels: MasterHotel[],
  filterFn: (seasonName: string, validFrom: string) => boolean,
  isTemplate: boolean,
  templateRows?: Array<Array<string | number>>
): string {
  type ExcelRowItem =
    | { kind: 'group'; city: string; hotelCount: number }
    | { kind: 'data'; cols: Array<string | number> };

  const rowsToRender: ExcelRowItem[] = [];
  let propCount = 0;

  if (isTemplate && templateRows) {
    rowsToRender.push({ kind: 'group', city: 'Shimla', hotelCount: 1 });
    templateRows.forEach((cols) => rowsToRender.push({ kind: 'data', cols }));
    propCount = 1;
  } else {
    const byCity = new Map<string, MasterHotel[]>();
    for (const h of hotels) {
      const matchingCats = h.roomCategories
        .map((c) => ({ ...c, rates: c.rates.filter((r) => filterFn(r.seasonName, r.validFrom)) }))
        .filter((c) => c.rates.length > 0);
      if (matchingCats.length === 0) continue;

      propCount++;
      const city = h.destination.trim() || 'Other';
      const list = byCity.get(city) || [];
      list.push({ ...h, roomCategories: matchingCats });
      byCity.set(city, list);
    }

    for (const [city, cityHotels] of byCity.entries()) {
      rowsToRender.push({ kind: 'group', city, hotelCount: cityHotels.length });
      for (const h of cityHotels) {
        for (const cat of h.roomCategories) {
          for (const r of cat.rates) {
            rowsToRender.push({
              kind: 'data',
              cols: [
                h.destination,
                h.hotelName,
                h.starCategory,
                cat.name,
                r.seasonName,
                r.mealPlan,
                r.doubleRate,
                r.extraBedRate,
              ],
            });
          }
        }
      }
    }
  }

  const colsXml = EXCEL_COL_WIDTHS.map((w) => `<Column ss:AutoFitWidth="0" ss:Width="${w}"/>`).join('');
  const headerCellsXml = EXCEL_HEADERS.map(
    (h) => `<Cell ss:StyleID="Header"><Data ss:Type="String">${escapeXml(h)}</Data></Cell>`
  ).join('');

  let dataIdx = 0;
  const bodyRowsXml = rowsToRender
    .map((item) => {
      if (item.kind === 'group') {
        return `<Row ss:Height="22"><Cell ss:MergeAcross="7" ss:StyleID="CityGroup"><Data ss:Type="String">${escapeXml(
          `CITY: ${item.city.toUpperCase()} (${item.hotelCount} ${item.hotelCount === 1 ? 'Hotel' : 'Hotels'})`
        )}</Data></Cell></Row>`;
      }
      const alt = dataIdx++ % 2 === 1;
      const cells = item.cols
        .map((val, colIdx) => {
          if (colIdx === 6 || colIdx === 7) {
            return `<Cell ss:StyleID="${alt ? 'CurrencyAlt' : 'Currency'}"><Data ss:Type="Number">${Number(val) || 0}</Data></Cell>`;
          }
          const centered = colIdx === 2 || colIdx === 5;
          const style = centered ? (alt ? 'CenterAlt' : 'Center') : (alt ? 'CellAlt' : 'Cell');
          return `<Cell ss:StyleID="${style}"><Data ss:Type="String">${escapeXml(val)}</Data></Cell>`;
        })
        .join('');
      return `<Row ss:Height="20">${cells}</Row>`;
    })
    .join('');

  return `<Worksheet ss:Name="${escapeXml(sheetName)}">
  <Table>
   ${colsXml}
   <Row ss:Height="28"><Cell ss:MergeAcross="7" ss:StyleID="Title"><Data ss:Type="String">MastiTrips CRM — ${escapeXml(sheetName)} (${propCount} Properties)</Data></Cell></Row>
   <Row ss:Height="20"><Cell ss:MergeAcross="7" ss:StyleID="Subtitle"><Data ss:Type="String">${escapeXml(subtitle)}</Data></Cell></Row>
   <Row ss:Height="24">${headerCellsXml}</Row>
   ${bodyRowsXml}
  </Table>
  <WorksheetOptions xmlns="urn:schemas-microsoft-com:office:excel">
   <FreezePanes/>
   <FrozenNoSplit/>
   <SplitHorizontal>3</SplitHorizontal>
   <TopRowBottomPane>3</TopRowBottomPane>
  </WorksheetOptions>
 </Worksheet>`;
}

export function exportMasterHotelsExcel(hotels: MasterHotel[], isTemplate = false): string {
  // Group & sort hotels by Main City (Destination) -> Hotel Name
  const sortedHotels = [...hotels].sort((a, b) => {
    const destCmp = a.destination.trim().localeCompare(b.destination.trim());
    if (destCmp !== 0) return destCmp;
    return a.hotelName.trim().localeCompare(b.hotelName.trim());
  });

  const offSeasonSheet = buildCityGroupedWorksheetXml(
    'Off-Season Rates',
    'Off-Season & Standard rates grouped by Main City. Edit and re-import directly into MastiTrips.',
    sortedHotels,
    (s, vf) => !isSeasonOrPeakRate(s, vf),
    isTemplate,
    [['Shimla', 'Sample Heritage Hotel', '4 Star', 'Deluxe Room', 'Off-Season (01 Jul 26 - 31 Mar 27)', 'CP', 3200, 900]]
  );

  const seasonSheet = buildCityGroupedWorksheetXml(
    'Season & Peak Rates',
    'Peak Summer, Season, Diwali & New Year rates grouped by Main City. Edit and re-import directly into MastiTrips.',
    sortedHotels,
    (s, vf) => isSeasonOrPeakRate(s, vf),
    isTemplate,
    [['Shimla', 'Sample Heritage Hotel', '4 Star', 'Deluxe Room', 'Peak Summer (15 Apr 26 - 30 Jun 26)', 'MAP', 4800, 1200]]
  );

  const guideRows = [
    ['Column', 'Accepted Values / Format', 'Example'],
    ['Destination *', 'Main City name (Required)', 'Manali'],
    ['Hotel Name *', 'Property name (Required)', 'Eco Eden Resort 4*'],
    ['Star', '2 Star | 3 Star | 4 Star | 5 Star | Heritage | Boutique | Resort | Homestay', '4 Star'],
    ['Room Category', 'Room type name', 'Deluxe Room'],
    ['Season', 'Off-Season (01 Jul 26 - 31 Mar 27) | Peak Summer (15 Apr 26 - 30 Jun 26) | Standard', 'Off-Season (01 Jul 26 - 31 Mar 27)'],
    ['Meal Plan', 'EP | CP | MAP | AP | Custom', 'CP'],
    ['Double Rate', 'Numeric rate in INR', '3500'],
    ['Extra Bed', 'Numeric rate in INR', '1000'],
  ]
    .map((r, i) => {
      const st = i === 0 ? 'Header' : i % 2 === 1 ? 'Cell' : 'CellAlt';
      return `<Row ss:Height="20">${r
        .map((c) => `<Cell ss:StyleID="${st}"><Data ss:Type="String">${escapeXml(c)}</Data></Cell>`)
        .join('')}</Row>`;
    })
    .join('');

  return `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:o="urn:schemas-microsoft-com:office:office"
 xmlns:x="urn:schemas-microsoft-com:office:excel"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
 <Styles>
  <Style ss:ID="Title"><Font ss:FontName="Calibri" ss:Size="14" ss:Bold="1" ss:Color="#FFFFFF"/><Interior ss:Color="#1E3A8A" ss:Pattern="Solid"/><Alignment ss:Vertical="Center" ss:Indent="1"/></Style>
  <Style ss:ID="Subtitle"><Font ss:FontName="Calibri" ss:Size="10" ss:Italic="1" ss:Color="#334155"/><Interior ss:Color="#EFF6FF" ss:Pattern="Solid"/><Alignment ss:Vertical="Center" ss:Indent="1"/></Style>
  <Style ss:ID="CityGroup"><Font ss:FontName="Calibri" ss:Size="11" ss:Bold="1" ss:Color="#1E3A8A"/><Interior ss:Color="#DBEAFE" ss:Pattern="Solid"/><Alignment ss:Vertical="Center" ss:Indent="1"/><Borders><Border ss:Position="Top" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#93C5FD"/><Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#93C5FD"/></Borders></Style>
  <Style ss:ID="Header"><Font ss:FontName="Calibri" ss:Size="10" ss:Bold="1" ss:Color="#FFFFFF"/><Interior ss:Color="#0F172A" ss:Pattern="Solid"/><Alignment ss:Vertical="Center" ss:Horizontal="Center"/><Borders><Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#334155"/><Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#334155"/></Borders></Style>
  <Style ss:ID="Cell"><Font ss:FontName="Calibri" ss:Size="10" ss:Color="#0F172A"/><Interior ss:Color="#FFFFFF" ss:Pattern="Solid"/><Alignment ss:Vertical="Center"/><Borders><Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/><Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/></Borders></Style>
  <Style ss:ID="CellAlt"><Font ss:FontName="Calibri" ss:Size="10" ss:Color="#0F172A"/><Interior ss:Color="#F8FAFC" ss:Pattern="Solid"/><Alignment ss:Vertical="Center"/><Borders><Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/><Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/></Borders></Style>
  <Style ss:ID="Center"><Font ss:FontName="Calibri" ss:Size="10" ss:Bold="1" ss:Color="#1E293B"/><Interior ss:Color="#FFFFFF" ss:Pattern="Solid"/><Alignment ss:Vertical="Center" ss:Horizontal="Center"/><Borders><Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/><Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/></Borders></Style>
  <Style ss:ID="CenterAlt"><Font ss:FontName="Calibri" ss:Size="10" ss:Bold="1" ss:Color="#1E293B"/><Interior ss:Color="#F8FAFC" ss:Pattern="Solid"/><Alignment ss:Vertical="Center" ss:Horizontal="Center"/><Borders><Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/><Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/></Borders></Style>
  <Style ss:ID="Currency"><Font ss:FontName="Calibri" ss:Size="10" ss:Bold="1" ss:Color="#1D4ED8"/><Interior ss:Color="#FFFFFF" ss:Pattern="Solid"/><Alignment ss:Vertical="Center" ss:Horizontal="Right"/><NumberFormat ss:Format="&#8377;#,##0"/><Borders><Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/><Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/></Borders></Style>
  <Style ss:ID="CurrencyAlt"><Font ss:FontName="Calibri" ss:Size="10" ss:Bold="1" ss:Color="#1D4ED8"/><Interior ss:Color="#F8FAFC" ss:Pattern="Solid"/><Alignment ss:Vertical="Center" ss:Horizontal="Right"/><NumberFormat ss:Format="&#8377;#,##0"/><Borders><Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/><Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/></Borders></Style>
 </Styles>
 ${offSeasonSheet}
 ${seasonSheet}
 <Worksheet ss:Name="Import Guide">
  <Table>
   <Column ss:Width="130"/><Column ss:Width="340"/><Column ss:Width="200"/>
   ${guideRows}
  </Table>
 </Worksheet>
</Workbook>`;
}

export function importMasterHotelsFromFile(
  existing: MasterHotel[],
  content: string
): { hotels: MasterHotel[]; importedCount: number } {
  const trimmed = content.trim();
  if (!trimmed.startsWith('<?xml') && !trimmed.includes('<Workbook')) {
    return importMasterHotelsFromCSV(existing, content);
  }

  const doc = new DOMParser().parseFromString(content, 'application/xml');
  const worksheets = Array.from(doc.getElementsByTagName('Worksheet')).filter(
    (ws) => (ws.getAttribute('ss:Name') || '').toLowerCase() !== 'import guide'
  );
  if (worksheets.length === 0) return { hotels: existing, importedCount: 0 };

  const csvLines: string[] = [
    'Destination,Hotel Name,Star Category,Location,Supplier Name,Supplier Contact,Active,Room Category,Season,Valid From,Valid To,Meal Plan,Double Rate,Extra Bed Rate,Notes',
  ];

  for (const sheet of worksheets) {
    const xmlRows = Array.from(sheet.getElementsByTagName('Row'));
    let foundHeader = false;
    let isSimpleFormat = false;

    for (const rowEl of xmlRows) {
      const cells = Array.from(rowEl.getElementsByTagName('Cell'));
      const vals: string[] = [];
      let colCursor = 0;

      for (const cell of cells) {
        const idxAttr = cell.getAttribute('ss:Index');
        if (idxAttr) {
          const targetIdx = Math.max(0, Number(idxAttr) - 1);
          while (colCursor < targetIdx) {
            vals.push('');
            colCursor++;
          }
        }
        const dataEl = cell.getElementsByTagName('Data')[0];
        vals.push((dataEl?.textContent || '').trim());
        colCursor++;
      }

      if (!foundHeader) {
        if ((vals[0] || '').toLowerCase() === 'destination') {
          foundHeader = true;
          isSimpleFormat = vals.length <= 9 && (vals[3] || '').toLowerCase().includes('room');
        }
        continue;
      }

      if (vals.some(Boolean)) {
        if (vals[0].startsWith('CITY:')) continue;
        if (isSimpleFormat) {
          const [dest = '', hotel = '', star = '3 Star', room = 'Deluxe Room', season = 'Standard', plan = 'CP', dbl = '0', ex = '0'] = vals;
          const sLow = season.toLowerCase();
          const validFrom = sLow.includes('15 apr') ? '2026-04-15' : sLow.includes('01 oct') ? '2026-10-01' : sLow.includes('01 jul') ? '2026-07-01' : '';
          const validTo = sLow.includes('30 jun') ? '2026-06-30' : sLow.includes('31 mar') ? '2027-03-31' : '';
          const expanded = [dest, hotel, star, dest, '', '', 'Yes', room, season, validFrom, validTo, plan, dbl, ex, ''];
          csvLines.push(expanded.map(escapeCsvField).join(','));
        } else {
          csvLines.push(vals.map(escapeCsvField).join(','));
        }
      }
    }
  }

  if (csvLines.length < 2) {
    return { hotels: existing, importedCount: 0 };
  }
  return importMasterHotelsFromCSV(existing, csvLines.join('\n'));
}

import React, { useState, useMemo } from 'react';
import { HotelItem, HotelOption, MasterHotel, PaxDetails, RoomAllocation, MealPlanType } from '../types';
import { calculateHotelItemCost, suggestRoomConfigurations } from '../engine/calculator';
import { filterRatesForTravelDate, findMasterHotelsByDestination, getMasterDestinations, saveHotelRateToMaster } from '../utils/hotelMasterStorage';
import { formatINR, generateUniqueId, parsePositiveNumber } from '../utils/formatters';
import { RateSelectionModal, AppliedMasterRate } from './RateSelectionModal';
import { 
  Building2, 
  Plus, 
  Trash2, 
  Copy, 
  BedDouble, 
  CheckCircle2, 
  ShieldAlert, 
  Sparkles,
  Layers,
  Users,
  Database,
  RefreshCw,
  BookmarkPlus,
  ChevronDown,
  Search
} from 'lucide-react';

interface HotelsSectionProps {
  hotels: HotelItem[];
  pax: PaxDetails;
  roomAllocation: RoomAllocation;
  packageNights: number;
  travelDate?: string;
  masterHotels: MasterHotel[];
  onChangeMasterHotels: (hotels: MasterHotel[]) => void;
  onUpdateRoomAllocation: (allocation: RoomAllocation) => void;
  onChangeHotels: (hotels: HotelItem[]) => void;
  onOpenAuditModal: () => void;
  onOpenMasterModal: () => void;
  onNotify?: (msg: string) => void;
}

function ensureHotelWithOptions(hotel: HotelItem): {
  normalized: HotelItem;
  options: HotelOption[];
  selectedOptionId: string;
} {
  if (hotel.options && hotel.options.length > 0) {
    const selectedId = (hotel.selectedOptionId && hotel.options.some(o => o.id === hotel.selectedOptionId))
      ? hotel.selectedOptionId
      : hotel.options[0].id;
    return {
      normalized: { ...hotel, selectedOptionId: selectedId },
      options: hotel.options,
      selectedOptionId: selectedId,
    };
  }

  const defaultOptionId = generateUniqueId('opt');
  const defaultOption: HotelOption = {
    id: defaultOptionId,
    hotelName: hotel.hotelName || '',
    roomCategory: hotel.roomCategory || 'Deluxe Room',
    mealPlan: hotel.mealPlan || 'MAP',
    doubleRate: hotel.doubleRate ?? 3500,
    extraBedRate: hotel.extraBedRate ?? 1200,
    supplier: hotel.supplier || '',
    notes: hotel.notes || '',
  };

  const normalized: HotelItem = {
    ...hotel,
    options: [defaultOption],
    selectedOptionId: defaultOptionId,
  };

  return {
    normalized,
    options: [defaultOption],
    selectedOptionId: defaultOptionId,
  };
}

interface MasterHotelDropdownEntry {
  mh: MasterHotel;
  ratePlan: string;
  rateText: string;
  sortRate: number;
}

function getMasterHotelDropdownEntries(
  masterHotels: MasterHotel[],
  destination: string,
  travelDate?: string
): MasterHotelDropdownEntry[] {
  return findMasterHotelsByDestination(masterHotels, destination)
    .map((mh) => {
      const activeRates = mh.roomCategories.flatMap((cat) =>
        filterRatesForTravelDate(cat.rates, travelDate)
      );
      const mapRates = activeRates
        .filter((r) => r.mealPlan === 'MAP')
        .map((r) => r.doubleRate);

      if (mapRates.length > 0) {
        const min = Math.min(...mapRates);
        const max = Math.max(...mapRates);
        const range = min === max ? formatINR(min) : `${formatINR(min)}–${formatINR(max)}`;
        return {
          mh,
          ratePlan: 'MAP',
          rateText: range,
          sortRate: min,
        };
      }

      if (activeRates.length > 0) {
        const lowest = activeRates.reduce((best, cur) =>
          cur.doubleRate < best.doubleRate ? cur : best
        );
        return {
          mh,
          ratePlan: lowest.mealPlan,
          rateText: formatINR(lowest.doubleRate),
          sortRate: lowest.doubleRate,
        };
      }

      return {
        mh,
        ratePlan: '',
        rateText: '',
        sortRate: Number.MAX_SAFE_INTEGER,
      };
    })
    .sort((a, b) => a.sortRate - b.sortRate || a.mh.hotelName.localeCompare(b.mh.hotelName));
}

export const HotelsSection: React.FC<HotelsSectionProps> = ({
  hotels,
  pax,
  roomAllocation,
  packageNights,
  travelDate,
  masterHotels,
  onChangeMasterHotels,
  onUpdateRoomAllocation,
  onChangeHotels,
  onOpenMasterModal,
  onNotify,
}) => {
  const [rateModalTarget, setRateModalTarget] = useState<{
    hotelIndex: number;
    optionId: string;
    masterHotel: MasterHotel;
  } | null>(null);
  const [openMasterPickerKey, setOpenMasterPickerKey] = useState<string | null>(null);
  const [masterPickerSearch, setMasterPickerSearch] = useState<string>('');

  const renderMasterHotelPicker = (
    pickerKey: string,
    hotelIndex: number,
    optionId: string,
    destination: string,
    entries: MasterHotelDropdownEntry[],
    fullWidth: boolean
  ) => {
    const isOpen = openMasterPickerKey === pickerKey;
    const query = masterPickerSearch.trim().toLowerCase();
    const filteredEntries = query
      ? entries.filter(
          ({ mh }) =>
            mh.hotelName.toLowerCase().includes(query) ||
            mh.starCategory.toLowerCase().includes(query)
        )
      : entries;

    return (
      <div className={`relative ${fullWidth ? 'w-full' : 'shrink-0'}`}>
        <button
          type="button"
          onClick={() => {
            setMasterPickerSearch('');
            setOpenMasterPickerKey(isOpen ? null : pickerKey);
          }}
          title={`Pick from ${entries.length} master hotel(s) in ${destination}`}
          className={`${
            fullWidth
              ? 'w-full justify-between px-2.5 py-1.5'
              : 'justify-between gap-1.5 px-2.5 py-1.5 max-w-[140px]'
          } inline-flex items-center bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-lg text-xs font-bold text-indigo-800 cursor-pointer focus:outline-none focus:ring-2 focus:ring-indigo-500/20`}
        >
          <span className="truncate">
            {fullWidth
              ? `Pick from Master (${entries.length} in ${destination})…`
              : `Master (${entries.length})`}
          </span>
          <ChevronDown className={`w-3.5 h-3.5 shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
        </button>

        {isOpen && (
          <>
            <div
              className="fixed inset-0 z-40"
              onClick={() => setOpenMasterPickerKey(null)}
            />
            <div
              className={`absolute left-0 top-full mt-1 z-50 bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden flex flex-col ${
                fullWidth ? 'w-full max-w-[calc(100vw-2rem)]' : 'w-[340px] sm:w-[400px] max-w-[calc(100vw-2rem)]'
              }`}
            >
              {entries.length > 5 && (
                <div className="p-2 border-b border-slate-100 bg-slate-50 flex items-center gap-1.5">
                  <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <input
                    type="text"
                    autoFocus
                    placeholder="Filter hotels..."
                    value={masterPickerSearch}
                    onChange={(e) => setMasterPickerSearch(e.target.value)}
                    className="w-full bg-white border border-slate-200 rounded-md px-2 py-1 text-xs text-slate-800 focus:outline-none focus:border-indigo-400"
                  />
                </div>
              )}

              <div className="max-h-64 overflow-y-auto divide-y divide-slate-100">
                {filteredEntries.length === 0 ? (
                  <div className="px-3 py-3 text-xs text-slate-500 text-center">
                    No matching hotels
                  </div>
                ) : (
                  filteredEntries.map(({ mh, ratePlan, rateText }) => (
                    <button
                      key={mh.id}
                      type="button"
                      onClick={() => {
                        setOpenMasterPickerKey(null);
                        setRateModalTarget({ hotelIndex, optionId, masterHotel: mh });
                      }}
                      className="w-full px-3 py-2 text-left hover:bg-indigo-50/70 transition flex items-center justify-between gap-2 cursor-pointer"
                    >
                      <div className="min-w-0 flex items-center gap-1.5">
                        <span className="text-xs font-bold text-indigo-950 truncate">
                          {mh.hotelName}
                        </span>
                        <span className="text-[10px] font-semibold text-amber-700 bg-amber-50 border border-amber-200/80 px-1.5 py-0.5 rounded shrink-0">
                          {mh.starCategory}
                        </span>
                      </div>
                      {rateText && (
                        <span
                          className={`text-[11px] font-extrabold px-2 py-0.5 rounded-md border shrink-0 whitespace-nowrap ${
                            ratePlan === 'MAP'
                              ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
                              : 'text-blue-700 bg-blue-50 border-blue-200'
                          }`}
                        >
                          {ratePlan} {rateText}
                        </span>
                      )}
                    </button>
                  ))
                )}
              </div>
            </div>
          </>
        )}
      </div>
    );
  };

  const masterDestinations = useMemo(() => getMasterDestinations(masterHotels, true), [masterHotels]);
  const totalPayingPax = (pax.adults || 0) + (pax.children || 0);
  const roomSuggestions = suggestRoomConfigurations(pax.adults || 0, pax.children || 0);

  const totalAllocatedCapacity = 
    ((roomAllocation?.doubleRooms || 0) * 2) + 
    ((roomAllocation?.tripleRooms || 0) * 3) + 
    ((roomAllocation?.quadRooms || 0) * 4);

  const isTourCapacitySufficient = totalPayingPax === 0 || totalAllocatedCapacity >= totalPayingPax;

  const addHotel = () => {
    const optId = generateUniqueId('opt');
    const defaultOption: HotelOption = {
      id: optId,
      hotelName: '',
      roomCategory: 'Deluxe Room',
      mealPlan: 'MAP',
      doubleRate: 3500,
      extraBedRate: 1200,
      supplier: '',
      notes: '',
    };

    const newHotel: HotelItem = {
      id: generateUniqueId('hotel'),
      destination: '',
      hotelName: '',
      roomCategory: 'Deluxe Room',
      mealPlan: 'MAP',
      nights: 1,
      doubleRate: 3500,
      extraBedRate: 1200,
      supplier: '',
      notes: '',
      options: [defaultOption],
      selectedOptionId: optId,
    };
    onChangeHotels([...hotels, newHotel]);
  };

  const updateDestinationFields = (hotelIndex: number, fields: { destination?: string; nights?: number }) => {
    const hotel = hotels[hotelIndex];
    const { normalized } = ensureHotelWithOptions(hotel);
    const updatedHotel: HotelItem = {
      ...normalized,
      ...fields,
    };
    const next = [...hotels];
    next[hotelIndex] = updatedHotel;
    onChangeHotels(next);
  };

  const addHotelOption = (hotelIndex: number) => {
    const hotel = hotels[hotelIndex];
    const { normalized, options } = ensureHotelWithOptions(hotel);
    const newOptId = generateUniqueId('opt');
    const prevOption = options[options.length - 1];

    const newOption: HotelOption = {
      id: newOptId,
      hotelName: '',
      roomCategory: prevOption ? prevOption.roomCategory : 'Deluxe Room',
      mealPlan: prevOption ? prevOption.mealPlan : 'CP',
      doubleRate: prevOption ? prevOption.doubleRate : 3500,
      extraBedRate: prevOption ? prevOption.extraBedRate : 1200,
      supplier: '',
      notes: '',
    };

    const updatedOptions = [...options, newOption];
    const updatedHotel: HotelItem = {
      ...normalized,
      options: updatedOptions,
      selectedOptionId: newOptId,
      hotelName: newOption.hotelName,
      roomCategory: newOption.roomCategory,
      mealPlan: newOption.mealPlan,
      doubleRate: newOption.doubleRate,
      extraBedRate: newOption.extraBedRate,
    };

    const next = [...hotels];
    next[hotelIndex] = updatedHotel;
    onChangeHotels(next);
  };

  const selectHotelOptionForCalculation = (hotelIndex: number, optionId: string) => {
    const hotel = hotels[hotelIndex];
    const { normalized, options } = ensureHotelWithOptions(hotel);
    const chosen = options.find(o => o.id === optionId) || options[0];
    
    const updatedHotel: HotelItem = {
      ...normalized,
      selectedOptionId: chosen.id,
      hotelName: chosen.hotelName,
      roomCategory: chosen.roomCategory,
      mealPlan: chosen.mealPlan,
      doubleRate: chosen.doubleRate,
      extraBedRate: chosen.extraBedRate,
      supplier: chosen.supplier,
      notes: chosen.notes,
      options,
    };

    const next = [...hotels];
    next[hotelIndex] = updatedHotel;
    onChangeHotels(next);
  };

  const updateHotelOption = (hotelIndex: number, optionId: string, updatedFields: Partial<HotelOption>) => {
    const hotel = hotels[hotelIndex];
    const { normalized, options, selectedOptionId } = ensureHotelWithOptions(hotel);

    const nextOptions = options.map(opt => {
      if (opt.id === optionId) {
        return { ...opt, ...updatedFields };
      }
      return opt;
    });

    const activeOpt = nextOptions.find(o => o.id === selectedOptionId) || nextOptions[0];

    const updatedHotel: HotelItem = {
      ...normalized,
      options: nextOptions,
      selectedOptionId: activeOpt.id,
      hotelName: activeOpt.hotelName,
      roomCategory: activeOpt.roomCategory,
      mealPlan: activeOpt.mealPlan,
      doubleRate: activeOpt.doubleRate,
      tripleRate: activeOpt.tripleRate,
      quadRate: activeOpt.quadRate,
      extraBedRate: activeOpt.extraBedRate,
      supplier: activeOpt.supplier,
      notes: activeOpt.notes,
    };

    const next = [...hotels];
    next[hotelIndex] = updatedHotel;
    onChangeHotels(next);
  };

  const duplicateHotel = (index: number) => {
    const target = hotels[index];
    const { normalized, options } = ensureHotelWithOptions(target);
    const clonedOptions: HotelOption[] = options.map(o => ({
      ...o,
      id: generateUniqueId('opt'),
    }));

    const copy: HotelItem = {
      ...normalized,
      id: generateUniqueId('hotel'),
      destination: target.destination ? `${target.destination} (Copy)` : '',
      options: clonedOptions,
      selectedOptionId: clonedOptions[0].id,
      hotelName: clonedOptions[0].hotelName,
      roomCategory: clonedOptions[0].roomCategory,
      mealPlan: clonedOptions[0].mealPlan,
      doubleRate: clonedOptions[0].doubleRate,
      extraBedRate: clonedOptions[0].extraBedRate,
    };

    const next = [...hotels];
    next.splice(index + 1, 0, copy);
    onChangeHotels(next);
  };

  const deleteHotel = (index: number) => {
    const next = hotels.filter((_, i) => i !== index);
    onChangeHotels(next);
  };

  const handleApplyMasterRate = (applied: AppliedMasterRate) => {
    if (!rateModalTarget) return;
    updateHotelOption(rateModalTarget.hotelIndex, rateModalTarget.optionId, {
      hotelName: applied.hotelName,
      roomCategory: applied.roomCategory,
      mealPlan: applied.mealPlan,
      doubleRate: applied.doubleRate,
      tripleRate: applied.tripleRate,
      quadRate: applied.quadRate,
      extraBedRate: applied.extraBedRate,
      supplier: applied.supplier,
      masterHotelId: applied.masterHotelId,
      masterSeasonName: applied.seasonName,
      rateSource: 'master',
    });
    setRateModalTarget(null);
    onNotify?.(`Applied ${applied.hotelName} (${applied.roomCategory} • ${applied.mealPlan})`);
  };

  const handleRefreshFromMaster = (hotelIndex: number, option: HotelOption) => {
    if (!option.masterHotelId) return;
    const mh = masterHotels.find((h) => h.id === option.masterHotelId);
    if (!mh) {
      onNotify?.('Master hotel not found in database');
      return;
    }
    const cat = mh.roomCategories.find(
      (c) => c.name.toLowerCase() === (option.roomCategory || '').toLowerCase()
    );
    const rate = cat?.rates.find(
      (r) =>
        r.mealPlan === option.mealPlan &&
        (!option.masterSeasonName || r.seasonName.toLowerCase() === option.masterSeasonName.toLowerCase())
    );
    if (rate) {
      updateHotelOption(hotelIndex, option.id, {
        doubleRate: rate.doubleRate,
        tripleRate: rate.tripleRate,
        quadRate: rate.quadRate,
        extraBedRate: rate.extraBedRate,
        supplier: mh.supplierName,
        rateSource: 'master',
      });
      onNotify?.(`Refreshed rates for ${mh.hotelName} from Master DB`);
    } else {
      setRateModalTarget({ hotelIndex, optionId: option.id, masterHotel: mh });
    }
  };

  const handleSaveRowToMaster = (hotelIndex: number, hotel: HotelItem, option: HotelOption) => {
    if (!hotel.destination.trim() || !option.hotelName.trim()) {
      onNotify?.('Enter Destination and Hotel Name before saving to Master DB');
      return;
    }
    const { nextHotels, savedHotel, isNew } = saveHotelRateToMaster(masterHotels, {
      masterHotelId: option.masterHotelId,
      destination: hotel.destination,
      hotelName: option.hotelName,
      roomCategory: option.roomCategory,
      mealPlan: option.mealPlan,
      doubleRate: option.doubleRate,
      extraBedRate: option.extraBedRate,
      supplier: option.supplier,
    });
    onChangeMasterHotels(nextHotels);
    updateHotelOption(hotelIndex, option.id, {
      masterHotelId: savedHotel.id,
      rateSource: 'master',
    });
    onNotify?.(
      isNew
        ? `Saved "${savedHotel.hotelName}" (${option.roomCategory} • ${option.mealPlan}) to Master DB`
        : `Updated "${savedHotel.hotelName}" (${option.roomCategory} • ${option.mealPlan}) in Master DB`
    );
  };

  const handleMealPlanChange = (hotelIndex: number, hotel: HotelItem, option: HotelOption, newPlan: MealPlanType) => {
    const cleanName = option.hotelName
      .trim()
      .replace(/\s*\((2 Star|3 Star|4 Star|5 Star|Heritage|Boutique|Resort|Homestay)\)\s*$/i, '')
      .toLowerCase();

    const mh =
      (option.masterHotelId && masterHotels.find((h) => h.id === option.masterHotelId)) ||
      masterHotels.find(
        (h) =>
          h.isActive &&
          h.destination.trim().toLowerCase() === hotel.destination.trim().toLowerCase() &&
          h.hotelName.trim().toLowerCase() === cleanName
      );

    if (!mh) {
      updateHotelOption(hotelIndex, option.id, { mealPlan: newPlan });
      return;
    }

    const cat =
      mh.roomCategories.find((c) => c.name.toLowerCase() === (option.roomCategory || '').toLowerCase()) ||
      mh.roomCategories[0];
    const dateRates = cat ? filterRatesForTravelDate(cat.rates, travelDate) : [];
    const matchedRate =
      dateRates.find(
        (r) =>
          r.mealPlan === newPlan &&
          (!option.masterSeasonName || r.seasonName.toLowerCase() === option.masterSeasonName.toLowerCase())
      ) || dateRates.find((r) => r.mealPlan === newPlan);

    if (matchedRate) {
      updateHotelOption(hotelIndex, option.id, {
        mealPlan: newPlan,
        doubleRate: matchedRate.doubleRate,
        tripleRate: matchedRate.tripleRate,
        quadRate: matchedRate.quadRate,
        extraBedRate: matchedRate.extraBedRate,
        masterHotelId: mh.id,
        masterSeasonName: matchedRate.seasonName,
        rateSource: 'master',
      });
      onNotify?.(`Updated ${mh.hotelName} to ${newPlan}: ${formatINR(matchedRate.doubleRate)} / Dbl`);
    } else {
      updateHotelOption(hotelIndex, option.id, { mealPlan: newPlan });
      onNotify?.(`No ${newPlan} rate in Master DB for ${mh.hotelName} — enter rate manually`);
    }
  };

  const totalHotelCost = hotels.reduce((sum, h) => sum + calculateHotelItemCost(h, roomAllocation).totalCost, 0);
  const totalHotelNights = hotels.reduce((sum, h) => sum + (h.nights || 0), 0);

  return (
    <section className="bg-white rounded-xl border border-slate-200 shadow-xs p-3.5 transition">
      {/* 1. Header Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100 mb-3">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-blue-600 text-white flex items-center justify-center font-bold shadow-2xs">
            <Building2 className="w-3.5 h-3.5" />
          </div>
          <span className="font-bold text-slate-800 uppercase tracking-wider text-xs font-brand">
            3. Hotels &amp; Accommodations
          </span>
          <span className="px-2 py-0.5 bg-blue-50 text-blue-700 text-[11px] font-semibold rounded-md border border-blue-200/80 tabular-nums">
            {hotels.length} Stays • {totalHotelNights} Nights
          </span>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <span className="text-xs font-semibold text-slate-600 tabular-nums">
            Total Net: <strong className="text-blue-700 font-brand text-sm ml-1">{formatINR(totalHotelCost)}</strong>
          </span>

          <button
            type="button"
            onClick={onOpenMasterModal}
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-lg transition cursor-pointer"
            title="Manage Hotel Master Database"
          >
            <Database className="w-3.5 h-3.5 text-indigo-600" />
            <span className="hidden sm:inline">Master DB</span>
          </button>

          <button
            type="button"
            onClick={addHotel}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-xs transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Stay</span>
          </button>
        </div>
      </div>

      {/* 2. Room Allocation Toolbar (Proper, Comfortable Input Strip) */}
      <div className="bg-slate-50/80 border border-slate-200 rounded-xl px-3 py-2.5 mb-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 w-full sm:w-auto sm:flex-wrap">
          <span className="font-extrabold text-slate-700 flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-blue-600" />
            Room Allocation:
          </span>

          <div className="grid grid-cols-3 gap-1.5 sm:flex sm:items-center sm:gap-2">
            {/* Double Rooms */}
            <div className="flex items-center justify-between sm:justify-start gap-1 bg-white border border-slate-300 rounded-md px-2 py-1 shadow-2xs">
              <span className="text-slate-600 font-semibold text-[11px] sm:text-xs">Dbl <span className="hidden sm:inline">(2/Rm)</span>:</span>
              <input
                type="number"
                min="0"
                value={roomAllocation.doubleRooms ?? ''}
                onChange={(e) => onUpdateRoomAllocation({
                  ...roomAllocation,
                  doubleRooms: parsePositiveNumber(e.target.value, 0),
                })}
                className="w-8 sm:w-9 text-center font-black text-slate-900 bg-transparent outline-none text-xs tabular-nums"
              />
            </div>

            {/* Triple Rooms */}
            <div className="flex items-center justify-between sm:justify-start gap-1 bg-white border border-blue-300 rounded-md px-2 py-1 shadow-2xs">
              <span className="text-blue-800 font-semibold text-[11px] sm:text-xs">Tpl <span className="hidden sm:inline">(3/Rm)</span>:</span>
              <input
                type="number"
                min="0"
                value={roomAllocation.tripleRooms ?? ''}
                onChange={(e) => onUpdateRoomAllocation({
                  ...roomAllocation,
                  tripleRooms: parsePositiveNumber(e.target.value, 0),
                })}
                className="w-8 sm:w-9 text-center font-black text-blue-900 bg-transparent outline-none text-xs tabular-nums"
              />
            </div>

            {/* Quad Rooms */}
            <div className="flex items-center justify-between sm:justify-start gap-1 bg-white border border-indigo-300 rounded-md px-2 py-1 shadow-2xs">
              <span className="text-indigo-800 font-semibold text-[11px] sm:text-xs">Quad <span className="hidden sm:inline">(4/Rm)</span>:</span>
              <input
                type="number"
                min="0"
                value={roomAllocation.quadRooms ?? ''}
                onChange={(e) => onUpdateRoomAllocation({
                  ...roomAllocation,
                  quadRooms: parsePositiveNumber(e.target.value, 0),
                })}
                className="w-8 sm:w-9 text-center font-black text-indigo-900 bg-transparent outline-none text-xs tabular-nums"
              />
            </div>
          </div>

          {/* Capacity Status */}
          <span className={`inline-flex items-center justify-center sm:justify-start gap-1.5 px-2.5 py-1 rounded-md text-xs font-extrabold ${
            isTourCapacitySufficient
              ? 'bg-emerald-100 text-emerald-900 border border-emerald-300'
              : 'bg-amber-100 text-amber-900 border border-amber-300'
          }`}>
            {isTourCapacitySufficient ? (
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            ) : (
              <ShieldAlert className="w-3.5 h-3.5 text-amber-600" />
            )}
            <span>Capacity: <strong>{totalAllocatedCapacity} Pax</strong> ({totalPayingPax} Req)</span>
          </span>
        </div>

        {/* 1-Click Suggestions */}
        {roomSuggestions.length > 0 && totalPayingPax > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 w-full sm:w-auto">
            <span className="text-xs text-slate-500 font-semibold hidden md:inline">Quick Setup:</span>
            {roomSuggestions.slice(0, 2).map((sug, i) => (
              <button
                key={i}
                type="button"
                onClick={() => onUpdateRoomAllocation(sug.allocation)}
                className="px-2 py-1 bg-white hover:bg-blue-600 hover:text-white border border-blue-200 rounded-md text-xs font-bold text-blue-900 transition cursor-pointer shadow-2xs"
                title="1-Click apply room distribution"
              >
                {sug.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* 3. Proper Spreadsheet Table */}
      {hotels.length === 0 ? (
        <div className="text-center py-6 border border-dashed border-slate-300 rounded-lg bg-slate-50/50">
          <p className="text-xs text-slate-500 font-semibold">No hotel stays added</p>
          <button
            type="button"
            onClick={addHotel}
            className="mt-1.5 text-xs text-blue-600 font-bold hover:underline cursor-pointer"
          >
            + Add First Destination Stay
          </button>
        </div>
      ) : (
        <div className="space-y-2.5">
          {/* Mobile & Tablet Card View (< lg) */}
          <div className="lg:hidden grid grid-cols-1 md:grid-cols-2 gap-3">
            {hotels.map((rawHotel, hotelIndex) => {
              const { normalized, options, selectedOptionId } = ensureHotelWithOptions(rawHotel);
              const calc = calculateHotelItemCost(normalized, roomAllocation);
              const activeOption = options.find((o) => o.id === selectedOptionId) || options[0];
              const destMasterEntries = getMasterHotelDropdownEntries(masterHotels, normalized.destination, travelDate);

              return (
                <div
                  key={normalized.id}
                  className={`rounded-xl border border-slate-200 p-3 space-y-2.5 ${
                    hotelIndex % 2 === 1 ? 'bg-blue-50/45' : 'bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200/80">
                    <div className="flex items-center gap-2">
                      <span className="w-5 h-5 rounded-md bg-blue-600 text-white text-[11px] font-bold flex items-center justify-center">
                        {hotelIndex + 1}
                      </span>
                      <span className="text-xs font-bold text-slate-800">
                        {normalized.destination || 'New Stay'}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-black text-blue-700 font-brand tabular-nums">
                        {formatINR(calc.totalCost)}
                      </span>
                      <button
                        type="button"
                        onClick={() => duplicateHotel(hotelIndex)}
                        className="p-1 text-slate-400 hover:text-blue-600 rounded cursor-pointer"
                        title="Duplicate stay"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteHotel(hotelIndex)}
                        className="p-1 text-slate-400 hover:text-rose-600 rounded cursor-pointer"
                        title="Delete stay"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Destination + Nights */}
                  <div className="grid grid-cols-3 gap-2">
                    <div className="col-span-2">
                      <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">Destination *</label>
                      <input
                        type="text"
                        list="master-destinations-list"
                        placeholder="e.g. Udaipur"
                        value={normalized.destination}
                        onChange={(e) => updateDestinationFields(hotelIndex, { destination: e.target.value })}
                        className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-bold text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">Nights</label>
                      <input
                        type="number"
                        min="1"
                        value={normalized.nights || ''}
                        onChange={(e) => updateDestinationFields(hotelIndex, { nights: parsePositiveNumber(e.target.value, 1) })}
                        className="w-full text-center bg-white border border-slate-300 rounded-lg py-1.5 text-xs font-bold text-slate-900 tabular-nums"
                      />
                    </div>
                  </div>

                  {/* Master Picker + Hotel Name */}
                  <div className="space-y-1.5">
                    {destMasterEntries.length > 0 &&
                      renderMasterHotelPicker(
                        `mobile-${hotelIndex}`,
                        hotelIndex,
                        activeOption.id,
                        normalized.destination,
                        destMasterEntries,
                        true
                      )}

                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        placeholder="Hotel name..."
                        value={activeOption.hotelName}
                        onChange={(e) =>
                          updateHotelOption(hotelIndex, activeOption.id, {
                            hotelName: e.target.value,
                            rateSource: 'manual',
                          })
                        }
                        className="flex-1 min-w-0 bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-bold text-slate-900"
                      />
                      {activeOption.masterHotelId && (
                        <button
                          type="button"
                          onClick={() => handleRefreshFromMaster(hotelIndex, activeOption)}
                          title="Refresh rate from Master DB"
                          className="p-1.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-lg cursor-pointer"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleSaveRowToMaster(hotelIndex, normalized, activeOption)}
                        title="Save to Hotel Master DB"
                        className="p-1.5 bg-blue-50 text-blue-700 border border-blue-200 rounded-lg cursor-pointer"
                      >
                        <BookmarkPlus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Room Category + Plan */}
                  <div className="grid grid-cols-3 gap-2">
                    <div className="col-span-2">
                      <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">Room Category</label>
                      <input
                        type="text"
                        value={activeOption.roomCategory}
                        onChange={(e) => updateHotelOption(hotelIndex, activeOption.id, { roomCategory: e.target.value })}
                        className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-800"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">Plan</label>
                      <select
                        value={activeOption.mealPlan}
                        onChange={(e) => handleMealPlanChange(hotelIndex, normalized, activeOption, e.target.value as MealPlanType)}
                        className="w-full bg-white border border-slate-300 rounded-lg px-2 py-1.5 text-xs font-bold text-slate-800"
                      >
                        <option value="EP">EP</option>
                        <option value="CP">CP</option>
                        <option value="MAP">MAP</option>
                        <option value="AP">AP</option>
                        <option value="Custom">Custom</option>
                      </select>
                    </div>
                  </div>

                  {/* Double Rate + Extra Bed + Options */}
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">Double Rate (₹)</label>
                      <input
                        type="number"
                        min="0"
                        value={activeOption.doubleRate ?? ''}
                        onChange={(e) => updateHotelOption(hotelIndex, activeOption.id, { doubleRate: parsePositiveNumber(e.target.value, 0) })}
                        className="w-full text-right bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-bold text-slate-900 tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">Extra Bed (₹)</label>
                      <input
                        type="number"
                        min="0"
                        value={activeOption.extraBedRate ?? ''}
                        onChange={(e) => updateHotelOption(hotelIndex, activeOption.id, { extraBedRate: parsePositiveNumber(e.target.value, 0) })}
                        className="w-full text-right bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-bold text-slate-900 tabular-nums"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    {options.length > 1 ? (
                      <select
                        value={selectedOptionId}
                        onChange={(e) => selectHotelOptionForCalculation(hotelIndex, e.target.value)}
                        className="bg-blue-50 border border-blue-300 rounded-lg px-2 py-1 text-xs font-bold text-blue-900"
                      >
                        {options.map((opt, i) => (
                          <option key={opt.id} value={opt.id}>
                            Option {i + 1} (₹{opt.doubleRate})
                          </option>
                        ))}
                      </select>
                    ) : (
                      <span className="text-[10px] text-slate-400 font-medium">Single option</span>
                    )}
                    <button
                      type="button"
                      onClick={() => addHotelOption(hotelIndex)}
                      className="px-2.5 py-1 bg-white hover:bg-slate-100 text-slate-700 rounded-lg text-[11px] font-bold border border-slate-300 cursor-pointer"
                    >
                      + Add Option
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop 2-Line View (lg+) */}
          <div className="hidden lg:block border border-slate-200 rounded-xl shadow-2xs bg-white divide-y divide-slate-200">
            {hotels.map((rawHotel, hotelIndex) => {
              const { normalized, options, selectedOptionId } = ensureHotelWithOptions(rawHotel);
              const calc = calculateHotelItemCost(normalized, roomAllocation);
              const activeOption = options.find((o) => o.id === selectedOptionId) || options[0];
              const destMasterEntries = getMasterHotelDropdownEntries(masterHotels, normalized.destination, travelDate);

              return (
                <div
                  key={normalized.id}
                  className={`p-3 hover:bg-blue-50/60 transition space-y-2 ${
                    hotelIndex % 2 === 1 ? 'bg-blue-50/40' : 'bg-white'
                  }`}
                >
                  {/* Line 1: Stay #, Destination, Nights, Master/Hotel Name, Subtotal & Actions */}
                  <div className="grid grid-cols-12 gap-2.5 items-end">
                    <div className="col-span-3 flex items-end gap-2">
                      <span className="w-6 h-8 rounded-lg bg-slate-100 text-slate-700 font-bold text-xs flex items-center justify-center shrink-0">
                        {hotelIndex + 1}
                      </span>
                      <div className="flex-1 min-w-0">
                        <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-0.5">
                          Destination *
                        </label>
                        <input
                          type="text"
                          list="master-destinations-list"
                          placeholder="e.g. Udaipur"
                          value={normalized.destination}
                          onChange={(e) => updateDestinationFields(hotelIndex, { destination: e.target.value })}
                          className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                        />
                      </div>
                    </div>

                    <div className="col-span-1">
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-0.5 text-center">
                        Nights
                      </label>
                      <input
                        type="number"
                        min="1"
                        value={normalized.nights || ''}
                        onChange={(e) => updateDestinationFields(hotelIndex, { nights: parsePositiveNumber(e.target.value, 1) })}
                        className="w-full text-center bg-white border border-slate-300 rounded-lg py-1.5 text-xs font-black text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                      />
                    </div>

                    <div className="col-span-6">
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-0.5">
                        Hotel Name / Master *
                      </label>
                      <div className="flex items-center gap-1.5">
                        {destMasterEntries.length > 0 &&
                          renderMasterHotelPicker(
                            `desktop-${hotelIndex}`,
                            hotelIndex,
                            activeOption.id,
                            normalized.destination,
                            destMasterEntries,
                            false
                          )}
                        <input
                          type="text"
                          placeholder="Hotel name..."
                          value={activeOption.hotelName}
                          onChange={(e) =>
                            updateHotelOption(hotelIndex, activeOption.id, {
                              hotelName: e.target.value,
                              rateSource: 'manual',
                            })
                          }
                          className="flex-1 min-w-0 bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                        />
                        {activeOption.masterHotelId && (
                          <button
                            type="button"
                            onClick={() => handleRefreshFromMaster(hotelIndex, activeOption)}
                            title="Refresh rate from Hotel Master Database"
                            className="p-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-lg shrink-0 transition cursor-pointer"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleSaveRowToMaster(hotelIndex, normalized, activeOption)}
                          title={activeOption.masterHotelId ? 'Update this rate in Hotel Master DB' : 'Save this hotel & rate to Hotel Master DB'}
                          className="p-1.5 bg-blue-50 hover:bg-blue-600 text-blue-700 hover:text-white border border-blue-200 rounded-lg shrink-0 transition cursor-pointer"
                        >
                          <BookmarkPlus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="col-span-2 flex items-center justify-end gap-2 pb-0.5">
                      <div className="text-right">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Subtotal</div>
                        <div className="text-sm font-black text-blue-700 font-brand tabular-nums whitespace-nowrap">
                          {formatINR(calc.totalCost)}
                        </div>
                      </div>
                      <div className="flex items-center gap-0.5 pl-1 border-l border-slate-200">
                        <button
                          type="button"
                          onClick={() => duplicateHotel(hotelIndex)}
                          title="Duplicate stay"
                          className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition cursor-pointer"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteHotel(hotelIndex)}
                          title="Delete stay"
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Line 2: Room Category, Meal Plan, Double Rate, Extra Bed, Options */}
                  <div className="grid grid-cols-12 gap-2.5 items-end pl-8">
                    <div className="col-span-4">
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-0.5">
                        Room Category
                      </label>
                      <input
                        type="text"
                        placeholder="Deluxe Room"
                        value={activeOption.roomCategory}
                        onChange={(e) => updateHotelOption(hotelIndex, activeOption.id, { roomCategory: e.target.value })}
                        className="w-full bg-slate-50/70 focus:bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                      />
                    </div>

                    <div className="col-span-2">
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-0.5">
                        Plan
                      </label>
                      <select
                        value={activeOption.mealPlan}
                        onChange={(e) => handleMealPlanChange(hotelIndex, normalized, activeOption, e.target.value as MealPlanType)}
                        className="w-full bg-slate-50/70 focus:bg-white border border-slate-300 rounded-lg px-2 py-1.5 text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                      >
                        <option value="EP">EP</option>
                        <option value="CP">CP</option>
                        <option value="MAP">MAP</option>
                        <option value="AP">AP</option>
                        <option value="Custom">Custom</option>
                      </select>
                    </div>

                    <div className="col-span-2">
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-0.5 text-right">
                        Double Rate (₹)
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={activeOption.doubleRate ?? ''}
                        onChange={(e) => updateHotelOption(hotelIndex, activeOption.id, { doubleRate: parsePositiveNumber(e.target.value, 0) })}
                        className="w-full text-right bg-slate-50/70 focus:bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-black text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                      />
                    </div>

                    <div className="col-span-2">
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-0.5 text-right">
                        Extra Bed (₹)
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={activeOption.extraBedRate ?? ''}
                        onChange={(e) => updateHotelOption(hotelIndex, activeOption.id, { extraBedRate: parsePositiveNumber(e.target.value, 0) })}
                        className="w-full text-right bg-slate-50/70 focus:bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-black text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                      />
                    </div>

                    <div className="col-span-2 flex items-center justify-end gap-1.5">
                      {options.length > 1 && (
                        <select
                          value={selectedOptionId}
                          onChange={(e) => selectHotelOptionForCalculation(hotelIndex, e.target.value)}
                          className="flex-1 min-w-0 bg-blue-50 border border-blue-300 rounded-lg px-2 py-1.5 text-[11px] font-bold text-blue-900 cursor-pointer truncate"
                          title="Switch active hotel option"
                        >
                          {options.map((opt, i) => (
                            <option key={opt.id} value={opt.id}>
                              Opt {i + 1} (₹{opt.doubleRate})
                            </option>
                          ))}
                        </select>
                      )}
                      <button
                        type="button"
                        onClick={() => addHotelOption(hotelIndex)}
                        className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold border border-slate-300 shrink-0 transition cursor-pointer"
                        title="Add alternative hotel option"
                      >
                        +Opt
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
      </div>
      )}

      {/* Destination Autocomplete Datalist */}
      <datalist id="master-destinations-list">
        {masterDestinations.map((dest) => (
          <option key={dest} value={dest} />
        ))}
      </datalist>

      {/* Rate Selection Popup Modal */}
      <RateSelectionModal
        isOpen={Boolean(rateModalTarget)}
        hotel={rateModalTarget?.masterHotel || null}
        travelDate={travelDate}
        onClose={() => setRateModalTarget(null)}
        onApply={handleApplyMasterRate}
      />
    </section>
  );
};

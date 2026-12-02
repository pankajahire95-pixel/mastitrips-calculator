import React, { useState, useMemo, useEffect } from 'react';
import { MasterHotel, MealPlanType, SeasonRateEntry } from '../types';
import { filterRatesForTravelDate } from '../utils/hotelMasterStorage';
import { formatINR, formatDateDDMMYYYY } from '../utils/formatters';
import { Building2, Calendar, Check, MapPin, Star, X } from 'lucide-react';

export interface AppliedMasterRate {
  masterHotelId: string;
  hotelName: string;
  roomCategory: string;
  mealPlan: MealPlanType;
  doubleRate: number;
  tripleRate?: number;
  quadRate?: number;
  extraBedRate: number;
  supplier: string;
  seasonName: string;
}

interface RateSelectionModalProps {
  isOpen: boolean;
  hotel: MasterHotel | null;
  travelDate?: string;
  onClose: () => void;
  onApply: (rate: AppliedMasterRate) => void;
}

export const RateSelectionModal: React.FC<RateSelectionModalProps> = ({
  isOpen,
  hotel,
  travelDate,
  onClose,
  onApply,
}) => {
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('');
  const [selectedMealPlan, setSelectedMealPlan] = useState<MealPlanType | 'ALL'>('MAP');
  const [selectedRateId, setSelectedRateId] = useState<string>('');
  const [showAllDates, setShowAllDates] = useState<boolean>(false);

  // Initialize selections when hotel changes
  useEffect(() => {
    if (!hotel || hotel.roomCategories.length === 0) return;
    const firstCat = hotel.roomCategories[0];
    setSelectedCategoryId(firstCat.id);
    setShowAllDates(false);

    const matchingList = travelDate ? filterRatesForTravelDate(firstCat.rates, travelDate) : firstCat.rates;
    const hasMap = matchingList.some((r) => r.mealPlan === 'MAP');
    setSelectedMealPlan(hasMap ? 'MAP' : 'ALL');

    const mapRate = matchingList.find((r) => r.mealPlan === 'MAP');
    const matchingRate = mapRate || matchingList[0] || firstCat.rates[0];
    setSelectedRateId(matchingRate?.id || '');
  }, [hotel, travelDate]);

  const activeCategory = useMemo(() => {
    if (!hotel) return undefined;
    return hotel.roomCategories.find((c) => c.id === selectedCategoryId) || hotel.roomCategories[0];
  }, [hotel, selectedCategoryId]);

  const dateFilteredCategoryRates: SeasonRateEntry[] = useMemo(() => {
    if (!activeCategory) return [];
    if (!travelDate || showAllDates) return activeCategory.rates;
    return filterRatesForTravelDate(activeCategory.rates, travelDate);
  }, [activeCategory, travelDate, showAllDates]);

  const availableMealPlans = useMemo(() => {
    const set = new Set<MealPlanType>();
    dateFilteredCategoryRates.forEach((r) => set.add(r.mealPlan));
    return Array.from(set);
  }, [dateFilteredCategoryRates]);

  const filteredRates: SeasonRateEntry[] = useMemo(() => {
    const base =
      selectedMealPlan === 'ALL'
        ? dateFilteredCategoryRates
        : dateFilteredCategoryRates.filter((r) => r.mealPlan === selectedMealPlan);
    return [...base].sort((a, b) => a.doubleRate - b.doubleRate);
  }, [dateFilteredCategoryRates, selectedMealPlan]);

  // Keep selectedRateId valid when category/plan changes
  useEffect(() => {
    if (filteredRates.length === 0) {
      setSelectedRateId('');
      return;
    }
    if (!filteredRates.some((r) => r.id === selectedRateId)) {
      const dateMatch =
        travelDate &&
        filteredRates.find(
          (r) => (!r.validFrom || travelDate >= r.validFrom) && (!r.validTo || travelDate <= r.validTo)
        );
      setSelectedRateId((dateMatch || filteredRates[0]).id);
    }
  }, [filteredRates, selectedRateId, travelDate]);

  if (!isOpen || !hotel) return null;

  const chosenRate = filteredRates.find((r) => r.id === selectedRateId) || filteredRates[0];

  const handleApply = () => {
    if (!activeCategory || !chosenRate) return;
    onApply({
      masterHotelId: hotel.id,
      hotelName: `${hotel.hotelName} (${hotel.starCategory})`,
      roomCategory: activeCategory.name,
      mealPlan: chosenRate.mealPlan,
      doubleRate: chosenRate.doubleRate,
      tripleRate: chosenRate.tripleRate,
      quadRate: chosenRate.quadRate,
      extraBedRate: chosenRate.extraBedRate,
      supplier: hotel.supplierName,
      seasonName: chosenRate.seasonName,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-3 sm:p-5">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-2xl overflow-hidden text-xs flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="bg-slate-950 px-3.5 sm:px-5 py-3 sm:py-3.5 text-white flex items-center justify-between gap-2 border-b border-slate-800">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center shrink-0">
              <Building2 className="w-4 h-4 text-white" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                <h3 className="text-sm font-bold font-brand truncate">{hotel.hotelName}</h3>
                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-400/30 text-[10px] font-bold shrink-0">
                  <Star className="w-2.5 h-2.5 fill-amber-400 text-amber-400" />
                  {hotel.starCategory}
                </span>
              </div>
              <div className="text-[11px] text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3 h-3 text-blue-400 shrink-0" />
                  {hotel.destination}{hotel.location ? ` • ${hotel.location}` : ''}
                </span>
                {hotel.supplierName && <span>• Supplier: {hotel.supplierName}</span>}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-3.5 sm:p-5 space-y-4 overflow-y-auto custom-scrollbar">
          {/* Step 1: Room Category */}
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-2">
              1. Select Room Category
            </label>
            <div className="flex flex-wrap gap-2">
              {hotel.roomCategories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategoryId(cat.id)}
                  className={`px-3 py-2 rounded-xl border text-xs font-bold transition cursor-pointer ${
                    activeCategory?.id === cat.id
                      ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                      : 'bg-slate-50 text-slate-800 border-slate-200 hover:border-blue-300'
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>
          </div>

          {/* Step 2: Meal Plan Filter */}
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-2">
              2. Select Meal Plan
            </label>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setSelectedMealPlan('ALL')}
                className={`px-3 py-1.5 rounded-lg border text-xs font-bold transition cursor-pointer ${
                  selectedMealPlan === 'ALL'
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                All Plans
              </button>
              {availableMealPlans.map((mp) => (
                <button
                  key={mp}
                  type="button"
                  onClick={() => setSelectedMealPlan(mp)}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-bold transition cursor-pointer ${
                    selectedMealPlan === mp
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {mp}
                </button>
              ))}
            </div>
          </div>

          {/* Step 3: Season & Applicable Rate */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-2">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600">
                3. {travelDate && !showAllDates ? `Applicable Rates for ${formatDateDDMMYYYY(travelDate)}` : 'Select Season & Applicable Rate'}
              </label>
              {travelDate && (
                <button
                  type="button"
                  onClick={() => setShowAllDates((v) => !v)}
                  className="text-[11px] font-bold text-blue-600 hover:underline cursor-pointer"
                >
                  {showAllDates ? `Filter to ${formatDateDDMMYYYY(travelDate)}` : 'Show all dates'}
                </button>
              )}
            </div>
            {filteredRates.length === 0 ? (
              <div className="p-4 rounded-xl border border-dashed border-slate-300 text-center text-slate-500 space-y-2">
                <div>
                  {travelDate && !showAllDates
                    ? `No rates match Travel Date (${formatDateDDMMYYYY(travelDate)}) for this room category / meal plan.`
                    : 'No rates configured for this room category / meal plan.'}
                </div>
                {travelDate && !showAllDates && (
                  <button
                    type="button"
                    onClick={() => setShowAllDates(true)}
                    className="px-3 py-1 rounded-lg bg-blue-50 text-blue-700 font-bold border border-blue-200 cursor-pointer"
                  >
                    Show all dates
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-2">
                {filteredRates.map((rate) => {
                  const isSelected = chosenRate?.id === rate.id;
                  const isDateMatch =
                    Boolean(travelDate) &&
                    (!rate.validFrom || travelDate! >= rate.validFrom) &&
                    (!rate.validTo || travelDate! <= rate.validTo);

                  return (
                    <button
                      key={rate.id}
                      type="button"
                      onClick={() => setSelectedRateId(rate.id)}
                      className={`w-full text-left p-3 rounded-xl border transition flex items-center justify-between gap-3 cursor-pointer ${
                        isSelected
                          ? 'bg-blue-50/70 border-blue-500 ring-2 ring-blue-500/20'
                          : 'bg-white border-slate-200 hover:border-blue-300'
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-slate-900 text-xs">{rate.seasonName}</span>
                          <span className="px-2 py-0.5 rounded bg-slate-900 text-white text-[10px] font-bold">
                            {rate.mealPlan}
                          </span>
                          {isDateMatch && (
                            <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                              Matches Travel Date
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          <span>
                            {rate.validFrom ? formatDateDDMMYYYY(rate.validFrom) : 'Open'} to {rate.validTo ? formatDateDDMMYYYY(rate.validTo) : 'Open'}
                          </span>
                        </div>
                      </div>

                      <div className="text-right tabular-nums shrink-0">
                        <div className="text-sm font-black text-blue-700 font-brand">
                          {formatINR(rate.doubleRate)} <span className="text-[10px] font-semibold text-slate-500">/ Dbl</span>
                        </div>
                        {(rate.tripleRate || rate.quadRate) ? (
                          <div className="text-[11px] font-semibold text-indigo-700">
                            {rate.tripleRate ? `Tpl: ${formatINR(rate.tripleRate)}` : ''}
                            {rate.tripleRate && rate.quadRate ? ' • ' : ''}
                            {rate.quadRate ? `Quad: ${formatINR(rate.quadRate)}` : ''}
                          </div>
                        ) : (
                          <div className="text-[11px] font-semibold text-slate-600">
                            Ex. Bed: {formatINR(rate.extraBedRate)}
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 font-semibold cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!chosenRate}
            onClick={handleApply}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold shadow-xs cursor-pointer"
          >
            <Check className="w-4 h-4" />
            <span>Apply Rate</span>
          </button>
        </div>
      </div>
    </div>
  );
};

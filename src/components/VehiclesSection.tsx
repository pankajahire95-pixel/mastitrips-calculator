import React, { useMemo, useState } from 'react';
import { MasterVehicleRoute, VehicleItem, PaxDetails, VehicleType, VehicleCostingBasis } from '../types';
import { calculateVehicleItemCost } from '../engine/calculator';
import {
  MasterVehicleSlot,
  parseDurationDays,
  scoreVehicleRouteMatch,
  VEHICLE_SLOT_META,
} from '../utils/vehicleMasterStorage';
import { formatINR, generateUniqueId, parsePositiveNumber } from '../utils/formatters';
import { Car, Plus, Trash2, Copy, Database, Search, X, MapPin, Clock } from 'lucide-react';

interface VehiclesSectionProps {
  vehicles: VehicleItem[];
  pax: PaxDetails;
  packageDays: number;
  packageDestination?: string;
  masterVehicles: MasterVehicleRoute[];
  onOpenVehicleMaster: () => void;
  onChange: (vehicles: VehicleItem[]) => void;
  onNotify?: (msg: string) => void;
}

const SLOTS: MasterVehicleSlot[] = ['sedan', 'muv', 'crysta', 'tt12', 'tt17', 'urbania'];

export const VehiclesSection: React.FC<VehiclesSectionProps> = ({
  vehicles,
  pax,
  packageDays,
  packageDestination = '',
  masterVehicles,
  onOpenVehicleMaster,
  onChange,
  onNotify,
}) => {
  const [pickerTargetIndex, setPickerTargetIndex] = useState<number | null>(null);
  const [pickerSearch, setPickerSearch] = useState('');

  const rankedMasterRoutes = useMemo(() => {
    const q = pickerSearch.trim().toLowerCase();
    return masterVehicles
      .filter((r) => r.isActive)
      .filter((r) => {
        if (!q) return true;
        return (
          r.destination.toLowerCase().includes(q) ||
          r.pickupPoint.toLowerCase().includes(q) ||
          r.dropPoint.toLowerCase().includes(q) ||
          r.duration.toLowerCase().includes(q) ||
          r.region.toLowerCase().includes(q)
        );
      })
      .map((route) => ({
        route,
        score: scoreVehicleRouteMatch(route, packageDestination, packageDays),
      }))
      .sort((a, b) => b.score - a.score || a.route.destination.localeCompare(b.route.destination));
  }, [masterVehicles, pickerSearch, packageDestination, packageDays]);

  const applyMasterVehicle = (index: number, route: MasterVehicleRoute, slot: MasterVehicleSlot) => {
    const meta = VEHICLE_SLOT_META[slot];
    const rate = route.rates[slot];
    const target = vehicles[index];
    if (!target) return;

    const updated: VehicleItem = {
      ...target,
      vehicleType: meta.vehicleType,
      vehicleName: `${meta.vehicleName} — ${route.destination} (${route.duration} • ${route.pickupPoint}→${route.dropPoint})`,
      numberOfDays: parseDurationDays(route.duration, packageDays || 1),
      ratePerDay: rate,
      costingBasis: 'per_trip',
    };
    const next = [...vehicles];
    next[index] = updated;
    onChange(next);
    setPickerTargetIndex(null);
    onNotify?.(`Applied ${meta.shortLabel} (${formatINR(rate)}) for ${route.destination}`);
  };
  const addVehicle = () => {
    const newVehicle: VehicleItem = {
      id: generateUniqueId('veh'),
      vehicleType: 'Innova Crysta',
      vehicleName: 'Toyota Innova Crysta (6+1 AC)',
      numberOfVehicles: 1,
      numberOfDays: packageDays > 0 ? packageDays : 1,
      ratePerDay: 4000,
      costingBasis: 'per_day',
    };
    onChange([...vehicles, newVehicle]);
  };

  const updateVehicle = (index: number, updated: VehicleItem) => {
    const next = [...vehicles];
    next[index] = updated;
    onChange(next);
  };

  const duplicateVehicle = (index: number) => {
    const target = vehicles[index];
    const copy: VehicleItem = {
      ...target,
      id: generateUniqueId('veh'),
      vehicleName: target.vehicleName ? `${target.vehicleName} (Copy)` : '',
    };
    const next = [...vehicles];
    next.splice(index + 1, 0, copy);
    onChange(next);
  };

  const deleteVehicle = (index: number) => {
    const next = vehicles.filter((_, i) => i !== index);
    onChange(next);
  };

  const totalCost = vehicles.reduce((sum, v) => sum + calculateVehicleItemCost(v), 0);

  return (
    <section className="bg-white rounded-xl border border-slate-200 shadow-xs p-3.5 text-xs">
      {/* Header Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100 mb-3">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-blue-600 text-white flex items-center justify-center font-bold shadow-2xs">
            <Car className="w-3.5 h-3.5" />
          </div>
          <span className="font-bold text-slate-800 uppercase tracking-wider text-xs font-brand">
            Vehicles &amp; Transport
          </span>
          <span className="px-2 py-0.5 bg-blue-50 text-blue-700 text-[11px] font-semibold rounded-md border border-blue-200/80 tabular-nums">
            {vehicles.length} Units
          </span>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <span className="text-xs font-semibold text-slate-600 tabular-nums">
            Total Net: <strong className="text-blue-700 font-brand text-sm ml-1">{formatINR(totalCost)}</strong>
          </span>

          <button
            type="button"
            onClick={onOpenVehicleMaster}
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-lg transition cursor-pointer"
            title="Manage Vehicle Master Database"
          >
            <Database className="w-3.5 h-3.5 text-emerald-600" />
            <span className="hidden sm:inline">Master DB</span>
          </button>

          <button
            type="button"
            onClick={addVehicle}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-xs transition cursor-pointer"
          >
            <Plus className="w-3 h-3" />
            <span>Add Vehicle</span>
          </button>
        </div>
      </div>

      {/* Vehicles Table */}
      {vehicles.length === 0 ? (
        <div className="text-center py-6 border border-dashed border-slate-300 rounded-lg bg-slate-50/50">
          <p className="text-xs text-slate-500 font-semibold">No transport vehicle added</p>
          <button
            type="button"
            onClick={addVehicle}
            className="mt-1.5 text-xs text-blue-600 font-bold hover:underline cursor-pointer"
          >
            + Add Vehicle
          </button>
        </div>
      ) : (
        <div className="space-y-2">
          {/* Mobile Card View (< md) */}
          <div className="md:hidden space-y-2.5">
            {vehicles.map((v, idx) => {
              const subtotal = calculateVehicleItemCost(v);
              return (
                <div key={v.id} className="rounded-xl border border-slate-200 bg-slate-50/40 p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-slate-200/80">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-bold text-slate-800">{v.vehicleType}</span>
                      <button
                        type="button"
                        onClick={() => {
                          setPickerSearch('');
                          setPickerTargetIndex(idx);
                        }}
                        className="px-2 py-0.5 rounded-md bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-[10px] font-bold cursor-pointer"
                      >
                        Pick Master Route
                      </button>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-black text-blue-700 font-brand tabular-nums">{formatINR(subtotal)}</span>
                      <button
                        type="button"
                        onClick={() => duplicateVehicle(idx)}
                        className="p-1 text-slate-400 hover:text-blue-600 rounded cursor-pointer"
                        title="Duplicate vehicle"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteVehicle(idx)}
                        className="p-1 text-slate-400 hover:text-rose-600 rounded cursor-pointer"
                        title="Delete vehicle"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">Vehicle Type</label>
                      <select
                        value={v.vehicleType}
                        onChange={(e) => updateVehicle(idx, { ...v, vehicleType: e.target.value as VehicleType })}
                        className="w-full bg-white border border-slate-300 rounded-lg px-2 py-1.5 text-xs font-semibold"
                      >
                        <option value="Sedan">Sedan (Dzire/Etios)</option>
                        <option value="Ertiga">Ertiga (6 Pax)</option>
                        <option value="Innova">Innova</option>
                        <option value="Innova Crysta">Innova Crysta</option>
                        <option value="Tempo Traveller">Tempo Traveller</option>
                        <option value="Urbania">Force Urbania</option>
                        <option value="Mini Bus">Mini Bus</option>
                        <option value="Bus">Bus</option>
                        <option value="Custom Vehicle">Custom Vehicle</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">Basis</label>
                      <select
                        value={v.costingBasis}
                        onChange={(e) => updateVehicle(idx, { ...v, costingBasis: e.target.value as VehicleCostingBasis })}
                        className="w-full bg-white border border-slate-300 rounded-lg px-2 py-1.5 text-xs font-semibold"
                      >
                        <option value="per_day">Per Day</option>
                        <option value="per_trip">Per Trip</option>
                        <option value="fixed">Fixed Rate</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">Vehicle Name / Model</label>
                    <input
                      type="text"
                      value={v.vehicleName}
                      onChange={(e) => updateVehicle(idx, { ...v, vehicleName: e.target.value })}
                      className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-bold text-slate-900"
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">Qty</label>
                      <input
                        type="number"
                        min="1"
                        value={v.numberOfVehicles || ''}
                        onChange={(e) => updateVehicle(idx, { ...v, numberOfVehicles: parsePositiveNumber(e.target.value, 1) })}
                        className="w-full bg-white border border-slate-300 rounded-lg py-1.5 text-center font-bold text-xs tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">Days</label>
                      <input
                        type="number"
                        min="1"
                        disabled={v.costingBasis !== 'per_day'}
                        value={v.costingBasis === 'per_day' ? (v.numberOfDays || '') : '-'}
                        onChange={(e) => updateVehicle(idx, { ...v, numberOfDays: parsePositiveNumber(e.target.value, 1) })}
                        className="w-full bg-white border border-slate-300 rounded-lg py-1.5 text-center font-bold text-xs disabled:bg-slate-100 tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">Rate (₹)</label>
                      <input
                        type="number"
                        min="0"
                        value={v.ratePerDay || ''}
                        onChange={(e) => updateVehicle(idx, { ...v, ratePerDay: parsePositiveNumber(e.target.value, 0) })}
                        className="w-full bg-white border border-slate-300 rounded-lg px-2 py-1.5 text-right font-bold text-xs tabular-nums"
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Table View (md+) */}
          <div className="hidden md:block border border-slate-200 rounded-lg shadow-2xs overflow-x-auto bg-white">
            <table className="min-w-[700px] lg:min-w-0 w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50 text-slate-600 uppercase text-[11px] font-bold tracking-wider border-b border-slate-200">
              <tr>
                <th className="py-2 px-2 w-28">Vehicle Type</th>
                <th className="py-2 px-2">Vehicle Name / Model</th>
                <th className="py-2 px-1 text-center w-12">Qty</th>
                <th className="py-2 px-1 text-center w-12">Days</th>
                <th className="py-2 px-1.5 w-22">Basis</th>
                <th className="py-2 px-1.5 text-right w-20">Rate (₹)</th>
                <th className="py-2 px-2 text-right w-22">Subtotal</th>
                <th className="py-2 px-1 text-center w-12">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {vehicles.map((v, idx) => {
                const subtotal = calculateVehicleItemCost(v);
                return (
                  <tr key={v.id} className="hover:bg-blue-50/40 transition">
                    <td className="py-2 px-2">
                      <select
                        value={v.vehicleType}
                        onChange={(e) => updateVehicle(idx, { ...v, vehicleType: e.target.value as VehicleType })}
                        className="w-full bg-white border border-slate-300 rounded-md px-2 py-1 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 shadow-2xs"
                      >
                        <option value="Sedan">Sedan (Dzire/Etios)</option>
                        <option value="Ertiga">Ertiga (6 Pax)</option>
                        <option value="Innova">Innova</option>
                        <option value="Innova Crysta">Innova Crysta</option>
                        <option value="Tempo Traveller">Tempo Traveller</option>
                        <option value="Urbania">Force Urbania</option>
                        <option value="Mini Bus">Mini Bus</option>
                        <option value="Bus">Bus</option>
                        <option value="Custom Vehicle">Custom Vehicle</option>
                      </select>
                    </td>
                    <td className="py-2 px-2">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setPickerSearch('');
                            setPickerTargetIndex(idx);
                          }}
                          className="px-2 py-1 rounded-md bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-[10px] font-bold shrink-0 cursor-pointer"
                          title="Pick route & rate from Vehicle Master"
                        >
                          Master
                        </button>
                        <input
                          type="text"
                          value={v.vehicleName}
                          onChange={(e) => updateVehicle(idx, { ...v, vehicleName: e.target.value })}
                          className="w-full min-w-0 bg-white border border-slate-300 rounded-md px-2 py-1 text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 shadow-2xs"
                        />
                      </div>
                    </td>
                    <td className="py-2 px-1 text-center">
                      <input
                        type="number"
                        min="1"
                        value={v.numberOfVehicles || ''}
                        onChange={(e) => updateVehicle(idx, { ...v, numberOfVehicles: parsePositiveNumber(e.target.value, 1) })}
                        className="w-10 bg-white border border-slate-300 rounded-md py-1 text-center font-black text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 shadow-2xs"
                      />
                    </td>
                    <td className="py-2 px-1 text-center">
                      <input
                        type="number"
                        min="1"
                        disabled={v.costingBasis !== 'per_day'}
                        value={v.costingBasis === 'per_day' ? (v.numberOfDays || '') : '-'}
                        onChange={(e) => updateVehicle(idx, { ...v, numberOfDays: parsePositiveNumber(e.target.value, 1) })}
                        className="w-10 bg-white border border-slate-300 rounded-md py-1 text-center font-black text-xs text-slate-900 disabled:bg-slate-100 disabled:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 shadow-2xs"
                      />
                    </td>
                    <td className="py-2 px-1.5">
                      <select
                        value={v.costingBasis}
                        onChange={(e) => updateVehicle(idx, { ...v, costingBasis: e.target.value as VehicleCostingBasis })}
                        className="w-full bg-white border border-slate-300 rounded-md px-1.5 py-1 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 shadow-2xs"
                      >
                        <option value="per_day">Per Day</option>
                        <option value="per_trip">Per Trip</option>
                        <option value="fixed">Fixed Rate</option>
                      </select>
                    </td>
                    <td className="py-2 px-1.5 text-right">
                      <input
                        type="number"
                        min="0"
                        value={v.ratePerDay || ''}
                        onChange={(e) => updateVehicle(idx, { ...v, ratePerDay: parsePositiveNumber(e.target.value, 0) })}
                        className="w-full bg-white border border-slate-300 rounded-md px-1.5 py-1 text-right font-black text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 shadow-2xs"
                      />
                    </td>
                    <td className="py-2 px-2 text-right font-black text-blue-700 font-brand text-xs whitespace-nowrap">
                      {formatINR(subtotal)}
                    </td>
                    <td className="py-2 px-1 text-center">
                      <div className="flex items-center justify-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => duplicateVehicle(idx)}
                          className="p-1 text-slate-400 hover:text-blue-600 rounded-md transition cursor-pointer"
                          title="Duplicate vehicle"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteVehicle(idx)}
                          className="p-1 text-slate-400 hover:text-rose-600 rounded-md transition cursor-pointer"
                          title="Delete vehicle"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    )}

      {/* Smart Route Picker Modal */}
      {pickerTargetIndex !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-3 sm:p-5">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-4xl max-h-[88vh] flex flex-col overflow-hidden text-xs">
            <div className="bg-slate-950 px-4 py-3 text-white flex items-center justify-between gap-2 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <Car className="w-4 h-4 text-emerald-400" />
                <span className="font-bold text-sm font-brand">Pick Route &amp; Vehicle from Master</span>
                {packageDestination && (
                  <span className="px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 text-[10px] font-bold">
                    Matched for: {packageDestination} ({packageDays}D)
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setPickerTargetIndex(null)}
                className="p-1 text-slate-400 hover:text-white rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 border-b border-slate-200 bg-slate-50 flex items-center gap-2">
              <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <input
                type="text"
                autoFocus
                value={pickerSearch}
                onChange={(e) => setPickerSearch(e.target.value)}
                placeholder="Search destination (Manali, Shimla, Delhi-Agra, Kedarnath), pickup, or duration..."
                className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs focus:outline-none focus:border-blue-500"
              />
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              {rankedMasterRoutes.length === 0 ? (
                <div className="py-10 text-center text-slate-400">No matching routes found.</div>
              ) : (
                rankedMasterRoutes.map(({ route, score }) => (
                  <div
                    key={route.id}
                    className={`rounded-xl border p-3 space-y-2 ${
                      score >= 10 ? 'border-emerald-300 bg-emerald-50/30' : 'border-slate-200 bg-white'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-bold text-slate-900 text-xs">{route.destination}</span>
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 font-bold text-[10px]">
                          <Clock className="w-2.5 h-2.5" />
                          {route.duration}
                        </span>
                        {score >= 10 && (
                          <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                            Best Match
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500 flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-slate-400" />
                        <span>{route.pickupPoint} → {route.dropPoint}</span>
                        <span className="text-slate-400">• {route.region}</span>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-1.5 tabular-nums">
                      {SLOTS.map((slot) => (
                        <button
                          key={slot}
                          type="button"
                          onClick={() => applyMasterVehicle(pickerTargetIndex, route, slot)}
                          className="p-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-emerald-50 hover:border-emerald-400 text-left transition cursor-pointer group"
                        >
                          <div className="text-[10px] font-semibold text-slate-500 group-hover:text-emerald-700">
                            {VEHICLE_SLOT_META[slot].shortLabel}
                          </div>
                          <div className="text-xs font-extrabold text-slate-900 group-hover:text-emerald-900">
                            {formatINR(route.rates[slot])}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};

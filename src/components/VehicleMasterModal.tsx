import React, { useMemo, useState } from 'react';
import { MasterVehicleRoute } from '../types';
import {
  deleteMasterVehicle,
  MasterVehicleSlot,
  toggleMasterVehicleActive,
  upsertMasterVehicle,
  VEHICLE_SLOT_META,
} from '../utils/vehicleMasterStorage';
import { formatINR, generateUniqueId, parsePositiveNumber } from '../utils/formatters';
import {
  Car,
  X,
  Plus,
  Search,
  Edit3,
  Trash2,
  Power,
  MapPin,
  Clock,
  Save,
  ArrowLeft,
  Check,
} from 'lucide-react';

interface VehicleMasterModalProps {
  isOpen: boolean;
  onClose: () => void;
  masterVehicles: MasterVehicleRoute[];
  onChangeMasterVehicles: (routes: MasterVehicleRoute[]) => void;
  onSelectForCalculator?: (route: MasterVehicleRoute, slot: MasterVehicleSlot) => void;
  onNotify?: (msg: string) => void;
}

const SLOTS: MasterVehicleSlot[] = ['sedan', 'muv', 'crysta', 'tt12', 'tt17', 'urbania'];

function createBlankRoute(): MasterVehicleRoute {
  const now = new Date().toISOString();
  return {
    id: generateUniqueId('mv'),
    region: 'Custom / External',
    destination: '',
    duration: '3N/4D',
    pickupPoint: '',
    dropPoint: '',
    rates: { sedan: 0, muv: 0, crysta: 0, tt12: 0, tt17: 0, urbania: 0 },
    supplierName: '',
    notes: '',
    isActive: true,
    createdAt: now,
    updatedAt: now,
  };
}

export const VehicleMasterModal: React.FC<VehicleMasterModalProps> = ({
  isOpen,
  onClose,
  masterVehicles,
  onChangeMasterVehicles,
  onSelectForCalculator,
  onNotify,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterRegion, setFilterRegion] = useState('ALL');
  const [filterStatus, setFilterStatus] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ACTIVE');
  const [editingRoute, setEditingRoute] = useState<MasterVehicleRoute | null>(null);

  const regions = useMemo(() => {
    const set = new Set<string>();
    masterVehicles.forEach((r) => {
      if (r.region.trim()) set.add(r.region.trim());
    });
    return Array.from(set).sort();
  }, [masterVehicles]);

  const filteredRoutes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return masterVehicles.filter((r) => {
      if (filterStatus === 'ACTIVE' && !r.isActive) return false;
      if (filterStatus === 'INACTIVE' && r.isActive) return false;
      if (filterRegion !== 'ALL' && r.region !== filterRegion) return false;
      if (!q) return true;
      return (
        r.destination.toLowerCase().includes(q) ||
        r.pickupPoint.toLowerCase().includes(q) ||
        r.dropPoint.toLowerCase().includes(q) ||
        r.duration.toLowerCase().includes(q) ||
        r.region.toLowerCase().includes(q) ||
        (r.supplierName || '').toLowerCase().includes(q)
      );
    });
  }, [masterVehicles, searchQuery, filterRegion, filterStatus]);

  if (!isOpen) return null;

  const handleSaveEdit = () => {
    if (!editingRoute) return;
    if (!editingRoute.destination.trim()) {
      onNotify?.('Please enter a Destination / Route name');
      return;
    }
    const next = upsertMasterVehicle(masterVehicles, editingRoute);
    onChangeMasterVehicles(next);
    setEditingRoute(null);
    onNotify?.(`Saved vehicle route "${editingRoute.destination}"`);
  };

  const handleDelete = (route: MasterVehicleRoute) => {
    if (!window.confirm(`Delete route "${route.destination} (${route.duration})"?`)) return;
    const next = deleteMasterVehicle(masterVehicles, route.id);
    onChangeMasterVehicles(next);
    onNotify?.(`Deleted "${route.destination}"`);
  };

  const handleToggleActive = (route: MasterVehicleRoute) => {
    const next = toggleMasterVehicleActive(masterVehicles, route.id);
    onChangeMasterVehicles(next);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-2 sm:p-4">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-6xl h-[92vh] flex flex-col overflow-hidden text-xs">
        {/* Header */}
        <div className="bg-slate-950 px-4 sm:px-5 py-3 text-white flex items-center justify-between gap-2 border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-emerald-600 flex items-center justify-center shrink-0">
              <Car className="w-4 h-4 text-white" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm font-bold font-brand truncate">Vehicle Master Database</h3>
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 text-[10px] font-bold tabular-nums">
                  {masterVehicles.length} Routes
                </span>
              </div>
              <p className="text-[11px] text-slate-400 truncate">
                Pre-loaded package transport rates (Sedan, MUV, Crysta, T.T 12/17, Urbania). Click any price to apply or add custom routes.
              </p>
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
        {editingRoute ? (
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setEditingRoute(null)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back to Routes
              </button>
              <button
                type="button"
                onClick={handleSaveEdit}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                Save Route
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Region / Rate Sheet</label>
                <input
                  type="text"
                  value={editingRoute.region}
                  onChange={(e) => setEditingRoute({ ...editingRoute, region: e.target.value })}
                  placeholder="e.g. Ex. Chandigarh / Himachal"
                  className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 font-semibold"
                />
              </div>
              <div className="sm:col-span-2 lg:col-span-1">
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Destination / Route *</label>
                <input
                  type="text"
                  value={editingRoute.destination}
                  onChange={(e) => setEditingRoute({ ...editingRoute, destination: e.target.value })}
                  placeholder="e.g. Shimla, Manali"
                  className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 font-semibold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Duration</label>
                <input
                  type="text"
                  value={editingRoute.duration}
                  onChange={(e) => setEditingRoute({ ...editingRoute, duration: e.target.value })}
                  placeholder="e.g. 5N/6D"
                  className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 font-semibold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Pickup Point</label>
                <input
                  type="text"
                  value={editingRoute.pickupPoint}
                  onChange={(e) => setEditingRoute({ ...editingRoute, pickupPoint: e.target.value })}
                  placeholder="e.g. Chandigarh"
                  className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 font-semibold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Drop Point</label>
                <input
                  type="text"
                  value={editingRoute.dropPoint}
                  onChange={(e) => setEditingRoute({ ...editingRoute, dropPoint: e.target.value })}
                  placeholder="e.g. Chandigarh"
                  className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 font-semibold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Supplier</label>
                <input
                  type="text"
                  value={editingRoute.supplierName || ''}
                  onChange={(e) => setEditingRoute({ ...editingRoute, supplierName: e.target.value })}
                  placeholder="e.g. KB Travels"
                  className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 font-semibold"
                />
              </div>
              <div className="sm:col-span-2 lg:col-span-3">
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Notes</label>
                <input
                  type="text"
                  value={editingRoute.notes || ''}
                  onChange={(e) => setEditingRoute({ ...editingRoute, notes: e.target.value })}
                  placeholder="e.g. Parking extra at airport/station"
                  className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5"
                />
              </div>
            </div>

            <div className="bg-white p-4 rounded-xl border border-slate-200">
              <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-3">
                Package Rates by Vehicle Type (₹)
              </h4>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                {SLOTS.map((slot) => (
                  <div key={slot} className="bg-slate-50 p-2.5 rounded-lg border border-slate-200">
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      {VEHICLE_SLOT_META[slot].label}
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={editingRoute.rates[slot] || ''}
                      onChange={(e) =>
                        setEditingRoute({
                          ...editingRoute,
                          rates: {
                            ...editingRoute.rates,
                            [slot]: parsePositiveNumber(e.target.value, 0),
                          },
                        })
                      }
                      className="w-full bg-white border border-slate-300 rounded-md px-2 py-1.5 text-right font-bold tabular-nums"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="flex-1 flex flex-col overflow-hidden">
            {/* Toolbar */}
            <div className="p-3 sm:p-4 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center gap-2 shrink-0">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search destination, pickup, drop, duration..."
                  className="w-full bg-white border border-slate-300 rounded-lg pl-8 pr-3 py-1.5 text-xs font-medium focus:outline-none focus:border-blue-500"
                />
              </div>

              <select
                value={filterRegion}
                onChange={(e) => setFilterRegion(e.target.value)}
                className="bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-700"
              >
                <option value="ALL">All Regions ({masterVehicles.length})</option>
                {regions.map((reg) => (
                  <option key={reg} value={reg}>
                    {reg}
                  </option>
                ))}
              </select>

              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value as 'ALL' | 'ACTIVE' | 'INACTIVE')}
                className="bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-700"
              >
                <option value="ACTIVE">Active Only</option>
                <option value="ALL">All Status</option>
                <option value="INACTIVE">Inactive</option>
              </select>

              <button
                type="button"
                onClick={() => setEditingRoute(createBlankRoute())}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-lg shadow-xs cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Route
              </button>
            </div>

            {/* Routes List */}
            <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-2">
              {filteredRoutes.length === 0 ? (
                <div className="py-12 text-center text-slate-400">
                  No vehicle routes match your search.
                </div>
              ) : (
                <>
                  {/* Mobile Card View (< lg) */}
                  <div className="lg:hidden space-y-2.5">
                    {filteredRoutes.map((route) => (
                      <div
                        key={route.id}
                        className={`rounded-xl border border-slate-200 p-3 space-y-2 ${
                          route.isActive ? 'bg-white' : 'bg-slate-50 opacity-70'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-bold text-slate-900 text-xs">{route.destination}</span>
                              <span className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 text-[10px] font-bold">
                                {route.duration}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-500 mt-0.5 flex flex-wrap items-center gap-1.5">
                              <span>{route.pickupPoint} → {route.dropPoint}</span>
                              <span>• {route.region}</span>
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => setEditingRoute(route)}
                              className="p-1 text-slate-500 hover:text-blue-600 rounded cursor-pointer"
                              title="Edit Route"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleActive(route)}
                              className="p-1 text-slate-500 hover:text-amber-600 rounded cursor-pointer"
                              title="Toggle Active"
                            >
                              <Power className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(route)}
                              className="p-1 text-slate-500 hover:text-rose-600 rounded cursor-pointer"
                              title="Delete Route"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-3 gap-1.5 tabular-nums">
                          {SLOTS.map((slot) => (
                            <button
                              key={slot}
                              type="button"
                              disabled={!onSelectForCalculator || route.rates[slot] <= 0}
                              onClick={() => onSelectForCalculator?.(route, slot)}
                              className={`p-1.5 rounded-lg border text-left transition ${
                                onSelectForCalculator && route.rates[slot] > 0
                                  ? 'bg-slate-50 hover:bg-emerald-50 hover:border-emerald-300 border-slate-200 cursor-pointer'
                                  : 'bg-slate-50 border-slate-200'
                              }`}
                            >
                              <div className="text-[10px] font-semibold text-slate-500">{VEHICLE_SLOT_META[slot].shortLabel}</div>
                              <div className="text-xs font-extrabold text-slate-900">{formatINR(route.rates[slot])}</div>
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Desktop Table View (lg+) */}
                  <div className="hidden lg:block border border-slate-200 rounded-xl overflow-x-auto bg-white">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead className="bg-slate-50 text-[10px] uppercase font-bold text-slate-600 border-b border-slate-200">
                        <tr>
                          <th className="py-2.5 px-3">Route / Destination</th>
                          <th className="py-2.5 px-2 text-center">Duration</th>
                          <th className="py-2.5 px-2">Pickup → Drop</th>
                          {SLOTS.map((slot) => (
                            <th key={slot} className="py-2.5 px-2 text-right">
                              {VEHICLE_SLOT_META[slot].shortLabel}
                            </th>
                          ))}
                          <th className="py-2.5 px-2 text-center">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 tabular-nums">
                        {filteredRoutes.map((route) => (
                          <tr
                            key={route.id}
                            className={`hover:bg-blue-50/40 transition ${
                              route.isActive ? '' : 'opacity-55 bg-slate-50'
                            }`}
                          >
                            <td className="py-2 px-3">
                              <div className="font-bold text-slate-900">{route.destination}</div>
                              <div className="text-[10px] text-slate-500">{route.region}</div>
                            </td>
                            <td className="py-2 px-2 text-center">
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 font-bold text-[10px]">
                                <Clock className="w-2.5 h-2.5" />
                                {route.duration}
                              </span>
                            </td>
                            <td className="py-2 px-2 text-slate-600 text-[11px]">
                              <span className="inline-flex items-center gap-1">
                                <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                                {route.pickupPoint} → {route.dropPoint}
                              </span>
                            </td>
                            {SLOTS.map((slot) => (
                              <td key={slot} className="py-2 px-2 text-right">
                                {onSelectForCalculator ? (
                                  <button
                                    type="button"
                                    onClick={() => onSelectForCalculator(route, slot)}
                                    className="px-2 py-1 rounded-md hover:bg-emerald-100 text-slate-900 hover:text-emerald-900 font-bold transition cursor-pointer inline-flex items-center gap-1"
                                    title={`Apply ${VEHICLE_SLOT_META[slot].label} (${formatINR(route.rates[slot])})`}
                                  >
                                    {formatINR(route.rates[slot])}
                                  </button>
                                ) : (
                                  <span className="font-bold text-slate-900">{formatINR(route.rates[slot])}</span>
                                )}
                              </td>
                            ))}
                            <td className="py-2 px-2">
                              <div className="flex items-center justify-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => setEditingRoute(route)}
                                  className="p-1 text-slate-500 hover:text-blue-600 rounded cursor-pointer"
                                  title="Edit Route"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleToggleActive(route)}
                                  className="p-1 text-slate-500 hover:text-amber-600 rounded cursor-pointer"
                                  title="Toggle Active"
                                >
                                  <Power className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDelete(route)}
                                  className="p-1 text-slate-500 hover:text-rose-600 rounded cursor-pointer"
                                  title="Delete Route"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

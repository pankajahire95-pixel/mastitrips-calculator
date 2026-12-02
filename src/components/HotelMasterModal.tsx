import React, { useState, useMemo, useRef } from 'react';
import {
  HotelStarCategory,
  MasterHotel,
  MasterRoomCategory,
  MealPlanType,
  SeasonRateEntry,
} from '../types';
import {
  CloudProviderType,
  CloudSyncConfig,
  CloudSyncStatus,
  isCloudConfigured,
} from '../utils/hotelMasterCloud';
import {
  deleteMasterHotel,
  exportMasterHotelsExcel,
  filterRatesForTravelDate,
  getMasterDestinations,
  importMasterHotelsFromFile,
  toggleMasterHotelActive,
  upsertMasterHotel,
} from '../utils/hotelMasterStorage';
import { formatINR, generateUniqueId, parsePositiveNumber, formatDateDDMMYYYY } from '../utils/formatters';
import {
  Building2,
  X,
  Plus,
  Search,
  Edit3,
  Power,
  History,
  Download,
  Upload,
  Trash2,
  MapPin,
  Star,
  Phone,
  CheckCircle2,
  ArrowLeft,
  Save,
  Cloud,
  CloudOff,
  RefreshCw,
  Eye,
  FileSpreadsheet,
  Calendar,
  ChevronDown,
  ChevronRight,
} from 'lucide-react';

interface HotelMasterModalProps {
  isOpen: boolean;
  onClose: () => void;
  masterHotels: MasterHotel[];
  travelDate?: string;
  onChangeMasterHotels: (hotels: MasterHotel[]) => void;
  cloudConfig: CloudSyncConfig;
  cloudStatus: CloudSyncStatus;
  cloudError?: string | null;
  onSaveCloudConfig: (config: CloudSyncConfig) => Promise<void>;
  onSyncNow: () => Promise<void>;
  onNotify?: (msg: string) => void;
}

const STAR_OPTIONS: HotelStarCategory[] = [
  '2 Star',
  '3 Star',
  '4 Star',
  '5 Star',
  'Heritage',
  'Boutique',
  'Resort',
  'Homestay',
];

const MEAL_PLANS: MealPlanType[] = ['EP', 'CP', 'MAP', 'AP', 'Custom'];

function createBlankHotel(): MasterHotel {
  const now = new Date().toISOString();
  return {
    id: generateUniqueId('mh'),
    destination: '',
    hotelName: '',
    starCategory: '3 Star',
    location: '',
    supplierName: '',
    supplierContact: '',
    notes: '',
    isActive: true,
    createdAt: now,
    updatedAt: now,
    rateHistory: [],
    roomCategories: [
      {
        id: generateUniqueId('rc'),
        name: 'Deluxe Room',
        rates: [
          {
            id: generateUniqueId('sr'),
            seasonName: 'Standard',
            validFrom: new Date().toISOString().split('T')[0],
            validTo: '',
            mealPlan: 'CP',
            doubleRate: 3500,
            extraBedRate: 1200,
          },
        ],
      },
    ],
  };
}

export const HotelMasterModal: React.FC<HotelMasterModalProps> = ({
  isOpen,
  onClose,
  masterHotels,
  travelDate,
  onChangeMasterHotels,
  cloudConfig,
  cloudStatus,
  cloudError,
  onSaveCloudConfig,
  onSyncNow,
  onNotify,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterDestination, setFilterDestination] = useState('ALL');
  const [filterStar, setFilterStar] = useState('ALL');
  const [filterStatus, setFilterStatus] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ACTIVE');
  const [activeTravelDate, setActiveTravelDate] = useState<string>(travelDate || '');

  React.useEffect(() => {
    if (isOpen) {
      setActiveTravelDate(travelDate || '');
    }
  }, [isOpen, travelDate]);

  const [editingHotel, setEditingHotel] = useState<MasterHotel | null>(null);
  const [viewingHotel, setViewingHotel] = useState<MasterHotel | null>(null);
  const [expandedSeasonKeys, setExpandedSeasonKeys] = useState<Record<string, boolean>>({});
  const [historyHotel, setHistoryHotel] = useState<MasterHotel | null>(null);

  React.useEffect(() => {
    setExpandedSeasonKeys({});
  }, [viewingHotel?.id]);
  const [isCloudSetupOpen, setIsCloudSetupOpen] = useState(false);
  const [draftCloud, setDraftCloud] = useState<CloudSyncConfig>(cloudConfig);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const destinations = useMemo(() => getMasterDestinations(masterHotels, false), [masterHotels]);

  const filteredHotels = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return masterHotels.filter((h) => {
      if (filterStatus === 'ACTIVE' && !h.isActive) return false;
      if (filterStatus === 'INACTIVE' && h.isActive) return false;
      if (filterDestination !== 'ALL' && h.destination.toLowerCase() !== filterDestination.toLowerCase()) {
        return false;
      }
      if (filterStar !== 'ALL' && h.starCategory !== filterStar) return false;
      if (q) {
        const hay = `${h.hotelName} ${h.destination} ${h.location} ${h.supplierName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [masterHotels, searchQuery, filterDestination, filterStar, filterStatus]);

  const groupedByCity = useMemo(() => {
    const getEffectiveMinRate = (h: MasterHotel): number => {
      const dateRates = activeTravelDate
        ? h.roomCategories.flatMap((c) => filterRatesForTravelDate(c.rates, activeTravelDate))
        : h.roomCategories.flatMap((c) => c.rates);
      return dateRates.reduce((m, r) => Math.min(m, r.doubleRate), Infinity);
    };

    const map = new Map<string, MasterHotel[]>();
    const sorted = [...filteredHotels].sort((a, b) => {
      const d = a.destination.trim().localeCompare(b.destination.trim());
      if (d !== 0) return d;
      const rDiff = getEffectiveMinRate(a) - getEffectiveMinRate(b);
      if (rDiff !== 0) return rDiff;
      return a.hotelName.trim().localeCompare(b.hotelName.trim());
    });
    for (const h of sorted) {
      const city = h.destination.trim() || 'Other';
      const list = map.get(city) || [];
      list.push(h);
      map.set(city, list);
    }
    return Array.from(map.entries());
  }, [filteredHotels, activeTravelDate]);

  if (!isOpen) return null;

  const handleSaveHotel = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingHotel) return;
    if (!editingHotel.destination.trim() || !editingHotel.hotelName.trim()) {
      alert('Destination and Hotel Name are required.');
      return;
    }
    const next = upsertMasterHotel(masterHotels, editingHotel);
    onChangeMasterHotels(next);
    setEditingHotel(null);
    onNotify?.(`Saved "${editingHotel.hotelName}" to Hotel Master Database`);
  };

  const handleToggleActive = (hotel: MasterHotel) => {
    const next = toggleMasterHotelActive(masterHotels, hotel.id);
    onChangeMasterHotels(next);
    onNotify?.(`${hotel.hotelName} ${hotel.isActive ? 'deactivated' : 'activated'}`);
  };

  const handleDeleteHotel = (hotel: MasterHotel) => {
    if (!window.confirm(`Delete "${hotel.hotelName}" permanently from Hotel Master Database?`)) {
      return;
    }
    const next = deleteMasterHotel(masterHotels, hotel.id);
    onChangeMasterHotels(next);
    if (viewingHotel?.id === hotel.id) setViewingHotel(null);
    onNotify?.(`Deleted "${hotel.hotelName}" from Hotel Master Database`);
  };

  const handleExportExcel = () => {
    const xml = exportMasterHotelsExcel(masterHotels, false);
    const blob = new Blob([xml], { type: 'application/vnd.ms-excel;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `MastiTrips-Hotel-Master-${new Date().toISOString().split('T')[0]}.xls`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify?.('Exported styled Hotel Master Excel sheet (.xls)');
  };

  const handleDownloadTemplate = () => {
    const xml = exportMasterHotelsExcel(masterHotels, true);
    const blob = new Blob([xml], { type: 'application/vnd.ms-excel;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'MastiTrips-Hotel-Master-Template.xls';
    a.click();
    URL.revokeObjectURL(url);
    onNotify?.('Downloaded standard Hotel Master Excel Template (.xls)');
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || '');
      const { hotels, importedCount } = importMasterHotelsFromFile(masterHotels, text);
      onChangeMasterHotels(hotels);
      onNotify?.(`Imported ${importedCount} rate row(s) into Hotel Master`);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  // Room Category & Rate editors
  const addRoomCategory = () => {
    if (!editingHotel) return;
    const newCat: MasterRoomCategory = {
      id: generateUniqueId('rc'),
      name: 'Super Deluxe',
      rates: [
        {
          id: generateUniqueId('sr'),
          seasonName: 'Standard',
          validFrom: '',
          validTo: '',
          mealPlan: 'CP',
          doubleRate: 4500,
          extraBedRate: 1400,
        },
      ],
    };
    setEditingHotel({
      ...editingHotel,
      roomCategories: [...editingHotel.roomCategories, newCat],
    });
  };

  const updateRoomCategoryName = (catId: string, name: string) => {
    if (!editingHotel) return;
    setEditingHotel({
      ...editingHotel,
      roomCategories: editingHotel.roomCategories.map((c) => (c.id === catId ? { ...c, name } : c)),
    });
  };

  const deleteRoomCategory = (catId: string) => {
    if (!editingHotel) return;
    setEditingHotel({
      ...editingHotel,
      roomCategories: editingHotel.roomCategories.filter((c) => c.id !== catId),
    });
  };

  const addRateToCategory = (catId: string) => {
    if (!editingHotel) return;
    const newRate: SeasonRateEntry = {
      id: generateUniqueId('sr'),
      seasonName: 'Peak',
      validFrom: '',
      validTo: '',
      mealPlan: 'CP',
      doubleRate: 4500,
      extraBedRate: 1400,
    };
    setEditingHotel({
      ...editingHotel,
      roomCategories: editingHotel.roomCategories.map((c) =>
        c.id === catId ? { ...c, rates: [...c.rates, newRate] } : c
      ),
    });
  };

  const addAllPlansToCategory = (catId: string) => {
    if (!editingHotel) return;
    const plans: MealPlanType[] = ['EP', 'CP', 'MAP', 'AP'];
    setEditingHotel({
      ...editingHotel,
      roomCategories: editingHotel.roomCategories.map((c) => {
        if (c.id !== catId) return c;
        const missing = plans.filter(
          (p) => !c.rates.some((r) => r.mealPlan === p && r.seasonName.toLowerCase() === 'standard')
        );
        const additions: SeasonRateEntry[] = missing.map((p) => ({
          id: generateUniqueId('sr'),
          seasonName: 'Standard',
          validFrom: '',
          validTo: '',
          mealPlan: p,
          doubleRate: 0,
          extraBedRate: 0,
        }));
        return { ...c, rates: [...c.rates, ...additions] };
      }),
    });
  };

  const updateRateInCategory = (catId: string, rateId: string, patch: Partial<SeasonRateEntry>) => {
    if (!editingHotel) return;
    setEditingHotel({
      ...editingHotel,
      roomCategories: editingHotel.roomCategories.map((c) =>
        c.id === catId
          ? {
              ...c,
              rates: c.rates.map((r) => (r.id === rateId ? { ...r, ...patch } : r)),
            }
          : c
      ),
    });
  };

  const deleteRateInCategory = (catId: string, rateId: string) => {
    if (!editingHotel) return;
    setEditingHotel({
      ...editingHotel,
      roomCategories: editingHotel.roomCategories.map((c) =>
        c.id === catId ? { ...c, rates: c.rates.filter((r) => r.id !== rateId) } : c
      ),
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-1.5 sm:p-5">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-6xl max-h-[96vh] sm:max-h-[92vh] flex flex-col overflow-hidden text-xs">
        {/* Header */}
        <div className="bg-slate-950 px-3.5 sm:px-5 py-3 text-white flex flex-wrap items-center justify-between gap-2.5 border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center shadow-xs">
              <Building2 className="w-4 h-4 text-white" />
            </div>
            <div>
              <h2 className="text-sm font-bold font-brand tracking-wide flex items-center gap-2">
                <span>Hotel Master Database</span>
                <span className="px-2 py-0.5 text-[10px] rounded-full bg-blue-500/20 text-blue-300 border border-blue-400/30 tabular-nums">
                  {masterHotels.length} Properties
                </span>
              </h2>
              <p className="text-[11px] text-slate-400">
                Offline-ready master rates. Updating master rates never changes previously saved quotations.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {!editingHotel && !historyHotel && !isCloudSetupOpen && !viewingHotel && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setDraftCloud(cloudConfig);
                    setIsCloudSetupOpen(true);
                  }}
                  title={cloudError || 'Configure online cloud database sync'}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border font-semibold transition cursor-pointer ${
                    cloudStatus === 'synced'
                      ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                      : cloudStatus === 'error'
                      ? 'bg-rose-500/15 border-rose-500/40 text-rose-300'
                      : 'bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  {isCloudConfigured(cloudConfig) ? (
                    <Cloud className="w-3.5 h-3.5" />
                  ) : (
                    <CloudOff className="w-3.5 h-3.5 text-slate-400" />
                  )}
                  <span className="hidden sm:inline">
                    {cloudStatus === 'synced'
                      ? 'Cloud Synced'
                      : cloudStatus === 'syncing'
                      ? 'Syncing…'
                      : cloudStatus === 'error'
                      ? 'Sync Error'
                      : 'Cloud Setup'}
                  </span>
                </button>
                {isCloudConfigured(cloudConfig) && (
                  <button
                    type="button"
                    onClick={() => onSyncNow()}
                    title="Sync Now with Online Database"
                    className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 transition cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 text-blue-400 ${cloudStatus === 'syncing' ? 'animate-spin' : ''}`} />
                  </button>
                )}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xls,.xml,.csv,text/csv,application/vnd.ms-excel"
                  onChange={handleImportFile}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={handleDownloadTemplate}
                  title="Download Standard Styled Excel Import Template"
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 font-semibold transition cursor-pointer"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-amber-400" />
                  <span className="hidden sm:inline">Template</span>
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  title="Import Excel (.xls) or CSV file"
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 font-semibold transition cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5 text-blue-400" />
                  <span className="hidden sm:inline">Import</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportExcel}
                  title="Export Styled Excel Rate Sheet (.xls)"
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 font-semibold transition cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="hidden sm:inline">Export Excel</span>
                </button>
                <button
                  type="button"
                  onClick={() => setEditingHotel(createBlankHotel())}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-bold transition cursor-pointer shadow-xs"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Hotel</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 bg-slate-50/70 custom-scrollbar">
          {/* VIEW 0: CLOUD SYNC SETUP */}
          {isCloudSetupOpen ? (
            <div className="max-w-2xl mx-auto space-y-4">
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setIsCloudSetupOpen(false)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-700 font-semibold hover:bg-slate-100 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back to Hotel Master</span>
                </button>
                <span className="text-xs font-bold text-slate-600">Online Cloud Database Sync</span>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 font-brand">Connect Online Storage (Access from Anywhere)</h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Connect a free Firebase Realtime DB, Supabase project, or Custom REST endpoint so your Hotel Master Database syncs across all devices while keeping local offline cache.
                  </p>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">Cloud Provider</label>
                  <select
                    value={draftCloud.provider}
                    onChange={(e) => setDraftCloud({ ...draftCloud, provider: e.target.value as CloudProviderType })}
                    className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-xs font-semibold text-slate-900"
                  >
                    <option value="none">Local Browser Only (Offline)</option>
                    <option value="firebase">Firebase Realtime Database (Recommended — Zero Setup)</option>
                    <option value="supabase">Supabase (PostgreSQL REST API)</option>
                    <option value="custom">Custom REST API / Google Apps Script URL</option>
                  </select>
                </div>

                {draftCloud.provider !== 'none' && (
                  <>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        {draftCloud.provider === 'firebase'
                          ? 'Firebase Database URL'
                          : draftCloud.provider === 'supabase'
                          ? 'Supabase Project URL'
                          : 'REST Endpoint URL'}
                      </label>
                      <input
                        type="url"
                        placeholder={
                          draftCloud.provider === 'firebase'
                            ? 'https://your-project-default-rtdb.firebaseio.com'
                            : draftCloud.provider === 'supabase'
                            ? 'https://xyzcompany.supabase.co'
                            : 'https://script.google.com/macros/s/.../exec'
                        }
                        value={draftCloud.url}
                        onChange={(e) => setDraftCloud({ ...draftCloud, url: e.target.value })}
                        className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-xs font-semibold text-slate-900"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        {draftCloud.provider === 'firebase'
                          ? 'Auth Secret / Token (optional)'
                          : draftCloud.provider === 'supabase'
                          ? 'Supabase Anon Key'
                          : 'Bearer Token (optional)'}
                      </label>
                      <input
                        type="password"
                        placeholder="Paste key or leave blank if public/rules-managed"
                        value={draftCloud.apiKey || ''}
                        onChange={(e) => setDraftCloud({ ...draftCloud, apiKey: e.target.value })}
                        className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-xs font-semibold text-slate-900"
                      />
                    </div>

                    {draftCloud.provider === 'supabase' && (
                      <div className="p-3 rounded-lg bg-slate-900 text-slate-200 text-[11px] font-mono overflow-x-auto">
                        <div className="text-slate-400 mb-1 font-sans font-semibold">Run once in Supabase SQL Editor:</div>
                        create table if not exists mastitrips_store (id text primary key, data jsonb not null, updated_at timestamptz default now());
                      </div>
                    )}
                  </>
                )}

                {cloudError && (
                  <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-[11px] font-semibold">
                    Last Sync Error: {cloudError}
                  </div>
                )}

                <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setIsCloudSetupOpen(false)}
                    className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await onSaveCloudConfig(draftCloud);
                      setIsCloudSetupOpen(false);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold cursor-pointer"
                  >
                    <Cloud className="w-3.5 h-3.5" />
                    <span>Save &amp; Sync Now</span>
                  </button>
                </div>
              </div>
            </div>
          ) : viewingHotel ? (
            /* VIEW 0.5: VIEW HOTEL RATES */
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setViewingHotel(null)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-700 font-semibold hover:bg-slate-100 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back to Hotel List</span>
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const target = structuredClone(viewingHotel);
                      setViewingHotel(null);
                      setEditingHotel(target);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Edit Rates</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteHotel(viewingHotel)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white border border-rose-200 font-bold cursor-pointer transition"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete</span>
                  </button>
                </div>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-base font-bold text-slate-900 font-brand">{viewingHotel.hotelName}</h3>
                      <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-bold">
                        <Star className="w-2.5 h-2.5 fill-amber-500 text-amber-500" />
                        {viewingHotel.starCategory}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 mt-1 text-[11px] text-slate-600">
                      <span className="inline-flex items-center gap-1 font-semibold text-blue-700">
                        <MapPin className="w-3 h-3" />
                        {viewingHotel.destination}{viewingHotel.location ? ` • ${viewingHotel.location}` : ''}
                      </span>
                      {viewingHotel.supplierName && (
                        <span className="inline-flex items-center gap-1 text-slate-600">
                          <Phone className="w-3 h-3" />
                          {viewingHotel.supplierName}{viewingHotel.supplierContact ? ` (${viewingHotel.supplierContact})` : ''}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="space-y-3 mt-3">
                  {viewingHotel.roomCategories.map((cat) => {
                    const todayIso = new Date().toISOString().slice(0, 10);
                    const matchingRateIds = new Set(
                      activeTravelDate
                        ? filterRatesForTravelDate(cat.rates, activeTravelDate).map((r) => r.id)
                        : []
                    );

                    // Group rates by Season + Validity
                    const seasonMap = new Map<
                      string,
                      {
                        key: string;
                        seasonName: string;
                        validFrom: string;
                        validTo: string;
                        rates: SeasonRateEntry[];
                        isPast: boolean;
                        hasDateMatch: boolean;
                      }
                    >();

                    for (const r of cat.rates) {
                      const sKey = `${cat.id}__${r.seasonName}__${r.validFrom || ''}__${r.validTo || ''}`;
                      let group = seasonMap.get(sKey);
                      if (!group) {
                        const isPast = Boolean(r.validTo && r.validTo < todayIso);
                        group = {
                          key: sKey,
                          seasonName: r.seasonName,
                          validFrom: r.validFrom || '',
                          validTo: r.validTo || '',
                          rates: [],
                          isPast,
                          hasDateMatch: false,
                        };
                        seasonMap.set(sKey, group);
                      }
                      group.rates.push(r);
                      if (matchingRateIds.has(r.id)) {
                        group.hasDateMatch = true;
                      }
                    }

                    const seasonGroups = Array.from(seasonMap.values())
                      .map((g) => ({
                        ...g,
                        rates: [...g.rates].sort((a, b) => a.doubleRate - b.doubleRate),
                      }))
                      .sort((a, b) => {
                        if (a.isPast !== b.isPast) return a.isPast ? 1 : -1;
                        if (!a.isPast) {
                          return (a.validFrom || '9999-99-99').localeCompare(b.validFrom || '9999-99-99');
                        }
                        return (b.validTo || '').localeCompare(a.validTo || '');
                      });

                    return (
                    <div key={cat.id} className="border border-slate-200 rounded-xl overflow-hidden">
                      <div className="bg-slate-50 px-3.5 py-2 border-b border-slate-200 font-bold text-slate-800 text-xs flex flex-wrap items-center justify-between gap-1">
                        <span>{cat.name}</span>
                        <span className="text-[10px] font-semibold text-slate-500">
                          {seasonGroups.length} season(s) • {cat.rates.length} rate(s)
                          {activeTravelDate && matchingRateIds.size > 0 && (
                            <span className="text-emerald-700 ml-1">
                              • {matchingRateIds.size} matching {formatDateDDMMYYYY(activeTravelDate)}
                            </span>
                          )}
                        </span>
                      </div>

                      {seasonGroups.length === 0 ? (
                        <div className="p-3 text-center text-slate-400 text-[11px]">
                          No rates added for this room category
                        </div>
                      ) : (
                        <div className="divide-y divide-slate-200">
                          {seasonGroups.map((group) => {
                            const isExpanded = Boolean(expandedSeasonKeys[group.key]);
                            const mapRate = group.rates.find((r) => r.mealPlan === 'MAP');
                            const previewRate = mapRate || group.rates[0];

                            return (
                              <div key={group.key} className={group.isPast ? 'bg-slate-50/60' : 'bg-white'}>
                                {/* Collapsible Season Header */}
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedSeasonKeys((prev) => ({
                                      ...prev,
                                      [group.key]: !prev[group.key],
                                    }))
                                  }
                                  className={`w-full px-3 sm:px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-left transition cursor-pointer ${
                                    group.hasDateMatch
                                      ? 'bg-emerald-50/70 hover:bg-emerald-50'
                                      : 'hover:bg-slate-50'
                                  }`}
                                >
                                  <div className="flex items-center gap-2 min-w-0">
                                    {isExpanded ? (
                                      <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
                                    ) : (
                                      <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                                    )}
                                    <div className="min-w-0">
                                      <div className="flex flex-wrap items-center gap-1.5">
                                        <span className={`text-xs font-bold ${group.isPast ? 'text-slate-500' : 'text-slate-900'}`}>
                                          {group.seasonName}
                                        </span>
                                        {group.hasDateMatch && (
                                          <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                                            Matches Date
                                          </span>
                                        )}
                                        {group.isPast && (
                                          <span className="px-1.5 py-0.5 rounded bg-slate-200 text-slate-600 text-[10px] font-semibold">
                                            Past
                                          </span>
                                        )}
                                      </div>
                                      <div className="text-[11px] text-slate-500 mt-0.5">
                                        {group.validFrom ? formatDateDDMMYYYY(group.validFrom) : 'Open'} to{' '}
                                        {group.validTo ? formatDateDDMMYYYY(group.validTo) : 'Open'}
                                      </div>
                                    </div>
                                  </div>

                                  <div className="flex items-center gap-2 shrink-0 ml-auto">
                                    {previewRate && (
                                      <span
                                        className={`text-[11px] font-bold px-2 py-0.5 rounded-md border tabular-nums ${
                                          previewRate.mealPlan === 'MAP'
                                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                            : 'bg-blue-50 text-blue-700 border-blue-200'
                                        }`}
                                      >
                                        {previewRate.mealPlan} {formatINR(previewRate.doubleRate)}
                                      </span>
                                    )}
                                    <span className="text-[10px] font-semibold text-slate-400">
                                      {group.rates.length} plan{group.rates.length === 1 ? '' : 's'}
                                    </span>
                                  </div>
                                </button>

                                {/* Expanded Season Rates */}
                                {isExpanded && (
                                  <div className="border-t border-slate-100 bg-slate-50/40">
                                    {/* Mobile Card View (< md) */}
                                    <div className="md:hidden divide-y divide-slate-100">
                                      {group.rates.map((r) => {
                                        const isDateMatch = matchingRateIds.has(r.id);
                                        return (
                                          <div key={r.id} className={`px-3.5 py-2 flex items-center justify-between gap-2 ${isDateMatch ? 'bg-emerald-50/60' : 'bg-white'}`}>
                                            <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 font-bold text-[10px]">
                                              {r.mealPlan}
                                            </span>
                                            <div className="flex items-center gap-3 tabular-nums">
                                              <span className="text-xs font-black text-blue-700 font-brand">Dbl: {formatINR(r.doubleRate)}</span>
                                              <span className="text-xs font-semibold text-slate-600">Ex. Bed: {formatINR(r.extraBedRate)}</span>
                                            </div>
                                          </div>
                                        );
                                      })}
                                    </div>

                                    {/* Desktop Table View (md+) */}
                                    <div className="hidden md:block overflow-x-auto">
                                      <table className="w-full text-left border-collapse">
                                        <thead className="bg-slate-50 text-[10px] uppercase font-bold text-slate-500 border-b border-slate-100">
                                          <tr>
                                            <th className="py-1.5 px-3.5">Meal Plan</th>
                                            <th className="py-1.5 px-3.5 text-right">Double Rate</th>
                                            <th className="py-1.5 px-3.5 text-right">Extra Bed</th>
                                          </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100 tabular-nums bg-white">
                                          {group.rates.map((r) => {
                                            const isDateMatch = matchingRateIds.has(r.id);
                                            return (
                                              <tr key={r.id} className={isDateMatch ? 'bg-emerald-50/60' : 'hover:bg-slate-50'}>
                                                <td className="py-1.5 px-3.5">
                                                  <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 font-bold text-[10px]">
                                                    {r.mealPlan}
                                                  </span>
                                                </td>
                                                <td className="py-1.5 px-3.5 text-right font-bold text-slate-900">{formatINR(r.doubleRate)}</td>
                                                <td className="py-1.5 px-3.5 text-right font-semibold text-slate-700">{formatINR(r.extraBedRate)}</td>
                                              </tr>
                                            );
                                          })}
                                        </tbody>
                                      </table>
                                    </div>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : historyHotel ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setHistoryHotel(null)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-700 font-semibold hover:bg-slate-100 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back to Hotel List</span>
                </button>
                <div className="text-right">
                  <h3 className="font-bold text-slate-900 text-sm font-brand">{historyHotel.hotelName}</h3>
                  <p className="text-[11px] text-slate-500">{historyHotel.destination} • Rate Change Audit Log</p>
                </div>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                {historyHotel.rateHistory.length === 0 ? (
                  <div className="p-8 text-center text-slate-500">No rate history recorded yet for this hotel.</div>
                ) : (
                  <table className="w-full text-left border-collapse">
                    <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] font-bold border-b border-slate-200">
                      <tr>
                        <th className="py-2.5 px-3">Date &amp; Time</th>
                        <th className="py-2.5 px-3">Room Category</th>
                        <th className="py-2.5 px-3">Season</th>
                        <th className="py-2.5 px-3">Plan</th>
                        <th className="py-2.5 px-3 text-right">Double Rate</th>
                        <th className="py-2.5 px-3 text-right">Extra Bed</th>
                        <th className="py-2.5 px-3">Note</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 tabular-nums">
                      {historyHotel.rateHistory.map((item) => (
                        <tr key={item.id} className="hover:bg-slate-50">
                          <td className="py-2 px-3 text-slate-600">
                            {formatDateDDMMYYYY(item.recordedAt)}{' '}
                            {new Date(item.recordedAt).toLocaleTimeString('en-IN', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </td>
                          <td className="py-2 px-3 font-semibold text-slate-900">{item.roomCategory}</td>
                          <td className="py-2 px-3 text-slate-700">{item.seasonName}</td>
                          <td className="py-2 px-3">
                            <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 font-bold text-[10px]">
                              {item.mealPlan}
                            </span>
                          </td>
                          <td className="py-2 px-3 text-right font-bold text-slate-900">{formatINR(item.doubleRate)}</td>
                          <td className="py-2 px-3 text-right font-semibold text-slate-700">{formatINR(item.extraBedRate)}</td>
                          <td className="py-2 px-3 text-slate-500">{item.note || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          ) : editingHotel ? (
            /* VIEW 2: ADD / EDIT HOTEL FORM */
            <form onSubmit={handleSaveHotel} className="space-y-4">
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setEditingHotel(null)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-700 font-semibold hover:bg-slate-100 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Cancel</span>
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold shadow-xs cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Save Master Hotel</span>
                </button>
              </div>

              {/* Property & Supplier Details */}
              <div className="bg-white rounded-xl border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Destination <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Udaipur"
                    value={editingHotel.destination}
                    onChange={(e) => setEditingHotel({ ...editingHotel, destination: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-2 text-xs font-semibold text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Hotel Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Hotel Lakend"
                    value={editingHotel.hotelName}
                    onChange={(e) => setEditingHotel({ ...editingHotel, hotelName: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-2 text-xs font-semibold text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Star Category</label>
                  <select
                    value={editingHotel.starCategory}
                    onChange={(e) => setEditingHotel({ ...editingHotel, starCategory: e.target.value as HotelStarCategory })}
                    className="w-full bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-2 text-xs font-semibold text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  >
                    {STAR_OPTIONS.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Location / Area</label>
                  <input
                    type="text"
                    placeholder="e.g. Fateh Sagar Lake"
                    value={editingHotel.location}
                    onChange={(e) => setEditingHotel({ ...editingHotel, location: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-2 text-xs font-semibold text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Supplier / DMC Name</label>
                  <input
                    type="text"
                    placeholder="e.g. Mewar Hospitality"
                    value={editingHotel.supplierName}
                    onChange={(e) => setEditingHotel({ ...editingHotel, supplierName: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-2 text-xs font-semibold text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Supplier Contact</label>
                  <input
                    type="text"
                    placeholder="+91 ..."
                    value={editingHotel.supplierContact || ''}
                    onChange={(e) => setEditingHotel({ ...editingHotel, supplierContact: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-2 text-xs font-semibold text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  />
                </div>

                <div className="sm:col-span-2 flex items-end gap-3">
                  <div className="flex-1">
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Internal Notes</label>
                    <input
                      type="text"
                      placeholder="Contract terms, child policy, etc."
                      value={editingHotel.notes || ''}
                      onChange={(e) => setEditingHotel({ ...editingHotel, notes: e.target.value })}
                      className="w-full bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-2 text-xs font-semibold text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                    />
                  </div>
                  <label className="flex items-center gap-2 px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={editingHotel.isActive}
                      onChange={(e) => setEditingHotel({ ...editingHotel, isActive: e.target.checked })}
                      className="rounded text-blue-600"
                    />
                    <span className="font-bold text-slate-800">Active</span>
                  </label>
                </div>
              </div>

              {/* Room Categories & Seasonal Rates */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    Room Categories &amp; Seasonal Rates (EP / CP / MAP / AP)
                  </h3>
                  <button
                    type="button"
                    onClick={addRoomCategory}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-black text-white font-bold cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Room Category</span>
                  </button>
                </div>

                {editingHotel.roomCategories.map((cat) => (
                  <div key={cat.id} className="bg-white rounded-xl border border-slate-200 p-3.5 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
                      <div className="flex items-center gap-2 flex-1 min-w-[200px]">
                        <span className="text-[11px] font-bold text-slate-500 uppercase">Room Category:</span>
                        <input
                          type="text"
                          value={cat.name}
                          onChange={(e) => updateRoomCategoryName(cat.id, e.target.value)}
                          placeholder="e.g. Deluxe / Super Deluxe / Premium"
                          className="bg-slate-50 border border-slate-300 rounded-md px-2.5 py-1 text-xs font-bold text-slate-900 w-60 focus:bg-white focus:outline-none focus:border-blue-500"
                        />
                      </div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <button
                          type="button"
                          onClick={() => addAllPlansToCategory(cat.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-bold border border-emerald-200 cursor-pointer"
                          title="Add missing EP, CP, MAP, AP rows for quick rate entry"
                        >
                          <Plus className="w-3 h-3" />
                          <span>EP / CP / MAP / AP</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => addRateToCategory(cat.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold border border-blue-200 cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                          <span>Add Season / Plan Rate</span>
                        </button>
                        {editingHotel.roomCategories.length > 1 && (
                          <button
                            type="button"
                            onClick={() => deleteRoomCategory(cat.id)}
                            className="p-1 text-slate-400 hover:text-rose-600 rounded cursor-pointer"
                            title="Delete Room Category"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Mobile Rate Editor Cards (< md) */}
                    <div className="md:hidden space-y-2.5">
                      {cat.rates.map((r) => (
                        <div key={r.id} className="rounded-lg border border-slate-200 bg-slate-50/60 p-2.5 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <input
                              type="text"
                              value={r.seasonName}
                              onChange={(e) => updateRateInCategory(cat.id, r.id, { seasonName: e.target.value })}
                              placeholder="Season (e.g. Off-Season)"
                              className="flex-1 bg-white border border-slate-300 rounded px-2 py-1 text-xs font-semibold"
                            />
                            <select
                              value={r.mealPlan}
                              onChange={(e) => updateRateInCategory(cat.id, r.id, { mealPlan: e.target.value as MealPlanType })}
                              className="bg-white border border-slate-300 rounded px-2 py-1 text-xs font-bold"
                            >
                              {MEAL_PLANS.map((mp) => (
                                <option key={mp} value={mp}>{mp}</option>
                              ))}
                            </select>
                            <button
                              type="button"
                              onClick={() => deleteRateInCategory(cat.id, r.id)}
                              className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">Valid From</label>
                              <input
                                type="date"
                                value={r.validFrom}
                                onChange={(e) => updateRateInCategory(cat.id, r.id, { validFrom: e.target.value })}
                                className="w-full bg-white border border-slate-300 rounded px-2 py-1 text-xs"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">Valid To</label>
                              <input
                                type="date"
                                value={r.validTo}
                                onChange={(e) => updateRateInCategory(cat.id, r.id, { validTo: e.target.value })}
                                className="w-full bg-white border border-slate-300 rounded px-2 py-1 text-xs"
                              />
                            </div>
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">Double Rate (₹)</label>
                              <input
                                type="number"
                                min="0"
                                value={r.doubleRate ?? ''}
                                onChange={(e) =>
                                  updateRateInCategory(cat.id, r.id, { doubleRate: parsePositiveNumber(e.target.value, 0) })
                                }
                                className="w-full text-right bg-white border border-slate-300 rounded px-2 py-1 text-xs font-bold tabular-nums"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">Extra Bed (₹)</label>
                              <input
                                type="number"
                                min="0"
                                value={r.extraBedRate ?? ''}
                                onChange={(e) =>
                                  updateRateInCategory(cat.id, r.id, { extraBedRate: parsePositiveNumber(e.target.value, 0) })
                                }
                                className="w-full text-right bg-white border border-slate-300 rounded px-2 py-1 text-xs font-bold tabular-nums"
                              />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Desktop Rate Editor Table (md+) */}
                    <div className="hidden md:block overflow-x-auto">
                      <table className="w-full text-left border-collapse min-w-[680px]">
                        <thead className="text-[10px] uppercase font-bold text-slate-500 bg-slate-50 border-b border-slate-200">
                          <tr>
                            <th className="py-1.5 px-2">Season</th>
                            <th className="py-1.5 px-2">Valid From</th>
                            <th className="py-1.5 px-2">Valid To</th>
                            <th className="py-1.5 px-2">Meal Plan</th>
                            <th className="py-1.5 px-2 text-right">Double Rate (₹)</th>
                            <th className="py-1.5 px-2 text-right">Extra Bed (₹)</th>
                            <th className="py-1.5 px-2 text-center w-10"></th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {cat.rates.map((r) => (
                            <tr key={r.id}>
                              <td className="py-1.5 px-2">
                                <input
                                  type="text"
                                  value={r.seasonName}
                                  onChange={(e) => updateRateInCategory(cat.id, r.id, { seasonName: e.target.value })}
                                  placeholder="Standard / Peak"
                                  className="w-full bg-white border border-slate-300 rounded px-2 py-1 text-xs font-semibold"
                                />
                              </td>
                              <td className="py-1.5 px-2">
                                <input
                                  type="date"
                                  value={r.validFrom}
                                  onChange={(e) => updateRateInCategory(cat.id, r.id, { validFrom: e.target.value })}
                                  className="w-full bg-white border border-slate-300 rounded px-2 py-1 text-xs"
                                />
                              </td>
                              <td className="py-1.5 px-2">
                                <input
                                  type="date"
                                  value={r.validTo}
                                  onChange={(e) => updateRateInCategory(cat.id, r.id, { validTo: e.target.value })}
                                  className="w-full bg-white border border-slate-300 rounded px-2 py-1 text-xs"
                                />
                              </td>
                              <td className="py-1.5 px-2">
                                <select
                                  value={r.mealPlan}
                                  onChange={(e) => updateRateInCategory(cat.id, r.id, { mealPlan: e.target.value as MealPlanType })}
                                  className="w-full bg-white border border-slate-300 rounded px-2 py-1 text-xs font-bold"
                                >
                                  {MEAL_PLANS.map((mp) => (
                                    <option key={mp} value={mp}>{mp}</option>
                                  ))}
                                </select>
                              </td>
                              <td className="py-1.5 px-2">
                                <input
                                  type="number"
                                  min="0"
                                  value={r.doubleRate ?? ''}
                                  onChange={(e) =>
                                    updateRateInCategory(cat.id, r.id, { doubleRate: parsePositiveNumber(e.target.value, 0) })
                                  }
                                  className="w-full text-right bg-white border border-slate-300 rounded px-2 py-1 text-xs font-bold tabular-nums"
                                />
                              </td>
                              <td className="py-1.5 px-2">
                                <input
                                  type="number"
                                  min="0"
                                  value={r.extraBedRate ?? ''}
                                  onChange={(e) =>
                                    updateRateInCategory(cat.id, r.id, { extraBedRate: parsePositiveNumber(e.target.value, 0) })
                                  }
                                  className="w-full text-right bg-white border border-slate-300 rounded px-2 py-1 text-xs font-bold tabular-nums"
                                />
                              </td>
                              <td className="py-1.5 px-2 text-center">
                                <button
                                  type="button"
                                  onClick={() => deleteRateInCategory(cat.id, r.id)}
                                  className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ))}
              </div>
            </form>
          ) : (
            /* VIEW 3: MASTER HOTEL LIST & FILTERS */
            <div className="space-y-3">
              {/* Search & Filter Toolbar */}
              <div className="bg-white rounded-xl border border-slate-200 p-2.5 sm:p-3 grid grid-cols-1 sm:flex sm:flex-wrap sm:items-center gap-2">
                <div className="relative flex-1 min-w-[180px]">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    placeholder="Search hotel, location, supplier..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-lg pl-8 pr-3 py-1.5 text-xs font-semibold text-slate-900 focus:bg-white focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
                  <select
                    value={filterDestination}
                    onChange={(e) => setFilterDestination(e.target.value)}
                    className="bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-800"
                  >
                    <option value="ALL">All Destinations</option>
                    {destinations.map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>

                  <select
                    value={filterStar}
                    onChange={(e) => setFilterStar(e.target.value)}
                    className="bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-800"
                  >
                    <option value="ALL">All Categories</option>
                    {STAR_OPTIONS.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>

                  <select
                    value={filterStatus}
                    onChange={(e) => setFilterStatus(e.target.value as 'ALL' | 'ACTIVE' | 'INACTIVE')}
                    className="bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-800"
                  >
                    <option value="ACTIVE">Active Only</option>
                    <option value="INACTIVE">Inactive Only</option>
                    <option value="ALL">All Status</option>
                  </select>

                  <div className="flex items-center justify-between gap-1.5 bg-blue-50/70 border border-blue-200 rounded-lg px-2.5 py-1">
                    <Calendar className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                    <input
                      type="date"
                      value={activeTravelDate}
                      onChange={(e) => setActiveTravelDate(e.target.value)}
                      className="bg-transparent text-xs font-bold text-slate-900 focus:outline-none min-w-0 flex-1"
                    />
                    {activeTravelDate && (
                      <button
                        type="button"
                        onClick={() => setActiveTravelDate('')}
                        title="Show all dates"
                        className="text-[10px] font-bold text-slate-500 hover:text-rose-600 cursor-pointer"
                      >
                        ✕
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Hotels Grid Grouped by Main City */}
              {groupedByCity.length === 0 ? (
                <div className="bg-white rounded-xl border border-dashed border-slate-300 p-10 text-center text-slate-500">
                  No master hotels match your filters. Click <strong>Add Hotel</strong> to create one.
                </div>
              ) : (
                <div className="space-y-4">
                  {groupedByCity.map(([city, cityHotels]) => (
                    <div key={city} className="space-y-2.5">
                      <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-blue-50/90 border border-blue-200/80">
                        <div className="flex items-center gap-2">
                          <MapPin className="w-4 h-4 text-blue-600" />
                          <span className="text-xs font-extrabold uppercase tracking-wider text-blue-950 font-brand">
                            {city}
                          </span>
                        </div>
                        <span className="px-2 py-0.5 rounded-md bg-white border border-blue-200 text-[11px] font-bold text-blue-700 tabular-nums">
                          {cityHotels.length} {cityHotels.length === 1 ? 'Hotel' : 'Hotels'}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {cityHotels.map((hotel) => {
                          const allRates = hotel.roomCategories.flatMap((c) => c.rates);
                          const rateCount = allRates.length;
                          const dateRates = activeTravelDate
                            ? hotel.roomCategories.flatMap((c) => filterRatesForTravelDate(c.rates, activeTravelDate))
                            : [];
                          const relevantRates = activeTravelDate ? dateRates : allRates;
                          const minDouble = relevantRates.reduce((m, r) => Math.min(m, r.doubleRate), Infinity);
                          const minCP = relevantRates
                            .filter((r) => r.mealPlan === 'CP')
                            .reduce((m, r) => Math.min(m, r.doubleRate), Infinity);
                          const minMAP = relevantRates
                            .filter((r) => r.mealPlan === 'MAP')
                            .reduce((m, r) => Math.min(m, r.doubleRate), Infinity);

                          return (
                            <div
                              key={hotel.id}
                              className={`bg-white rounded-xl border p-3.5 transition flex flex-col justify-between gap-2.5 ${
                                hotel.isActive ? 'border-slate-200 hover:border-blue-300' : 'border-slate-200 opacity-65 bg-slate-50'
                              }`}
                            >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-bold text-sm text-slate-900 font-brand">{hotel.hotelName}</span>
                              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-bold">
                                <Star className="w-2.5 h-2.5 fill-amber-500 text-amber-500" />
                                {hotel.starCategory}
                              </span>
                              {!hotel.isActive && (
                                <span className="px-1.5 py-0.5 rounded bg-slate-200 text-slate-700 text-[10px] font-bold">
                                  Inactive
                                </span>
                              )}
                            </div>
                            <div className="flex flex-wrap items-center gap-2.5 mt-1 text-[11px] text-slate-600">
                              <span className="inline-flex items-center gap-1 font-semibold text-blue-700">
                                <MapPin className="w-3 h-3" />
                                {hotel.destination}{hotel.location ? ` • ${hotel.location}` : ''}
                              </span>
                              {hotel.supplierName && (
                                <span className="inline-flex items-center gap-1 text-slate-500">
                                  <Phone className="w-3 h-3" />
                                  {hotel.supplierName}
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="text-right shrink-0 tabular-nums">
                            <div className={`text-[10px] uppercase font-bold ${dateRates.length > 0 ? 'text-emerald-700' : 'text-slate-400'}`}>
                              {activeTravelDate
                                ? dateRates.length > 0
                                  ? `Travel Date (${formatDateDDMMYYYY(activeTravelDate)})`
                                  : `No rate (${formatDateDDMMYYYY(activeTravelDate)})`
                                : 'From'}
                            </div>
                            <div className="text-sm font-black text-blue-700 font-brand">
                              {minDouble < Infinity ? formatINR(minDouble) : '—'}
                            </div>
                            {(minCP < Infinity || minMAP < Infinity) && (
                              <div className="text-[10px] font-semibold text-slate-500">
                                {minCP < Infinity ? `CP ${formatINR(minCP)}` : ''}
                                {minCP < Infinity && minMAP < Infinity ? ' • ' : ''}
                                {minMAP < Infinity ? `MAP ${formatINR(minMAP)}` : ''}
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                          <div className="flex flex-wrap gap-1">
                            {hotel.roomCategories.map((c) => (
                              <span
                                key={c.id}
                                className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[10px] font-semibold"
                              >
                                {c.name}
                              </span>
                            ))}
                            <span className="px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 text-[10px] font-bold tabular-nums">
                              {rateCount} rates
                            </span>
                          </div>

                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setViewingHotel(hotel)}
                              title="View All Rates"
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-blue-50 hover:bg-blue-600 text-blue-700 hover:text-white font-semibold transition cursor-pointer"
                            >
                              <Eye className="w-3 h-3" />
                              <span>Rates</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setHistoryHotel(hotel)}
                              title="View Rate History"
                              className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition cursor-pointer"
                            >
                              <History className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingHotel(structuredClone(hotel))}
                              title="Edit Hotel & Rates"
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-blue-600 hover:text-white text-slate-700 font-semibold transition cursor-pointer"
                            >
                              <Edit3 className="w-3 h-3" />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleActive(hotel)}
                              title={hotel.isActive ? 'Deactivate Hotel' : 'Activate Hotel'}
                              className={`p-1.5 rounded-lg transition cursor-pointer ${
                                hotel.isActive
                                  ? 'text-emerald-600 hover:bg-amber-50 hover:text-amber-600'
                                  : 'text-slate-400 hover:bg-emerald-50 hover:text-emerald-600'
                              }`}
                            >
                              {hotel.isActive ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Power className="w-3.5 h-3.5" />}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteHotel(hotel)}
                              title="Delete Hotel Permanently"
                              className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

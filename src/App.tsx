import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { PackageData, PricingSettings, RoomAllocation, MasterHotel, MasterVehicleRoute } from './types';
import { calculateMasterPackageCost, generateSmartWarnings } from './engine/calculator';
import { loadActivePackage, saveActivePackage, savePackageToLibrary, getSavedPackagesList, mergeCloudQuotations } from './utils/storage';
import { loadMasterHotels, saveMasterHotels } from './utils/hotelMasterStorage';
import {
  loadMasterVehicles,
  pullMasterVehiclesFromCloud,
  pushMasterVehiclesToCloud,
  saveMasterVehicles,
} from './utils/vehicleMasterStorage';
import { pullQuotationsFromCloud, pushQuotationToCloud } from './utils/quotationCloud';
import {
  CloudSyncConfig,
  CloudSyncStatus,
  isCloudConfigured,
  loadCloudSyncConfig,
  pullMasterHotelsFromCloud,
  pushMasterHotelsToCloud,
  saveCloudSyncConfig,
} from './utils/hotelMasterCloud';
import { getEmptyPackage, getRajasthanDemoPackage } from './demo/sampleData';
import { formatINR, generateUniqueId, parsePositiveNumber, formatDateDDMMYYYY } from './utils/formatters';
import { printIsolatedCostingSheet } from './utils/printManager';
import { 
  Building2, 
  Car, 
  UtensilsCrossed, 
  Compass, 
  Plane, 
  PlusCircle, 
  Layers, 
  ChevronDown, 
  ChevronUp, 
  SlidersHorizontal,
  Settings,
  Printer,
  X,
  CheckCircle2,
  MapPin,
  Calendar,
  Users,
  Copy
} from 'lucide-react';

import { Header } from './components/Header';
import { SmartWarningsBanner } from './components/SmartWarningsBanner';
import { PackageDetailsSection } from './components/PackageDetailsSection';
import { PaxDetailsSection } from './components/PaxDetailsSection';
import { HotelsSection } from './components/HotelsSection';
import { VehiclesSection } from './components/VehiclesSection';
import { MealsSection } from './components/MealsSection';
import { ActivitiesSection } from './components/ActivitiesSection';
import { FlightTrainSection } from './components/FlightTrainSection';
import { OtherServicesSection } from './components/OtherServicesSection';
import { LiveSummary } from './components/LiveSummary';
import { CostBreakdownModal } from './components/CostBreakdownModal';
import { CalculationExplanationModal } from './components/CalculationExplanationModal';
import { SavedPackagesModal } from './components/SavedPackagesModal';
import { HotelMasterModal } from './components/HotelMasterModal';
import { VehicleMasterModal } from './components/VehicleMasterModal';
import { WhatsAppQuoteModal } from './components/WhatsAppQuoteModal';
import { PrintCostingSheet } from './components/PrintCostingSheet';
import { PinGate } from './components/PinGate';

type ServiceTab = 'all' | 'hotels' | 'vehicles' | 'meals' | 'activities' | 'flights' | 'other';

export const App: React.FC = () => {
  const [packageData, setPackageData] = useState<PackageData>(() => {
    const loaded = loadActivePackage();
    if (!loaded.roomAllocation) {
      loaded.roomAllocation = { doubleRooms: 1, tripleRooms: 0, quadRooms: 0 };
    }
    return loaded;
  });
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'unsaved'>('saved');
  const [savedCount, setSavedCount] = useState<number>(() => getSavedPackagesList().length);
  const [activeTab, setActiveTab] = useState<ServiceTab>('hotels');
  const [isTopPanelCollapsed, setIsTopPanelCollapsed] = useState(false);
  const [showPaxRules, setShowPaxRules] = useState(false);

  // Modals & notifications state
  const [isBreakdownOpen, setIsBreakdownOpen] = useState(false);
  const [isAuditOpen, setIsAuditOpen] = useState(false);
  const [isSavedListOpen, setIsSavedListOpen] = useState(false);
  const [isHotelMasterOpen, setIsHotelMasterOpen] = useState(false);
  const [isVehicleMasterOpen, setIsVehicleMasterOpen] = useState(false);
  const [isWhatsAppOpen, setIsWhatsAppOpen] = useState(false);
  const [isMobileSummaryOpen, setIsMobileSummaryOpen] = useState(false);
  const [masterHotels, setMasterHotels] = useState<MasterHotel[]>(() => loadMasterHotels());
  const [masterVehicles, setMasterVehicles] = useState<MasterVehicleRoute[]>(() => loadMasterVehicles());
  const [cloudConfig, setCloudConfig] = useState<CloudSyncConfig>(() => loadCloudSyncConfig());
  const [cloudStatus, setCloudStatus] = useState<CloudSyncStatus>(() =>
    isCloudConfigured(loadCloudSyncConfig()) ? 'syncing' : 'local'
  );
  const [cloudError, setCloudError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const t = setTimeout(() => setToastMessage(null), 3200);
    return () => clearTimeout(t);
  }, [toastMessage]);

  const syncWithCloud = useCallback(
    async (cfg: CloudSyncConfig, localFallback: MasterHotel[]) => {
      if (!isCloudConfigured(cfg)) {
        setCloudStatus('local');
        setCloudError(null);
        return;
      }
      setCloudStatus('syncing');
      setCloudError(null);
      try {
        const remote = await pullMasterHotelsFromCloud(cfg);
        if (remote && remote.length > 0) {
          setMasterHotels(remote);
          saveMasterHotels(remote);
        } else {
          await pushMasterHotelsToCloud(cfg, localFallback);
        }

        // Also sync saved quotations (compact format) without failing Hotel Master status
        try {
          const remoteQuotes = await pullQuotationsFromCloud(cfg);
          if (remoteQuotes) {
            const merged = mergeCloudQuotations(remoteQuotes);
            setSavedCount(merged.length);
            // Push any local-only quotations up to Firebase
            const remoteIds = new Set(remoteQuotes.map((q) => q.id));
            for (const localQuote of merged) {
              if (!remoteIds.has(localQuote.id)) {
                void pushQuotationToCloud(localQuote, cfg).catch(() => {});
              }
            }
          }
        } catch (quoteErr) {
          console.warn('Quotation cloud sync skipped (check Firebase rules for mastitrips/quotations):', quoteErr);
        }

        // Also sync Vehicle Master without failing Hotel Master status
        try {
          const remoteVehicles = await pullMasterVehiclesFromCloud(cfg);
          if (remoteVehicles && remoteVehicles.length > 0) {
            setMasterVehicles(remoteVehicles);
            saveMasterVehicles(remoteVehicles);
          } else {
            const localVehicles = loadMasterVehicles();
            await pushMasterVehiclesToCloud(cfg, localVehicles);
          }
        } catch (vehErr) {
          console.warn('Vehicle Master cloud sync skipped:', vehErr);
        }

        setCloudStatus('synced');
      } catch (err) {
        setCloudStatus('error');
        setCloudError(err instanceof Error ? err.message : 'Cloud sync failed');
      }
    },
    []
  );

  // Pull latest Hotel Master from cloud on initial load
  useEffect(() => {
    if (isCloudConfigured(cloudConfig)) {
      void syncWithCloud(cloudConfig, masterHotels);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleMasterHotelsChange = useCallback(
    (nextHotels: MasterHotel[]) => {
      setMasterHotels(nextHotels);
      saveMasterHotels(nextHotels);
      if (isCloudConfigured(cloudConfig)) {
        setCloudStatus('syncing');
        setCloudError(null);
        pushMasterHotelsToCloud(cloudConfig, nextHotels)
          .then(() => setCloudStatus('synced'))
          .catch((err) => {
            setCloudStatus('error');
            setCloudError(err instanceof Error ? err.message : 'Cloud push failed');
          });
      }
    },
    [cloudConfig]
  );

  const handleMasterVehiclesChange = useCallback(
    (nextVehicles: MasterVehicleRoute[]) => {
      setMasterVehicles(nextVehicles);
      saveMasterVehicles(nextVehicles);
      if (isCloudConfigured(cloudConfig)) {
        void pushMasterVehiclesToCloud(cloudConfig, nextVehicles).catch((err) => {
          console.warn('Vehicle Master push skipped:', err);
        });
      }
    },
    [cloudConfig]
  );

  const handleSaveCloudConfig = useCallback(
    async (nextConfig: CloudSyncConfig) => {
      setCloudConfig(nextConfig);
      saveCloudSyncConfig(nextConfig);
      await syncWithCloud(nextConfig, masterHotels);
      if (isCloudConfigured(nextConfig)) {
        showToast('Cloud sync configured and synced');
      } else {
        showToast('Switched Hotel Master to local offline mode');
      }
    },
    [masterHotels, showToast, syncWithCloud]
  );

  const handleHardRefresh = useCallback(async () => {
    showToast('Syncing cloud data & refreshing...');
    try {
      await syncWithCloud(cloudConfig, masterHotels);
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.update().catch(() => {})));
      }
    } catch {
      // Proceed with reload even if offline
    }
    window.location.reload();
  }, [cloudConfig, masterHotels, showToast, syncWithCloud]);

  // Master calculation results (memoized for instantaneous UI updates)
  const calculation = useMemo(() => calculateMasterPackageCost(packageData), [packageData]);
  const smartWarnings = useMemo(() => generateSmartWarnings(packageData), [packageData]);

  // Debounced auto-save to localStorage
  useEffect(() => {
    setSaveStatus('saving');
    const timer = setTimeout(() => {
      saveActivePackage(packageData);
      setSaveStatus('saved');
    }, 400);

    return () => clearTimeout(timer);
  }, [packageData]);

  // Fast, isolated non-blocking Print & Save PDF function
  const handlePrint = useCallback(() => {
    printIsolatedCostingSheet(packageData);
  }, [packageData]);

  // Keyboard shortcuts handler
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsBreakdownOpen(false);
        setIsAuditOpen(false);
        setIsSavedListOpen(false);
        setIsHotelMasterOpen(false);
        setIsWhatsAppOpen(false);
        return;
      }

      if (e.ctrlKey || e.metaKey) {
        if (e.key === 'n' || e.key === 'N') {
          e.preventDefault();
          handleNewPackage();
        } else if (e.key === 's' || e.key === 'S') {
          e.preventDefault();
          handleSavePackage();
        } else if (e.key === 'd' || e.key === 'D') {
          e.preventDefault();
          handleDuplicatePackage();
        } else if (e.key === 'p' || e.key === 'P') {
          e.preventDefault();
          handlePrint();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [packageData, handlePrint]);

  // Handlers
  const handleNewPackage = useCallback(() => {
    const fresh = getEmptyPackage();
    setPackageData(fresh);
  }, []);

  const handleSavePackage = useCallback(() => {
    savePackageToLibrary(packageData);
    setSavedCount(getSavedPackagesList().length);
    setSaveStatus('saved');
    showToast(`Saved "${packageData.packageDetails.packageName || 'Untitled Package'}" to library`);
  }, [packageData, showToast]);

  const handleDuplicatePackage = useCallback(() => {
    const dup: PackageData = {
      ...packageData,
      id: generateUniqueId('pkg'),
      packageDetails: {
        ...packageData.packageDetails,
        id: generateUniqueId('pkg'),
        packageName: `${packageData.packageDetails.packageName} (Copy)`,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    };
    setPackageData(dup);
  }, [packageData]);

  const handleResetPackage = useCallback(() => {
    if (window.confirm('Reset current calculator to empty defaults?')) {
      handleNewPackage();
    }
  }, [handleNewPackage]);

  const handleLoadDemo = useCallback(() => {
    const demo = getRajasthanDemoPackage();
    setPackageData(demo);
  }, []);

  const handleLoadSavedPackage = useCallback((pkg: PackageData) => {
    if (!pkg.roomAllocation) {
      pkg.roomAllocation = { doubleRooms: 1, tripleRooms: 0, quadRooms: 0 };
    }
    setPackageData(pkg);
  }, []);

  const handleUpdatePricing = useCallback((settings: PricingSettings) => {
    setPackageData((prev) => ({
      ...prev,
      pricingSettings: settings,
    }));
  }, []);

  const handleUpdateRoomAllocation = useCallback((roomAllocation: RoomAllocation) => {
    setPackageData((prev) => ({
      ...prev,
      roomAllocation,
    }));
  }, []);

  return (
    <PinGate>
      <div className="min-h-screen bg-slate-100/70 flex flex-col overflow-x-clip selection:bg-blue-600 selection:text-white">
      
      {/* 1. Header Bar */}
      <Header
        onNew={handleNewPackage}
        onSave={handleSavePackage}
        onOpenSaved={() => {
          setSavedCount(getSavedPackagesList().length);
          setIsSavedListOpen(true);
        }}
        onOpenHotelMaster={() => setIsHotelMasterOpen(true)}
        onDuplicate={handleDuplicatePackage}
        onReset={handleResetPackage}
        onLoadDemo={handleLoadDemo}
        onPrint={handlePrint}
        onHardRefresh={handleHardRefresh}
        saveStatus={saveStatus}
        savedCount={savedCount}
        masterHotelCount={masterHotels.filter((h) => h.isActive).length}
      />

      {/* 2. Main Workstation Area */}
      <main className="flex-1 max-w-[1800px] w-full mx-auto px-3 sm:px-5 lg:px-6 py-3 sm:py-4 pb-24 lg:pb-6 no-print">
        
        {/* Smart Warnings Checklist */}
        <SmartWarningsBanner warnings={smartWarnings} />

        {/* Tour & Pax Configuration Cards (7/5 Split on Desktop for Balanced Width) */}
        {!isTopPanelCollapsed ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 sm:gap-4 mb-3.5 items-stretch">
            <div className="lg:col-span-7 w-full h-full flex flex-col">
              <PackageDetailsSection
                packageDetails={packageData.packageDetails}
                onChange={(details) => setPackageData({ ...packageData, packageDetails: details })}
              />
            </div>
            <div className="lg:col-span-5 w-full h-full flex flex-col">
              <PaxDetailsSection
                pax={packageData.pax}
                onChange={(pax) => setPackageData({ ...packageData, pax })}
              />
            </div>
          </div>
        ) : (
          /* CRM Compact Record Context Strip when collapsed */
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs px-3 sm:px-4 py-2.5 mb-3 flex flex-wrap items-center justify-between gap-2 sm:gap-3">
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <span className="font-bold text-slate-900 text-sm font-brand">
                {packageData.packageDetails.packageName || 'Untitled Package'}
              </span>
              {packageData.packageDetails.destination && (
                <span className="inline-flex items-center gap-1 text-slate-600 font-medium bg-slate-100 px-2 py-0.5 rounded-md">
                  <MapPin className="w-3.5 h-3.5 text-blue-600" />
                  {packageData.packageDetails.destination}
                </span>
              )}
              {packageData.packageDetails.travelDate && (
                <span className="inline-flex items-center gap-1 text-slate-600 font-medium bg-slate-100 px-2 py-0.5 rounded-md">
                  <Calendar className="w-3.5 h-3.5 text-indigo-600" />
                  {formatDateDDMMYYYY(packageData.packageDetails.travelDate)}
                </span>
              )}
              <span className="px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 font-bold border border-blue-200/80">
                {packageData.packageDetails.nights || 0}N / {packageData.packageDetails.days || 1}D
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-900 text-white font-bold">
                <Users className="w-3.5 h-3.5 text-blue-400" />
                {calculation.totalPax} Pax ({calculation.adultEquivalent.toFixed(2)} Equiv)
              </span>
            </div>
            <button
              type="button"
              onClick={() => setIsTopPanelCollapsed(false)}
              className="text-xs font-semibold text-blue-600 hover:text-blue-700 flex items-center gap-1 transition cursor-pointer"
            >
              <span>Edit Tour & Pax</span>
              <ChevronDown className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Minimal Toggle to collapse/expand top header */}
        {!isTopPanelCollapsed && (
          <div className="flex justify-end mb-3 -mt-1">
            <button
              type="button"
              onClick={() => setIsTopPanelCollapsed(true)}
              className="text-[11px] font-semibold text-slate-500 hover:text-blue-600 flex items-center gap-1 transition cursor-pointer"
            >
              <span>Collapse Tour & Pax Header</span>
              <ChevronUp className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* 2-Column Responsive Desktop Grid (75/25 on xl+ for generous table room) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5 items-start">
          
          {/* Left Column: Interactive Costing Services */}
          <div className="lg:col-span-8 xl:col-span-9 space-y-3.5">
            
            {/* Interactive Service Tab Bar (CRM Segmented Tabs) */}
            <div className="bg-white/95 rounded-xl border border-slate-200 p-1 shadow-xs flex items-center justify-between gap-1 overflow-x-auto sticky top-[45px] sm:top-[49px] z-30 backdrop-blur-md touch-pan-x no-scrollbar">
              <div className="flex items-center gap-1 min-w-max">
                <button
                  type="button"
                  onClick={() => setActiveTab('hotels')}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer ${
                    activeTab === 'hotels'
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <Building2 className="w-3.5 h-3.5" />
                  <span>Hotels ({packageData.hotels.length})</span>
                  <span className={`text-[11px] px-1.5 py-0.5 rounded-md font-semibold tabular-nums ${activeTab === 'hotels' ? 'bg-blue-700/80 text-blue-50' : 'bg-slate-100 text-slate-700'}`}>
                    {formatINR(calculation.categoryTotals.hotels)}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('vehicles')}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer ${
                    activeTab === 'vehicles'
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <Car className="w-3.5 h-3.5" />
                  <span>Vehicles ({packageData.vehicles.length})</span>
                  <span className={`text-[11px] px-1.5 py-0.5 rounded-md font-semibold tabular-nums ${activeTab === 'vehicles' ? 'bg-blue-700/80 text-blue-50' : 'bg-slate-100 text-slate-700'}`}>
                    {formatINR(calculation.categoryTotals.vehicles)}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('meals')}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer ${
                    activeTab === 'meals'
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <UtensilsCrossed className="w-3.5 h-3.5" />
                  <span>Meals ({packageData.meals.length})</span>
                  <span className={`text-[11px] px-1.5 py-0.5 rounded-md font-semibold tabular-nums ${activeTab === 'meals' ? 'bg-blue-700/80 text-blue-50' : 'bg-slate-100 text-slate-700'}`}>
                    {formatINR(calculation.categoryTotals.meals)}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('activities')}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer ${
                    activeTab === 'activities'
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <Compass className="w-3.5 h-3.5" />
                  <span>Activities ({packageData.activities.length})</span>
                  <span className={`text-[11px] px-1.5 py-0.5 rounded-md font-semibold tabular-nums ${activeTab === 'activities' ? 'bg-blue-700/80 text-blue-50' : 'bg-slate-100 text-slate-700'}`}>
                    {formatINR(calculation.categoryTotals.activities)}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('flights')}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer ${
                    activeTab === 'flights'
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <Plane className="w-3.5 h-3.5" />
                  <span>Flight/Train ({(packageData.flightTrainFares || []).length})</span>
                  <span className={`text-[11px] px-1.5 py-0.5 rounded-md font-semibold tabular-nums ${activeTab === 'flights' ? 'bg-blue-700/80 text-blue-50' : 'bg-slate-100 text-slate-700'}`}>
                    {formatINR(calculation.categoryTotals.flightTrainFares)}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('other')}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer ${
                    activeTab === 'other'
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <PlusCircle className="w-3.5 h-3.5" />
                  <span>Other ({packageData.otherServices.length})</span>
                  <span className={`text-[11px] px-1.5 py-0.5 rounded-md font-semibold tabular-nums ${activeTab === 'other' ? 'bg-blue-700/80 text-blue-50' : 'bg-slate-100 text-slate-700'}`}>
                    {formatINR(calculation.categoryTotals.otherServices)}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('all')}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer ${
                    activeTab === 'all'
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>All</span>
                </button>
              </div>
            </div>


            {/* Costing Services Content */}
            <div className="space-y-2.5">
              {(activeTab === 'all' || activeTab === 'hotels') && (
                <HotelsSection
                  hotels={packageData.hotels}
                  pax={packageData.pax}
                  roomAllocation={packageData.roomAllocation || { doubleRooms: 1, tripleRooms: 0, quadRooms: 0 }}
                  packageNights={packageData.packageDetails.nights}
                  travelDate={packageData.packageDetails.travelDate}
                  masterHotels={masterHotels}
                  onChangeMasterHotels={handleMasterHotelsChange}
                  onUpdateRoomAllocation={handleUpdateRoomAllocation}
                  onChangeHotels={(hotels) => setPackageData({ ...packageData, hotels })}
                  onOpenAuditModal={() => setIsAuditOpen(true)}
                  onOpenMasterModal={() => setIsHotelMasterOpen(true)}
                  onNotify={showToast}
                />
              )}

              {(activeTab === 'all' || activeTab === 'vehicles') && (
                <VehiclesSection
                  vehicles={packageData.vehicles}
                  pax={packageData.pax}
                  packageDays={packageData.packageDetails.days}
                  packageDestination={packageData.packageDetails.destination}
                  masterVehicles={masterVehicles}
                  onOpenVehicleMaster={() => setIsVehicleMasterOpen(true)}
                  onChange={(vehicles) => setPackageData({ ...packageData, vehicles })}
                  onNotify={showToast}
                />
              )}

              {(activeTab === 'all' || activeTab === 'meals') && (
                <MealsSection
                  meals={packageData.meals}
                  pax={packageData.pax}
                  onChange={(meals) => setPackageData({ ...packageData, meals })}
                />
              )}

              {(activeTab === 'all' || activeTab === 'activities') && (
                <ActivitiesSection
                  activities={packageData.activities}
                  pax={packageData.pax}
                  onChange={(activities) => setPackageData({ ...packageData, activities })}
                />
              )}

              {(activeTab === 'all' || activeTab === 'flights') && (
                <FlightTrainSection
                  flightTrainFares={packageData.flightTrainFares || []}
                  pax={packageData.pax}
                  onChange={(flightTrainFares) => setPackageData({ ...packageData, flightTrainFares })}
                />
              )}

              {(activeTab === 'all' || activeTab === 'other') && (
                <OtherServicesSection
                  otherServices={packageData.otherServices}
                  onChange={(otherServices) => setPackageData({ ...packageData, otherServices })}
                />
              )}
            </div>

          </div>

          {/* Right Column: Sticky Live Summary & Pricing Engine */}
          <div className="lg:col-span-4 xl:col-span-3 sticky-sidebar lg:sticky lg:top-[58px] self-start">
            <LiveSummary
              calculation={calculation}
              pricingSettings={packageData.pricingSettings}
              pax={packageData.pax}
              onUpdatePricing={handleUpdatePricing}
              onOpenBreakdownModal={() => setIsBreakdownOpen(true)}
              onOpenAuditModal={() => setIsAuditOpen(true)}
              onOpenWhatsAppModal={() => setIsWhatsAppOpen(true)}
              onPrint={handlePrint}
            />
          </div>

        </div>

      </main>

      {/* 2.5 Mobile Floating Quotation Bar (< lg screens for Remote Work) */}
      <div className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-slate-950/95 backdrop-blur-md border-t border-slate-800 text-white px-3 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] shadow-2xl flex items-center justify-between no-print">
        <div className="flex items-center gap-2">
          <div>
            <div className="text-[10px] uppercase font-bold text-slate-400 flex items-center gap-1">
              <span>Quotation</span>
              <span className="text-[9px] px-1 py-0.2 rounded bg-emerald-500/20 text-emerald-400 font-extrabold border border-emerald-500/30">
                +{formatINR(calculation.profit)}
              </span>
            </div>
            <div className="text-base sm:text-lg font-black font-brand text-orange-400 leading-tight">
              {formatINR(calculation.sellingPrice)}
            </div>
          </div>
          <div className="border-l border-slate-700 pl-2 text-left">
            <div className="text-[9px] text-slate-400 font-medium">Per Adult</div>
            <div className="text-xs font-bold text-white font-brand">
              {formatINR(calculation.adultSellingPrice)}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setIsMobileSummaryOpen(true)}
            className="px-2.5 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-bold transition flex items-center gap-1 shadow-md active:scale-95 cursor-pointer"
          >
            <span>Summary</span>
            <ChevronUp className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setIsWhatsAppOpen(true)}
            className="p-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg transition active:scale-95 cursor-pointer"
            title="Copy Quotation Text"
          >
            <Copy className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="p-1.5 bg-slate-800 hover:bg-slate-700 text-orange-400 rounded-lg transition border border-slate-700 active:scale-95 cursor-pointer"
            title="Print / Save PDF"
          >
            <Printer className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Mobile Live Summary Bottom Drawer Modal */}
      {isMobileSummaryOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex flex-col justify-end bg-slate-900/70 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white rounded-t-2xl shadow-2xl border-t border-slate-300 max-h-[88vh] flex flex-col overflow-hidden animate-in slide-in-from-bottom duration-200">
            <div className="bg-slate-900 px-4 py-3 text-white flex items-center justify-between border-b border-slate-800">
              <div className="flex items-center gap-2">
                <div className="w-5 h-5 rounded bg-blue-600 flex items-center justify-center font-bold text-xs">₹</div>
                <span className="font-bold text-sm font-brand">Live Quotation & Pricing</span>
              </div>
              <button
                type="button"
                onClick={() => setIsMobileSummaryOpen(false)}
                className="p-1 text-slate-400 hover:text-white rounded-md transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3 overflow-y-auto">
              <LiveSummary
                calculation={calculation}
                pricingSettings={packageData.pricingSettings}
                pax={packageData.pax}
                onUpdatePricing={handleUpdatePricing}
                onOpenBreakdownModal={() => {
                  setIsMobileSummaryOpen(false);
                  setIsBreakdownOpen(true);
                }}
                onOpenAuditModal={() => {
                  setIsMobileSummaryOpen(false);
                  setIsAuditOpen(true);
                }}
                onOpenWhatsAppModal={() => {
                  setIsMobileSummaryOpen(false);
                  setIsWhatsAppOpen(true);
                }}
                onPrint={() => {
                  setIsMobileSummaryOpen(false);
                  handlePrint();
                }}
              />
            </div>

            <div className="p-2.5 bg-slate-50 border-t border-slate-200 flex justify-end">
              <button
                type="button"
                onClick={() => setIsMobileSummaryOpen(false)}
                className="w-full py-2 bg-slate-900 hover:bg-black text-white text-xs font-bold rounded-lg transition cursor-pointer"
              >
                Close & Continue Costing
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 3. Interactive Modals */}
      <CostBreakdownModal
        isOpen={isBreakdownOpen}
        onClose={() => setIsBreakdownOpen(false)}
        calculation={calculation}
      />

      <CalculationExplanationModal
        isOpen={isAuditOpen}
        onClose={() => setIsAuditOpen(false)}
        packageData={packageData}
        calculation={calculation}
      />

      <SavedPackagesModal
        isOpen={isSavedListOpen}
        onClose={() => setIsSavedListOpen(false)}
        onLoadPackage={handleLoadSavedPackage}
        currentPackage={packageData}
      />

      <HotelMasterModal
        isOpen={isHotelMasterOpen}
        onClose={() => setIsHotelMasterOpen(false)}
        masterHotels={masterHotels}
        travelDate={packageData.packageDetails.travelDate}
        onChangeMasterHotels={handleMasterHotelsChange}
        cloudConfig={cloudConfig}
        cloudStatus={cloudStatus}
        cloudError={cloudError}
        onSaveCloudConfig={handleSaveCloudConfig}
        onSyncNow={() => syncWithCloud(cloudConfig, masterHotels)}
        onNotify={showToast}
      />

      <VehicleMasterModal
        isOpen={isVehicleMasterOpen}
        onClose={() => setIsVehicleMasterOpen(false)}
        masterVehicles={masterVehicles}
        onChangeMasterVehicles={handleMasterVehiclesChange}
        onNotify={showToast}
      />

      <WhatsAppQuoteModal
        isOpen={isWhatsAppOpen}
        onClose={() => setIsWhatsAppOpen(false)}
        packageData={packageData}
        calculation={calculation}
        onNotify={showToast}
      />

      {/* 4. Professional Print Layout */}
      <PrintCostingSheet
        packageData={packageData}
        calculation={calculation}
      />

      {/* 5. CRM Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-5 right-5 z-50 no-print flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold shadow-xl border border-slate-700 animate-in fade-in slide-in-from-bottom-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            className="text-slate-400 hover:text-white ml-1 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

    </div>
  </PinGate>
  );
};

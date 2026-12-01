import React, { useState, useEffect } from 'react';
import { 
  Plus, 
  Save, 
  FolderOpen, 
  Copy, 
  RotateCcw, 
  Printer, 
  Sparkles, 
  Keyboard, 
  CheckCircle2, 
  Clock, 
  AlertCircle,
  Compass,
  FileSpreadsheet,
  Lock,
  KeyRound,
  Download,
  Database,
  Menu,
  X,
  RefreshCw
} from 'lucide-react';
import { usePinSecurity } from './PinGate';

interface HeaderProps {
  onNew: () => void;
  onSave: () => void;
  onOpenSaved: () => void;
  onOpenHotelMaster: () => void;
  onDuplicate: () => void;
  onReset: () => void;
  onLoadDemo: () => void;
  onPrint: () => void;
  onHardRefresh: () => void;
  saveStatus: 'saved' | 'saving' | 'unsaved';
  savedCount: number;
  masterHotelCount: number;
}

export const Header: React.FC<HeaderProps> = ({
  onNew,
  onSave,
  onOpenSaved,
  onOpenHotelMaster,
  onDuplicate,
  onReset,
  onLoadDemo,
  onPrint,
  onHardRefresh,
  saveStatus,
  savedCount,
  masterHotelCount,
}) => {
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [showMobileMenu, setShowMobileMenu] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [isInstallable, setIsInstallable] = useState(false);
  const { lock, openChangePin } = usePinSecurity();

  useEffect(() => {
    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setIsInstallable(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    return () => window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
  }, []);

  const handleInstallApp = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstallable(false);
      setDeferredPrompt(null);
    }
  };

  return (
    <header className="bg-slate-950/95 border-b border-slate-800/90 text-white sticky top-0 z-40 shadow-sm backdrop-blur-md">
      <div className="max-w-[1600px] mx-auto px-3 sm:px-6 py-2">
        <div className="flex items-center justify-between gap-2">
          
          {/* Logo & CRM Workspace Breadcrumb */}
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-gradient-to-tr from-blue-600 via-indigo-600 to-orange-500 flex items-center justify-center text-white font-extrabold text-sm shadow-sm ring-1 ring-white/15 shrink-0">
              M
            </div>
            <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
              <span className="text-sm sm:text-base font-extrabold tracking-tight font-brand text-white truncate">
                Masti<span className="text-orange-400">Trips</span>
              </span>
              <span className="hidden sm:inline-block text-[10px] px-2 py-0.5 rounded-full bg-blue-500/15 text-blue-300 font-bold border border-blue-400/25 tracking-wide uppercase shrink-0">
                CRM Pro
              </span>
              <span className="hidden xl:inline-flex items-center gap-1.5 text-xs text-slate-400 font-medium pl-2 border-l border-slate-800">
                Domestic Package Costing
              </span>
            </div>
          </div>

          {/* Mobile Quick Bar (< lg) */}
          <div className="flex lg:hidden items-center gap-1.5 shrink-0">
            <div className="flex items-center gap-1 px-2 py-1 text-[10px] font-semibold rounded-md bg-slate-900 border border-slate-800 text-slate-300">
              <span className={`w-1.5 h-1.5 rounded-full ${saveStatus === 'saved' ? 'bg-emerald-400' : saveStatus === 'saving' ? 'bg-amber-400 animate-pulse' : 'bg-slate-500'}`} />
              <span className="hidden sm:inline">{saveStatus === 'saved' ? 'Saved' : saveStatus === 'saving' ? 'Saving' : 'Edit'}</span>
            </div>

            <button
              onClick={onOpenHotelMaster}
              className="flex items-center gap-1 px-2 py-1.5 text-xs font-semibold text-slate-200 bg-slate-900 border border-slate-700/80 rounded-lg cursor-pointer"
              title="Hotel Master Database"
            >
              <Database className="w-3.5 h-3.5 text-indigo-400" />
              <span className="text-[10px] font-bold tabular-nums">{masterHotelCount}</span>
            </button>

            <button
              onClick={onSave}
              className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold text-white bg-blue-600 hover:bg-blue-500 rounded-lg cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Save</span>
            </button>

            <button
              onClick={() => setShowMobileMenu(!showMobileMenu)}
              className="p-1.5 text-slate-200 bg-slate-900 hover:bg-slate-800 border border-slate-700/80 rounded-lg cursor-pointer"
              aria-label="Open menu"
            >
              {showMobileMenu ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>

          {/* Desktop Quick Actions Bar (lg+) */}
          <div className="hidden lg:flex items-center flex-wrap gap-1.5 sm:gap-2">
            
            {/* Auto-save status badge */}
            <div className="flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold rounded-md bg-slate-900 border border-slate-800 text-slate-300">
              {saveStatus === 'saved' && (
                <>
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                  <span className="text-emerald-300">Saved</span>
                </>
              )}
              {saveStatus === 'saving' && (
                <>
                  <Clock className="w-3 h-3 text-amber-400 animate-spin" />
                  <span className="text-amber-300">Saving…</span>
                </>
              )}
              {saveStatus === 'unsaved' && (
                <>
                  <span className="w-1.5 h-1.5 rounded-full bg-slate-500"></span>
                  <span className="text-slate-400">Editing</span>
                </>
              )}
            </div>

            {/* Record Actions */}
            <button
              onClick={onNew}
              title="New Package (Ctrl + N)"
              className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-slate-200 bg-slate-900 hover:bg-slate-800 border border-slate-700/80 rounded-lg transition cursor-pointer active:scale-95"
            >
              <Plus className="w-3.5 h-3.5 text-blue-400" />
              <span>New</span>
            </button>

            <button
              onClick={onOpenSaved}
              className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-slate-200 bg-slate-900 hover:bg-slate-800 border border-slate-700/80 rounded-lg transition cursor-pointer active:scale-95"
            >
              <FolderOpen className="w-3.5 h-3.5 text-amber-400" />
              <span>Library</span>
              <span className="px-1.5 py-0.5 text-[10px] font-bold rounded bg-slate-800 text-slate-300 tabular-nums">
                {savedCount}
              </span>
            </button>

            <button
              onClick={onOpenHotelMaster}
              title="Hotel Master Database"
              className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-slate-200 bg-slate-900 hover:bg-slate-800 border border-slate-700/80 rounded-lg transition cursor-pointer active:scale-95"
            >
              <Database className="w-3.5 h-3.5 text-indigo-400" />
              <span className="hidden sm:inline">Hotel Master</span>
              <span className="px-1.5 py-0.5 text-[10px] font-bold rounded bg-slate-800 text-slate-300 tabular-nums">
                {masterHotelCount}
              </span>
            </button>

            <button
              onClick={onDuplicate}
              title="Duplicate Package (Ctrl + D)"
              className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-slate-200 bg-slate-900 hover:bg-slate-800 border border-slate-700/80 rounded-lg transition cursor-pointer active:scale-95"
            >
              <Copy className="w-3.5 h-3.5 text-indigo-400" />
              <span>Duplicate</span>
            </button>

            <button
              onClick={onLoadDemo}
              className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-orange-200 bg-orange-500/15 border border-orange-500/30 hover:bg-orange-500/25 rounded-lg transition cursor-pointer active:scale-95"
            >
              <Sparkles className="w-3.5 h-3.5 text-orange-400" />
              <span>Demo</span>
            </button>

            <button
              onClick={onSave}
              title="Save to Library (Ctrl + S)"
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition cursor-pointer shadow-sm active:scale-95 ring-1 ring-blue-400/30"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Save</span>
            </button>

            {/* Print Quotation */}
            <button
              onClick={onPrint}
              title="Print / Save PDF Quotation (Ctrl + P)"
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-400 hover:to-amber-400 rounded-lg transition cursor-pointer shadow-sm active:scale-95"
            >
              <Printer className="w-3.5 h-3.5 text-white" />
              <span className="hidden sm:inline">Print Quote</span>
              <span className="sm:hidden">Print</span>
            </button>

            {/* Install as Chrome Application */}
            {isInstallable && (
              <button
                onClick={handleInstallApp}
                title="Install MastiTrips as Chrome Desktop/Mobile App"
                className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg transition cursor-pointer shadow-sm active:scale-95 ring-1 ring-emerald-400/30"
              >
                <Download className="w-3.5 h-3.5 text-white" />
                <span className="hidden sm:inline">Install</span>
              </button>
            )}

            {/* Utility Divider */}
            <div className="hidden sm:block h-5 w-px bg-slate-800 mx-0.5" />

            <button
              onClick={onReset}
              className="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-rose-500/15 rounded-lg transition cursor-pointer"
              title="Reset Package"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>

            <button
              onClick={onHardRefresh}
              className="flex items-center gap-1 px-2 py-1.5 text-xs font-semibold text-slate-200 bg-slate-900 hover:bg-slate-800 border border-slate-700/80 rounded-lg transition cursor-pointer active:scale-95"
              title="Hard Refresh (Sync Firebase & Reload Latest App)"
            >
              <RefreshCw className="w-3.5 h-3.5 text-cyan-400" />
              <span className="hidden xl:inline">Refresh</span>
            </button>

            {/* Change PIN */}
            <button
              onClick={openChangePin}
              title="Change Security PIN"
              className="p-1.5 text-slate-400 hover:text-orange-400 hover:bg-slate-800 rounded-lg transition cursor-pointer"
            >
              <KeyRound className="w-3.5 h-3.5" />
            </button>

            {/* Lock App */}
            <button
              onClick={lock}
              title="Lock Calculator"
              className="flex items-center gap-1 px-2 py-1.5 text-xs font-semibold text-slate-300 bg-slate-900 hover:bg-slate-800 hover:text-amber-300 border border-slate-700/80 rounded-lg transition cursor-pointer active:scale-95"
            >
              <Lock className="w-3.5 h-3.5 text-amber-400" />
              <span className="hidden xl:inline">Lock</span>
            </button>

            {/* Keyboard shortcut help */}
            <div className="relative hidden md:block">
              <button
                onClick={() => setShowShortcuts(!showShortcuts)}
                title="Keyboard Shortcuts"
                className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition"
              >
                <Keyboard className="w-4 h-4" />
              </button>

              {showShortcuts && (
                <div className="absolute right-0 mt-2 w-64 p-3 bg-slate-900 text-white rounded-xl shadow-2xl text-xs z-50 border border-slate-700 animate-in fade-in zoom-in-95">
                  <div className="font-bold border-b border-slate-700 pb-1.5 mb-2 text-slate-200 flex items-center justify-between">
                    <span>Keyboard Shortcuts</span>
                    <span className="text-[10px] text-slate-400">⚡ Fast Costing</span>
                  </div>
                  <div className="space-y-1.5 text-slate-300">
                    <div className="flex justify-between">
                      <span>New Package</span>
                      <kbd className="bg-slate-800 px-1.5 py-0.5 rounded text-[10px] text-slate-400 border border-slate-700">Ctrl + N</kbd>
                    </div>
                    <div className="flex justify-between">
                      <span>Save Package</span>
                      <kbd className="bg-slate-800 px-1.5 py-0.5 rounded text-[10px] text-slate-400 border border-slate-700">Ctrl + S</kbd>
                    </div>
                    <div className="flex justify-between">
                      <span>Duplicate Package</span>
                      <kbd className="bg-slate-800 px-1.5 py-0.5 rounded text-[10px] text-slate-400 border border-slate-700">Ctrl + D</kbd>
                    </div>
                    <div className="flex justify-between">
                      <span>Print Quotation</span>
                      <kbd className="bg-slate-800 px-1.5 py-0.5 rounded text-[10px] text-slate-400 border border-slate-700">Ctrl + P</kbd>
                    </div>
                    <div className="flex justify-between">
                      <span>Close Dialogs</span>
                      <kbd className="bg-slate-800 px-1.5 py-0.5 rounded text-[10px] text-slate-400 border border-slate-700">Esc</kbd>
                    </div>
                  </div>
                </div>
              )}
            </div>

          </div>

        </div>

        {/* Mobile Collapsible Actions Drawer */}
        {showMobileMenu && (
          <div className="lg:hidden mt-2 pt-2.5 pb-1 border-t border-slate-800 grid grid-cols-2 sm:grid-cols-3 gap-1.5 text-xs">
            <button
              onClick={() => { onNew(); setShowMobileMenu(false); }}
              className="flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-slate-200 font-semibold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 text-blue-400" />
              <span>New Package</span>
            </button>
            <button
              onClick={() => { onOpenSaved(); setShowMobileMenu(false); }}
              className="flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-slate-200 font-semibold cursor-pointer"
            >
              <FolderOpen className="w-3.5 h-3.5 text-amber-400" />
              <span>Library ({savedCount})</span>
            </button>
            <button
              onClick={() => { onOpenHotelMaster(); setShowMobileMenu(false); }}
              className="flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-slate-200 font-semibold cursor-pointer"
            >
              <Database className="w-3.5 h-3.5 text-indigo-400" />
              <span>Hotel Master ({masterHotelCount})</span>
            </button>
            <button
              onClick={() => { onDuplicate(); setShowMobileMenu(false); }}
              className="flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-slate-200 font-semibold cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5 text-indigo-400" />
              <span>Duplicate</span>
            </button>
            <button
              onClick={() => { onLoadDemo(); setShowMobileMenu(false); }}
              className="flex items-center gap-2 px-3 py-2 rounded-lg bg-orange-500/15 border border-orange-500/30 text-orange-200 font-semibold cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-orange-400" />
              <span>Load Demo</span>
            </button>
            <button
              onClick={() => { onPrint(); setShowMobileMenu(false); }}
              className="flex items-center gap-2 px-3 py-2 rounded-lg bg-gradient-to-r from-orange-500 to-amber-500 text-white font-bold cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print Quote</span>
            </button>
            <button
              onClick={() => { onReset(); setShowMobileMenu(false); }}
              className="flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-rose-300 font-semibold cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
            <button
              onClick={() => { onHardRefresh(); setShowMobileMenu(false); }}
              className="flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-cyan-300 font-semibold cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5 text-cyan-400" />
              <span>Hard Refresh</span>
            </button>
            <button
              onClick={() => { openChangePin(); setShowMobileMenu(false); }}
              className="flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-slate-200 font-semibold cursor-pointer"
            >
              <KeyRound className="w-3.5 h-3.5 text-orange-400" />
              <span>Change PIN</span>
            </button>
            <button
              onClick={() => { lock(); setShowMobileMenu(false); }}
              className="flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-amber-300 font-semibold cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Lock App</span>
            </button>
            {isInstallable && (
              <button
                onClick={() => { handleInstallApp(); setShowMobileMenu(false); }}
                className="flex items-center gap-2 px-3 py-2 rounded-lg bg-emerald-600 text-white font-bold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Install App</span>
              </button>
            )}
          </div>
        )}
      </div>
    </header>
  );
};

import React from 'react';
import { PackageDetails } from '../types';
import { Compass, Calendar, MapPin, Moon, Sun } from 'lucide-react';
import { parsePositiveNumber } from '../utils/formatters';

interface PackageDetailsSectionProps {
  packageDetails: PackageDetails;
  onChange: (details: PackageDetails) => void;
}

export const PackageDetailsSection: React.FC<PackageDetailsSectionProps> = ({
  packageDetails,
  onChange,
}) => {
  const updateField = <K extends keyof PackageDetails>(key: K, value: PackageDetails[K]) => {
    onChange({
      ...packageDetails,
      [key]: value,
      updatedAt: new Date().toISOString(),
    });
  };

  return (
    <section className="bg-white rounded-xl border border-slate-200 shadow-xs p-4 transition hover:border-slate-300/90 h-full flex flex-col gap-3">
      {/* CRM Card Header */}
      <div className="flex items-center justify-between gap-2 mb-3 pb-2.5 border-b border-slate-100">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center font-bold ring-1 ring-blue-100">
            <Compass className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-800 font-brand">
              1. Tour Package Details
            </h2>
          </div>
        </div>
        <div className="px-2.5 py-0.5 rounded-md bg-blue-50 border border-blue-200/80 text-xs font-bold text-blue-700 tabular-nums">
          {packageDetails.nights || 0}N / {packageDetails.days || 1}D
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
        {/* Package Name */}
        <div className="sm:col-span-2 lg:col-span-4">
          <label className="block text-[11px] font-semibold text-slate-700 mb-1">
            Tour Package Name <span className="text-rose-500">*</span>
          </label>
          <input
            type="text"
            placeholder="e.g. Royal Rajasthan Heritage & Desert Tour"
            value={packageDetails.packageName}
            onChange={(e) => updateField('packageName', e.target.value)}
            className="w-full bg-slate-50/70 border border-slate-300 rounded-lg px-3 py-2 text-[13px] font-semibold text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition"
          />
        </div>

        {/* Destination Route */}
        <div className="lg:col-span-3">
          <label className="block text-[11px] font-semibold text-slate-700 mb-1 flex items-center gap-1">
            <MapPin className="w-3 h-3 text-blue-600" />
            <span>Destination Route <span className="text-rose-500">*</span></span>
          </label>
          <input
            type="text"
            placeholder="e.g. Shimla - Manali"
            value={packageDetails.destination}
            onChange={(e) => updateField('destination', e.target.value)}
            className="w-full bg-slate-50/70 border border-slate-300 rounded-lg px-3 py-2 text-[13px] font-semibold text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition"
          />
        </div>

        {/* Travel Date */}
        <div className="lg:col-span-3">
          <label className="block text-[11px] font-semibold text-slate-700 mb-1 flex items-center gap-1">
            <Calendar className="w-3 h-3 text-indigo-600" />
            <span>Travel Date</span>
          </label>
          <input
            type="date"
            value={packageDetails.travelDate}
            onChange={(e) => updateField('travelDate', e.target.value)}
            className="w-full bg-slate-50/70 border border-slate-300 rounded-lg px-2.5 py-2 text-[13px] font-semibold text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition"
          />
        </div>

        {/* Duration Days & Nights */}
        <div className="sm:col-span-2 lg:col-span-2 grid grid-cols-2 gap-1.5">
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1 text-center flex items-center justify-center gap-0.5">
              <Sun className="w-3 h-3 text-amber-500" />
              <span>Days</span>
            </label>
            <input
              type="number"
              min="1"
              value={packageDetails.days || ''}
              onChange={(e) => {
                const d = parsePositiveNumber(e.target.value, 1);
                updateField('days', d);
                if (packageDetails.nights === 0 || packageDetails.nights === packageDetails.days - 1) {
                  updateField('nights', Math.max(0, d - 1));
                }
              }}
              className="w-full bg-slate-50/70 border border-slate-300 rounded-lg py-2 text-xs font-bold text-center text-slate-900 tabular-nums focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1 text-center flex items-center justify-center gap-0.5">
              <Moon className="w-3 h-3 text-indigo-500" />
              <span>Nights</span>
            </label>
            <input
              type="number"
              min="0"
              value={packageDetails.nights ?? ''}
              onChange={(e) => updateField('nights', parsePositiveNumber(e.target.value, 0))}
              className="w-full bg-slate-50/70 border border-slate-300 rounded-lg py-2 text-xs font-bold text-center text-slate-900 tabular-nums focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition"
            />
          </div>
        </div>
      </div>
    </section>
  );
};

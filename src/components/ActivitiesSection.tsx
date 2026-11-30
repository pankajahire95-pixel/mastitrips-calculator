import React from 'react';
import { ActivityItem, PaxDetails } from '../types';
import { calculateActivityItemCost } from '../engine/calculator';
import { formatINR, generateUniqueId, parsePositiveNumber } from '../utils/formatters';
import { Ticket, Plus, Trash2, Copy } from 'lucide-react';

interface ActivitiesSectionProps {
  activities: ActivityItem[];
  pax: PaxDetails;
  onChange: (activities: ActivityItem[]) => void;
}

export const ActivitiesSection: React.FC<ActivitiesSectionProps> = ({
  activities,
  pax,
  onChange,
}) => {
  const addActivity = () => {
    const newActivity: ActivityItem = {
      id: generateUniqueId('act'),
      activityName: '',
      destination: '',
      adultRate: 500,
      childRate: null,
      infantRate: 0,
      adultQuantity: pax.adults || 2,
      childQuantity: pax.children || 0,
      infantQuantity: 0,
    };
    onChange([...activities, newActivity]);
  };

  const updateActivity = (index: number, updated: ActivityItem) => {
    const next = [...activities];
    next[index] = updated;
    onChange(next);
  };

  const duplicateActivity = (index: number) => {
    const target = activities[index];
    const copy: ActivityItem = {
      ...target,
      id: generateUniqueId('act'),
      activityName: target.activityName ? `${target.activityName} (Copy)` : '',
    };
    const next = [...activities];
    next.splice(index + 1, 0, copy);
    onChange(next);
  };

  const deleteActivity = (index: number) => {
    const next = activities.filter((_, i) => i !== index);
    onChange(next);
  };

  const totalCost = activities.reduce((sum, a) => sum + calculateActivityItemCost(a, pax.childPercentage), 0);

  return (
    <section className="bg-white rounded-xl border border-slate-200 shadow-xs p-3.5 text-xs">
      {/* Header Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100 mb-3">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-blue-600 text-white flex items-center justify-center font-bold shadow-2xs">
            <Ticket className="w-3.5 h-3.5" />
          </div>
          <span className="font-bold text-slate-800 uppercase tracking-wider text-xs font-brand">
            Activities &amp; Experiences
          </span>
          <span className="px-2 py-0.5 bg-blue-50 text-blue-700 text-[11px] font-semibold rounded-md border border-blue-200/80 tabular-nums">
            {activities.length} Items
          </span>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-xs font-semibold text-slate-600 tabular-nums">
            Total Net: <strong className="text-blue-700 font-brand text-sm ml-1">{formatINR(totalCost)}</strong>
          </span>

          <button
            type="button"
            onClick={addActivity}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-xs transition cursor-pointer"
          >
            <Plus className="w-3 h-3" />
            <span>Add Activity</span>
          </button>
        </div>
      </div>

      {/* Activities Table */}
      {activities.length === 0 ? (
        <div className="text-center py-6 border border-dashed border-slate-300 rounded-lg bg-slate-50/50">
          <p className="text-xs text-slate-500 font-semibold">No activities or safari tickets added</p>
          <button
            type="button"
            onClick={addActivity}
            className="mt-1.5 text-xs text-blue-600 font-bold hover:underline cursor-pointer"
          >
            + Add Safari / Monument Entry
          </button>
        </div>
      ) : (
        <div className="space-y-2">
          {/* Mobile Card View (< md) */}
          <div className="md:hidden space-y-2.5">
            {activities.map((a, idx) => {
              const subtotal = calculateActivityItemCost(a, pax.childPercentage);
              const hasCustomChild = a.childRate !== null && a.childRate !== undefined;
              return (
                <div key={a.id} className="rounded-xl border border-slate-200 bg-slate-50/40 p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-slate-200/80">
                    <span className="text-xs font-bold text-slate-800">{a.activityName || 'New Activity'}</span>
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-black text-blue-700 font-brand tabular-nums">{formatINR(subtotal)}</span>
                      <button
                        type="button"
                        onClick={() => duplicateActivity(idx)}
                        className="p-1 text-slate-400 hover:text-blue-600 rounded cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteActivity(idx)}
                        className="p-1 text-slate-400 hover:text-rose-600 rounded cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div className="col-span-2">
                      <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">Activity / Safari</label>
                      <input
                        type="text"
                        placeholder="e.g. Desert Safari"
                        value={a.activityName}
                        onChange={(e) => updateActivity(idx, { ...a, activityName: e.target.value })}
                        className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-bold text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">City</label>
                      <input
                        type="text"
                        placeholder="City"
                        value={a.destination}
                        onChange={(e) => updateActivity(idx, { ...a, destination: e.target.value })}
                        className="w-full bg-white border border-slate-300 rounded-lg px-2 py-1.5 text-xs font-semibold"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">Adult Rate (₹)</label>
                      <input
                        type="number"
                        min="0"
                        value={a.adultRate || ''}
                        onChange={(e) => updateActivity(idx, { ...a, adultRate: parsePositiveNumber(e.target.value, 0) })}
                        className="w-full bg-white border border-slate-300 rounded-lg px-2 py-1.5 text-right font-bold text-xs tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">Child Rate (₹)</label>
                      <input
                        type="number"
                        min="0"
                        placeholder={`Auto (${pax.childPercentage}%)`}
                        value={hasCustomChild ? a.childRate! : ''}
                        onChange={(e) => {
                          const val = e.target.value.trim();
                          updateActivity(idx, { ...a, childRate: val === '' ? null : parsePositiveNumber(val, 0) });
                        }}
                        className="w-full bg-white border border-slate-300 rounded-lg px-2 py-1.5 text-right font-bold text-xs tabular-nums"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">Adult Qty</label>
                      <input
                        type="number"
                        min="0"
                        value={a.adultQuantity ?? ''}
                        onChange={(e) => updateActivity(idx, { ...a, adultQuantity: parsePositiveNumber(e.target.value, 0) })}
                        className="w-full bg-white border border-slate-300 rounded-lg py-1.5 text-center font-bold text-xs tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">Child Qty</label>
                      <input
                        type="number"
                        min="0"
                        value={a.childQuantity ?? ''}
                        onChange={(e) => updateActivity(idx, { ...a, childQuantity: parsePositiveNumber(e.target.value, 0) })}
                        className="w-full bg-white border border-slate-300 rounded-lg py-1.5 text-center font-bold text-xs tabular-nums"
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Table View (md+) */}
          <div className="hidden md:block border border-slate-200 rounded-lg shadow-2xs overflow-x-auto bg-white">
            <table className="min-w-[660px] lg:min-w-0 w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50 text-slate-600 uppercase text-[11px] font-bold tracking-wider border-b border-slate-200">
              <tr>
                <th className="py-2 px-2">Activity / Safari / Monument</th>
                <th className="py-2 px-2 w-24">Destination</th>
                <th className="py-2 px-1.5 text-right w-20">Adult Rate</th>
                <th className="py-2 px-1.5 text-right w-20">Child Rate</th>
                <th className="py-2 px-1 text-center w-22">Qty (A/C)</th>
                <th className="py-2 px-2 text-right w-22">Subtotal</th>
                <th className="py-2 px-1 text-center w-12">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {activities.map((a, idx) => {
                const subtotal = calculateActivityItemCost(a, pax.childPercentage);
                const hasCustomChild = a.childRate !== null && a.childRate !== undefined;
                return (
                  <tr key={a.id} className="hover:bg-blue-50/40 transition">
                    <td className="py-2 px-2">
                      <input
                        type="text"
                        placeholder="e.g. Desert Safari / City Palace"
                        value={a.activityName}
                        onChange={(e) => updateActivity(idx, { ...a, activityName: e.target.value })}
                        className="w-full bg-white border border-slate-300 rounded-md px-2 py-1 text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 shadow-2xs"
                      />
                    </td>
                    <td className="py-2 px-2">
                      <input
                        type="text"
                        placeholder="City"
                        value={a.destination}
                        onChange={(e) => updateActivity(idx, { ...a, destination: e.target.value })}
                        className="w-full bg-white border border-slate-300 rounded-md px-2 py-1 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 shadow-2xs"
                      />
                    </td>
                    <td className="py-2 px-1.5 text-right">
                      <input
                        type="number"
                        min="0"
                        value={a.adultRate || ''}
                        onChange={(e) => updateActivity(idx, { ...a, adultRate: parsePositiveNumber(e.target.value, 0) })}
                        className="w-full bg-white border border-slate-300 rounded-md px-1.5 py-1 text-right font-black text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 shadow-2xs"
                      />
                    </td>
                    <td className="py-2 px-1.5 text-right">
                      <input
                        type="number"
                        min="0"
                        placeholder={`Auto (${pax.childPercentage}%)`}
                        value={hasCustomChild ? (a.childRate as number) : ''}
                        onChange={(e) => updateActivity(idx, { ...a, childRate: e.target.value === '' ? null : parsePositiveNumber(e.target.value, 0) })}
                        className="w-full bg-white border border-slate-300 rounded-md px-1.5 py-1 text-right text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 shadow-2xs"
                      />
                    </td>
                    <td className="py-2 px-1 text-center">
                      <div className="inline-flex items-center gap-0.5">
                        <input
                          type="number"
                          min="0"
                          title="Adults"
                          value={a.adultQuantity ?? ''}
                          onChange={(e) => updateActivity(idx, { ...a, adultQuantity: parsePositiveNumber(e.target.value, 0) })}
                          className="w-9 bg-white border border-slate-300 rounded-md py-1 text-center font-black text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 shadow-2xs"
                        />
                        <span className="text-slate-400 font-bold">/</span>
                        <input
                          type="number"
                          min="0"
                          title="Children"
                          value={a.childQuantity ?? ''}
                          onChange={(e) => updateActivity(idx, { ...a, childQuantity: parsePositiveNumber(e.target.value, 0) })}
                          className="w-9 bg-white border border-slate-300 rounded-md py-1 text-center font-black text-xs text-amber-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 shadow-2xs"
                        />
                      </div>
                    </td>
                    <td className="py-2 px-2 text-right font-black text-blue-700 font-brand text-xs whitespace-nowrap">
                      {formatINR(subtotal)}
                    </td>
                    <td className="py-2 px-1 text-center">
                      <div className="flex items-center justify-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => duplicateActivity(idx)}
                          className="p-1 text-slate-400 hover:text-blue-600 rounded-md transition cursor-pointer"
                          title="Duplicate activity"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteActivity(idx)}
                          className="p-1 text-slate-400 hover:text-rose-600 rounded-md transition cursor-pointer"
                          title="Delete activity"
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
  </section>
);
};

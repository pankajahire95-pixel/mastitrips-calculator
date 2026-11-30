import React, { useState, useEffect } from 'react';
import { MasterCalculationResult, PackageData } from '../types';
import { generateWhatsAppQuotation, WhatsAppQuoteMode } from '../utils/whatsappFormatter';
import { Check, Copy, FileText, X } from 'lucide-react';

interface WhatsAppQuoteModalProps {
  isOpen: boolean;
  onClose: () => void;
  packageData: PackageData;
  calculation: MasterCalculationResult;
  onNotify?: (msg: string) => void;
}

export const WhatsAppQuoteModal: React.FC<WhatsAppQuoteModalProps> = ({
  isOpen,
  onClose,
  packageData,
  calculation,
  onNotify,
}) => {
  const [mode, setMode] = useState<WhatsAppQuoteMode>('without_rates');
  const [text, setText] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setText(generateWhatsAppQuotation(packageData, calculation, mode));
    setCopied(false);
  }, [isOpen, packageData, calculation, mode]);

  if (!isOpen) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      onNotify?.('Quotation text copied to clipboard');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      onNotify?.('Copy failed — please select text and copy manually');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-3 sm:p-5">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden text-xs">
        {/* Header */}
        <div className="bg-slate-950 px-5 py-3.5 text-white flex items-center justify-between border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-600 flex items-center justify-center text-white shadow-xs">
              <FileText className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold font-brand">Copy Quotation Text</h2>
              <p className="text-[11px] text-slate-400">
                Switch between final package cost only or itemized rates
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Switch Bar */}
        <div className="px-4 sm:px-5 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
            Output Format:
          </span>

          <div className="inline-flex rounded-xl bg-slate-200/80 p-1 gap-1 w-full sm:w-auto">
            <button
              type="button"
              onClick={() => setMode('without_rates')}
              className={`flex-1 sm:flex-initial px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                mode === 'without_rates'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-700 hover:text-slate-900'
              }`}
            >
              Without Rates (Final Cost Only)
            </button>
            <button
              type="button"
              onClick={() => setMode('with_rates')}
              className={`flex-1 sm:flex-initial px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                mode === 'with_rates'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-700 hover:text-slate-900'
              }`}
            >
              With Rates (Itemized)
            </button>
          </div>
        </div>

        {/* Editable WhatsApp Preview */}
        <div className="p-4 sm:p-5 flex-1 overflow-y-auto bg-white">
          <label className="block text-[11px] font-semibold text-slate-500 mb-1.5">
            Preview (You can edit text before copying or sending):
          </label>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={15}
            className="w-full bg-slate-50 border border-slate-300 rounded-xl p-3 text-xs font-mono text-slate-900 leading-relaxed focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 resize-y"
          />
        </div>

        {/* Footer Actions */}
        <div className="px-4 sm:px-5 py-3 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-end gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 font-semibold cursor-pointer"
          >
            Close
          </button>

          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold shadow-xs transition cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-white" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copied!' : 'Copy Text'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

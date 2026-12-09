import React, { useState } from 'react';
import { Check, Copy, Database, X } from 'lucide-react';
import { SUPABASE_SETUP_SQL } from '../lib/supabaseSql';

interface SupabaseSqlModalProps {
  open: boolean;
  onClose: () => void;
}

export const SupabaseSqlModal: React.FC<SupabaseSqlModalProps> = ({ open, onClose }) => {
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(SUPABASE_SETUP_SQL);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback textarea copy
      const el = document.createElement('textarea');
      el.value = SUPABASE_SETUP_SQL;
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/55 backdrop-blur-xs p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-3xl max-h-[90vh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1.5 bg-slate-300 rounded-full mx-auto mt-3 sm:hidden" />
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-slate-200">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-blue-900/10 text-blue-900 flex items-center justify-center shrink-0">
              <Database className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base sm:text-lg font-bold text-slate-900 truncate">
                إعدادات قاعدة البيانات (Supabase SQL)
              </h3>
              <p className="text-xs text-slate-500">
                انسخ الكود التالي وشغّله داخل Supabase SQL Editor لإنشاء الجداول فوراً
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 cursor-pointer shrink-0"
            aria-label="إغلاق"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 text-xs sm:text-sm text-slate-700 space-y-1.5 leading-relaxed">
            <p className="font-semibold text-slate-900">خطوات الربط السريع على Vercel + Supabase:</p>
            <p>1. أنشئ مشروعاً جديداً في Supabase ثم افتح قائمة <strong>SQL Editor</strong>.</p>
            <p>2. الصق كود SQL أدناه واضغط <strong>Run</strong> لإنشاء جدول <span className="font-code text-blue-900">youth_visitation</span>.</p>
            <p>
              3. أضف متغيرات البيئة في إعدادات Vercel:{' '}
              <span className="font-code text-blue-900">VITE_SUPABASE_URL</span> و{' '}
              <span className="font-code text-blue-900">VITE_SUPABASE_ANON_KEY</span>.
            </p>
          </div>

          <div className="relative rounded-xl border border-slate-800 bg-slate-950 text-slate-100 overflow-hidden">
            <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-800 bg-slate-900/90">
              <span className="text-xs font-code text-slate-300">supabase_schema.sql</span>
              <button
                type="button"
                onClick={handleCopy}
                className="min-h-[36px] flex items-center gap-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'تم النسخ بنجاح' : 'نسخ كود SQL'}</span>
              </button>
            </div>
            <pre
              dir="ltr"
              className="p-4 text-xs leading-relaxed font-code overflow-x-auto max-h-[42vh] text-left text-slate-200"
            >
              <code>{SUPABASE_SETUP_SQL}</code>
            </pre>
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={handleCopy}
            className="min-h-[44px] flex items-center gap-2 rounded-xl bg-blue-900 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-800 transition-colors cursor-pointer"
          >
            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            <span>{copied ? 'تم النسخ' : 'نسخ السكربت'}</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            إغلاق
          </button>
        </div>
      </div>
    </div>
  );
};

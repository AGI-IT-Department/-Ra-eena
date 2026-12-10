import React, { useEffect, useMemo, useState } from 'react';
import { Check, Copy, MessageCircle, RotateCcw, Share2, X } from 'lucide-react';
import type { YouthRecord } from '../types/visitation';
import {
  buildPersonalWhatsAppUrl,
  buildServantWeeklyShareMessage,
  getServantWeeklyActivity,
} from '../utils/helpers';

interface ServantWeeklySummaryModalProps {
  open: boolean;
  servantName: string;
  records: YouthRecord[];
  onClose: () => void;
  onToast: (message: string) => void;
}

export const ServantWeeklySummaryModal: React.FC<ServantWeeklySummaryModalProps> = ({
  open,
  servantName,
  records,
  onClose,
  onToast,
}) => {
  const [includeReplies, setIncludeReplies] = useState(true);
  const [includeStatusDetails, setIncludeStatusDetails] = useState(true);
  const [includePrayers, setIncludePrayers] = useState(false);
  const [copied, setCopied] = useState(false);

  const activity = useMemo(() => getServantWeeklyActivity(records, 7), [records]);

  const generatedMessage = useMemo(
    () =>
      buildServantWeeklyShareMessage(servantName, records, {
        includeReplies,
        includeStatusDetails,
        includePrayers,
        days: 7,
      }),
    [servantName, records, includeReplies, includeStatusDetails, includePrayers]
  );

  const [messageText, setMessageText] = useState(generatedMessage);

  useEffect(() => {
    setMessageText(generatedMessage);
  }, [generatedMessage, open]);

  if (!open) return null;

  const waShareUrl = buildPersonalWhatsAppUrl(null, messageText);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(messageText);
      setCopied(true);
      onToast('تم نسخ ملخص افتقاد الأسبوع بنجاح.');
      setTimeout(() => setCopied(false), 2200);
    } catch {
      onToast('تعذر النسخ التلقائي — يمكنك تحديد النص ونسخه يدوياً.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/55 backdrop-blur-xs p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-xl max-h-[92vh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1.5 bg-slate-300 rounded-full mx-auto mt-3 sm:hidden" />

        {/* Modal Header */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 border-b border-slate-200">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200/80 flex items-center justify-center shrink-0">
              <Share2 className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-extrabold text-slate-900 truncate">
                مشاركة ملخص افتقاد الأسبوع
              </h3>
              <p className="text-[11px] text-slate-500 truncate">
                شارك إنجازك خلال آخر 7 أيام على جروب الخدام لتحفيز الخدمة
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-3.5">
          {/* Compact Weekly Progress Summary */}
          <div className="rounded-xl bg-emerald-50/70 border border-emerald-200/90 px-3.5 py-2.5 flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-extrabold text-emerald-950">
                تم افتقاد وتحديث {activity.items.length} من أصل {activity.totalActive} شاب
              </p>
              <p className="text-[11px] text-emerald-800/85 mt-0.5">
                {activity.items.length > 0
                  ? 'يشمل كل من تواصلت معه أو حدّثت بياناته خلال آخر 7 أيام'
                  : 'سجّل أول متابعة أو تحديث لأي شاب ليظهر تلقائياً في الملخص الأسبوعي'}
              </p>
            </div>
            <span className="font-code text-base font-extrabold text-emerald-700 bg-white border border-emerald-200 px-2.5 py-1 rounded-xl tabular-nums shrink-0">
              {activity.completionPct}%
            </span>
          </div>

          {/* Quick Customization Toggles */}
          {activity.items.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-bold text-slate-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={includeReplies}
                  onChange={(e) => setIncludeReplies(e.target.checked)}
                  className="w-3.5 h-3.5 rounded accent-emerald-600"
                />
                <span>الرد والملاحظات</span>
              </label>

              <label className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-bold text-slate-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={includeStatusDetails}
                  onChange={(e) => setIncludeStatusDetails(e.target.checked)}
                  className="w-3.5 h-3.5 rounded accent-emerald-600"
                />
                <span>الحالة وسبب الغياب</span>
              </label>

              <label className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-bold text-slate-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={includePrayers}
                  onChange={(e) => setIncludePrayers(e.target.checked)}
                  className="w-3.5 h-3.5 rounded accent-emerald-600"
                />
                <span>طلبات الصلاة</span>
              </label>
            </div>
          )}

          {/* Editable WhatsApp Message Preview */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="servant-weekly-summary-text"
                className="text-xs font-bold text-slate-700"
              >
                نص الرسالة (يمكنك تعديله قبل الإرسال):
              </label>
              {messageText !== generatedMessage && (
                <button
                  type="button"
                  onClick={() => setMessageText(generatedMessage)}
                  className="text-[11px] font-bold text-blue-900 hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>إعادة التوليد</span>
                </button>
              )}
            </div>

            <textarea
              id="servant-weekly-summary-text"
              rows={9}
              value={messageText}
              onChange={(e) => setMessageText(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs sm:text-sm leading-relaxed text-slate-800 focus:bg-white focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/15"
            />
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-4 sm:px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex items-center gap-2 pb-safe">
          <a
            href={waShareUrl}
            target={waShareUrl.startsWith('http') ? '_blank' : undefined}
            rel={waShareUrl.startsWith('http') ? 'noopener noreferrer' : undefined}
            onClick={() => {
              onToast('جاري فتح واتساب لاختيار جروب الخدام ومشاركة الملخص.');
            }}
            className="flex-1 min-h-[46px] rounded-xl bg-emerald-600 text-white text-xs sm:text-sm font-bold hover:bg-emerald-700 transition-colors flex items-center justify-center gap-2 px-3"
          >
            <MessageCircle className="w-4 h-4 shrink-0" />
            <span>مشاركة على واتساب (جروب الخدام)</span>
          </a>

          <button
            type="button"
            onClick={() => void handleCopy()}
            className="min-h-[46px] px-3.5 rounded-xl border border-slate-300 bg-white text-slate-800 text-xs sm:text-sm font-bold hover:bg-slate-100 transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                <span className="text-emerald-700">تم النسخ</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4 shrink-0" />
                <span>نسخ</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

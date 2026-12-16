import React, { useEffect, useMemo, useState } from 'react';
import {
  CalendarDays,
  Check,
  Copy,
  MessageCircle,
  Phone,
  RotateCcw,
  Share2,
  User,
  Users,
  X,
} from 'lucide-react';
import type { YouthRecord } from '../types/visitation';
import {
  addDaysToToday,
  buildPersonalWhatsAppUrl,
  buildServantWeeklyShareMessage,
  formatPhoneDisplay,
  formatShortEnglishDate,
  getServantWeeklyActivity,
  getTodayIsoDate,
  isArchivedRecord,
} from '../utils/helpers';
import { getWeekLabelSortRank, normalizeWeekLabel } from '../utils/weekBatches';

type WeekPresetKey = 'today' | 'this_week' | 'last_week' | 'two_weeks_ago' | 'all_time' | 'custom';

interface ServantWeeklySummaryModalProps {
  open: boolean;
  servantName: string;
  records: YouthRecord[];
  isAdminMode?: boolean;
  allRecords?: YouthRecord[];
  allServants?: string[];
  servantPhones?: Record<string, string>;
  onClose: () => void;
  onToast: (message: string) => void;
}

function getPresetRange(preset: Exclude<WeekPresetKey, 'custom' | 'all_time'>): {
  startDate: string;
  endDate: string;
} {
  const today = getTodayIsoDate();
  if (preset === 'today') {
    return { startDate: today, endDate: today };
  }
  if (preset === 'this_week') {
    return { startDate: addDaysToToday(-6), endDate: today };
  }
  if (preset === 'last_week') {
    return { startDate: addDaysToToday(-13), endDate: addDaysToToday(-7) };
  }
  return { startDate: addDaysToToday(-20), endDate: addDaysToToday(-14) };
}

export const ServantWeeklySummaryModal: React.FC<ServantWeeklySummaryModalProps> = ({
  open,
  servantName,
  records,
  isAdminMode = false,
  allRecords,
  allServants = [],
  servantPhones = {},
  onClose,
  onToast,
}) => {
  const [selectedServant, setSelectedServant] = useState(servantName);
  const [servantRangeMode, setServantRangeMode] = useState<'today' | 'week'>('today');
  const [weekPreset, setWeekPreset] = useState<WeekPresetKey>('this_week');
  const [startDate, setStartDate] = useState(() => getPresetRange('this_week').startDate);
  const [endDate, setEndDate] = useState(() => getPresetRange('this_week').endDate);
  const [batchScope, setBatchScope] = useState<string>('all');

  const [includeReplies, setIncludeReplies] = useState(true);
  const [includeStatusDetails, setIncludeStatusDetails] = useState(true);
  const [includePrayers, setIncludePrayers] = useState(false);
  const [copied, setCopied] = useState(false);

  const todayIso = getTodayIsoDate();

  // Sync defaults whenever the modal opens or initial servant changes
  useEffect(() => {
    if (!open) return;
    const defaultServant =
      servantName?.trim() || (isAdminMode ? allServants[0] || '' : '');
    setSelectedServant(defaultServant);
    setWeekPreset('this_week');
    const range = getPresetRange('this_week');
    setStartDate(range.startDate);
    setEndDate(range.endDate);
    setBatchScope('all');

    if (!isAdminMode) {
      const todayCheck = getServantWeeklyActivity(records, {
        startDate: todayIso,
        endDate: todayIso,
      });
      setServantRangeMode(todayCheck.items.length > 0 ? 'today' : 'week');
    }
  }, [open, servantName, isAdminMode, allServants, records, todayIso]);

  const effectiveServant = isAdminMode ? selectedServant : servantName;

  // All active youth owned by the chosen servant
  const servantAllActiveRecords = useMemo(() => {
    if (!isAdminMode) {
      return records.filter((r) => !isArchivedRecord(r));
    }
    const source = allRecords || records;
    const cleanTarget = effectiveServant.trim();
    if (!cleanTarget) return [];
    return source.filter(
      (r) => !isArchivedRecord(r) && r.servant_name?.trim() === cleanTarget
    );
  }, [isAdminMode, records, allRecords, effectiveServant]);

  // Distinct normalized week_label batches available for the chosen servant (W1, W2, ...)
  const availableWeekLabels = useMemo(() => {
    const set = new Set<string>();
    servantAllActiveRecords.forEach((r) => {
      const lbl = normalizeWeekLabel(r.week_label || '');
      if (lbl) set.add(lbl);
    });
    return Array.from(set).sort((a, b) => {
      const rankDiff = getWeekLabelSortRank(a) - getWeekLabelSortRank(b);
      if (rankDiff !== 0) return rankDiff;
      return a.localeCompare(b, 'ar');
    });
  }, [servantAllActiveRecords]);

  const hasLatestBatchRecords = useMemo(
    () => servantAllActiveRecords.some((r) => r.is_latest_batch),
    [servantAllActiveRecords]
  );

  // Reset batchScope if switching servant and previous week label doesn't exist for new servant
  useEffect(() => {
    if (
      batchScope !== 'all' &&
      batchScope !== 'latest_batch' &&
      !availableWeekLabels.includes(batchScope)
    ) {
      setBatchScope('all');
    }
  }, [batchScope, availableWeekLabels]);

  // Final youth list scoped by selected batch (for Admin)
  const scopedRecords = useMemo(() => {
    if (!isAdminMode || batchScope === 'all') return servantAllActiveRecords;
    if (batchScope === 'latest_batch') {
      return servantAllActiveRecords.filter((r) => r.is_latest_batch);
    }
    return servantAllActiveRecords.filter(
      (r) => normalizeWeekLabel(r.week_label || '') === batchScope
    );
  }, [isAdminMode, batchScope, servantAllActiveRecords]);

  const servantTodayCount = useMemo(
    () =>
      isAdminMode
        ? 0
        : getServantWeeklyActivity(scopedRecords, {
            startDate: todayIso,
            endDate: todayIso,
          }).items.length,
    [isAdminMode, scopedRecords, todayIso]
  );

  const servantWeekCount = useMemo(
    () => (isAdminMode ? 0 : getServantWeeklyActivity(scopedRecords, 7).items.length),
    [isAdminMode, scopedRecords]
  );

  const filterOptions = useMemo(() => {
    if (!isAdminMode) {
      if (servantRangeMode === 'today') {
        return { startDate: todayIso, endDate: todayIso };
      }
      return { days: 7 };
    }
    if (weekPreset === 'all_time') {
      return { allTime: true };
    }
    const safeStart = startDate && endDate && startDate > endDate ? endDate : startDate;
    const safeEnd = startDate && endDate && startDate > endDate ? startDate : endDate;
    return {
      startDate: safeStart,
      endDate: safeEnd,
    };
  }, [isAdminMode, servantRangeMode, todayIso, weekPreset, startDate, endDate]);

  const periodLabel = useMemo(() => {
    if (!isAdminMode) return '';
    const batchPart =
      batchScope === 'latest_batch'
        ? 'دفعة الأسبوع الجديد'
        : batchScope !== 'all'
        ? batchScope
        : '';

    if (weekPreset === 'all_time') {
      return batchPart || 'كل المتابعات المسجلة';
    }
    return batchPart;
  }, [isAdminMode, batchScope, weekPreset]);

  const activity = useMemo(
    () => getServantWeeklyActivity(scopedRecords, filterOptions),
    [scopedRecords, filterOptions]
  );

  const generatedMessage = useMemo(
    () =>
      buildServantWeeklyShareMessage(effectiveServant || 'الخادم', scopedRecords, {
        includeReplies,
        includeStatusDetails,
        includePrayers,
        ...filterOptions,
        periodLabel: periodLabel || undefined,
      }),
    [
      effectiveServant,
      scopedRecords,
      includeReplies,
      includeStatusDetails,
      includePrayers,
      filterOptions,
      periodLabel,
    ]
  );

  const [messageText, setMessageText] = useState(generatedMessage);

  useEffect(() => {
    setMessageText(generatedMessage);
  }, [generatedMessage, open]);

  if (!open) return null;

  const targetServantPhone = isAdminMode ? servantPhones[effectiveServant]?.trim() || '' : '';
  const directServantWaUrl = buildPersonalWhatsAppUrl(targetServantPhone || null, messageText);
  const groupShareWaUrl = buildPersonalWhatsAppUrl(null, messageText);

  const handleSelectPreset = (preset: Exclude<WeekPresetKey, 'custom'>) => {
    setWeekPreset(preset);
    if (preset !== 'all_time') {
      const range = getPresetRange(preset);
      setStartDate(range.startDate);
      setEndDate(range.endDate);
    }
  };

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
                {isAdminMode
                  ? 'مشاركة الافتقاد الأسبوعي للخادم'
                  : 'مشاركة ملخص افتقاد الأسبوع'}
              </h3>
              <p className="text-[11px] text-slate-500 truncate">
                {isAdminMode
                  ? 'اختر الخادم والأسبوع المطلوب وأرسله مباشرة على واتساب الخادم'
                  : 'شارك إنجازك خلال آخر 7 أيام على جروب الخدام لتحفيز الخدمة'}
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
          {/* Admin Controls: Servant Picker + Week / Date Range Picker */}
          {isAdminMode && (
            <div className="rounded-2xl bg-slate-50 border border-slate-200/90 p-3 space-y-3">
              {/* Servant Selector */}
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="admin-weekly-share-servant"
                    className="text-[11px] font-bold text-slate-700 flex items-center gap-1"
                  >
                    <User className="w-3.5 h-3.5 text-blue-900 shrink-0" />
                    <span>اختر الخادم:</span>
                  </label>
                  {targetServantPhone ? (
                    <span
                      dir="ltr"
                      className="inline-flex items-center gap-1 font-code text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200/80 px-2 py-0.5 rounded-lg"
                    >
                      <Phone className="w-3 h-3 shrink-0" />
                      <span>{formatPhoneDisplay(targetServantPhone)}</span>
                    </span>
                  ) : (
                    <span className="text-[10px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-lg">
                      بدون رقم مسجل — سيفتح اختيار المحادثة
                    </span>
                  )}
                </div>

                <select
                  id="admin-weekly-share-servant"
                  value={effectiveServant}
                  onChange={(e) => setSelectedServant(e.target.value)}
                  className="w-full min-h-[40px] rounded-xl border border-slate-300 bg-white px-3 text-xs sm:text-sm font-bold text-slate-900 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/15"
                >
                  {allServants.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Week Presets */}
              <div className="space-y-1.5">
                <span className="text-[11px] font-bold text-slate-700 flex items-center gap-1">
                  <CalendarDays className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                  <span>اختر الأسبوع / الفترة:</span>
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { key: 'today' as const, label: 'اليوم' },
                    { key: 'this_week' as const, label: 'هذا الأسبوع (7 أيام)' },
                    { key: 'last_week' as const, label: 'الأسبوع الماضي' },
                    { key: 'two_weeks_ago' as const, label: 'قبل أسبوعين' },
                    { key: 'all_time' as const, label: 'كل المتابعات' },
                  ].map((preset) => {
                    const active = weekPreset === preset.key;
                    return (
                      <button
                        key={preset.key}
                        type="button"
                        onClick={() => handleSelectPreset(preset.key)}
                        className={`min-h-[32px] px-2.5 rounded-lg border text-[11px] font-bold transition-colors cursor-pointer ${
                          active
                            ? 'border-blue-900 bg-blue-900 text-white'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>

                {/* Custom Date Range Pickers */}
                {weekPreset !== 'all_time' && (
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <label className="space-y-1">
                      <span className="block text-[10.5px] font-bold text-slate-500">من تاريخ</span>
                      <input
                        type="date"
                        dir="ltr"
                        value={startDate}
                        onChange={(e) => {
                          setStartDate(e.target.value);
                          setWeekPreset('custom');
                        }}
                        className="w-full min-h-[36px] rounded-xl border border-slate-300 bg-white px-2.5 font-code text-xs font-bold text-slate-900 focus:border-blue-900 focus:outline-none"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="block text-[10.5px] font-bold text-slate-500">إلى تاريخ</span>
                      <input
                        type="date"
                        dir="ltr"
                        value={endDate}
                        onChange={(e) => {
                          setEndDate(e.target.value);
                          setWeekPreset('custom');
                        }}
                        className="w-full min-h-[36px] rounded-xl border border-slate-300 bg-white px-2.5 font-code text-xs font-bold text-slate-900 focus:border-blue-900 focus:outline-none"
                      />
                    </label>
                  </div>
                )}
              </div>

              {/* Optional Week Batch Scope Filter (when servant has multiple batches/week labels) */}
              {(hasLatestBatchRecords || availableWeekLabels.length > 0) && (
                <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 pt-0.5">
                  <label
                    htmlFor="admin-weekly-batch-scope"
                    className="text-[11px] font-bold text-slate-600 whitespace-nowrap shrink-0"
                  >
                    نطاق الشباب (الدفعة):
                  </label>
                  <select
                    id="admin-weekly-batch-scope"
                    value={batchScope}
                    onChange={(e) => setBatchScope(e.target.value)}
                    className="flex-1 min-h-[34px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-800 focus:border-blue-900 focus:outline-none"
                  >
                    <option value="all">
                      كل شباب الخادم ({servantAllActiveRecords.length})
                    </option>
                    {hasLatestBatchRecords && (
                      <option value="latest_batch">
                        دفعة الأسبوع الجديد فقط (
                        {servantAllActiveRecords.filter((r) => r.is_latest_batch).length})
                      </option>
                    )}
                    {availableWeekLabels.map((lbl) => (
                      <option key={lbl} value={lbl}>
                        {lbl} (
                        {
                          servantAllActiveRecords.filter(
                            (r) => normalizeWeekLabel(r.week_label || '') === lbl
                          ).length
                        }
                        )
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          )}

          {/* Servant Scope Switch: Today's Follow-up Rows vs Last 7 Days */}
          {!isAdminMode && (
            <div className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 border border-slate-200/90 p-2">
              <span className="text-[11px] font-bold text-slate-600 px-1">نطاق المشاركة:</span>
              <div className="inline-flex rounded-xl border border-slate-200 bg-white p-0.5">
                <button
                  type="button"
                  onClick={() => setServantRangeMode('today')}
                  className={`min-h-[30px] px-2.5 rounded-lg text-[11px] font-bold transition-colors whitespace-nowrap cursor-pointer ${
                    servantRangeMode === 'today'
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  اليوم {formatShortEnglishDate(todayIso)} ({servantTodayCount})
                </button>
                <button
                  type="button"
                  onClick={() => setServantRangeMode('week')}
                  className={`min-h-[30px] px-2.5 rounded-lg text-[11px] font-bold transition-colors whitespace-nowrap cursor-pointer ${
                    servantRangeMode === 'week'
                      ? 'bg-blue-900 text-white'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  آخر 7 أيام ({servantWeekCount})
                </button>
              </div>
            </div>
          )}

          {/* Compact Weekly Progress Summary */}
          <div className="rounded-xl bg-emerald-50/70 border border-emerald-200/90 px-3.5 py-2.5 flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-extrabold text-emerald-950">
                تم افتقاد وتحديث {activity.items.length} من أصل {activity.totalActive} شاب
              </p>
              <p className="text-[11px] text-emerald-800/85 mt-0.5">
                {activity.items.length > 0
                  ? isAdminMode
                    ? `يشمل كل المتابعات وتحديثات البيانات للخادم «${effectiveServant}» في الفترة المحددة`
                    : servantRangeMode === 'today'
                    ? `يشمل كل صفوف المتابعة وتحديث البيانات المسجلة اليوم (${formatShortEnglishDate(todayIso)})`
                    : 'يشمل كل صفوف المتابعة وتحديث البيانات خلال آخر 7 أيام'
                  : isAdminMode
                  ? 'لا توجد متابعات مسجلة لهذا الخادم في الفترة المختارة — جرّب اختيار أسبوع آخر'
                  : servantRangeMode === 'today'
                  ? 'لا توجد متابعات مسجلة بتاريخ اليوم بعد — يمكنك التبديل إلى «آخر 7 أيام»'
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
              rows={isAdminMode ? 7 : 9}
              value={messageText}
              onChange={(e) => setMessageText(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs sm:text-sm leading-relaxed text-slate-800 focus:bg-white focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/15"
            />
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-4 sm:px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center gap-2 pb-safe">
          {isAdminMode ? (
            <>
              <a
                href={directServantWaUrl}
                target={directServantWaUrl.startsWith('http') ? '_blank' : undefined}
                rel={directServantWaUrl.startsWith('http') ? 'noopener noreferrer' : undefined}
                onClick={() => {
                  onToast(
                    targetServantPhone
                      ? `جاري فتح واتساب لإرسال الملخص إلى «${effectiveServant}».`
                      : 'جاري فتح واتساب لاختيار المحادثة ومشاركة الملخص.'
                  );
                }}
                className="flex-1 min-w-[180px] min-h-[44px] rounded-xl bg-emerald-600 text-white text-xs sm:text-sm font-bold hover:bg-emerald-700 transition-colors flex items-center justify-center gap-2 px-3"
              >
                <MessageCircle className="w-4 h-4 shrink-0" />
                <span className="truncate">
                  {targetServantPhone
                    ? `إرسال واتساب إلى ${effectiveServant}`
                    : 'إرسال على واتساب'}
                </span>
              </a>

              {targetServantPhone && (
                <a
                  href={groupShareWaUrl}
                  target={groupShareWaUrl.startsWith('http') ? '_blank' : undefined}
                  rel={groupShareWaUrl.startsWith('http') ? 'noopener noreferrer' : undefined}
                  onClick={() => {
                    onToast('جاري فتح واتساب لاختيار جروب الخدام ومشاركة الملخص.');
                  }}
                  title="مشاركة على جروب الخدام"
                  className="min-h-[44px] px-3 rounded-xl border border-emerald-300 bg-emerald-50 text-emerald-900 text-xs font-bold hover:bg-emerald-100 transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <Users className="w-4 h-4 shrink-0" />
                  <span>للجروب</span>
                </a>
              )}
            </>
          ) : (
            <a
              href={groupShareWaUrl}
              target={groupShareWaUrl.startsWith('http') ? '_blank' : undefined}
              rel={groupShareWaUrl.startsWith('http') ? 'noopener noreferrer' : undefined}
              onClick={() => {
                onToast('جاري فتح واتساب لاختيار جروب الخدام ومشاركة الملخص.');
              }}
              className="flex-1 min-h-[46px] rounded-xl bg-emerald-600 text-white text-xs sm:text-sm font-bold hover:bg-emerald-700 transition-colors flex items-center justify-center gap-2 px-3"
            >
              <MessageCircle className="w-4 h-4 shrink-0" />
              <span>مشاركة على واتساب (جروب الخدام)</span>
            </a>
          )}

          <button
            type="button"
            onClick={() => void handleCopy()}
            className="min-h-[44px] px-3.5 rounded-xl border border-slate-300 bg-white text-slate-800 text-xs sm:text-sm font-bold hover:bg-slate-100 transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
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

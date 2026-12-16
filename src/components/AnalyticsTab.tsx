import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  BarChart3,
  Cake,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  FileText,
  Flag,
  Heart,
  History,
  Home,
  MapPin,
  MessageCircle,
  PhoneOff,
  RotateCcw,
  Scale,
  Send,
  Users,
} from 'lucide-react';
import type { FilterKey, YouthRecord } from '../types/visitation';
import { EMIRATE_CHIPS } from '../types/visitation';
import {
  buildPersonalWhatsAppUrl,
  buildServantReminderWhatsAppMessage,
  buildWeeklySummaryWhatsAppMessage,
  getBirthdayInfo,
  getLastContactTimestamp,
  isArchivedRecord,
  isContactedWithinDays,
  isFollowUpDue,
  isMissingInfo,
  isNeglectedYouth,
} from '../utils/helpers';
import { buildWeekFilterOptions, filterRecordsByWeekKey } from '../utils/weekBatches';
import { WeekFilterBar } from './WeekFilterBar';
import {
  ServantReminderQueueModal,
  type ReminderQueueItem,
} from './ServantReminderQueueModal';

interface AnalyticsTabProps {
  records: YouthRecord[];
  allServants: string[];
  servantPhones?: Record<string, string>;
  activeWeekLabel?: string;
  headerAction?: React.ReactNode;
  onJumpToFilter?: (filter: FilterKey) => void;
  onJumpToServants?: () => void;
}

interface AccordionCardProps {
  title: string;
  subtitle?: string;
  badge?: React.ReactNode;
  icon: React.ReactNode;
  isOpen: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}

const AccordionCard: React.FC<AccordionCardProps> = ({
  title,
  subtitle,
  badge,
  icon,
  isOpen,
  onToggle,
  children,
}) => (
  <section
    className={`bg-white rounded-2xl border transition-all overflow-hidden ${
      isOpen ? 'border-blue-900/25 shadow-xs' : 'border-slate-200/90 hover:border-blue-900/30'
    }`}
  >
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={isOpen}
      className="w-full min-h-[56px] px-3 sm:px-4 py-3 flex items-center justify-between gap-2 text-right cursor-pointer hover:bg-slate-50/70 transition-colors"
    >
      <div className="flex items-center gap-2.5 min-w-0 flex-1">
        <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-blue-900/8 text-blue-900 flex items-center justify-center shrink-0">
          {icon}
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="text-[13px] sm:text-sm font-bold text-slate-900 leading-snug">{title}</h3>
          {subtitle && (
            <p className="text-[11px] text-slate-500 leading-snug hidden sm:block mt-0.5">
              {subtitle}
            </p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        {badge}
        <ChevronDown
          className={`w-4 h-4 text-slate-400 transition-transform duration-200 shrink-0 ${
            isOpen ? 'rotate-180 text-blue-900' : ''
          }`}
        />
      </div>
    </button>

    {isOpen && <div className="border-t border-slate-100 p-4 sm:p-5">{children}</div>}
  </section>
);

export const AnalyticsTab: React.FC<AnalyticsTabProps> = ({
  records,
  allServants,
  servantPhones = {},
  activeWeekLabel = '',
  headerAction,
  onJumpToFilter,
  onJumpToServants,
}) => {
  const [selectedWeekKey, setSelectedWeekKey] = useState<string>('all');

  const weekFilterOptions = useMemo(
    () => buildWeekFilterOptions(records, activeWeekLabel),
    [records, activeWeekLabel]
  );

  // Reset to 'all' if the currently selected week option no longer exists after data changes
  useEffect(() => {
    if (!weekFilterOptions.some((opt) => opt.key === selectedWeekKey)) {
      setSelectedWeekKey('all');
    }
  }, [weekFilterOptions, selectedWeekKey]);

  const activeWeekOption = useMemo(
    () => weekFilterOptions.find((opt) => opt.key === selectedWeekKey) || weekFilterOptions[0],
    [weekFilterOptions, selectedWeekKey]
  );

  const scopedRecords = useMemo(
    () => filterRecordsByWeekKey(records, selectedWeekKey, records),
    [records, selectedWeekKey]
  );

  // Historical week mode: when viewing a past week (not 'all' and not the current latest batch),
  // count any recorded follow-up on those youth so past weeks show their real completion rate.
  const isHistoricalWeekScope = Boolean(
    selectedWeekKey !== 'all' && activeWeekOption && !activeWeekOption.isCurrentBatch
  );

  const generatedReport = useMemo(
    () =>
      buildWeeklySummaryWhatsAppMessage(scopedRecords, {
        scopeLabel: selectedWeekKey === 'all' ? undefined : activeWeekOption?.label,
        isHistoricalWeek: isHistoricalWeekScope,
      }),
    [scopedRecords, selectedWeekKey, activeWeekOption, isHistoricalWeekScope]
  );
  const [reportText, setReportText] = useState(generatedReport);
  const [copiedReport, setCopiedReport] = useState(false);

  // Sequential private WhatsApp reminder queue selection state
  const [selectedReminderServants, setSelectedReminderServants] = useState<string[]>([]);
  const [reminderQueueOpen, setReminderQueueOpen] = useState(false);
  const [reminderQueueItems, setReminderQueueItems] = useState<ReminderQueueItem[]>([]);

  // All collapsible sections closed by default for ultra-clean overview
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({});

  // Clear selection whenever switching week scope
  useEffect(() => {
    setSelectedReminderServants([]);
  }, [selectedWeekKey]);

  const toggleSection = (key: string) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  useEffect(() => {
    setReportText(generatedReport);
  }, [generatedReport]);

  const stats = useMemo(() => {
    const activeRecords = scopedRecords.filter((r) => !isArchivedRecord(r));
    const archivedCount = scopedRecords.length - activeRecords.length;
    const total = activeRecords.length;

    const isYouthVisitedInScope = (r: YouthRecord) =>
      isHistoricalWeekScope
        ? (r.call_history || []).length > 0
        : isContactedWithinDays(r, 7);

    const completedCount = activeRecords.filter((r) => !isMissingInfo(r)).length;
    const completionPct = total > 0 ? Math.round((completedCount / total) * 100) : 0;

    const contactedCount = activeRecords.filter(isYouthVisitedInScope).length;
    const weeklyVisitationPct = total > 0 ? Math.round((contactedCount / total) * 100) : 0;
    const neglected14dCount = activeRecords.filter((r) => isNeglectedYouth(r, 14)).length;

    const insideUae = activeRecords.filter((r) => r.in_or_out_uae === 'داخل الإمارات').length;
    const outsideUae = activeRecords.filter((r) => r.in_or_out_uae === 'خارج الإمارات').length;
    const visitsNeeded = activeRecords.filter((r) => r.visit_required === 'نعم').length;
    const dueFollowUps = activeRecords.filter(isFollowUpDue).length;
    const prayerCount = activeRecords.filter((r) => Boolean(r.prayer_request?.trim())).length;
    const birthdayWeekCount = activeRecords.filter((r) =>
      Boolean(getBirthdayInfo(r.birth_date)?.isThisWeek)
    ).length;
    const urgentOrAttentionCount = activeRecords.filter(
      (r) => r.priority === 'urgent' || r.priority === 'attention'
    ).length;
    const pendingArchiveCount = activeRecords.filter(
      (r) => r.archive_status === 'pending_archive'
    ).length;

    // Absence reasons breakdown
    const reasonMap = new Map<string, number>();
    activeRecords.forEach((r) => {
      const key = r.absence_reason?.trim() || 'غير محدد';
      reasonMap.set(key, (reasonMap.get(key) || 0) + 1);
    });
    const reasons = Array.from(reasonMap.entries())
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count);

    // Emirate breakdown
    const emirateMap = new Map<string, number>();
    activeRecords.forEach((r) => {
      const area = r.emirate_area?.trim() || '';
      const matched = EMIRATE_CHIPS.find((e) => area.includes(e));
      const label = matched || (area ? 'أخرى / خارج الدولة' : 'غير محدد');
      emirateMap.set(label, (emirateMap.get(label) || 0) + 1);
    });
    const emirates = Array.from(emirateMap.entries())
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count);

    // Per-servant engagement & unvisited youth tracking
    const servantMap = new Map<
      string,
      {
        name: string;
        total: number;
        contacted7d: number;
        unvisitedYouth: YouthRecord[];
        lastActivityMs: number | null;
        lastVisitationDate: string | null;
      }
    >();

    // Seed all registered servants so none are missed
    allServants.forEach((sName) => {
      const clean = sName.trim();
      if (clean && !servantMap.has(clean)) {
        servantMap.set(clean, {
          name: clean,
          total: 0,
          contacted7d: 0,
          unvisitedYouth: [],
          lastActivityMs: null,
          lastVisitationDate: null,
        });
      }
    });

    activeRecords.forEach((r) => {
      const name = r.servant_name?.trim() || 'غير معين';
      const cur = servantMap.get(name) || {
        name,
        total: 0,
        contacted7d: 0,
        unvisitedYouth: [],
        lastActivityMs: null,
        lastVisitationDate: null,
      };
      cur.total += 1;

      if (isYouthVisitedInScope(r)) {
        cur.contacted7d += 1;
      } else {
        cur.unvisitedYouth.push(r);
      }

      (r.call_history || []).forEach((entry) => {
        const rawDate = entry.eventDate?.trim() || (entry.date ? entry.date.slice(0, 10) : '');
        const ts = rawDate ? new Date(rawDate).getTime() : NaN;
        if (!Number.isNaN(ts) && (cur.lastActivityMs === null || ts > cur.lastActivityMs)) {
          cur.lastActivityMs = ts;
          cur.lastVisitationDate = rawDate;
        }
      });

      const lastTs = getLastContactTimestamp(r);
      if (lastTs !== null && (cur.lastActivityMs === null || lastTs > cur.lastActivityMs)) {
        cur.lastActivityMs = lastTs;
        cur.lastVisitationDate = new Date(lastTs).toISOString().slice(0, 10);
      }

      servantMap.set(name, cur);
    });

    // Sort servants by latest visitation date FIRST (descending), then by rate & name
    const servants = Array.from(servantMap.values())
      .filter((s) => s.total > 0)
      .map((s) => ({
        ...s,
        weeklyRatePct: s.total > 0 ? Math.round((s.contacted7d / s.total) * 100) : 0,
      }))
      .sort((a, b) => {
        const aTime = a.lastActivityMs ?? -1;
        const bTime = b.lastActivityMs ?? -1;
        if (bTime !== aTime) return bTime - aTime;
        return b.weeklyRatePct - a.weeklyRatePct || a.name.localeCompare(b.name, 'ar');
      });

    const activeServantsCount = servants.filter((s) => s.contacted7d > 0).length;
    const completedServantsCount = servants.filter((s) => s.unvisitedYouth.length === 0).length;
    const activeServantsPct =
      servants.length > 0 ? Math.round((activeServantsCount / servants.length) * 100) : 0;

    // Workload balance & readiness indicators
    const avgYouthPerServant =
      servants.length > 0 ? Math.round((total / servants.length) * 10) / 10 : 0;
    const byLoadDesc = [...servants].sort((a, b) => b.total - a.total);
    const highestLoadServants = byLoadDesc.slice(0, 3);
    const lowestLoadServants = [...servants].sort((a, b) => a.total - b.total).slice(0, 3);
    const scopedServantNames =
      selectedWeekKey === 'all' ? allServants : servants.map((s) => s.name);
    const missingPhoneServants = scopedServantNames.filter((name) => !servantPhones[name]);

    const pastoralAlertsTotal =
      visitsNeeded + urgentOrAttentionCount + dueFollowUps + birthdayWeekCount + pendingArchiveCount;

    return {
      total,
      archivedCount,
      completedCount,
      completionPct,
      contacted7dCount: contactedCount,
      weeklyVisitationPct,
      neglected14dCount,
      insideUae,
      outsideUae,
      visitsNeeded,
      dueFollowUps,
      prayerCount,
      birthdayWeekCount,
      urgentOrAttentionCount,
      pendingArchiveCount,
      pastoralAlertsTotal,
      reasons,
      emirates,
      servants,
      activeServantsCount,
      completedServantsCount,
      activeServantsPct,
      avgYouthPerServant,
      highestLoadServants,
      lowestLoadServants,
      missingPhoneServants,
    };
  }, [scopedRecords, allServants, servantPhones, isHistoricalWeekScope, selectedWeekKey]);

  const maxReason = Math.max(1, ...stats.reasons.map((r) => r.count));
  const maxEmirate = Math.max(1, ...stats.emirates.map((e) => e.count));
  const reportWaUrl = buildPersonalWhatsAppUrl(null, reportText);

  const handleCopyReport = async () => {
    try {
      await navigator.clipboard.writeText(reportText);
      setCopiedReport(true);
      setTimeout(() => setCopiedReport(false), 2200);
    } catch {
      // Clipboard fallback ignored
    }
  };

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 leading-snug">
            لوحة تحليلات ومتابعة الخدمة
          </h2>
          {headerAction && <div className="shrink-0">{headerAction}</div>}
        </div>
        <p className="text-xs sm:text-sm text-slate-500">
          {selectedWeekKey === 'all'
            ? 'ملخص سريع للأداء الأسبوعي — اضغط على أي قسم لفتحه وعرض التفاصيل'
            : `عرض كل المؤشرات لـ «${activeWeekOption?.label || ''}» فقط — اضغط على أي قسم لفتحه`}
          {stats.archivedCount > 0 ? ` (مستبعد ${stats.archivedCount} حالة مؤرشفة)` : ''}
        </p>
      </div>

      {/* Weekly / Batch Scope Filter Bar */}
      {records.length > 0 && (
        <WeekFilterBar
          options={weekFilterOptions}
          selectedKey={selectedWeekKey}
          onSelect={setSelectedWeekKey}
          title="تصفية التحليلات حسب الأسبوع"
        />
      )}

      {/* Top 4 High-Impact KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
        <div className="bg-white rounded-2xl border border-emerald-200/90 p-3.5 sm:p-4">
          <p className="text-xs font-semibold text-slate-500">نسبة افتقاد الشباب</p>
          <p className="font-code text-2xl font-extrabold text-emerald-700 tabular-nums mt-1">
            {stats.weeklyVisitationPct}%
          </p>
          <p className="text-[11px] text-slate-500 tabular-nums mt-0.5">
            {stats.contacted7dCount} من {stats.total} شاب (
            {isHistoricalWeekScope ? 'تم التواصل' : 'آخر 7 أيام'})
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-blue-900/20 p-3.5 sm:p-4">
          <p className="text-xs font-semibold text-slate-500">الخدام الذين افتقدوا</p>
          <p className="font-code text-2xl font-extrabold text-blue-900 tabular-nums mt-1">
            {stats.activeServantsPct}%
          </p>
          <p className="text-[11px] text-slate-500 tabular-nums mt-0.5">
            {stats.activeServantsCount} من {stats.servants.length} خادم
            {stats.completedServantsCount > 0 ? ` · مكتمل ${stats.completedServantsCount}` : ''}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/90 p-3.5 sm:p-4">
          <p className="text-xs font-semibold text-slate-500">اكتمال بيانات الشباب</p>
          <p className="font-code text-2xl font-extrabold text-slate-900 tabular-nums mt-1">
            {stats.completionPct}%
          </p>
          <p className="text-[11px] text-slate-500 tabular-nums mt-0.5">
            {stats.completedCount} من {stats.total} شاب مكتمل
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-amber-200/90 p-3.5 sm:p-4">
          <p className="text-xs font-semibold text-slate-500">بدون تواصل (+14 يوم)</p>
          <p className="font-code text-2xl font-extrabold text-amber-700 tabular-nums mt-1">
            {stats.neglected14dCount}
          </p>
          <p className="text-[11px] text-slate-500 tabular-nums mt-0.5">
            شاب يحتاج متابعة قريبة
          </p>
        </div>
      </div>

      {/* Collapsible Accordion Sections (All closed by default) */}
      <div className="space-y-2.5">
        {/* 1. Smart Compact Servants Engagement Board (Sorted by latest visitation date, 1 line per servant, no horizontal scroll) */}
        <AccordionCard
          title={
            isHistoricalWeekScope
              ? `تفاعل الخدام والتذكير (${activeWeekOption?.label || ''})`
              : 'تفاعل الخدام والتذكير (7 أيام)'
          }
          subtitle="مرتبة بتاريخ آخر افتقاد أولاً — التذكير يرسل الأسماء المتبقية فقط"
          icon={<Users className="w-4 h-4" />}
          isOpen={Boolean(openSections.servants)}
          onToggle={() => toggleSection('servants')}
          badge={
            <span className="font-code text-xs font-extrabold tabular-nums text-blue-900 bg-blue-50 border border-blue-200/80 px-2.5 py-0.5 rounded-lg whitespace-nowrap">
              {stats.activeServantsCount}/{stats.servants.length}
            </span>
          }
        >
          {stats.servants.length === 0 ? (
            <p className="text-xs text-slate-500 text-center py-4">لا يوجد خدام مسجلون حالياً.</p>
          ) : (
            (() => {
              const incompleteServants = stats.servants.filter((s) => s.unvisitedYouth.length > 0);
              const zeroProgressServants = incompleteServants.filter((s) => s.contacted7d === 0);
              const selectedSet = new Set(
                selectedReminderServants.filter((name) =>
                  incompleteServants.some((s) => s.name === name)
                )
              );

              const toggleServantSelected = (name: string) => {
                setSelectedReminderServants((prev) =>
                  prev.includes(name) ? prev.filter((n) => n !== name) : [...prev, name]
                );
              };

              const launchReminderQueue = (targetServants: typeof incompleteServants) => {
                if (targetServants.length === 0) return;
                setReminderQueueItems(
                  targetServants.map((s) => ({
                    name: s.name,
                    phone: servantPhones[s.name] || null,
                    total: s.total,
                    unvisitedYouth: s.unvisitedYouth,
                  }))
                );
                setReminderQueueOpen(true);
              };

              const selectedOrderedServants = incompleteServants.filter((s) =>
                selectedSet.has(s.name)
              );

              return (
                <div className="space-y-3">
                  {/* Bulk Sequential Reminder Selection Bar */}
                  {incompleteServants.length > 0 && (
                    <div className="rounded-xl border border-slate-200/90 bg-slate-50/80 p-2.5 sm:p-3 flex flex-col gap-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {zeroProgressServants.length > 0 && (
                            <button
                              type="button"
                              onClick={() =>
                                setSelectedReminderServants(
                                  zeroProgressServants.map((s) => s.name)
                                )
                              }
                              className="min-h-[30px] px-2.5 rounded-lg border border-rose-200 bg-rose-50/80 text-rose-800 hover:bg-rose-100/70 text-[11px] font-bold transition-colors cursor-pointer"
                            >
                              تحديد من لم يفتقد ({zeroProgressServants.length})
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() =>
                              setSelectedReminderServants(incompleteServants.map((s) => s.name))
                            }
                            className="min-h-[30px] px-2.5 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 text-[11px] font-bold transition-colors cursor-pointer"
                          >
                            تحديد كل المتبقين ({incompleteServants.length})
                          </button>

                          {selectedOrderedServants.length > 0 && (
                            <button
                              type="button"
                              onClick={() => setSelectedReminderServants([])}
                              className="min-h-[30px] px-2 rounded-lg text-slate-500 hover:text-slate-800 text-[11px] font-semibold cursor-pointer"
                            >
                              إلغاء التحديد
                            </button>
                          )}
                        </div>

                        <button
                          type="button"
                          disabled={selectedOrderedServants.length === 0}
                          onClick={() => launchReminderQueue(selectedOrderedServants)}
                          className="min-h-[34px] px-3 rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-400 text-xs font-extrabold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer disabled:cursor-not-allowed"
                        >
                          <Send className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            {selectedOrderedServants.length > 0
                              ? `بدء طابور التذكير (${selectedOrderedServants.length})`
                              : 'حدد خداماً لبدء طابور التذكير'}
                          </span>
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="divide-y divide-slate-100 -mx-1">
                    {stats.servants.map((s) => {
                      const isComplete = s.unvisitedYouth.length === 0;
                      const isChecked = !isComplete && selectedSet.has(s.name);
                      const reminderUrl = !isComplete
                        ? buildPersonalWhatsAppUrl(
                            servantPhones[s.name] || null,
                            buildServantReminderWhatsAppMessage(s.name, s.unvisitedYouth, s.total)
                          )
                        : '';

                      const pctStyle =
                        s.weeklyRatePct >= 70
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200/80'
                          : s.weeklyRatePct > 0
                          ? 'bg-amber-50 text-amber-800 border-amber-200/80'
                          : 'bg-rose-50 text-rose-700 border-rose-200/80';

                      return (
                        <div
                          key={s.name}
                          className={`py-2.5 px-1.5 flex items-center justify-between gap-2 rounded-xl transition-colors ${
                            isChecked ? 'bg-blue-50/60' : 'hover:bg-slate-50/80'
                          }`}
                        >
                          {/* Right: Optional Checkbox + Servant Name */}
                          <div className="min-w-0 flex-1 flex items-center gap-2">
                            {!isComplete ? (
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={() => toggleServantSelected(s.name)}
                                aria-label={`تحديد الخادم ${s.name} لطابور التذكير`}
                                className="w-4 h-4 rounded border-slate-300 accent-blue-900 shrink-0 cursor-pointer"
                              />
                            ) : (
                              <span className="w-4 h-4 shrink-0" aria-hidden="true" />
                            )}
                            <button
                              type="button"
                              disabled={isComplete}
                              onClick={() => !isComplete && toggleServantSelected(s.name)}
                              className={`text-xs sm:text-sm font-bold text-slate-900 truncate text-right ${
                                isComplete ? 'cursor-default' : 'cursor-pointer hover:text-blue-900'
                              }`}
                            >
                              {s.name}
                            </button>
                          </div>

                          {/* Left: Last Visitation Date + Rate % + Smart Reminder Button (no horizontal scroll) */}
                          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                            {s.lastVisitationDate ? (
                              <span
                                className="inline-flex items-center gap-1 bg-blue-50/80 text-blue-900 border border-blue-200/70 px-1.5 sm:px-2 py-0.5 rounded-lg whitespace-nowrap"
                                title="تاريخ آخر افتقاد"
                              >
                                <History className="w-3 h-3 text-blue-800 shrink-0 hidden sm:inline" />
                                <span
                                  dir="ltr"
                                  className="font-code text-[10px] sm:text-[11px] font-extrabold tabular-nums"
                                >
                                  {s.lastVisitationDate}
                                </span>
                              </span>
                            ) : (
                              <span className="text-[10px] sm:text-[11px] font-semibold text-slate-400 bg-slate-100 px-1.5 sm:px-2 py-0.5 rounded-lg whitespace-nowrap">
                                لم يفتقد
                              </span>
                            )}

                            <span
                              className={`font-code text-[11px] font-extrabold tabular-nums px-1.5 sm:px-2 py-0.5 rounded-lg border whitespace-nowrap ${pctStyle}`}
                              title={`تم افتقاد ${s.contacted7d} من ${s.total}`}
                            >
                              {s.weeklyRatePct}%
                            </span>

                            {isComplete ? (
                              <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-50 text-emerald-700 text-[11px] font-bold whitespace-nowrap">
                                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                <span>مكتمل</span>
                              </span>
                            ) : (
                              <a
                                href={reminderUrl}
                                target={reminderUrl.startsWith('http') ? '_blank' : undefined}
                                rel={reminderUrl.startsWith('http') ? 'noopener noreferrer' : undefined}
                                title={`تذكير بـ ${s.unvisitedYouth.length} شاب لم يُفتقدوا بعد`}
                                className="inline-flex items-center gap-1 px-2 sm:px-2.5 py-1 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 text-[11px] font-bold whitespace-nowrap transition-colors"
                              >
                                <MessageCircle className="w-3 h-3 shrink-0" />
                                <span>تذكير ({s.unvisitedYouth.length})</span>
                              </a>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })()
          )}
        </AccordionCard>

        {/* 2. Smart Pastoral Attention Indicators (Actionable Management Radar) */}
        <AccordionCard
          title="مؤشرات رعوية تحتاج انتباهك"
          subtitle="الزيارات المطلوبة، الحالات العاجلة، أعياد الميلاد، وطلبات الصلاة"
          icon={<Activity className="w-4 h-4" />}
          isOpen={Boolean(openSections.pastoral)}
          onToggle={() => toggleSection('pastoral')}
          badge={
            <span className="font-code text-xs font-extrabold tabular-nums text-rose-700 bg-rose-50 border border-rose-200/80 px-2.5 py-0.5 rounded-lg whitespace-nowrap">
              {stats.pastoralAlertsTotal}
            </span>
          }
        >
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {[
              {
                label: 'زيارات مطلوبة',
                value: stats.visitsNeeded,
                tone: 'text-rose-700 bg-rose-50 border-rose-200/80',
                icon: <Home className="w-3.5 h-3.5 text-rose-700 shrink-0" />,
                filter: 'visit_required' as FilterKey,
              },
              {
                label: 'متابعات اليوم',
                value: stats.dueFollowUps,
                tone: 'text-amber-800 bg-amber-50 border-amber-200/80',
                icon: <Calendar className="w-3.5 h-3.5 text-amber-700 shrink-0" />,
                filter: 'due_followup' as FilterKey,
              },
              {
                label: 'أعياد ميلاد',
                value: stats.birthdayWeekCount,
                tone: 'text-emerald-700 bg-emerald-50 border-emerald-200/80',
                icon: <Cake className="w-3.5 h-3.5 text-emerald-700 shrink-0" />,
                filter: 'birthday_week' as FilterKey,
              },
              {
                label: 'طلبات صلاة',
                value: stats.prayerCount,
                tone: 'text-violet-700 bg-violet-50 border-violet-200/80',
                icon: <Heart className="w-3.5 h-3.5 text-violet-700 shrink-0" />,
                filter: 'has_prayer' as FilterKey,
              },
              {
                label: 'حالات عاجلة',
                value: stats.urgentOrAttentionCount,
                tone: 'text-rose-700 bg-rose-50/70 border-rose-200/70',
                icon: <Flag className="w-3.5 h-3.5 text-rose-700 shrink-0" />,
                filter: 'all' as FilterKey,
              },
              {
                label: 'طلبات أرشفة',
                value: stats.pendingArchiveCount,
                tone: 'text-slate-800 bg-slate-100 border-slate-200',
                icon: <CheckCircle2 className="w-3.5 h-3.5 text-slate-600 shrink-0" />,
                filter: 'all' as FilterKey,
              },
            ].map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => onJumpToFilter?.(item.filter)}
                className="flex items-center justify-between gap-1.5 rounded-xl border border-slate-200/90 bg-slate-50/50 hover:bg-white hover:border-blue-900/30 px-2.5 py-2.5 text-right transition-all cursor-pointer"
              >
                <span className="flex items-center gap-1.5 min-w-0">
                  {item.icon}
                  <span className="text-[11px] sm:text-xs font-bold text-slate-700 leading-tight">
                    {item.label}
                  </span>
                </span>
                <span
                  className={`font-code text-xs sm:text-sm font-extrabold tabular-nums min-w-[24px] text-center px-1.5 py-0.5 rounded-lg border shrink-0 ${item.tone}`}
                >
                  {item.value}
                </span>
              </button>
            ))}
          </div>
        </AccordionCard>

        {/* 3. Workload Balance & Servant Readiness Indicator */}
        <AccordionCard
          title="توازن أعباء الخدام وجاهزية التواصل"
          subtitle="متوسط الشباب لكل خادم والخدام الذين لم يسجلوا أرقام تليفوناتهم"
          icon={<Scale className="w-4 h-4" />}
          isOpen={Boolean(openSections.workload)}
          onToggle={() => toggleSection('workload')}
          badge={
            <span className="font-code text-xs font-extrabold tabular-nums text-indigo-700 bg-indigo-50 border border-indigo-200/80 px-2.5 py-0.5 rounded-lg whitespace-nowrap">
              متوسط {stats.avgYouthPerServant}
            </span>
          }
        >
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-3.5 space-y-2">
                <p className="text-xs font-extrabold text-slate-800">أعلى عدد شباب مسندين</p>
                {stats.highestLoadServants.map((s) => (
                  <div
                    key={`high-${s.name}`}
                    className="flex items-center justify-between text-xs"
                  >
                    <span className="font-semibold text-slate-700 truncate">{s.name}</span>
                    <span className="font-code font-extrabold text-blue-900 tabular-nums">
                      {s.total} شاب
                    </span>
                  </div>
                ))}
              </div>

              <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-3.5 space-y-2">
                <p className="text-xs font-extrabold text-slate-800">أقل عدد شباب مسندين</p>
                {stats.lowestLoadServants.map((s) => (
                  <div
                    key={`low-${s.name}`}
                    className="flex items-center justify-between text-xs"
                  >
                    <span className="font-semibold text-slate-700 truncate">{s.name}</span>
                    <span className="font-code font-extrabold text-emerald-700 tabular-nums">
                      {s.total} شاب
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {stats.missingPhoneServants.length > 0 && (
              <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex items-start gap-2 min-w-0">
                  <PhoneOff className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-amber-950">
                      خدام بدون رقم تليفون مسجل ({stats.missingPhoneServants.length})
                    </p>
                    <p className="text-[11px] text-amber-900/80 mt-0.5 truncate">
                      {stats.missingPhoneServants.slice(0, 6).join(' · ')}
                      {stats.missingPhoneServants.length > 6
                        ? ` (+${stats.missingPhoneServants.length - 6} آخرين)`
                        : ''}
                    </p>
                  </div>
                </div>
                {onJumpToServants && (
                  <button
                    type="button"
                    onClick={onJumpToServants}
                    className="min-h-[34px] px-3 rounded-lg bg-amber-600 text-white text-xs font-bold hover:bg-amber-700 whitespace-nowrap shrink-0 self-start sm:self-auto cursor-pointer"
                  >
                    استكمال الأرقام
                  </button>
                )}
              </div>
            )}
          </div>
        </AccordionCard>

        {/* 4. Weekly Summary Report for WhatsApp (Closed by default) */}
        <AccordionCard
          title="التقرير الأسبوعي الجاهز (واتساب)"
          subtitle="ملخص تلقائي لنسبة الافتقاد والزيارات وطلبات الصلاة لإرساله لأبونا أو الجروب"
          icon={<FileText className="w-4 h-4" />}
          isOpen={Boolean(openSections.report)}
          onToggle={() => toggleSection('report')}
          badge={
            <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200/80 px-2 py-0.5 rounded-lg whitespace-nowrap">
              جاهز
            </span>
          }
        >
          <div className="space-y-3">
            {reportText !== generatedReport && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setReportText(generatedReport)}
                  className="text-xs font-semibold text-slate-500 hover:text-blue-900 flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>إعادة توليد التقرير</span>
                </button>
              </div>
            )}

            <textarea
              rows={9}
              value={reportText}
              onChange={(e) => setReportText(e.target.value)}
              aria-label="نص التقرير الأسبوعي"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs sm:text-sm leading-relaxed text-slate-800 focus:bg-white focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/15"
            />

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
              <a
                href={reportWaUrl}
                target={reportWaUrl.startsWith('http') ? '_blank' : undefined}
                rel={reportWaUrl.startsWith('http') ? 'noopener noreferrer' : undefined}
                className="flex-1 min-h-[44px] px-4 rounded-xl bg-emerald-600 text-white text-sm font-bold hover:bg-emerald-700 transition-colors flex items-center justify-center gap-2"
              >
                <MessageCircle className="w-4 h-4 shrink-0" />
                <span>إرسال التقرير عبر الواتساب الشخصي</span>
              </a>

              <button
                type="button"
                onClick={() => void handleCopyReport()}
                className="min-h-[44px] px-4 rounded-xl border border-slate-300 bg-white text-slate-800 text-sm font-bold hover:bg-slate-50 transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                {copiedReport ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-600" />
                    <span className="text-emerald-700">تم نسخ التقرير</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    <span>نسخ التقرير</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </AccordionCard>

        {/* 5. Absence Reasons Breakdown (Closed by default) */}
        <AccordionCard
          title="توزيع أسباب الغياب"
          subtitle="معرفة أكثر الأسباب شيوعاً لتوجيه الخدمة والافتقاد بشكل أدق"
          icon={<BarChart3 className="w-4 h-4" />}
          isOpen={Boolean(openSections.reasons)}
          onToggle={() => toggleSection('reasons')}
          badge={
            <span className="font-code text-xs font-extrabold tabular-nums text-amber-700 bg-amber-50 border border-amber-200/80 px-2.5 py-0.5 rounded-lg whitespace-nowrap">
              {stats.reasons.length} تصنيف
            </span>
          }
        >
          <div className="space-y-3">
            {stats.reasons.map((item) => {
              const widthPct = Math.round((item.count / maxReason) * 100);
              return (
                <div key={item.label}>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-semibold text-slate-700">{item.label}</span>
                    <span className="font-code font-bold text-slate-900 tabular-nums">
                      {item.count}
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        item.label === 'غير محدد' ? 'bg-slate-400' : 'bg-amber-600'
                      }`}
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </AccordionCard>

        {/* 6. Emirate Distribution Breakdown (Closed by default) */}
        <AccordionCard
          title="التوزيع حسب الإمارة"
          subtitle={`داخل الإمارات: ${stats.insideUae} · خارج الإمارات: ${stats.outsideUae}`}
          icon={<MapPin className="w-4 h-4" />}
          isOpen={Boolean(openSections.emirates)}
          onToggle={() => toggleSection('emirates')}
          badge={
            <span className="font-code text-xs font-extrabold tabular-nums text-blue-900 bg-blue-50 border border-blue-200/80 px-2.5 py-0.5 rounded-lg whitespace-nowrap">
              {stats.insideUae} داخل
            </span>
          }
        >
          <div className="space-y-3">
            {stats.emirates.map((item) => {
              const widthPct = Math.round((item.count / maxEmirate) * 100);
              return (
                <div key={item.label}>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-semibold text-slate-700">{item.label}</span>
                    <span className="font-code font-bold text-slate-900 tabular-nums">
                      {item.count}
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        item.label === 'غير محدد' ? 'bg-slate-400' : 'bg-blue-900'
                      }`}
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </AccordionCard>
      </div>

      {/* Sequential Private WhatsApp Reminder Queue Modal */}
      <ServantReminderQueueModal
        open={reminderQueueOpen}
        items={reminderQueueItems}
        scopeLabel={selectedWeekKey === 'all' ? undefined : activeWeekOption?.label}
        onClose={() => setReminderQueueOpen(false)}
      />
    </div>
  );
};

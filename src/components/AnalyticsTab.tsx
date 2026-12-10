import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  FileText,
  MessageCircle,
  RotateCcw,
} from 'lucide-react';
import type { YouthRecord } from '../types/visitation';
import { EMIRATE_CHIPS } from '../types/visitation';
import {
  buildPersonalWhatsAppUrl,
  buildServantReminderWhatsAppMessage,
  buildWeeklySummaryWhatsAppMessage,
  formatArabicDateTime,
  getLastContactTimestamp,
  isArchivedRecord,
  isContactedWithinDays,
  isFollowUpDue,
  isMissingInfo,
  isNeglectedYouth,
} from '../utils/helpers';

interface AnalyticsTabProps {
  records: YouthRecord[];
  servantPhones?: Record<string, string>;
}

export const AnalyticsTab: React.FC<AnalyticsTabProps> = ({ records, servantPhones = {} }) => {
  const generatedReport = useMemo(() => buildWeeklySummaryWhatsAppMessage(records), [records]);
  const [reportText, setReportText] = useState(generatedReport);
  const [copiedReport, setCopiedReport] = useState(false);

  useEffect(() => {
    setReportText(generatedReport);
  }, [generatedReport]);

  const stats = useMemo(() => {
    const activeRecords = records.filter((r) => !isArchivedRecord(r));
    const archivedCount = records.length - activeRecords.length;
    const total = activeRecords.length;

    const completedCount = activeRecords.filter((r) => !isMissingInfo(r)).length;
    const completionPct = total > 0 ? Math.round((completedCount / total) * 100) : 0;

    const contacted7dCount = activeRecords.filter((r) => isContactedWithinDays(r, 7)).length;
    const weeklyVisitationPct = total > 0 ? Math.round((contacted7dCount / total) * 100) : 0;
    const neglected14dCount = activeRecords.filter((r) => isNeglectedYouth(r, 14)).length;

    const insideUae = activeRecords.filter((r) => r.in_or_out_uae === 'داخل الإمارات').length;
    const outsideUae = activeRecords.filter((r) => r.in_or_out_uae === 'خارج الإمارات').length;
    const visitsNeeded = activeRecords.filter((r) => r.visit_required === 'نعم').length;
    const dueFollowUps = activeRecords.filter(isFollowUpDue).length;
    const prayerCount = activeRecords.filter((r) => Boolean(r.prayer_request?.trim())).length;

    const sevenDaysAgoMs = Date.now() - 7 * 24 * 60 * 60 * 1000;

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

    // Per-servant weekly visitation & engagement metrics
    const servantMap = new Map<
      string,
      {
        name: string;
        total: number;
        completed: number;
        contacted7d: number;
        weeklyEntries: number;
        neglected14d: number;
        visits: number;
        lastActivityMs: number | null;
      }
    >();

    activeRecords.forEach((r) => {
      const name = r.servant_name?.trim() || 'غير معين';
      const cur = servantMap.get(name) || {
        name,
        total: 0,
        completed: 0,
        contacted7d: 0,
        weeklyEntries: 0,
        neglected14d: 0,
        visits: 0,
        lastActivityMs: null,
      };
      cur.total += 1;
      if (!isMissingInfo(r)) cur.completed += 1;
      if (isContactedWithinDays(r, 7)) cur.contacted7d += 1;
      if (isNeglectedYouth(r, 14)) cur.neglected14d += 1;
      if (r.visit_required === 'نعم') cur.visits += 1;

      (r.call_history || []).forEach((entry) => {
        const ts = new Date(entry.eventDate || entry.date).getTime();
        if (!Number.isNaN(ts)) {
          if (ts >= sevenDaysAgoMs) {
            cur.weeklyEntries += 1;
          }
          if (cur.lastActivityMs === null || ts > cur.lastActivityMs) {
            cur.lastActivityMs = ts;
          }
        }
      });

      const lastTs = getLastContactTimestamp(r);
      if (lastTs !== null && (cur.lastActivityMs === null || lastTs > cur.lastActivityMs)) {
        cur.lastActivityMs = lastTs;
      }

      servantMap.set(name, cur);
    });

    const servants = Array.from(servantMap.values())
      .map((s) => ({
        ...s,
        weeklyRatePct: s.total > 0 ? Math.round((s.contacted7d / s.total) * 100) : 0,
        completionPct: s.total > 0 ? Math.round((s.completed / s.total) * 100) : 0,
      }))
      .sort((a, b) => b.weeklyRatePct - a.weeklyRatePct || b.weeklyEntries - a.weeklyEntries || b.total - a.total);

    const inactiveServants = servants.filter((s) => s.total > 0 && s.weeklyEntries === 0);

    return {
      total,
      archivedCount,
      completedCount,
      completionPct,
      contacted7dCount,
      weeklyVisitationPct,
      neglected14dCount,
      insideUae,
      outsideUae,
      visitsNeeded,
      dueFollowUps,
      prayerCount,
      reasons,
      emirates,
      servants,
      inactiveServants,
    };
  }, [records]);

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
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">تحليلات وتفاعل الخدام الأسبوعي</h2>
        <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
          نسبة الافتقاد الأسبوعي، تفاعل كل خادم خلال آخر 7 أيام، والتقرير الأسبوعي الجاهز للمشاركة
          {stats.archivedCount > 0 ? ` (مع استبعاد ${stats.archivedCount} حالة مؤرشفة)` : ''}
        </p>
      </div>

      {/* Top KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white rounded-2xl border border-blue-900/20 p-4">
          <p className="text-xs text-slate-500">نسبة الافتقاد الأسبوعي</p>
          <p className="text-2xl font-extrabold text-emerald-700 tabular-nums mt-1">
            {stats.weeklyVisitationPct}%
          </p>
          <p className="text-[11px] text-slate-500 tabular-nums mt-0.5">
            تم التواصل مع {stats.contacted7dCount} من {stats.total} خلال 7 أيام
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/90 p-4">
          <p className="text-xs text-slate-500">نسبة اكتمال البيانات</p>
          <p className="text-2xl font-extrabold text-blue-950 tabular-nums mt-1">
            {stats.completionPct}%
          </p>
          <p className="text-[11px] text-slate-500 tabular-nums mt-0.5">
            {stats.completedCount} من أصل {stats.total} شاب · داخل: {stats.insideUae} / خارج: {stats.outsideUae}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/90 p-4">
          <p className="text-xs text-slate-500">لم يُسأل عنهم +14 يوم</p>
          <p className="text-2xl font-extrabold text-amber-700 tabular-nums mt-1">
            {stats.neglected14dCount}
          </p>
          <p className="text-[11px] text-slate-500 tabular-nums mt-0.5">
            مستحقة اليوم: {stats.dueFollowUps} · طلبات صلاة: {stats.prayerCount}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/90 p-4">
          <p className="text-xs text-slate-500">زيارات منزلية مطلوبة</p>
          <p className="text-2xl font-extrabold text-rose-700 tabular-nums mt-1">
            {stats.visitsNeeded}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">تحتاج تنسيق زيارة قريبة</p>
        </div>
      </div>

      {/* Alert for Inactive Servants in Last 7 Days */}
      {stats.inactiveServants.length > 0 && (
        <section className="rounded-2xl border border-amber-300 bg-amber-50/75 p-4 space-y-3">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-bold text-amber-950">
                خدام لم يسجلوا أي متابعة خلال آخر 7 أيام ({stats.inactiveServants.length})
              </h3>
              <p className="text-xs text-amber-900/80 mt-0.5">
                يمكنك إرسال تذكير محبة سريع لأي خادم مباشرة عبر الواتساب الشخصي
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {stats.inactiveServants.map((s) => {
              const reminderUrl = buildPersonalWhatsAppUrl(
                servantPhones[s.name] || null,
                buildServantReminderWhatsAppMessage(s.name, s.total, s.neglected14d)
              );
              return (
                <a
                  key={s.name}
                  href={reminderUrl}
                  target={reminderUrl.startsWith('http') ? '_blank' : undefined}
                  rel={reminderUrl.startsWith('http') ? 'noopener noreferrer' : undefined}
                  className="min-h-[38px] px-3 rounded-xl bg-white border border-amber-300 text-xs font-bold text-amber-950 hover:bg-amber-100/70 transition-colors inline-flex items-center gap-1.5"
                >
                  <MessageCircle className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                  <span>
                    تذكير {s.name} ({s.total} شاب)
                  </span>
                </a>
              );
            })}
          </div>
        </section>
      )}

      {/* Servant Weekly Engagement & Visitation Table */}
      <section className="bg-white rounded-2xl border border-slate-200/90 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              تفاعل الخدام ونسبة الافتقاد الأسبوعي (آخر 7 أيام)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              مرتبة حسب نسبة الافتقاد الأسبوعي لكل خادم مع تاريخ آخر متابعة مسجلة
            </p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs sm:text-sm">
            <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
              <tr>
                <th className="py-3 px-4 font-semibold">الخادم</th>
                <th className="py-3 px-4 font-semibold">الشباب</th>
                <th className="py-3 px-4 font-semibold">افتقاد آخر 7 أيام</th>
                <th className="py-3 px-4 font-semibold">متابعات الأسبوع</th>
                <th className="py-3 px-4 font-semibold">بدون تواصل +14 يوم</th>
                <th className="py-3 px-4 font-semibold">آخر نشاط</th>
                <th className="py-3 px-4 font-semibold">تذكير</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {stats.servants.map((s) => {
                const reminderUrl = buildPersonalWhatsAppUrl(
                  servantPhones[s.name] || null,
                  buildServantReminderWhatsAppMessage(s.name, s.total, s.neglected14d)
                );
                const rateBarColor =
                  s.weeklyRatePct >= 60
                    ? 'bg-emerald-600'
                    : s.weeklyRatePct >= 25
                    ? 'bg-amber-500'
                    : 'bg-rose-500';
                return (
                  <tr key={s.name} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-bold text-slate-900 whitespace-nowrap">{s.name}</td>
                    <td className="py-3 px-4 tabular-nums font-semibold text-slate-700">{s.total}</td>
                    <td className="py-3 px-4 tabular-nums">
                      <div className="flex items-center gap-2 min-w-[120px]">
                        <div className="w-20 h-2 rounded-full bg-slate-100 overflow-hidden shrink-0">
                          <div
                            className={`h-full rounded-full ${rateBarColor}`}
                            style={{ width: `${s.weeklyRatePct}%` }}
                          />
                        </div>
                        <span className="font-bold text-slate-800">{s.weeklyRatePct}%</span>
                        <span className="text-[11px] text-slate-400">
                          ({s.contacted7d}/{s.total})
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-4 tabular-nums font-semibold text-blue-900">
                      {s.weeklyEntries}
                    </td>
                    <td className="py-3 px-4 tabular-nums font-semibold text-amber-700">
                      {s.neglected14d}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-500 whitespace-nowrap">
                      {s.lastActivityMs
                        ? formatArabicDateTime(new Date(s.lastActivityMs).toISOString())
                        : 'لا يوجد نشاط'}
                    </td>
                    <td className="py-3 px-4">
                      <a
                        href={reminderUrl}
                        target={reminderUrl.startsWith('http') ? '_blank' : undefined}
                        rel={reminderUrl.startsWith('http') ? 'noopener noreferrer' : undefined}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 text-emerald-800 hover:bg-emerald-100 text-xs font-bold whitespace-nowrap"
                      >
                        <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                        <span>تذكير</span>
                      </a>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Weekly Summary Report for WhatsApp */}
      <section className="bg-white rounded-2xl border border-blue-900/20 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-900/10 text-blue-900 flex items-center justify-center shrink-0">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                التقرير الأسبوعي الجاهز للمشاركة (واتساب)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                ملخص تلقائي لنسبة الافتقاد الأسبوعي والزيارات وطلبات الصلاة لإرساله لأبونا أو جروب الخدام
              </p>
            </div>
          </div>

          {reportText !== generatedReport && (
            <button
              type="button"
              onClick={() => setReportText(generatedReport)}
              className="self-start sm:self-auto text-xs font-semibold text-slate-500 hover:text-blue-900 flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>إعادة توليد التقرير</span>
            </button>
          )}
        </div>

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
            className="flex-1 min-h-[46px] px-5 rounded-xl bg-emerald-600 text-white text-sm font-bold hover:bg-emerald-700 transition-colors flex items-center justify-center gap-2"
          >
            <MessageCircle className="w-4 h-4 shrink-0" />
            <span>إرسال التقرير عبر الواتساب الشخصي</span>
          </a>

          <button
            type="button"
            onClick={() => void handleCopyReport()}
            className="min-h-[46px] px-5 rounded-xl border border-slate-300 bg-white text-slate-800 text-sm font-bold hover:bg-slate-50 transition-colors flex items-center justify-center gap-2 cursor-pointer"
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
      </section>

      {/* Distribution Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="bg-white rounded-2xl border border-slate-200/90 p-5">
          <h3 className="text-base font-bold text-slate-900 mb-4">توزيع أسباب الغياب</h3>
          <div className="space-y-3">
            {stats.reasons.map((item) => {
              const widthPct = Math.round((item.count / maxReason) * 100);
              return (
                <div key={item.label}>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-semibold text-slate-700">{item.label}</span>
                    <span className="font-bold text-slate-900 tabular-nums">{item.count}</span>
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
        </section>

        <section className="bg-white rounded-2xl border border-slate-200/90 p-5">
          <h3 className="text-base font-bold text-slate-900 mb-4">التوزيع حسب الإمارة</h3>
          <div className="space-y-3">
            {stats.emirates.map((item) => {
              const widthPct = Math.round((item.count / maxEmirate) * 100);
              return (
                <div key={item.label}>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-semibold text-slate-700">{item.label}</span>
                    <span className="font-bold text-slate-900 tabular-nums">{item.count}</span>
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
        </section>
      </div>
    </div>
  );
};



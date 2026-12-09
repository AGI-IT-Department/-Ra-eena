import React, { useEffect, useMemo, useState } from 'react';
import { Check, Copy, FileText, MessageCircle, RotateCcw } from 'lucide-react';
import type { YouthRecord } from '../types/visitation';
import { EMIRATE_CHIPS } from '../types/visitation';
import {
  buildPersonalWhatsAppUrl,
  buildWeeklySummaryWhatsAppMessage,
  isFollowUpDue,
  isMissingInfo,
} from '../utils/helpers';

interface AnalyticsTabProps {
  records: YouthRecord[];
}

export const AnalyticsTab: React.FC<AnalyticsTabProps> = ({ records }) => {
  const generatedReport = useMemo(() => buildWeeklySummaryWhatsAppMessage(records), [records]);
  const [reportText, setReportText] = useState(generatedReport);
  const [copiedReport, setCopiedReport] = useState(false);

  useEffect(() => {
    setReportText(generatedReport);
  }, [generatedReport]);

  const stats = useMemo(() => {
    const total = records.length;
    const completedCount = records.filter((r) => !isMissingInfo(r)).length;
    const completionPct = total > 0 ? Math.round((completedCount / total) * 100) : 0;

    const insideUae = records.filter((r) => r.in_or_out_uae === 'داخل الإمارات').length;
    const outsideUae = records.filter((r) => r.in_or_out_uae === 'خارج الإمارات').length;
    const totalCalls = records.reduce((acc, r) => acc + (r.call_history?.length || 0), 0);
    const visitsNeeded = records.filter((r) => r.visit_required === 'نعم').length;
    const dueFollowUps = records.filter(isFollowUpDue).length;
    const prayerCount = records.filter((r) => Boolean(r.prayer_request?.trim())).length;

    // Absence reasons breakdown
    const reasonMap = new Map<string, number>();
    records.forEach((r) => {
      const key = r.absence_reason?.trim() || 'غير محدد';
      reasonMap.set(key, (reasonMap.get(key) || 0) + 1);
    });
    const reasons = Array.from(reasonMap.entries())
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count);

    // Emirate breakdown
    const emirateMap = new Map<string, number>();
    records.forEach((r) => {
      const area = r.emirate_area?.trim() || '';
      const matched = EMIRATE_CHIPS.find((e) => area.includes(e));
      const label = matched || (area ? 'أخرى / خارج الدولة' : 'غير محدد');
      emirateMap.set(label, (emirateMap.get(label) || 0) + 1);
    });
    const emirates = Array.from(emirateMap.entries())
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count);

    // Per-servant coverage
    const servantMap = new Map<
      string,
      { name: string; total: number; completed: number; visits: number; calls: number }
    >();
    records.forEach((r) => {
      const name = r.servant_name?.trim() || 'غير معين';
      const cur = servantMap.get(name) || { name, total: 0, completed: 0, visits: 0, calls: 0 };
      cur.total += 1;
      if (!isMissingInfo(r)) cur.completed += 1;
      if (r.visit_required === 'نعم') cur.visits += 1;
      cur.calls += r.call_history?.length || 0;
      servantMap.set(name, cur);
    });
    const servants = Array.from(servantMap.values()).sort((a, b) => b.total - a.total);

    return {
      total,
      completedCount,
      completionPct,
      insideUae,
      outsideUae,
      totalCalls,
      visitsNeeded,
      dueFollowUps,
      prayerCount,
      reasons,
      emirates,
      servants,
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
        <h2 className="text-xl font-bold text-slate-900">تحليلات ومتابعة الافتقاد</h2>
        <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
          نظرة شاملة على أسباب الغياب، التوزيع الجغرافي بالإمارات، والتقرير الأسبوعي الجاهز للمشاركة
        </p>
      </div>

      {/* Top KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white rounded-2xl border border-slate-200/90 p-4">
          <p className="text-xs text-slate-500">نسبة اكتمال البيانات</p>
          <p className="text-2xl font-extrabold text-blue-950 tabular-nums mt-1">
            {stats.completionPct}%
          </p>
          <p className="text-[11px] text-slate-500 tabular-nums mt-0.5">
            {stats.completedCount} من أصل {stats.total} شاب
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200/90 p-4">
          <p className="text-xs text-slate-500">داخل / خارج الإمارات</p>
          <p className="text-2xl font-extrabold text-slate-900 tabular-nums mt-1">
            {stats.insideUae} <span className="text-slate-300 font-normal">/</span> {stats.outsideUae}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">داخل الدولة مقابل خارجها</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200/90 p-4">
          <p className="text-xs text-slate-500">إجمالي المتابعات المسجلة</p>
          <p className="text-2xl font-extrabold text-amber-700 tabular-nums mt-1">
            {stats.totalCalls}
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
                ملخص تلقائي لمتابعات آخر 7 أيام والزيارات وطلبات الصلاة لإرساله لأبونا أو جروب الخدام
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

      {/* Servant Coverage Table */}
      <section className="bg-white rounded-2xl border border-slate-200/90 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h3 className="text-base font-bold text-slate-900">تقدم المتابعة حسب الخادم</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs sm:text-sm">
            <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
              <tr>
                <th className="py-3 px-4 font-semibold">الخادم</th>
                <th className="py-3 px-4 font-semibold">عدد الشباب</th>
                <th className="py-3 px-4 font-semibold">نسبة اكتمال البيانات</th>
                <th className="py-3 px-4 font-semibold">مطلوب زيارة</th>
                <th className="py-3 px-4 font-semibold">سجلات التواصل</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {stats.servants.map((s) => {
                const pct = s.total > 0 ? Math.round((s.completed / s.total) * 100) : 0;
                return (
                  <tr key={s.name} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-bold text-slate-900">{s.name}</td>
                    <td className="py-3 px-4 tabular-nums font-semibold text-slate-700">{s.total}</td>
                    <td className="py-3 px-4 tabular-nums">
                      <div className="flex items-center gap-2">
                        <div className="w-20 h-2 rounded-full bg-slate-100 overflow-hidden shrink-0">
                          <div
                            className="h-full rounded-full bg-blue-900"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="font-semibold text-slate-700">{pct}%</span>
                      </div>
                    </td>
                    <td className="py-3 px-4 tabular-nums font-semibold text-rose-700">{s.visits}</td>
                    <td className="py-3 px-4 tabular-nums text-slate-700">{s.calls}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};


import React from 'react';
import {
  AlertCircle,
  Calendar,
  ClipboardEdit,
  ContactRound,
  Heart,
  History,
  Home,
  MapPin,
  MessageCircle,
  Phone,
} from 'lucide-react';
import type { YouthRecord } from '../types/visitation';
import {
  buildAndroidAddContactIntentUrl,
  downloadYouthVCard,
  formatArabicDateTime,
  formatPhoneDisplay,
  isAndroidDevice,
  isFollowUpDue,
  isMissingInfo,
  normalizeUAEPhone,
} from '../utils/helpers';

interface YouthCardProps {
  record: YouthRecord;
  isAdmin: boolean;
  onOpenWhatsApp: (record: YouthRecord) => void;
  onOpenQuickUpdate: (record: YouthRecord) => void;
  onOpenFollowUpLog: (record: YouthRecord) => void;
  onContactSaved: (name: string) => void;
}

export const YouthCard: React.FC<YouthCardProps> = ({
  record,
  isAdmin,
  onOpenWhatsApp,
  onOpenQuickUpdate,
  onOpenFollowUpLog,
  onContactSaved,
}) => {
  const missing = isMissingInfo(record);
  const needsVisit = record.visit_required === 'نعم';
  const followUpDue = isFollowUpDue(record);
  const normalizedPhone = normalizeUAEPhone(record.phone);
  const telHref = normalizedPhone ? `tel:${normalizedPhone}` : undefined;
  const latestCall = record.call_history?.[0];

  const absenceTone =
    record.consecutive_absent >= 4
      ? 'text-rose-700'
      : record.consecutive_absent >= 2
      ? 'text-amber-700'
      : 'text-emerald-700';

  const isAndroid = isAndroidDevice();
  const androidContactHref = isAndroid ? buildAndroidAddContactIntentUrl(record) : undefined;

  const handleSaveVCard = () => {
    downloadYouthVCard(record);
    onContactSaved(record.youth_name);
  };

  return (
    <article className="bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 flex flex-col justify-between transition-colors hover:border-slate-300">
      <div>
        {/* Card Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-base sm:text-lg font-bold text-slate-900 leading-snug truncate">
              {record.youth_name}
            </h3>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 mt-1">
              <span className="font-code text-slate-700 font-semibold">#{record.youth_code}</span>
              {isAdmin && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-slate-700 font-medium">{record.servant_name}</span>
                </>
              )}
              {record.week_label && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{record.week_label}</span>
                </>
              )}
              {record.is_latest_batch && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-blue-900 font-semibold">أحدث استيراد</span>
                </>
              )}
            </div>
          </div>

          <div className="text-left shrink-0">
            <p className={`text-sm font-extrabold tabular-nums ${absenceTone}`}>
              {record.consecutive_absent > 0
                ? `انقطاع ${record.consecutive_absent} ${record.consecutive_absent === 1 ? 'أسبوع' : 'أسابيع'}`
                : 'منتظم'}
            </p>
            <p className="text-[11px] text-slate-500 tabular-nums mt-0.5">
              حضور {record.attended_count} / {record.total_weeks_2026 || '—'}
            </p>
          </div>
        </div>

        {/* Phone & Attendance Line */}
        <div className="flex flex-wrap items-center justify-between gap-2 mt-3 pt-3 border-t border-slate-100 text-xs">
          <span dir="ltr" className="font-code text-slate-800 font-medium">
            {formatPhoneDisplay(record.phone)}
          </span>
          <span className="text-slate-500 tabular-nums">
            آخر حضور: <strong className="text-slate-700 font-semibold">{record.last_attendance || 'غير مسجل'}</strong>
          </span>
        </div>

        {/* Contextual Action Alerts (Explicit Text + Icon) */}
        {(needsVisit || missing || record.next_followup_date) && (
          <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5 mt-2.5 text-xs font-semibold">
            {record.next_followup_date && (
              <span
                className={`inline-flex items-center gap-1 tabular-nums ${
                  followUpDue ? 'text-rose-700' : 'text-blue-900'
                }`}
              >
                <Calendar className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {followUpDue ? 'مستحق التواصل:' : 'متابعة قادمة:'} {record.next_followup_date}
                </span>
              </span>
            )}
            {needsVisit && (
              <span className="inline-flex items-center gap-1 text-rose-700">
                <Home className="w-3.5 h-3.5 shrink-0" />
                <span>
                  زيارة مطلوبة
                  {record.visit_date ? ` (${record.visit_date})` : ''}
                  {record.visit_companion ? ` · مع ${record.visit_companion}` : ''}
                </span>
              </span>
            )}
            {record.visit_map_url && (
              <a
                href={record.visit_map_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-blue-900 underline hover:text-blue-700"
              >
                <MapPin className="w-3.5 h-3.5 shrink-0" />
                <span>الموقع</span>
              </a>
            )}
            {missing && (
              <span className="inline-flex items-center gap-1 text-amber-700">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>بيانات ناقصة</span>
              </span>
            )}
          </div>
        )}

        {/* Qualitative Details Summary */}
        <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 mt-3.5 pt-3.5 border-t border-slate-100 text-xs">
          <div>
            <dt className="text-slate-400">التواجد والإمارة</dt>
            <dd className="text-slate-800 font-medium mt-0.5 truncate">
              {record.in_or_out_uae || record.emirate_area
                ? [record.in_or_out_uae, record.emirate_area].filter(Boolean).join(' — ')
                : 'غير محدد'}
            </dd>
          </div>
          <div>
            <dt className="text-slate-400">سبب الغياب</dt>
            <dd className="text-slate-800 font-medium mt-0.5 truncate">
              {record.absence_reason || 'غير محدد'}
            </dd>
          </div>
          <div>
            <dt className="text-slate-400">الإقامة / كنيسة أخرى</dt>
            <dd className="text-slate-700 mt-0.5 truncate">
              {[
                record.residency_status || '—',
                record.another_church && record.another_church !== 'لا'
                  ? `كنيسة: ${record.another_church}`
                  : null,
              ]
                .filter(Boolean)
                .join(' · ')}
            </dd>
          </div>
          <div>
            <dt className="text-slate-400">غياب 2026</dt>
            <dd className="text-slate-700 tabular-nums mt-0.5">
              {record.total_absent_2026} أسابيع من يناير
            </dd>
          </div>
        </dl>

        {record.prayer_request && (
          <div className="mt-2.5 flex items-start gap-1.5 text-xs text-amber-900 bg-amber-50/70 rounded-xl px-3 py-2">
            <Heart className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
            <span className="leading-relaxed">
              <strong>طلبة صلاة:</strong> {record.prayer_request}
            </span>
          </div>
        )}

        {record.notes && (
          <p className="mt-2.5 text-xs text-slate-600 leading-relaxed line-clamp-2 bg-slate-50 rounded-xl px-3 py-2">
            {record.notes}
          </p>
        )}

        <button
          type="button"
          onClick={() => onOpenFollowUpLog(record)}
          className="mt-3 w-full min-h-[38px] flex items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50/70 hover:bg-blue-900/5 hover:border-blue-900/20 px-3 py-2 text-right transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-1.5 text-[11px] text-slate-600 min-w-0">
            <History className="w-3.5 h-3.5 text-blue-900 shrink-0" />
            <span className="truncate">
              {latestCall
                ? `آخر متابعة: ${latestCall.eventDate || formatArabicDateTime(latestCall.date)} — ${latestCall.note}`
                : 'سجل المتابعة والحضور — اضغط لتسجيل أول متابعة'}
            </span>
          </span>
          <span className="text-[11px] font-bold text-blue-900 whitespace-nowrap shrink-0 tabular-nums">
            السجل ({record.call_history?.length || 0})
          </span>
        </button>
      </div>

      {/* One-Tap Mobile-First Action Bar (>= 44px touch targets) */}
      <div className="grid grid-cols-4 gap-2 mt-4 pt-3.5 border-t border-slate-100">
        <button
          type="button"
          onClick={() => onOpenWhatsApp(record)}
          disabled={!normalizedPhone}
          className="min-h-[44px] flex flex-col sm:flex-row items-center justify-center gap-1 rounded-xl bg-emerald-50 text-emerald-800 hover:bg-emerald-100 disabled:opacity-40 disabled:cursor-not-allowed text-[11px] sm:text-xs font-bold px-2 py-1.5 transition-colors cursor-pointer"
          title="مراسلة عبر الواتساب العادي"
        >
          <MessageCircle className="w-4 h-4 shrink-0" />
          <span className="whitespace-nowrap">واتساب</span>
        </button>

        {telHref ? (
          <a
            href={telHref}
            className="min-h-[44px] flex flex-col sm:flex-row items-center justify-center gap-1 rounded-xl bg-slate-100 text-slate-800 hover:bg-slate-200 text-[11px] sm:text-xs font-bold px-2 py-1.5 transition-colors"
            title="اتصال هاتفي مباشر"
          >
            <Phone className="w-4 h-4 shrink-0" />
            <span className="whitespace-nowrap">اتصال</span>
          </a>
        ) : (
          <span className="min-h-[44px] flex flex-col sm:flex-row items-center justify-center gap-1 rounded-xl bg-slate-100 text-slate-400 text-[11px] sm:text-xs font-bold px-2 py-1.5 opacity-50">
            <Phone className="w-4 h-4 shrink-0" />
            <span className="whitespace-nowrap">اتصال</span>
          </span>
        )}

        {androidContactHref ? (
          <a
            href={androidContactHref}
            onClick={() => onContactSaved(record.youth_name)}
            className="min-h-[44px] flex flex-col sm:flex-row items-center justify-center gap-1 rounded-xl bg-slate-100 text-slate-800 hover:bg-slate-200 text-[11px] sm:text-xs font-bold px-2 py-1.5 transition-colors"
            title="فتح شاشة حفظ جهة الاتصال مباشرة على أندرويد"
          >
            <ContactRound className="w-4 h-4 shrink-0" />
            <span className="whitespace-nowrap">حفظ رقم</span>
          </a>
        ) : (
          <button
            type="button"
            onClick={handleSaveVCard}
            className="min-h-[44px] flex flex-col sm:flex-row items-center justify-center gap-1 rounded-xl bg-slate-100 text-slate-800 hover:bg-slate-200 text-[11px] sm:text-xs font-bold px-2 py-1.5 transition-colors cursor-pointer"
            title="حفظ في جهات اتصال الهاتف"
          >
            <ContactRound className="w-4 h-4 shrink-0" />
            <span className="whitespace-nowrap">حفظ رقم</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => onOpenQuickUpdate(record)}
          className="min-h-[44px] flex flex-col sm:flex-row items-center justify-center gap-1 rounded-xl bg-blue-900 text-white hover:bg-blue-800 text-[11px] sm:text-xs font-bold px-2 py-1.5 transition-colors cursor-pointer"
          title="تحديث بيانات الشاب"
        >
          <ClipboardEdit className="w-4 h-4 shrink-0" />
          <span className="whitespace-nowrap">تحديث</span>
        </button>
      </div>
    </article>
  );
};

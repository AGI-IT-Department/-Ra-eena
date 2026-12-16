import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Archive,
  ArchiveRestore,
  Cake,
  Calendar,
  ChevronDown,
  ClipboardEdit,
  ContactRound,
  Flag,
  Heart,
  History,
  Home,
  MapPin,
  MessageCircle,
  Phone,
} from 'lucide-react';
import type { YouthRecord } from '../types/visitation';
import {
  buildBirthdayWhatsAppMessage,
  buildPersonalWhatsAppUrl,
  downloadYouthVCard,
  formatArabicDateTime,
  formatPhoneDisplay,
  getBirthdayInfo,
  isFollowUpDue,
  isMissingInfo,
  normalizeUAEPhone,
} from '../utils/helpers';
import { normalizeWeekLabel } from '../utils/weekBatches';

interface YouthCardProps {
  record: YouthRecord;
  isAdmin: boolean;
  autoExpand?: boolean;
  onOpenWhatsApp: (record: YouthRecord) => void;
  onOpenQuickUpdate: (record: YouthRecord) => void;
  onOpenFollowUpLog: (record: YouthRecord) => void;
  onContactSaved: (name: string) => void;
  onRestoreArchived?: (record: YouthRecord) => void;
}

export const YouthCard: React.FC<YouthCardProps> = ({
  record,
  isAdmin,
  autoExpand = false,
  onOpenWhatsApp,
  onOpenQuickUpdate,
  onOpenFollowUpLog,
  onContactSaved,
  onRestoreArchived,
}) => {
  const [manualExpanded, setManualExpanded] = useState<boolean | null>(null);

  useEffect(() => {
    setManualExpanded(null);
  }, [autoExpand]);

  const isExpanded = manualExpanded !== null ? manualExpanded : autoExpand;

  const missing = isMissingInfo(record);
  const needsVisit = record.visit_required === 'نعم';
  const followUpDue = isFollowUpDue(record);
  const isArchived = record.archive_status === 'archived';
  const isPendingArchive = record.archive_status === 'pending_archive';
  const birthdayInfo = getBirthdayInfo(record.birth_date);
  const normalizedPhone = normalizeUAEPhone(record.phone);
  const telHref = normalizedPhone ? `tel:${normalizedPhone}` : undefined;
  const birthdayWaUrl =
    birthdayInfo?.isThisWeek && normalizedPhone
      ? buildPersonalWhatsAppUrl(record.phone, buildBirthdayWhatsAppMessage(record))
      : '';
  const latestCall = record.call_history?.[0];

  const absenceTone =
    record.consecutive_absent >= 4
      ? 'text-rose-700'
      : record.consecutive_absent >= 2
      ? 'text-amber-700'
      : 'text-emerald-700';

  const cardBorderAccent = isArchived
    ? 'border-slate-300 bg-slate-50/70'
    : record.priority === 'urgent'
    ? 'border-slate-200/90 border-r-4 border-r-rose-600 bg-white'
    : record.priority === 'attention'
    ? 'border-slate-200/90 border-r-4 border-r-amber-500 bg-white'
    : 'border-slate-200/90 bg-white';

  const handleSaveVCard = () => {
    downloadYouthVCard(record);
    onContactSaved(record.youth_name);
  };

  const toggleExpand = () => {
    setManualExpanded(!isExpanded);
  };

  if (!isExpanded) {
    return (
      <article
        className={`rounded-2xl border transition-all hover:border-blue-900/30 hover:shadow-2xs ${cardBorderAccent}`}
      >
        <button
          type="button"
          onClick={toggleExpand}
          aria-expanded={false}
          className="w-full min-h-[54px] px-3.5 sm:px-4 py-2.5 flex items-center justify-between gap-2.5 text-right cursor-pointer"
        >
          {/* Right side: Name + subtle servant name (Admin) + compact alert icons */}
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <h3 className="text-sm sm:text-base font-bold text-slate-900 truncate">
              {record.youth_name}
            </h3>

            {isAdmin && record.servant_name && (
              <span className="text-[11px] font-semibold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md truncate max-w-[100px] sm:max-w-[150px] shrink-0">
                {record.servant_name}
              </span>
            )}

            {/* Micro status indicators */}
            <span className="flex items-center gap-1 shrink-0">
              {!isArchived && birthdayInfo?.isThisWeek && (
                <Cake className="w-3.5 h-3.5 text-amber-600" aria-label="عيد ميلاد" />
              )}
              {!isArchived && needsVisit && (
                <Home className="w-3.5 h-3.5 text-rose-600" aria-label="مطلوب زيارة" />
              )}
              {!isArchived && followUpDue && (
                <Calendar className="w-3.5 h-3.5 text-rose-600" aria-label="مستحق المتابعة" />
              )}
              {!isArchived && record.priority === 'urgent' && (
                <Flag className="w-3.5 h-3.5 text-rose-600" aria-label="عاجل" />
              )}
              {(isArchived || isPendingArchive) && (
                <Archive className="w-3.5 h-3.5 text-slate-500" aria-label="أرشيف" />
              )}
            </span>
          </div>

          {/* Left side: Last follow-up date badge + expand chevron */}
          <div className="flex items-center gap-2 shrink-0">
            {latestCall ? (
              <span
                className="inline-flex items-center gap-1.5 bg-blue-50 text-blue-900 border border-blue-200/80 px-2.5 py-0.5 rounded-lg whitespace-nowrap"
                title="تاريخ آخر متابعة أو افتقاد"
              >
                <History className="w-3.5 h-3.5 text-blue-800 shrink-0" />
                <span dir="ltr" className="font-code text-xs font-extrabold tabular-nums">
                  {latestCall.eventDate || formatArabicDateTime(latestCall.date)}
                </span>
              </span>
            ) : (
              <span className="text-[11px] font-bold text-slate-500 bg-slate-100 border border-slate-200/80 px-2.5 py-0.5 rounded-lg whitespace-nowrap">
                بدون متابعة
              </span>
            )}

            <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
          </div>
        </button>
      </article>
    );
  }

  return (
    <article
      className={`rounded-2xl border p-4 sm:p-5 flex flex-col justify-between transition-colors border-blue-900/25 shadow-xs ${cardBorderAccent}`}
    >
      <div>
        {/* Expanded Clickable Card Header (tap to collapse back to 1 row) */}
        <button
          type="button"
          onClick={toggleExpand}
          aria-expanded={true}
          className="w-full flex items-start justify-between gap-3 text-right cursor-pointer group"
          title="اضغط لإغلاق البطاقة"
        >
          <div className="min-w-0">
            <h3 className="text-base sm:text-lg font-bold text-slate-900 leading-snug truncate group-hover:text-blue-900 transition-colors">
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
                  <span>{normalizeWeekLabel(record.week_label)}</span>
                </>
              )}
              {record.is_latest_batch && !isArchived && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-blue-900 font-semibold">أحدث استيراد</span>
                </>
              )}
            </div>
          </div>

          <div className="flex items-start gap-2 shrink-0">
            <div className="text-left">
              <p className={`text-sm font-extrabold tabular-nums ${absenceTone}`}>
                {record.consecutive_absent > 0
                  ? `انقطاع ${record.consecutive_absent} ${record.consecutive_absent === 1 ? 'أسبوع' : 'أسابيع'}`
                  : 'منتظم'}
              </p>
              <p className="text-[11px] text-slate-500 tabular-nums mt-0.5">
                حضور {record.attended_count} / {record.total_weeks_2026 || '—'}
              </p>
            </div>
            <span className="mt-0.5 p-1 rounded-lg bg-slate-100 text-blue-900 group-hover:bg-blue-50 transition-colors">
              <ChevronDown className="w-4 h-4 rotate-180" />
            </span>
          </div>
        </button>

        {/* Phone, Attendance & Added Date Line */}
        <div className="flex flex-wrap items-center justify-between gap-2 mt-3 pt-3 border-t border-slate-100 text-xs">
          <span dir="ltr" className="font-code text-slate-800 font-medium">
            {formatPhoneDisplay(record.phone)}
          </span>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-slate-500 tabular-nums">
            <span>
              آخر حضور: <strong className="text-slate-700 font-semibold">{record.last_attendance || 'غير مسجل'}</strong>
            </span>
            {(record.added_at || record.reference_date) && (
              <span>
                تاريخ الإضافة:{' '}
                <strong dir="ltr" className="font-code text-slate-700 font-semibold">
                  {record.added_at || record.reference_date}
                </strong>
              </span>
            )}
          </div>
        </div>

        {/* Archive Reason Banner (when archived or pending approval) */}
        {(isArchived || isPendingArchive) && (
          <div
            className={`mt-2.5 rounded-xl px-3 py-2 text-xs flex items-start gap-2 ${
              isArchived
                ? 'bg-slate-200/70 text-slate-800'
                : 'bg-amber-50 border border-amber-200/80 text-amber-950'
            }`}
          >
            <Archive className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            <div className="min-w-0">
              <p className="font-bold">
                {isArchived ? 'مؤرشف (مخفي من قائمة الخادم)' : 'طلب أرشفة قيد مراجعة أمين الخدمة'}
              </p>
              {record.archive_reason && (
                <p className="text-[11px] mt-0.5 opacity-90">السبب: {record.archive_reason}</p>
              )}
            </div>
          </div>
        )}

        {/* Weekly Birthday Celebration Strip with One-Tap Greeting */}
        {!isArchived && birthdayInfo?.isThisWeek && (
          <div className="mt-2.5 rounded-xl bg-amber-50 border border-amber-200/90 px-3 py-2 flex items-center justify-between gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 font-bold text-amber-950 min-w-0">
              <Cake className="w-4 h-4 text-amber-600 shrink-0" />
              <span className="truncate">
                {birthdayInfo.isToday
                  ? `عيد ميلاده اليوم! (${birthdayInfo.displayLabel})`
                  : birthdayInfo.daysUntil === 1
                  ? `عيد ميلاده غداً (${birthdayInfo.displayLabel})`
                  : `عيد ميلاده خلال ${birthdayInfo.daysUntil} أيام (${birthdayInfo.displayLabel})`}
              </span>
            </span>
            {birthdayWaUrl && (
              <a
                href={birthdayWaUrl}
                target={birthdayWaUrl.startsWith('http') ? '_blank' : undefined}
                rel={birthdayWaUrl.startsWith('http') ? 'noopener noreferrer' : undefined}
                className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold hover:bg-emerald-700 transition-colors whitespace-nowrap shrink-0"
              >
                معايدة واتساب
              </a>
            )}
          </div>
        )}

        {/* Contextual Action Alerts (Explicit Text + Icon) */}
        {!isArchived &&
          (record.priority === 'urgent' ||
            record.priority === 'attention' ||
            needsVisit ||
            missing ||
            record.next_followup_date) && (
            <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5 mt-2.5 text-xs font-semibold">
              {record.priority === 'urgent' && (
                <span className="inline-flex items-center gap-1 text-rose-700 font-bold">
                  <Flag className="w-3.5 h-3.5 shrink-0" />
                  <span>حالة عاجلة</span>
                </span>
              )}
              {record.priority === 'attention' && (
                <span className="inline-flex items-center gap-1 text-amber-700 font-bold">
                  <Flag className="w-3.5 h-3.5 shrink-0" />
                  <span>اهتمام خاص</span>
                </span>
              )}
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

        {/* Personal & Spiritual Info (Job, Time in Country, Confession Father, Birthday) */}
        {(record.job || record.time_in_country || record.confession_father || record.birth_date) && (
          <dl className="grid grid-cols-2 gap-x-4 gap-y-2 mt-2.5 pt-2.5 border-t border-slate-100 text-xs">
            {record.job && (
              <div>
                <dt className="text-slate-400">الوظيفة</dt>
                <dd className="text-slate-800 font-medium mt-0.5 truncate">{record.job}</dd>
              </div>
            )}
            {record.time_in_country && (
              <div>
                <dt className="text-slate-400">في البلد منذ</dt>
                <dd className="text-slate-800 font-medium mt-0.5 truncate">{record.time_in_country}</dd>
              </div>
            )}
            {record.confession_father && (
              <div>
                <dt className="text-slate-400">أب الاعتراف</dt>
                <dd className="text-slate-800 font-medium mt-0.5 truncate">{record.confession_father}</dd>
              </div>
            )}
            {record.birth_date && (
              <div>
                <dt className="text-slate-400">تاريخ الميلاد</dt>
                <dd className="text-slate-800 font-code mt-0.5 truncate">{record.birth_date}</dd>
              </div>
            )}
          </dl>
        )}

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
          className={`mt-3 w-full min-h-[40px] flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-right transition-colors cursor-pointer ${
            latestCall
              ? 'border-blue-900/20 bg-blue-50/50 hover:bg-blue-900/10'
              : 'border-slate-200/80 bg-slate-50/70 hover:bg-blue-900/5 hover:border-blue-900/20'
          }`}
        >
          <span className="flex items-center gap-1.5 text-[11px] text-slate-600 min-w-0">
            <History className="w-3.5 h-3.5 text-blue-900 shrink-0" />
            {latestCall ? (
              <span className="flex items-center gap-1.5 min-w-0">
                <span className="text-slate-600 font-semibold whitespace-nowrap shrink-0">
                  آخر متابعة:
                </span>
                <span
                  dir="ltr"
                  className="font-code text-xs font-extrabold text-blue-900 whitespace-nowrap shrink-0 tabular-nums"
                >
                  {latestCall.eventDate || formatArabicDateTime(latestCall.date)}
                </span>
                {latestCall.note && (
                  <span className="truncate text-slate-500">
                    — {latestCall.note}
                  </span>
                )}
              </span>
            ) : (
              <span className="truncate">
                سجل المتابعة والحضور — اضغط لتسجيل أول متابعة
              </span>
            )}
          </span>
          <span className="text-xs font-extrabold text-blue-900 whitespace-nowrap shrink-0 tabular-nums">
            السجل ({record.call_history?.length || 0})
          </span>
        </button>
      </div>

      {/* Footer Actions: Restore button for archived records (Admin) OR standard 4-action bar */}
      {isArchived && isAdmin && onRestoreArchived ? (
        <div className="grid grid-cols-2 gap-2 mt-4 pt-3.5 border-t border-slate-200/80">
          <button
            type="button"
            onClick={() => onRestoreArchived(record)}
            className="min-h-[44px] flex items-center justify-center gap-1.5 rounded-xl bg-blue-900 text-white hover:bg-blue-800 text-xs font-bold px-3 transition-colors cursor-pointer"
          >
            <ArchiveRestore className="w-4 h-4 shrink-0" />
            <span>استرجاع للقائمة النشطة</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenQuickUpdate(record)}
            className="min-h-[44px] flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 text-xs font-bold px-3 transition-colors cursor-pointer"
          >
            <ClipboardEdit className="w-4 h-4 shrink-0" />
            <span>عرض الملف</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-5 gap-1.5 mt-4 pt-3.5 border-t border-slate-100">
          <button
            type="button"
            onClick={() => onOpenWhatsApp(record)}
            disabled={!normalizedPhone}
            className="min-h-[48px] flex flex-col items-center justify-center gap-1 rounded-xl bg-emerald-50 text-emerald-800 hover:bg-emerald-100 disabled:opacity-40 disabled:cursor-not-allowed text-[11px] font-bold px-1 py-1.5 transition-colors cursor-pointer"
            title="مراسلة عبر الواتساب العادي"
          >
            <MessageCircle className="w-4 h-4 shrink-0" />
            <span className="whitespace-nowrap">واتساب</span>
          </button>

          {telHref ? (
            <a
              href={telHref}
              className="min-h-[48px] flex flex-col items-center justify-center gap-1 rounded-xl bg-slate-100 text-slate-800 hover:bg-slate-200 text-[11px] font-bold px-1 py-1.5 transition-colors"
              title="اتصال هاتفي مباشر"
            >
              <Phone className="w-4 h-4 shrink-0" />
              <span className="whitespace-nowrap">اتصال</span>
            </a>
          ) : (
            <span className="min-h-[48px] flex flex-col items-center justify-center gap-1 rounded-xl bg-slate-100 text-slate-400 text-[11px] font-bold px-1 py-1.5 opacity-50">
              <Phone className="w-4 h-4 shrink-0" />
              <span className="whitespace-nowrap">اتصال</span>
            </span>
          )}

          <button
            type="button"
            onClick={handleSaveVCard}
            className="min-h-[48px] flex flex-col items-center justify-center gap-1 rounded-xl bg-slate-100 text-slate-800 hover:bg-slate-200 text-[11px] font-bold px-1 py-1.5 transition-colors cursor-pointer"
            title="حفظ في جهات اتصال الهاتف"
          >
            <ContactRound className="w-4 h-4 shrink-0" />
            <span className="whitespace-nowrap">حفظ رقم</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenFollowUpLog(record)}
            className="min-h-[48px] flex flex-col items-center justify-center gap-1 rounded-xl bg-amber-600 text-white hover:bg-amber-700 text-[11px] font-bold px-1 py-1.5 transition-colors cursor-pointer"
            title="تسجيل متابعة أو حضور مباشرة"
          >
            <History className="w-4 h-4 shrink-0" />
            <span className="whitespace-nowrap">متابعة</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenQuickUpdate(record)}
            className="min-h-[48px] flex flex-col items-center justify-center gap-1 rounded-xl bg-blue-900 text-white hover:bg-blue-800 text-[11px] font-bold px-1 py-1.5 transition-colors cursor-pointer"
            title="تحديث بيانات الشاب"
          >
            <ClipboardEdit className="w-4 h-4 shrink-0" />
            <span className="whitespace-nowrap">تحديث</span>
          </button>
        </div>
      )}
    </article>
  );
};


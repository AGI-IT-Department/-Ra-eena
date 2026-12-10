import React from 'react';
import {
  Archive,
  Bell,
  BellRing,
  Cake,
  Calendar,
  Check,
  History,
  MessageCircle,
  X,
} from 'lucide-react';
import type { YouthRecord } from '../types/visitation';
import {
  buildBirthdayWhatsAppMessage,
  buildPersonalWhatsAppUrl,
  normalizeUAEPhone,
} from '../utils/helpers';
import type { AppNotificationPermission } from '../utils/notifications';

interface NotificationsBannerProps {
  pendingArchiveRequests?: YouthRecord[];
  birthdaysToday: YouthRecord[];
  followUpsToday: YouthRecord[];
  overdueFollowUps: YouthRecord[];
  permission: AppNotificationPermission;
  enabling: boolean;
  busyArchiveCode?: string | null;
  onEnableNotifications: () => Promise<void>;
  onOpenFollowUp: (record: YouthRecord) => void;
  onOpenYouthDetails?: (record: YouthRecord) => void;
  onApproveArchive?: (record: YouthRecord) => Promise<void>;
  onRejectArchive?: (record: YouthRecord) => Promise<void>;
  onDismiss: () => void;
}

export const NotificationsBanner: React.FC<NotificationsBannerProps> = ({
  pendingArchiveRequests = [],
  birthdaysToday,
  followUpsToday,
  overdueFollowUps,
  permission,
  enabling,
  busyArchiveCode = null,
  onEnableNotifications,
  onOpenFollowUp,
  onOpenYouthDetails,
  onApproveArchive,
  onRejectArchive,
  onDismiss,
}) => {
  const dueList = [...followUpsToday, ...overdueFollowUps];
  const totalCount = pendingArchiveRequests.length + birthdaysToday.length + dueList.length;

  if (totalCount === 0) return null;

  const hasPriorityArchive = pendingArchiveRequests.length > 0;

  return (
    <section
      aria-label="إشعارات وتذكيرات اليوم"
      className={`rounded-2xl border p-3.5 sm:p-4 space-y-3 shadow-2xs ${
        hasPriorityArchive
          ? 'border-rose-300/90 bg-gradient-to-l from-rose-50/80 via-amber-50/70 to-white'
          : 'border-amber-200/90 bg-gradient-to-l from-amber-50/90 via-white to-blue-50/50'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div
            className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
              hasPriorityArchive
                ? 'bg-rose-600/15 text-rose-700'
                : 'bg-amber-600/15 text-amber-700'
            }`}
          >
            <BellRing className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h2 className="text-xs sm:text-sm font-extrabold text-slate-900">
              إشعارات وتذكيرات اليوم ({totalCount})
            </h2>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {permission === 'default' && (
            <button
              type="button"
              disabled={enabling}
              onClick={() => void onEnableNotifications()}
              className="min-h-[32px] px-2.5 rounded-lg bg-blue-900 text-white text-[11px] font-bold hover:bg-blue-800 disabled:opacity-60 flex items-center gap-1 whitespace-nowrap cursor-pointer"
            >
              <Bell className="w-3.5 h-3.5 shrink-0" />
              <span>{enabling ? 'جاري...' : 'تفعيل الإشعارات'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onDismiss}
            aria-label="إخفاء التذكيرات"
            className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* PRIORITY #1 (Admin): Pending Archive Approval Requests */}
      {pendingArchiveRequests.length > 0 && (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] sm:text-xs font-extrabold text-rose-800 flex items-center gap-1.5">
              <Archive className="w-3.5 h-3.5 text-rose-700 shrink-0" />
              <span>طلبات نقل للأرشيف بانتظار موافقتك ({pendingArchiveRequests.length})</span>
            </p>
            <span className="text-[10px] font-extrabold text-rose-700 bg-rose-100 px-2 py-0.5 rounded-md whitespace-nowrap">
              أولوية
            </span>
          </div>

          <div className="space-y-1.5">
            {pendingArchiveRequests.map((req) => {
              const isBusy = busyArchiveCode === req.youth_code;
              return (
                <div
                  key={`arch-${req.youth_code}`}
                  className="rounded-xl bg-white border border-rose-200/90 px-3 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <button
                        type="button"
                        onClick={() => onOpenYouthDetails?.(req)}
                        className="text-xs sm:text-sm font-bold text-blue-950 hover:underline cursor-pointer"
                      >
                        {req.youth_name}
                      </button>
                      <span className="text-[11px] text-slate-500">
                        · الخادم:{' '}
                        <strong className="text-slate-700">
                          {req.archive_requested_by || req.servant_name}
                        </strong>
                      </span>
                    </div>
                    <p className="text-[11px] text-rose-900/90">
                      <span className="font-bold">السبب:</span> {req.archive_reason || 'غير محدد'}
                    </p>
                  </div>

                  {onApproveArchive && onRejectArchive && (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void onApproveArchive(req)}
                        className="min-h-[34px] px-3 rounded-lg bg-rose-700 text-white text-[11px] font-bold hover:bg-rose-800 disabled:opacity-60 transition-colors flex items-center gap-1 whitespace-nowrap cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5 shrink-0" />
                        <span>{isBusy ? 'جاري...' : 'موافقة وأرشفة'}</span>
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void onRejectArchive(req)}
                        className="min-h-[34px] px-3 rounded-lg border border-slate-300 bg-white text-slate-700 text-[11px] font-bold hover:bg-slate-50 disabled:opacity-60 transition-colors whitespace-nowrap cursor-pointer"
                      >
                        رفض
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Today's Birthdays */}
      {birthdaysToday.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-[11px] font-extrabold text-emerald-800 flex items-center gap-1.5">
            <Cake className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span>أعياد ميلاد اليوم ({birthdaysToday.length})</span>
          </p>
          <div className="space-y-1.5">
            {birthdaysToday.map((rec) => {
              const hasPhone = Boolean(normalizeUAEPhone(rec.phone));
              const waHref = hasPhone
                ? buildPersonalWhatsAppUrl(rec.phone, buildBirthdayWhatsAppMessage(rec))
                : '';
              return (
                <div
                  key={`bday-${rec.youth_code}`}
                  className="rounded-xl bg-white border border-emerald-200/80 px-3 py-2 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                      🎂 {rec.youth_name}
                    </p>
                    <p className="text-[11px] text-emerald-700 font-semibold">عيد ميلاده اليوم!</p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {waHref && (
                      <a
                        href={waHref}
                        target={waHref.startsWith('http') ? '_blank' : undefined}
                        rel={waHref.startsWith('http') ? 'noopener noreferrer' : undefined}
                        className="min-h-[34px] px-2.5 rounded-lg bg-emerald-600 text-white text-[11px] font-bold hover:bg-emerald-700 flex items-center gap-1 whitespace-nowrap"
                      >
                        <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                        <span>معايدة واتساب</span>
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => onOpenFollowUp(rec)}
                      className="min-h-[34px] px-2.5 rounded-lg border border-slate-200 bg-slate-50 text-slate-800 text-[11px] font-bold hover:bg-slate-100 whitespace-nowrap cursor-pointer"
                    >
                      متابعة
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Scheduled Follow-ups Due Today (and Overdue) */}
      {dueList.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-[11px] font-extrabold text-amber-900 flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-amber-600 shrink-0" />
            <span>
              تذكير متابعات اليوم ({followUpsToday.length}
              {overdueFollowUps.length > 0 ? ` · ومتأخر ${overdueFollowUps.length}` : ''})
            </span>
          </p>
          <div className="space-y-1.5">
            {dueList.map((rec) => {
              const isOverdue = overdueFollowUps.some((o) => o.youth_code === rec.youth_code);
              return (
                <div
                  key={`due-${rec.youth_code}`}
                  className="rounded-xl bg-white border border-amber-200/80 px-3 py-2 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                      {rec.youth_name}
                    </p>
                    <p className="text-[11px] text-slate-500 flex items-center gap-1.5 tabular-nums">
                      <span
                        className={isOverdue ? 'text-rose-700 font-bold' : 'text-amber-700 font-bold'}
                      >
                        {isOverdue ? 'موعد متأخر:' : 'موعد اليوم:'}
                      </span>
                      <span dir="ltr" className="font-code font-semibold text-slate-700">
                        {rec.next_followup_date}
                      </span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenFollowUp(rec)}
                    className="min-h-[34px] px-3 rounded-lg bg-amber-600 text-white text-[11px] font-bold hover:bg-amber-700 flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <History className="w-3.5 h-3.5 shrink-0" />
                    <span>متابعة الآن</span>
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
};

import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  MessageCircle,
  Phone,
  PhoneOff,
  RotateCcw,
  Send,
  SkipForward,
  X,
} from 'lucide-react';
import type { YouthRecord } from '../types/visitation';
import {
  buildPersonalWhatsAppUrl,
  buildServantReminderWhatsAppMessage,
  formatPhoneDisplay,
} from '../utils/helpers';

export interface ReminderQueueItem {
  name: string;
  phone: string | null;
  total: number;
  unvisitedYouth: YouthRecord[];
}

type QueueItemStatus = 'pending' | 'sent' | 'skipped';

interface ServantReminderQueueModalProps {
  open: boolean;
  items: ReminderQueueItem[];
  scopeLabel?: string;
  onClose: () => void;
}

export const ServantReminderQueueModal: React.FC<ServantReminderQueueModalProps> = ({
  open,
  items,
  scopeLabel,
  onClose,
}) => {
  const [statuses, setStatuses] = useState<Record<string, QueueItemStatus>>({});
  const [currentIndex, setCurrentIndex] = useState(0);
  const [customMessages, setCustomMessages] = useState<Record<string, string>>({});
  const [copiedCurrent, setCopiedCurrent] = useState(false);

  // Reset queue state whenever the modal opens with a fresh list
  useEffect(() => {
    if (!open) return;
    const initialStatuses: Record<string, QueueItemStatus> = {};
    items.forEach((item) => {
      initialStatuses[item.name] = 'pending';
    });
    setStatuses(initialStatuses);
    setCustomMessages({});
    setCurrentIndex(0);
    setCopiedCurrent(false);
  }, [open, items]);

  const currentItem = items[currentIndex] || null;

  const defaultMessageForCurrent = useMemo(() => {
    if (!currentItem) return '';
    return buildServantReminderWhatsAppMessage(
      currentItem.name,
      currentItem.unvisitedYouth,
      currentItem.total
    );
  }, [currentItem]);

  const currentMessage = currentItem
    ? customMessages[currentItem.name] ?? defaultMessageForCurrent
    : '';

  const sentCount = useMemo(
    () => items.filter((item) => statuses[item.name] === 'sent').length,
    [items, statuses]
  );

  const skippedCount = useMemo(
    () => items.filter((item) => statuses[item.name] === 'skipped').length,
    [items, statuses]
  );

  const pendingCount = items.length - sentCount - skippedCount;
  const allProcessed = items.length > 0 && pendingCount === 0;
  const progressPct =
    items.length > 0 ? Math.round(((sentCount + skippedCount) / items.length) * 100) : 0;

  if (!open || items.length === 0) return null;

  const findNextPendingIndex = (
    nextStatuses: Record<string, QueueItemStatus>,
    afterIdx: number
  ): number => {
    for (let i = afterIdx + 1; i < items.length; i += 1) {
      if (nextStatuses[items[i].name] === 'pending') return i;
    }
    for (let i = 0; i < afterIdx; i += 1) {
      if (nextStatuses[items[i].name] === 'pending') return i;
    }
    return afterIdx;
  };

  const handleMarkAndAdvance = (status: QueueItemStatus) => {
    if (!currentItem) return;
    const nextStatuses: Record<string, QueueItemStatus> = {
      ...statuses,
      [currentItem.name]: status,
    };
    setStatuses(nextStatuses);
    setCopiedCurrent(false);
    const nextIdx = findNextPendingIndex(nextStatuses, currentIndex);
    setCurrentIndex(nextIdx);
  };

  const handleCopyCurrent = async () => {
    try {
      await navigator.clipboard.writeText(currentMessage);
      setCopiedCurrent(true);
      setTimeout(() => setCopiedCurrent(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleRetrySkipped = () => {
    const nextStatuses: Record<string, QueueItemStatus> = { ...statuses };
    let firstSkippedIdx = -1;
    items.forEach((item, idx) => {
      if (nextStatuses[item.name] === 'skipped') {
        nextStatuses[item.name] = 'pending';
        if (firstSkippedIdx === -1) firstSkippedIdx = idx;
      }
    });
    setStatuses(nextStatuses);
    if (firstSkippedIdx !== -1) {
      setCurrentIndex(firstSkippedIdx);
    }
  };

  const currentWaUrl = currentItem
    ? buildPersonalWhatsAppUrl(currentItem.phone, currentMessage)
    : '';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/55 backdrop-blur-xs p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-xl max-h-[93vh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1.5 bg-slate-300 rounded-full mx-auto mt-2.5 sm:hidden" />

        {/* Header */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 bg-slate-50/80 shrink-0 space-y-2.5">
          <div className="flex items-start justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                <Send className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm sm:text-base font-extrabold text-slate-900 leading-snug">
                  طابور تذكير الخدام على الخاص
                </h3>
                <p className="text-[11px] text-slate-500 leading-snug">
                  {scopeLabel ? `${scopeLabel} · ` : ''}
                  تم إرسال <strong className="text-emerald-700 font-code">{sentCount}</strong> من{' '}
                  <strong className="text-slate-800 font-code">{items.length}</strong> خادم
                  {skippedCount > 0 ? ` · تم تخطي ${skippedCount}` : ''}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق"
              className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-200/70 cursor-pointer shrink-0"
            >
              <X className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
          </div>

          {/* Crisp Progress Bar */}
          <div className="h-2 w-full rounded-full bg-slate-200/80 overflow-hidden">
            <div
              className="h-full rounded-full bg-emerald-600 transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {allProcessed ? (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-emerald-600 text-white flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h4 className="text-base font-extrabold text-emerald-950">
                  تم الانتهاء من طابور التذكير بنجاح
                </h4>
                <p className="text-xs sm:text-sm text-emerald-900/85">
                  تم فتح وإرسال تذكير لـ <strong className="font-code">{sentCount}</strong> خادم
                  {skippedCount > 0
                    ? ` (وتخطي ${skippedCount} خادم — يمكنك الضغط على أي اسم بالأسفل لإرسال تذكير له).`
                    : ' — ربنا يبارك الخدمة.'}
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                {skippedCount > 0 && (
                  <button
                    type="button"
                    onClick={handleRetrySkipped}
                    className="min-h-[40px] px-4 rounded-xl border border-emerald-300 bg-white text-emerald-900 text-xs font-bold hover:bg-emerald-50 flex items-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>العودة لمن تم تخطيهم ({skippedCount})</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[40px] px-5 rounded-xl bg-blue-900 text-white text-xs font-bold hover:bg-blue-800 cursor-pointer"
                >
                  إغلاق النافذة
                </button>
              </div>
            </div>
          ) : currentItem ? (
            <div className="rounded-2xl border-2 border-blue-900/20 bg-slate-50/60 p-3.5 sm:p-4 space-y-3">
              {/* Top Step Bar */}
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-code text-[11px] font-extrabold text-white bg-blue-900 px-2 py-0.5 rounded-lg tabular-nums shrink-0">
                    {currentIndex + 1} / {items.length}
                  </span>
                  <h4 className="text-sm sm:text-base font-extrabold text-slate-900 truncate">
                    {currentItem.name}
                  </h4>
                  {statuses[currentItem.name] === 'sent' && (
                    <span className="text-[10.5px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded-md">
                      تم الإرسال ✓
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    disabled={currentIndex === 0}
                    onClick={() => setCurrentIndex((prev) => Math.max(0, prev - 1))}
                    title="الخادم السابق"
                    aria-label="الخادم السابق"
                    className="min-h-[30px] min-w-[30px] flex items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    disabled={currentIndex === items.length - 1}
                    onClick={() =>
                      setCurrentIndex((prev) => Math.min(items.length - 1, prev + 1))
                    }
                    title="الخادم التالي"
                    aria-label="الخادم التالي"
                    className="min-h-[30px] min-w-[30px] flex items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Phone & Remaining Info */}
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                {currentItem.phone ? (
                  <span className="inline-flex items-center gap-1.5 text-emerald-800 bg-emerald-50 border border-emerald-200/80 px-2.5 py-1 rounded-lg font-semibold">
                    <Phone className="w-3.5 h-3.5 shrink-0" />
                    <span dir="ltr" className="font-code font-bold">
                      {formatPhoneDisplay(currentItem.phone)}
                    </span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-amber-900 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-lg font-semibold text-[11px]">
                    <PhoneOff className="w-3.5 h-3.5 shrink-0" />
                    <span>بدون رقم مسجل — سيفتح واتساب لاختيار اسم الخادم</span>
                  </span>
                )}

                <span className="text-[11px] font-bold text-slate-600 tabular-nums">
                  متبقي {currentItem.unvisitedYouth.length} من أصل {currentItem.total} شاب
                </span>
              </div>

              {/* Editable Reminder Message */}
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="queue-reminder-message"
                    className="text-[11px] font-bold text-slate-600"
                  >
                    نص رسالة التذكير (يمكنك التعديل قبل الإرسال):
                  </label>
                  {customMessages[currentItem.name] !== undefined &&
                    customMessages[currentItem.name] !== defaultMessageForCurrent && (
                      <button
                        type="button"
                        onClick={() =>
                          setCustomMessages((prev) => {
                            const next = { ...prev };
                            delete next[currentItem.name];
                            return next;
                          })
                        }
                        className="text-[11px] font-bold text-blue-900 hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>إعادة النص الأصلي</span>
                      </button>
                    )}
                </div>

                <textarea
                  id="queue-reminder-message"
                  rows={6}
                  value={currentMessage}
                  onChange={(e) =>
                    setCustomMessages((prev) => ({
                      ...prev,
                      [currentItem.name]: e.target.value,
                    }))
                  }
                  className="w-full rounded-xl border border-slate-200 bg-white p-3 text-xs sm:text-sm leading-relaxed text-slate-800 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/15"
                />
              </div>

              {/* Primary Send Action + Skip / Copy */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-0.5">
                <a
                  href={currentWaUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => handleMarkAndAdvance('sent')}
                  className="flex-1 min-h-[46px] px-4 rounded-xl bg-emerald-600 text-white text-xs sm:text-sm font-extrabold hover:bg-emerald-700 transition-colors flex items-center justify-center gap-2 shadow-xs"
                >
                  <MessageCircle className="w-4 h-4 shrink-0" />
                  <span>إرسال واتساب لـ {currentItem.name} والانتقال للتالي</span>
                </a>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleCopyCurrent()}
                    className="flex-1 sm:flex-initial min-h-[42px] px-3 rounded-xl border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {copiedCurrent ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        <span className="text-emerald-700">تم النسخ</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>نسخ</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleMarkAndAdvance('skipped')}
                    className="flex-1 sm:flex-initial min-h-[42px] px-3 rounded-xl border border-slate-300 bg-white text-slate-600 hover:bg-slate-100 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <SkipForward className="w-3.5 h-3.5" />
                    <span>تخطي</span>
                  </button>
                </div>
              </div>

              <p className="text-[11px] text-slate-500 text-center">
                عند الضغط على زر الإرسال يفتح واتساب مباشرة وتُجهّز رسالة الخادم التالي تلقائياً فور رجوعك للتطبيق.
              </p>
            </div>
          ) : null}

          {/* Queue Checklist */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-extrabold text-slate-800">
                قائمة الطابور ({items.length} خادم)
              </p>
              <span className="text-[11px] text-slate-500">اضغط على أي خادم للانتقال إليه</span>
            </div>

            <div className="divide-y divide-slate-100 rounded-xl border border-slate-200/90 bg-white overflow-hidden">
              {items.map((item, idx) => {
                const st = statuses[item.name] || 'pending';
                const isCurrent = !allProcessed && idx === currentIndex;

                return (
                  <button
                    key={item.name}
                    type="button"
                    onClick={() => {
                      if (st !== 'pending') {
                        setStatuses((prev) => ({ ...prev, [item.name]: 'pending' }));
                      }
                      setCurrentIndex(idx);
                    }}
                    className={`w-full px-3 py-2 flex items-center justify-between gap-2 text-right transition-colors cursor-pointer ${
                      isCurrent
                        ? 'bg-blue-50/80'
                        : st === 'sent'
                        ? 'bg-emerald-50/35 hover:bg-emerald-50/60'
                        : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`font-code text-[10.5px] font-extrabold w-5 h-5 rounded-md flex items-center justify-center shrink-0 tabular-nums ${
                          st === 'sent'
                            ? 'bg-emerald-600 text-white'
                            : isCurrent
                            ? 'bg-blue-900 text-white'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {st === 'sent' ? '✓' : idx + 1}
                      </span>
                      <span
                        className={`text-xs font-bold truncate ${
                          st === 'sent' ? 'text-slate-500 line-through' : 'text-slate-900'
                        }`}
                      >
                        {item.name}
                      </span>
                      {!item.phone && (
                        <span className="text-[10px] font-semibold text-amber-800 bg-amber-50 border border-amber-200/80 px-1.5 py-0.25 rounded-md shrink-0">
                          بدون رقم
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="font-code text-[10.5px] font-bold text-slate-500 tabular-nums">
                        ({item.unvisitedYouth.length})
                      </span>
                      {st === 'sent' ? (
                        <span className="text-[10.5px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200/80 px-2 py-0.5 rounded-md">
                          تم الإرسال
                        </span>
                      ) : st === 'skipped' ? (
                        <span className="text-[10.5px] font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md">
                          تم تخطيه
                        </span>
                      ) : isCurrent ? (
                        <span className="text-[10.5px] font-bold text-blue-900 bg-blue-100 px-2 py-0.5 rounded-md">
                          الحالي
                        </span>
                      ) : (
                        <span className="text-[10.5px] font-semibold text-slate-400 px-1">
                          في الانتظار
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

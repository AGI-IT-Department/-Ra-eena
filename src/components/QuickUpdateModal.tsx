import React, { useEffect, useState } from 'react';
import { Check, History, Save, Trash2, X } from 'lucide-react';
import {
  ABSENCE_REASON_CHIPS,
  EMIRATE_CHIPS,
  IN_OUT_UAE_OPTIONS,
  RESIDENCY_OPTIONS,
  YES_NO_OPTIONS,
  type CallHistoryEntry,
  type YouthRecord,
} from '../types/visitation';
import { formatArabicDateTime, formatPhoneDisplay } from '../utils/helpers';

interface QuickUpdateModalProps {
  record: YouthRecord | null;
  actorName: string;
  saving: boolean;
  onClose: () => void;
  onSave: (updated: YouthRecord) => Promise<void>;
}

export const QuickUpdateModal: React.FC<QuickUpdateModalProps> = ({
  record,
  actorName,
  saving,
  onClose,
  onSave,
}) => {
  const [inOrOutUae, setInOrOutUae] = useState('');
  const [emirateArea, setEmirateArea] = useState('');
  const [absenceReason, setAbsenceReason] = useState('');
  const [anotherChurchChoice, setAnotherChurchChoice] = useState<'نعم' | 'لا' | ''>('');
  const [anotherChurchName, setAnotherChurchName] = useState('');
  const [residencyStatus, setResidencyStatus] = useState('');
  const [visitRequired, setVisitRequired] = useState('');
  const [notes, setNotes] = useState('');
  const [callNote, setCallNote] = useState('');
  const [callHistory, setCallHistory] = useState<CallHistoryEntry[]>([]);

  useEffect(() => {
    if (!record) return;
    setInOrOutUae(record.in_or_out_uae || '');
    setEmirateArea(record.emirate_area || '');
    setAbsenceReason(record.absence_reason || '');
    setResidencyStatus(record.residency_status || '');
    setVisitRequired(record.visit_required || 'لا');
    setNotes(record.notes || '');
    setCallNote('');
    setCallHistory(record.call_history || []);

    const rawChurch = (record.another_church || '').trim();
    if (!rawChurch) {
      setAnotherChurchChoice('');
      setAnotherChurchName('');
    } else if (rawChurch === 'لا') {
      setAnotherChurchChoice('لا');
      setAnotherChurchName('');
    } else if (rawChurch.startsWith('نعم')) {
      setAnotherChurchChoice('نعم');
      setAnotherChurchName(rawChurch.replace(/^نعم\s*[-–:]?\s*/, '').trim());
    } else {
      setAnotherChurchChoice('نعم');
      setAnotherChurchName(rawChurch);
    }
  }, [record]);

  if (!record) return null;

  const handleSelectEmirate = (emirate: string) => {
    if (!emirateArea.trim()) {
      setEmirateArea(emirate);
      return;
    }
    const existingEmirate = EMIRATE_CHIPS.find((c) => emirateArea.startsWith(c));
    if (existingEmirate) {
      const rest = emirateArea.slice(existingEmirate.length).replace(/^\s*[-–]\s*/, '').trim();
      setEmirateArea(rest ? `${emirate} - ${rest}` : emirate);
    } else {
      setEmirateArea(`${emirate} - ${emirateArea.trim()}`);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const formattedAnotherChurch =
      anotherChurchChoice === 'نعم'
        ? anotherChurchName.trim()
          ? `نعم - ${anotherChurchName.trim()}`
          : 'نعم'
        : anotherChurchChoice === 'لا'
        ? 'لا'
        : '';

    const summaryPieces = [
      inOrOutUae || null,
      emirateArea ? `المنطقة: ${emirateArea}` : null,
      absenceReason ? `السبب: ${absenceReason}` : null,
      visitRequired === 'نعم' ? 'مطلوب زيارة' : null,
    ].filter(Boolean);

    const newLogEntry: CallHistoryEntry = {
      date: new Date().toISOString(),
      servant: actorName,
      note:
        callNote.trim() ||
        (summaryPieces.length > 0 ? `تحديث بيانات: ${summaryPieces.join(' · ')}` : 'تم تحديث حالة الشاب'),
    };

    const updatedRecord: YouthRecord = {
      ...record,
      in_or_out_uae: inOrOutUae.trim(),
      emirate_area: emirateArea.trim(),
      absence_reason: absenceReason.trim(),
      another_church: formattedAnotherChurch,
      residency_status: residencyStatus.trim(),
      visit_required: visitRequired.trim(),
      notes: notes.trim(),
      call_history: [newLogEntry, ...callHistory],
      updated_at: new Date().toISOString(),
    };

    await onSave(updatedRecord);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/55 backdrop-blur-xs p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-2xl max-h-[92vh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1.5 bg-slate-300 rounded-full mx-auto mt-3 sm:hidden" />

        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-200">
          <div className="min-w-0">
            <h3 className="text-base sm:text-lg font-bold text-slate-900 truncate">
              تحديث سريع — {record.youth_name}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5 flex flex-wrap items-center gap-x-2">
              <span className="font-code text-slate-700 font-semibold">#{record.youth_code}</span>
              <span aria-hidden="true">·</span>
              <span dir="ltr" className="font-code">{formatPhoneDisplay(record.phone)}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">انقطاع {record.consecutive_absent} أسابيع</span>
            </p>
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

        {/* Scrollable Form Body */}
        <form id="quick-update-form" onSubmit={handleSubmit} className="p-5 overflow-y-auto space-y-5">
          {/* 1. Inside or Outside UAE */}
          <div>
            <p className="text-xs font-bold text-slate-700 mb-2">داخل أو خارج الإمارات</p>
            <div className="grid grid-cols-2 gap-2">
              {IN_OUT_UAE_OPTIONS.map((opt) => {
                const active = inOrOutUae === opt;
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setInOrOutUae(active ? '' : opt)}
                    className={`min-h-[44px] flex items-center justify-center gap-1.5 rounded-xl border text-sm font-bold transition-colors cursor-pointer ${
                      active
                        ? 'border-blue-900 bg-blue-900 text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    {active && <Check className="w-4 h-4" />}
                    <span>{opt}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Emirate & Area Quick Chips + Text Input */}
          <div>
            <p className="text-xs font-bold text-slate-700 mb-2">الإمارة والمنطقة الحالية</p>
            <div className="flex flex-wrap gap-1.5 mb-2.5">
              {EMIRATE_CHIPS.map((emirate) => {
                const active = emirateArea.startsWith(emirate);
                return (
                  <button
                    key={emirate}
                    type="button"
                    onClick={() => handleSelectEmirate(emirate)}
                    className={`min-h-[38px] px-3 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                      active
                        ? 'border-blue-900 bg-blue-900 text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {emirate}
                  </button>
                );
              })}
            </div>
            <input
              type="text"
              value={emirateArea}
              onChange={(e) => setEmirateArea(e.target.value)}
              placeholder="مثال: دبي - النهدة أو الشارقة - التعاون"
              className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm text-slate-900 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/15"
            />
          </div>

          {/* 3. Absence Reason Quick Chips + Text Input */}
          <div>
            <p className="text-xs font-bold text-slate-700 mb-2">سبب الغياب</p>
            <div className="flex flex-wrap gap-1.5 mb-2.5">
              {ABSENCE_REASON_CHIPS.map((reason) => {
                const active = absenceReason === reason;
                return (
                  <button
                    key={reason}
                    type="button"
                    onClick={() => setAbsenceReason(active ? '' : reason)}
                    className={`min-h-[38px] px-3 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                      active
                        ? 'border-amber-600 bg-amber-600 text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {reason}
                  </button>
                );
              })}
            </div>
            <input
              type="text"
              value={absenceReason}
              onChange={(e) => setAbsenceReason(e.target.value)}
              placeholder="اختر من الأعلى أو اكتب السبب بالتفصيل..."
              className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm text-slate-900 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/15"
            />
          </div>

          {/* 4. Residency & Visit Required side-by-side */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <p className="text-xs font-bold text-slate-700 mb-2">اقامة او زيارة</p>
              <div className="grid grid-cols-2 gap-2">
                {RESIDENCY_OPTIONS.map((opt) => {
                  const active = residencyStatus === opt;
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setResidencyStatus(active ? '' : opt)}
                      className={`min-h-[44px] rounded-xl border text-sm font-bold transition-colors cursor-pointer ${
                        active
                          ? 'border-blue-900 bg-blue-900 text-white'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="text-xs font-bold text-slate-700 mb-2">زيارة مطلوبة للشاب</p>
              <div className="grid grid-cols-2 gap-2">
                {YES_NO_OPTIONS.map((opt) => {
                  const active = visitRequired === opt;
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setVisitRequired(opt)}
                      className={`min-h-[44px] rounded-xl border text-sm font-bold transition-colors cursor-pointer ${
                        active
                          ? opt === 'نعم'
                            ? 'border-rose-700 bg-rose-700 text-white'
                            : 'border-blue-900 bg-blue-900 text-white'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* 5. Another Church */}
          <div>
            <p className="text-xs font-bold text-slate-700 mb-2">كنيسة أخرى</p>
            <div className="grid grid-cols-2 gap-2 mb-2.5">
              {YES_NO_OPTIONS.map((opt) => {
                const active = anotherChurchChoice === opt;
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => {
                      const next = active ? '' : opt;
                      setAnotherChurchChoice(next);
                      if (next !== 'نعم') setAnotherChurchName('');
                    }}
                    className={`min-h-[44px] rounded-xl border text-sm font-bold transition-colors cursor-pointer ${
                      active
                        ? 'border-blue-900 bg-blue-900 text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
            {anotherChurchChoice === 'نعم' && (
              <input
                type="text"
                value={anotherChurchName}
                onChange={(e) => setAnotherChurchName(e.target.value)}
                placeholder="اكتب اسم الكنيسة الأخرى..."
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm text-slate-900 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/15"
              />
            )}
          </div>

          {/* 6. General Notes & Call Log Entry */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="youth-notes" className="block text-xs font-bold text-slate-700 mb-1.5">
                ملاحظات دائمة (تظهر في الإكسل)
              </label>
              <textarea
                id="youth-notes"
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="مثال: يفضل الاتصال مساءً..."
                className="w-full rounded-xl border border-slate-300 p-3 text-sm text-slate-900 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/15"
              />
            </div>
            <div>
              <label htmlFor="call-log-note" className="block text-xs font-bold text-slate-700 mb-1.5">
                ملخص مكالمة اليوم (لسجل المتابعة)
              </label>
              <textarea
                id="call-log-note"
                rows={3}
                value={callNote}
                onChange={(e) => setCallNote(e.target.value)}
                placeholder="مثال: تم الاتصال واطمأنينا عليه ووعد يحضر الجمعة..."
                className="w-full rounded-xl border border-slate-300 p-3 text-sm text-slate-900 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/15"
              />
            </div>
          </div>

          {/* 7. Call History Timeline */}
          {callHistory.length > 0 && (
            <div className="pt-4 border-t border-slate-200">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-700 mb-3">
                <History className="w-4 h-4 text-blue-900" />
                <span>سجل المتابعات السابقة ({callHistory.length})</span>
              </div>
              <ul className="space-y-2.5 max-h-40 overflow-y-auto">
                {callHistory.map((entry, idx) => (
                  <li
                    key={`${entry.date}-${idx}`}
                    className="rounded-xl bg-slate-50 border border-slate-200/70 px-3.5 py-2.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2 text-slate-500 mb-1">
                      <span className="font-semibold text-slate-700">{entry.servant}</span>
                      <div className="flex items-center gap-2">
                        <span className="tabular-nums">{formatArabicDateTime(entry.date)}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setCallHistory((prev) => prev.filter((_, itemIdx) => itemIdx !== idx))
                          }
                          className="p-1 rounded-lg text-slate-400 hover:text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer"
                          title="حذف هذه الملاحظة من السجل"
                          aria-label="حذف الملاحظة"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <p className="text-slate-700 leading-relaxed">{entry.note}</p>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </form>

        {/* Sticky Footer Save CTA */}
        <div className="px-5 py-4 border-t border-slate-200 bg-slate-50 flex items-center gap-3 pb-safe">
          <button
            type="submit"
            form="quick-update-form"
            disabled={saving}
            className="flex-1 min-h-[48px] flex items-center justify-center gap-2 rounded-xl bg-blue-900 text-white text-sm font-bold hover:bg-blue-800 disabled:opacity-60 transition-colors cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'جاري الحفظ...' : 'حفظ التحديث وإضافته للسجل'}</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[48px] px-5 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            إلغاء
          </button>
        </div>
      </div>
    </div>
  );
};

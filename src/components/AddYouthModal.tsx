import React, { useEffect, useState } from 'react';
import { ChevronDown, UserPlus, X } from 'lucide-react';
import {
  ABSENCE_REASON_CHIPS,
  EMIRATE_CHIPS,
  IN_OUT_UAE_OPTIONS,
  RESIDENCY_OPTIONS,
  TIME_IN_COUNTRY_CHIPS,
  YES_NO_OPTIONS,
  type YouthRecord,
} from '../types/visitation';
import { normalizeDigits, normalizeUAEPhone } from '../utils/helpers';

interface AddYouthModalProps {
  open: boolean;
  servants: string[];
  existingCodes: Set<string>;
  defaultServantName?: string;
  saving: boolean;
  onClose: () => void;
  onAdd: (record: YouthRecord) => Promise<void>;
}

const NEW_SERVANT_SENTINEL = '__NEW_SERVANT__';

function suggestNextCode(existingCodes: Set<string>): string {
  let maxNum = 1000;
  existingCodes.forEach((code) => {
    const num = Number(normalizeDigits(code));
    if (Number.isFinite(num) && num > maxNum) {
      maxNum = Math.floor(num);
    }
  });
  let candidate = maxNum + 1;
  while (existingCodes.has(String(candidate))) {
    candidate += 1;
  }
  return String(candidate);
}

export const AddYouthModal: React.FC<AddYouthModalProps> = ({
  open,
  servants,
  existingCodes,
  defaultServantName,
  saving,
  onClose,
  onAdd,
}) => {
  const [youthCode, setYouthCode] = useState('');
  const [youthName, setYouthName] = useState('');
  const [phone, setPhone] = useState('');
  const [selectedServant, setSelectedServant] = useState('');
  const [customServantName, setCustomServantName] = useState('');
  const [consecutiveAbsent, setConsecutiveAbsent] = useState('0');
  const [lastAttendance, setLastAttendance] = useState('');
  const [inOrOutUae, setInOrOutUae] = useState('داخل الإمارات');
  const [emirateArea, setEmirateArea] = useState('');
  const [absenceReason, setAbsenceReason] = useState('');
  const [residencyStatus, setResidencyStatus] = useState('');
  const [visitRequired, setVisitRequired] = useState('لا');
  const [birthDate, setBirthDate] = useState('');
  const [job, setJob] = useState('');
  const [timeInCountry, setTimeInCountry] = useState('');
  const [confessionFather, setConfessionFather] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setYouthCode(suggestNextCode(existingCodes));
    setYouthName('');
    setPhone('');
    if (defaultServantName && servants.includes(defaultServantName)) {
      setSelectedServant(defaultServantName);
    } else if (servants.length > 0) {
      setSelectedServant(servants[0]);
    } else {
      setSelectedServant(NEW_SERVANT_SENTINEL);
    }
    setCustomServantName('');
    setConsecutiveAbsent('0');
    setLastAttendance('');
    setInOrOutUae('داخل الإمارات');
    setEmirateArea('');
    setAbsenceReason('');
    setResidencyStatus('');
    setVisitRequired('لا');
    setBirthDate('');
    setJob('');
    setTimeInCountry('');
    setConfessionFather('');
    setNotes('');
    setError('');
  }, [open, defaultServantName, servants, existingCodes]);

  if (!open) return null;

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
    setError('');

    const cleanCode = normalizeDigits(youthCode).trim();
    const cleanName = youthName.trim();
    const finalServant =
      selectedServant === NEW_SERVANT_SENTINEL ? customServantName.trim() : selectedServant.trim();

    if (!cleanCode) {
      setError('يرجى إدخال كود الشاب.');
      return;
    }
    if (existingCodes.has(cleanCode)) {
      setError(`كود الشاب (${cleanCode}) مستخدم بالفعل. يرجى اختيار كود آخر.`);
      return;
    }
    if (!cleanName) {
      setError('يرجى إدخال اسم الشاب.');
      return;
    }
    if (!finalServant) {
      setError('يرجى اختيار الخادم المسؤول أو كتابة اسم خادم جديد.');
      return;
    }

    const absentNum = Math.max(0, parseInt(normalizeDigits(consecutiveAbsent), 10) || 0);
    const today = new Date().toISOString().slice(0, 10);

    const newRecord: YouthRecord = {
      week_label: 'إضافة يدوية',
      servant_name: finalServant,
      youth_code: cleanCode,
      youth_name: cleanName,
      phone: normalizeUAEPhone(phone),
      last_attendance: lastAttendance.trim(),
      reference_date: today,
      total_weeks_2026: absentNum,
      attended_count: 0,
      consecutive_absent: absentNum,
      total_absent_2026: absentNum,
      in_or_out_uae: inOrOutUae.trim(),
      emirate_area: emirateArea.trim(),
      absence_reason: absenceReason.trim(),
      another_church: 'لا',
      residency_status: residencyStatus.trim(),
      visit_required: visitRequired.trim() || 'لا',
      birth_date: birthDate.trim(),
      job: job.trim(),
      time_in_country: timeInCountry.trim(),
      confession_father: confessionFather.trim(),
      notes: notes.trim(),
      is_latest_batch: true,
      call_history: [],
      added_at: today,
      updated_at: new Date().toISOString(),
    };

    await onAdd(newRecord);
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

        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-200">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-blue-900/10 text-blue-900 flex items-center justify-center shrink-0">
              <UserPlus className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base sm:text-lg font-bold text-slate-900 truncate">
                إضافة شاب جديد للافتقاد
              </h3>
              <p className="text-xs text-slate-500">إدخال يدوي مباشر بدون الحاجة لملف Excel</p>
            </div>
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

        <form id="add-youth-form" onSubmit={handleSubmit} className="p-5 overflow-y-auto space-y-4">
          {error && (
            <div
              role="alert"
              className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs sm:text-sm font-medium text-rose-800"
            >
              {error}
            </div>
          )}

          {/* Core Identity Fields */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5">
            <div className="sm:col-span-8">
              <label htmlFor="add-youth-name" className="block text-xs font-bold text-slate-700 mb-1.5">
                اسم الشاب <span className="text-rose-600">*</span>
              </label>
              <input
                id="add-youth-name"
                type="text"
                required
                value={youthName}
                onChange={(e) => setYouthName(e.target.value)}
                placeholder="مثال: مينا أشرف عادل"
                className="w-full min-h-[46px] rounded-xl border border-slate-300 px-3.5 text-sm text-slate-900 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/15"
              />
            </div>

            <div className="sm:col-span-4">
              <label htmlFor="add-youth-code" className="block text-xs font-bold text-slate-700 mb-1.5">
                كود الشاب <span className="text-rose-600">*</span>
              </label>
              <input
                id="add-youth-code"
                type="text"
                inputMode="numeric"
                required
                dir="ltr"
                value={youthCode}
                onChange={(e) => setYouthCode(e.target.value)}
                className="w-full min-h-[46px] rounded-xl border border-slate-300 px-3.5 text-center font-code text-sm font-bold text-slate-900 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/15"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="add-youth-phone" className="block text-xs font-bold text-slate-700 mb-1.5">
                رقم التليفون (يُضاف +971 تلقائياً لأرقام الإمارات)
              </label>
              <input
                id="add-youth-phone"
                type="tel"
                dir="ltr"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="501234567 أو +971501234567"
                className="w-full min-h-[46px] rounded-xl border border-slate-300 px-3.5 text-left font-code text-sm text-slate-900 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/15"
              />
            </div>

            <div>
              <label htmlFor="add-youth-servant" className="block text-xs font-bold text-slate-700 mb-1.5">
                الخادم المسؤول <span className="text-rose-600">*</span>
              </label>
              <div className="relative">
                <select
                  id="add-youth-servant"
                  value={selectedServant}
                  onChange={(e) => setSelectedServant(e.target.value)}
                  className="w-full min-h-[46px] appearance-none rounded-xl border border-slate-300 bg-white pr-3.5 pl-10 text-sm font-semibold text-slate-900 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/15"
                >
                  {servants.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                  <option value={NEW_SERVANT_SENTINEL}>+ إضافة اسم خادم جديد...</option>
                </select>
                <ChevronDown className="w-4 h-4 text-slate-500 pointer-events-none absolute left-3 top-1/2 -translate-y-1/2" />
              </div>
            </div>
          </div>

          {selectedServant === NEW_SERVANT_SENTINEL && (
            <div>
              <label htmlFor="add-custom-servant" className="block text-xs font-bold text-slate-700 mb-1.5">
                اسم الخادم الجديد <span className="text-rose-600">*</span>
              </label>
              <input
                id="add-custom-servant"
                type="text"
                required
                value={customServantName}
                onChange={(e) => setCustomServantName(e.target.value)}
                placeholder="اكتب اسم الخادم..."
                className="w-full min-h-[46px] rounded-xl border border-blue-900/40 bg-blue-50/30 px-3.5 text-sm text-slate-900 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/15"
              />
            </div>
          )}

          {/* Personal & Spiritual Info (Job, Birth Date, Time in Country, Confession Father) */}
          <div className="rounded-2xl border border-slate-200/90 bg-slate-50/70 p-3.5 space-y-3">
            <p className="text-xs font-extrabold text-blue-950">البيانات الشخصية والروحية (اختياري)</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="add-youth-job" className="block text-xs font-bold text-slate-700 mb-1">
                  الوظيفة / بيشتغل إيه
                </label>
                <input
                  id="add-youth-job"
                  type="text"
                  value={job}
                  onChange={(e) => setJob(e.target.value)}
                  placeholder="مثال: مهندس، محاسب، مبيعات..."
                  className="w-full min-h-[42px] rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-900 focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="add-youth-birth" className="block text-xs font-bold text-slate-700 mb-1">
                  تاريخ الميلاد (لأعياد الميلاد)
                </label>
                <input
                  id="add-youth-birth"
                  type="date"
                  value={birthDate}
                  onChange={(e) => setBirthDate(e.target.value)}
                  className="w-full min-h-[42px] rounded-xl border border-slate-300 bg-white px-3 text-sm font-code text-slate-900 focus:border-blue-900 focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="add-youth-tenure" className="block text-xs font-bold text-slate-700 mb-1">
                  بقاله قد إيه في البلد
                </label>
                <div className="flex flex-wrap gap-1 mb-1.5">
                  {TIME_IN_COUNTRY_CHIPS.slice(0, 4).map((d) => {
                    const active = timeInCountry === d;
                    return (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setTimeInCountry(active ? '' : d)}
                        className={`min-h-[28px] px-2 rounded-lg border text-[11px] font-bold transition-colors cursor-pointer ${
                          active
                            ? 'border-blue-900 bg-blue-900 text-white'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {d}
                      </button>
                    );
                  })}
                </div>
                <input
                  id="add-youth-tenure"
                  type="text"
                  value={timeInCountry}
                  onChange={(e) => setTimeInCountry(e.target.value)}
                  placeholder="مثال: سنتين / 6 شهور..."
                  className="w-full min-h-[40px] rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-900 focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="add-youth-confession" className="block text-xs font-bold text-slate-700 mb-1">
                  أب الاعتراف
                </label>
                <input
                  id="add-youth-confession"
                  type="text"
                  value={confessionFather}
                  onChange={(e) => setConfessionFather(e.target.value)}
                  placeholder="مثال: أبونا بيشوي / لم يحدد بعد"
                  className="w-full min-h-[42px] rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-900 focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Absence & Attendance Optional Fields */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2 border-t border-slate-100">
            <div>
              <label htmlFor="add-youth-absent" className="block text-xs font-bold text-slate-700 mb-1.5">
                أسابيع الانقطاع المتتالي
              </label>
              <input
                id="add-youth-absent"
                type="number"
                min={0}
                max={52}
                value={consecutiveAbsent}
                onChange={(e) => setConsecutiveAbsent(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm font-code text-slate-900 focus:border-blue-900 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="add-youth-last" className="block text-xs font-bold text-slate-700 mb-1.5">
                آخر حضور سابق (اختياري)
              </label>
              <input
                id="add-youth-last"
                type="date"
                value={lastAttendance}
                onChange={(e) => setLastAttendance(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm font-code text-slate-900 focus:border-blue-900 focus:outline-none"
              />
            </div>
          </div>

          {/* Quick Status Chips */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <p className="text-xs font-bold text-slate-700 mb-1.5">داخل أو خارج الإمارات</p>
              <div className="grid grid-cols-2 gap-2">
                {IN_OUT_UAE_OPTIONS.map((opt) => {
                  const active = inOrOutUae === opt;
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setInOrOutUae(active ? '' : opt)}
                      className={`min-h-[40px] rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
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
              <p className="text-xs font-bold text-slate-700 mb-1.5">زيارة مطلوبة للشاب</p>
              <div className="grid grid-cols-2 gap-2">
                {YES_NO_OPTIONS.map((opt) => {
                  const active = visitRequired === opt;
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setVisitRequired(opt)}
                      className={`min-h-[40px] rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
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

          <div>
            <p className="text-xs font-bold text-slate-700 mb-1.5">الإمارة والمنطقة الحالية (اختياري)</p>
            <div className="flex flex-wrap gap-1.5 mb-2">
              {EMIRATE_CHIPS.map((emirate) => {
                const active = emirateArea.startsWith(emirate);
                return (
                  <button
                    key={emirate}
                    type="button"
                    onClick={() => handleSelectEmirate(emirate)}
                    className={`min-h-[34px] px-2.5 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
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
              placeholder="مثال: دبي - النهدة"
              className="w-full min-h-[42px] rounded-xl border border-slate-300 px-3.5 text-sm text-slate-900 focus:border-blue-900 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <p className="text-xs font-bold text-slate-700 mb-1.5">سبب الغياب (اختياري)</p>
              <div className="flex flex-wrap gap-1.5 mb-2">
                {ABSENCE_REASON_CHIPS.map((reason) => {
                  const active = absenceReason === reason;
                  return (
                    <button
                      key={reason}
                      type="button"
                      onClick={() => setAbsenceReason(active ? '' : reason)}
                      className={`min-h-[32px] px-2.5 rounded-lg border text-[11px] font-bold transition-colors cursor-pointer ${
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
                placeholder="سبب الغياب..."
                className="w-full min-h-[40px] rounded-xl border border-slate-300 px-3 text-xs sm:text-sm text-slate-900 focus:border-blue-900 focus:outline-none"
              />
            </div>

            <div>
              <p className="text-xs font-bold text-slate-700 mb-1.5">اقامة او زيارة (اختياري)</p>
              <div className="grid grid-cols-2 gap-2 mb-2">
                {RESIDENCY_OPTIONS.map((opt) => {
                  const active = residencyStatus === opt;
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setResidencyStatus(active ? '' : opt)}
                      className={`min-h-[40px] rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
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
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="ملاحظات إضافية..."
                className="w-full rounded-xl border border-slate-300 p-2.5 text-xs sm:text-sm text-slate-900 focus:border-blue-900 focus:outline-none"
              />
            </div>
          </div>
        </form>

        <div className="px-5 py-4 border-t border-slate-200 bg-slate-50 flex items-center gap-3 pb-safe">
          <button
            type="submit"
            form="add-youth-form"
            disabled={saving}
            className="flex-1 min-h-[48px] flex items-center justify-center gap-2 rounded-xl bg-blue-900 text-white text-sm font-bold hover:bg-blue-800 disabled:opacity-60 transition-colors cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            <span>{saving ? 'جاري الإضافة...' : 'إضافة الشاب لقائمة الافتقاد'}</span>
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

import React, { useMemo, useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  CalendarDays,
  Check,
  ChevronDown,
  Download,
  FileSpreadsheet,
  KeyRound,
  Pencil,
  RotateCcw,
  Send,
  ShieldCheck,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import type { AppSettings, YouthRecord } from '../types/visitation';
import { isArchivedRecord, isContactedWithinDays, normalizeDigits } from '../utils/helpers';
import { exportArchivedYouthExcel, exportVisitationExcel } from '../utils/excel';
import { getNextWeekLabel, normalizeWeekLabel } from '../utils/weekBatches';
import { ImportExportTab } from './ImportExportTab';

function normalizeArabicKey(val: string): string {
  return val
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .toLowerCase();
}

interface SettingsTabProps {
  settings: AppSettings;
  currentAdminName: string;
  isOnlineDatabase: boolean;
  allRecords: YouthRecord[];
  allServants: string[];
  busyArchiveCode?: string | null;
  onUpdateAdminAccounts: (
    nextAccounts: Record<string, string>,
    options?: { renamedFromTo?: { oldName: string; newName: string }; toastMessage?: string }
  ) => Promise<void>;
  onPublishWeeklyBatch: (youthCodes: string[], weekLabel: string) => Promise<void>;
  onToggleServantWeeklyOnly: (weeklyOnly: boolean) => Promise<void>;
  onApplyImport: (
    mergedAll: YouthRecord[],
    upsertedRows: YouthRecord[],
    markAsLatest: boolean,
    weekLabel?: string,
    newAliases?: Record<string, string>
  ) => Promise<void>;
  onRestoreArchived?: (record: YouthRecord) => Promise<void>;
  onToast: (message: string) => void;
  onResetSampleData: () => Promise<void>;
}

interface SettingsAccordionProps {
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  badge?: React.ReactNode;
  isOpen: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}

const SettingsAccordion: React.FC<SettingsAccordionProps> = ({
  title,
  subtitle,
  icon,
  badge,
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
      className="w-full min-h-[58px] px-3 sm:px-5 py-3 flex items-center justify-between gap-2 text-right cursor-pointer hover:bg-slate-50/70 transition-colors"
    >
      <div className="flex items-center gap-2.5 min-w-0 flex-1">
        <div className="w-9 h-9 rounded-xl bg-blue-900/10 text-blue-900 flex items-center justify-center shrink-0">
          {icon}
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="text-[13px] sm:text-sm font-bold text-slate-900 leading-snug">{title}</h3>
          <p className="text-[11px] text-slate-500 leading-snug mt-0.5">{subtitle}</p>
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

    {isOpen && <div className="border-t border-slate-100 p-3.5 sm:p-5">{children}</div>}
  </section>
);

export const SettingsTab: React.FC<SettingsTabProps> = ({
  settings,
  currentAdminName,
  isOnlineDatabase,
  allRecords,
  allServants,
  busyArchiveCode = null,
  onUpdateAdminAccounts,
  onPublishWeeklyBatch,
  onToggleServantWeeklyOnly,
  onApplyImport,
  onRestoreArchived,
  onToast,
  onResetSampleData,
}) => {
  const [newAdminName, setNewAdminName] = useState('');
  const [newAdminPin, setNewAdminPin] = useState('');
  const [addAdminError, setAddAdminError] = useState('');

  const [editingAdminName, setEditingAdminName] = useState<string | null>(null);
  const [editNameDraft, setEditNameDraft] = useState('');
  const [editPinDraft, setEditPinDraft] = useState('');
  const [editAdminError, setEditAdminError] = useState('');

  const [confirmDeleteAdmin, setConfirmDeleteAdmin] = useState<string | null>(null);
  const [savingAdmins, setSavingAdmins] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  // Weekly batch builder state (filter by consecutive absence count)
  const nextAutoWeekLabel = useMemo(() => getNextWeekLabel(allRecords), [allRecords]);
  const [weeklyLabelDraft, setWeeklyLabelDraft] = useState(() => getNextWeekLabel(allRecords));
  const [minAbsent, setMinAbsent] = useState<string>('2');
  const [maxAbsent, setMaxAbsent] = useState<string>('');
  const [excludeContacted7d, setExcludeContacted7d] = useState(false);
  const [excludeCurrentBatch, setExcludeCurrentBatch] = useState(false);
  const [onlyNoFollowUp, setOnlyNoFollowUp] = useState(false);
  const [publishingWeekly, setPublishingWeekly] = useState(false);
  const [togglingWeeklyMode, setTogglingWeeklyMode] = useState(false);

  // All cards collapsed by default
  const [openCards, setOpenCards] = useState<Record<string, boolean>>({});

  const toggleCard = (key: string) => {
    setOpenCards((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const activeRecords = useMemo(
    () => allRecords.filter((r) => !isArchivedRecord(r)),
    [allRecords]
  );

  const currentWeeklyRecords = useMemo(
    () => activeRecords.filter((r) => r.is_latest_batch),
    [activeRecords]
  );

  const matchedWeeklyRecords = useMemo(() => {
    const minVal = minAbsent.trim() === '' ? 0 : Math.max(0, parseInt(normalizeDigits(minAbsent), 10) || 0);
    const maxVal = maxAbsent.trim() === '' ? null : Math.max(0, parseInt(normalizeDigits(maxAbsent), 10) || 0);

    return activeRecords
      .filter((rec) => {
        const absent = Number(rec.consecutive_absent) || 0;
        if (absent < minVal) return false;
        if (maxVal !== null && absent > maxVal) return false;
        if (onlyNoFollowUp && (rec.call_history || []).length > 0) return false;
        if (excludeContacted7d && isContactedWithinDays(rec, 7)) return false;
        if (excludeCurrentBatch && rec.is_latest_batch) return false;
        return true;
      })
      .sort((a, b) => b.consecutive_absent - a.consecutive_absent);
  }, [activeRecords, minAbsent, maxAbsent, onlyNoFollowUp, excludeContacted7d, excludeCurrentBatch]);

  const matchedWeeklyServantsCount = useMemo(() => {
    const set = new Set<string>();
    matchedWeeklyRecords.forEach((r) => {
      const s = r.servant_name?.trim();
      if (s) set.add(s);
    });
    return set.size;
  }, [matchedWeeklyRecords]);

  const handlePublishWeekly = async () => {
    if (matchedWeeklyRecords.length === 0) return;
    setPublishingWeekly(true);
    try {
      const label = normalizeWeekLabel(weeklyLabelDraft.trim()) || nextAutoWeekLabel;
      await onPublishWeeklyBatch(
        matchedWeeklyRecords.map((r) => r.youth_code),
        label
      );
    } finally {
      setPublishingWeekly(false);
    }
  };

  const adminEntries = useMemo(() => {
    const entries = Object.entries(settings.admin_accounts || {}).filter(
      ([name, pin]) => name.trim() && String(pin).trim()
    );
    if (entries.length === 0) {
      return [['أمين الخدمة', settings.admin_pin || '1234'] as [string, string]];
    }
    return entries;
  }, [settings.admin_accounts, settings.admin_pin]);

  const archivedRecords = useMemo(() => {
    return allRecords
      .filter(isArchivedRecord)
      .sort((a, b) =>
        (b.archived_at || b.archive_requested_at || b.updated_at || '').localeCompare(
          a.archived_at || a.archive_requested_at || a.updated_at || ''
        )
      );
  }, [allRecords]);

  const handleAddAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddAdminError('');

    const cleanName = newAdminName.trim().replace(/\s+/g, ' ');
    const cleanPin = normalizeDigits(newAdminPin).trim();

    if (!cleanName) {
      setAddAdminError('يرجى إدخال اسم أمين الخدمة.');
      return;
    }

    const exists = adminEntries.some(
      ([existingName]) => normalizeArabicKey(existingName) === normalizeArabicKey(cleanName)
    );
    if (exists) {
      setAddAdminError('يوجد أمين خدمة مسجل بهذا الاسم بالفعل.');
      return;
    }

    if (cleanPin.length < 4) {
      setAddAdminError('يجب أن يتكون الرقم السري من 4 أرقام على الأقل.');
      return;
    }

    setSavingAdmins(true);
    try {
      const nextAccounts: Record<string, string> = {
        ...Object.fromEntries(adminEntries),
        [cleanName]: cleanPin,
      };
      await onUpdateAdminAccounts(nextAccounts, {
        toastMessage: `تمت إضافة أمين الخدمة «${cleanName}» بنجاح.`,
      });
      setNewAdminName('');
      setNewAdminPin('');
    } finally {
      setSavingAdmins(false);
    }
  };

  const handleStartEditAdmin = (name: string, pin: string) => {
    setEditingAdminName(name);
    setEditNameDraft(name);
    setEditPinDraft(pin);
    setEditAdminError('');
    setConfirmDeleteAdmin(null);
  };

  const handleSaveEditAdmin = async (oldName: string) => {
    setEditAdminError('');
    const cleanName = editNameDraft.trim().replace(/\s+/g, ' ');
    const cleanPin = normalizeDigits(editPinDraft).trim();

    if (!cleanName) {
      setEditAdminError('اسم أمين الخدمة لا يمكن أن يكون فارغاً.');
      return;
    }

    const collision = adminEntries.some(
      ([existingName]) =>
        existingName !== oldName &&
        normalizeArabicKey(existingName) === normalizeArabicKey(cleanName)
    );
    if (collision) {
      setEditAdminError('يوجد أمين خدمة آخر مسجل بهذا الاسم بالفعل.');
      return;
    }

    if (cleanPin.length < 4) {
      setEditAdminError('يجب أن يتكون الرقم السري من 4 أرقام على الأقل.');
      return;
    }

    setSavingAdmins(true);
    try {
      const nextAccounts = Object.fromEntries(
        adminEntries.map(([name, pin]) =>
          name === oldName ? [cleanName, cleanPin] : [name, pin]
        )
      );
      await onUpdateAdminAccounts(nextAccounts, {
        renamedFromTo: cleanName !== oldName ? { oldName, newName: cleanName } : undefined,
        toastMessage: `تم تحديث بيانات أمين الخدمة «${cleanName}» بنجاح.`,
      });
      setEditingAdminName(null);
    } finally {
      setSavingAdmins(false);
    }
  };

  const handleDeleteAdmin = async (targetName: string) => {
    if (adminEntries.length <= 1 || targetName === currentAdminName) return;
    setSavingAdmins(true);
    try {
      const nextAccounts = Object.fromEntries(
        adminEntries.filter(([name]) => name !== targetName)
      );
      await onUpdateAdminAccounts(nextAccounts, {
        toastMessage: `تم حذف حساب أمين الخدمة «${targetName}».`,
      });
      setConfirmDeleteAdmin(null);
      if (editingAdminName === targetName) {
        setEditingAdminName(null);
      }
    } finally {
      setSavingAdmins(false);
    }
  };

  return (
    <div className="space-y-4 max-w-4xl">
      <div>
        <h2 className="text-lg sm:text-xl font-extrabold text-slate-900">البيانات والإعدادات</h2>
        <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
          اضغط على أي قسم لفتحه — الاستيراد والتصدير، الأرشيف، وإعدادات الدخول لأمين الخدمة
        </p>
      </div>

      <div className="space-y-2.5">
        {/* 0. Weekly Batch Control for Servants (Collapsed by default) */}
        <SettingsAccordion
          title="دفعة الأسبوع الجديد للخدام (حسب الغياب)"
          subtitle="تحديد الأسماء الجديدة التي تظهر للخدام هذا الأسبوع فقط مع بقاء كل الشباب عند الأدمن"
          icon={<CalendarDays className="w-4 h-4 sm:w-5 sm:h-5" />}
          badge={
            <span className="font-code text-[11px] font-extrabold text-amber-800 bg-amber-50 border border-amber-200/80 px-2 py-0.5 rounded-lg whitespace-nowrap">
              {currentWeeklyRecords.length} للخدام
            </span>
          }
          isOpen={Boolean(openCards.weekly)}
          onToggle={() => toggleCard('weekly')}
        >
          <div className="space-y-3.5">
            {/* Live Servant Visibility Mode Toggle */}
            <div className="rounded-xl bg-blue-950/[0.03] border border-blue-900/15 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-extrabold text-blue-950">
                  {settings.servant_weekly_only
                    ? 'وضع الأسبوع الجديد مفعّل للخدام'
                    : 'الخدام يرون كل الشباب المسندين لهم'}
                </p>
                <p className="text-[11px] text-slate-600 mt-0.5 tabular-nums">
                  {settings.active_week_label ? `الأسبوع الحالي: ${settings.active_week_label} · ` : ''}
                  يظهر للخدام الآن{' '}
                  <strong className="text-blue-900">
                    {settings.servant_weekly_only ? currentWeeklyRecords.length : activeRecords.length}
                  </strong>{' '}
                  من أصل <strong className="text-slate-900">{activeRecords.length}</strong> شاب نشط في لوحة الأدمن
                </p>
              </div>
              <button
                type="button"
                disabled={togglingWeeklyMode}
                onClick={async () => {
                  setTogglingWeeklyMode(true);
                  try {
                    await onToggleServantWeeklyOnly(!settings.servant_weekly_only);
                  } finally {
                    setTogglingWeeklyMode(false);
                  }
                }}
                className={`min-h-[36px] px-3.5 rounded-xl text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  settings.servant_weekly_only
                    ? 'bg-emerald-700 text-white hover:bg-emerald-800'
                    : 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-50'
                }`}
              >
                {settings.servant_weekly_only
                  ? 'مفعّل: الأسبوع الجديد فقط'
                  : 'تفعيل وضع الأسبوع الجديد فقط'}
              </button>
            </div>

            {/* Build Weekly Batch by Absence Count */}
            <div className="rounded-xl bg-slate-50/90 border border-slate-200/80 p-3.5 space-y-3">
              <div>
                <p className="text-xs font-extrabold text-slate-900">
                  تجهيز دفعة الأسبوع الجديد حسب عدد أسابيع الانقطاع
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  اختر نطاق الغياب لإظهار أسماء جديدة فقط للخدام أو تصديرها في ملف Excel
                </p>
              </div>

              {/* Week Label */}
              <div className="flex flex-col sm:flex-row sm:items-center gap-1.5">
                <label
                  htmlFor="weekly-batch-label"
                  className="text-[11px] font-bold text-slate-700 whitespace-nowrap sm:w-28 shrink-0"
                >
                  اسم الأسبوع:
                </label>
                <input
                  id="weekly-batch-label"
                  type="text"
                  value={weeklyLabelDraft}
                  onChange={(e) => setWeeklyLabelDraft(e.target.value)}
                  placeholder="مثال: الأسبوع الثاني — 14 ديسمبر"
                  className="flex-1 min-h-[38px] rounded-xl border border-slate-300 bg-white px-3 text-xs sm:text-sm font-semibold text-slate-900 focus:border-blue-900 focus:outline-none"
                />
              </div>

              {/* Quick Absence Count Presets */}
              <div className="space-y-1.5">
                <span className="block text-[11px] font-bold text-slate-600">
                  عدد مرات الغياب المتتالي (أسابيع الانقطاع):
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { label: 'غياب 2–3 أسابيع', min: '2', max: '3' },
                    { label: 'غياب 4+ أسابيع', min: '4', max: '' },
                    { label: 'غياب 2+ أسابيع', min: '2', max: '' },
                    { label: 'غياب 1+ أسبوع', min: '1', max: '' },
                    { label: 'كل الشباب النشطين', min: '0', max: '' },
                  ].map((preset) => {
                    const active = minAbsent === preset.min && maxAbsent === preset.max;
                    return (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => {
                          setMinAbsent(preset.min);
                          setMaxAbsent(preset.max);
                        }}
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
              </div>

              {/* Custom Min / Max Absence Range */}
              <div className="grid grid-cols-2 gap-2">
                <label className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-1.5">
                  <span className="text-[11px] font-bold text-slate-600 whitespace-nowrap">من (أسابيع)</span>
                  <input
                    type="number"
                    min={0}
                    max={52}
                    dir="ltr"
                    value={minAbsent}
                    onChange={(e) => setMinAbsent(e.target.value)}
                    className="w-14 text-center font-code text-xs font-extrabold text-slate-900 focus:outline-none"
                  />
                </label>
                <label className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-1.5">
                  <span className="text-[11px] font-bold text-slate-600 whitespace-nowrap">إلى (اختياري)</span>
                  <input
                    type="number"
                    min={0}
                    max={52}
                    dir="ltr"
                    placeholder="∞"
                    value={maxAbsent}
                    onChange={(e) => setMaxAbsent(e.target.value)}
                    className="w-14 text-center font-code text-xs font-extrabold text-slate-900 focus:outline-none"
                  />
                </label>
              </div>

              {/* Smart Freshness Checkboxes */}
              <div className="space-y-1.5 pt-0.5">
                <label className="flex items-center gap-2 text-[11px] font-bold text-slate-700 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={onlyNoFollowUp}
                    onChange={(e) => setOnlyNoFollowUp(e.target.checked)}
                    className="w-4 h-4 rounded accent-amber-600 shrink-0"
                  />
                  <span>بدون متابعة فقط (الأسماء الجديدة التي لم يُسجَّل لها تواصل بعد)</span>
                </label>
                <label className="flex items-center gap-2 text-[11px] font-bold text-slate-700 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={excludeCurrentBatch}
                    onChange={(e) => setExcludeCurrentBatch(e.target.checked)}
                    className="w-4 h-4 rounded accent-blue-900 shrink-0"
                  />
                  <span>أسماء جديدة فقط (استبعاد شباب دفعة الأسبوع الحالي)</span>
                </label>
                <label className="flex items-center gap-2 text-[11px] font-bold text-slate-700 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={excludeContacted7d}
                    onChange={(e) => setExcludeContacted7d(e.target.checked)}
                    className="w-4 h-4 rounded accent-blue-900 shrink-0"
                  />
                  <span>استبعاد من تم التواصل معهم خلال آخر 7 أيام</span>
                </label>
              </div>

              {/* Preview & Actions */}
              <div className="rounded-xl bg-white border border-slate-200/90 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="text-xs">
                  <p className="font-extrabold text-slate-900 tabular-nums">
                    المطابق للدفعة الجديدة:{' '}
                    <span className="text-blue-900 font-code text-sm">{matchedWeeklyRecords.length}</span> شاب
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                    موزّعون على {matchedWeeklyServantsCount} خادم — باقي الشباب يبقون في صفحة الأدمن كالمعتاد
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={matchedWeeklyRecords.length === 0}
                    onClick={() => {
                      const label = weeklyLabelDraft.trim() || 'الأسبوع_الجديد';
                      const stamped = matchedWeeklyRecords.map((r) => ({ ...r, week_label: label }));
                      exportVisitationExcel(stamped, `راعينا_${label.replace(/\s+/g, '_')}`);
                      onToast(
                        `تم تصدير دفعة الأسبوع الجديد (${matchedWeeklyRecords.length} شاب) إلى ملف Excel.`
                      );
                    }}
                    className="min-h-[38px] px-3 rounded-xl border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 disabled:opacity-45 text-xs font-bold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 shrink-0" />
                    <span>تصدير Excel</span>
                  </button>
                  <button
                    type="button"
                    disabled={publishingWeekly || matchedWeeklyRecords.length === 0}
                    onClick={() => void handlePublishWeekly()}
                    className="min-h-[38px] px-3.5 rounded-xl bg-blue-900 text-white hover:bg-blue-800 disabled:opacity-45 text-xs font-bold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5 shrink-0" />
                    <span>{publishingWeekly ? 'جاري التفعيل...' : 'اعتماد وإظهار للخدام'}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </SettingsAccordion>

        {/* 1. Smart Excel Import & Export Card (Collapsed by default) */}
        <SettingsAccordion
          title="الاستيراد الذكي والتصدير (Excel)"
          subtitle="رفع ملف إكسل أسبوعي جديد للخدام مع حماية المكرر، أو تصدير بيانات البرنامج"
          icon={<FileSpreadsheet className="w-4 h-4 sm:w-5 sm:h-5" />}
          badge={
            <span className="font-code text-[11px] font-extrabold text-blue-900 bg-blue-50 border border-blue-200/80 px-2 py-0.5 rounded-lg whitespace-nowrap">
              {allRecords.length} سجل
            </span>
          }
          isOpen={Boolean(openCards.excel)}
          onToggle={() => toggleCard('excel')}
        >
          <ImportExportTab
            embedded
            allRecords={allRecords}
            allServants={allServants}
            settings={settings}
            onApplyImport={onApplyImport}
            onToggleServantWeeklyOnly={onToggleServantWeeklyOnly}
            onToast={onToast}
          />
        </SettingsAccordion>

        {/* 2. Dedicated Archive Card (Collapsed by default) */}
        <SettingsAccordion
          title="الأرشيف"
          subtitle="الشباب المنقولين للأرشيف بتاريخ وسبب النقل مع التصدير كـ Excel"
          icon={<Archive className="w-4 h-4 sm:w-5 sm:h-5" />}
          badge={
            <span
              className={`font-code text-[11px] font-extrabold px-2 py-0.5 rounded-lg border whitespace-nowrap ${
                archivedRecords.length > 0
                  ? 'text-slate-800 bg-slate-100 border-slate-300'
                  : 'text-slate-500 bg-slate-50 border-slate-200'
              }`}
            >
              {archivedRecords.length} شاب
            </span>
          }
          isOpen={Boolean(openCards.archive)}
          onToggle={() => toggleCard('archive')}
        >
          <div className="space-y-3">
            {/* Archive Header & Export Button */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 rounded-xl bg-slate-50 border border-slate-200/80 p-3">
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-extrabold text-slate-900">
                  سجل الشباب المنقولين للأرشيف ({archivedRecords.length})
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  يوضح تاريخ النقل للأرشيف والسبب مع إمكانية التصدير أو الاسترجاع
                </p>
              </div>
              <button
                type="button"
                disabled={archivedRecords.length === 0}
                onClick={() => {
                  exportArchivedYouthExcel(archivedRecords);
                  onToast(`تم تصدير قائمة الأرشيف (${archivedRecords.length} شاب) إلى ملف Excel.`);
                }}
                className="min-h-[38px] px-3.5 rounded-xl bg-blue-900 text-white text-xs font-bold hover:bg-blue-800 disabled:opacity-45 transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 shrink-0" />
                <span>تصدير الأرشيف (Excel)</span>
              </button>
            </div>

            {archivedRecords.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 py-7 px-4 text-center">
                <Archive className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                <p className="text-xs sm:text-sm font-bold text-slate-700">
                  لا يوجد شباب في الأرشيف حالياً
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  أي شاب تتم الموافقة على نقله للأرشيف سيظهر هنا مع تاريخ وسبب النقل.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 rounded-xl border border-slate-200/80 bg-white overflow-hidden">
                {archivedRecords.map((rec) => {
                  const archiveDate =
                    rec.archived_at ||
                    rec.archive_requested_at ||
                    (rec.updated_at ? rec.updated_at.slice(0, 10) : 'غير مسجل');
                  const isBusy = busyArchiveCode === rec.youth_code;

                  return (
                    <div
                      key={rec.youth_code}
                      className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-slate-50/70 transition-colors"
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-xs sm:text-sm font-extrabold text-slate-900">
                            {rec.youth_name}
                          </span>
                          <span className="font-code text-[10px] font-semibold text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded-md">
                            #{rec.youth_code}
                          </span>
                          {rec.servant_name && (
                            <span className="text-[10px] font-semibold text-blue-900 bg-blue-50 border border-blue-200/70 px-1.5 py-0.5 rounded-md">
                              {rec.servant_name}
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-600">
                          <span>
                            تاريخ النقل:{' '}
                            <strong dir="ltr" className="font-code text-slate-800">
                              {archiveDate}
                            </strong>
                          </span>
                          <span>
                            السبب:{' '}
                            <strong className="text-rose-700 font-semibold">
                              {rec.archive_reason || 'غير محدد'}
                            </strong>
                          </span>
                        </div>
                      </div>

                      {onRestoreArchived && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void onRestoreArchived(rec)}
                          className="min-h-[34px] px-3 rounded-xl border border-blue-900/20 bg-blue-50/70 text-blue-900 hover:bg-blue-100/70 disabled:opacity-50 text-[11px] font-bold flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 self-start sm:self-center cursor-pointer"
                        >
                          <ArchiveRestore className="w-3.5 h-3.5 shrink-0" />
                          <span>{isBusy ? 'جاري الاسترجاع...' : 'استرجاع'}</span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </SettingsAccordion>

        {/* 3. Multi-Admin Accounts & PINs Card (Collapsed by default) */}
        <SettingsAccordion
          title="حسابات أمناء الخدمة (الإدارة)"
          subtitle="إضافة أكثر من أمين خدمة باسم ورقم سري خاص لكل منهم"
          icon={<ShieldCheck className="w-4 h-4 sm:w-5 sm:h-5" />}
          badge={
            <span className="font-code text-[11px] font-extrabold text-blue-900 bg-blue-50 border border-blue-200/80 px-2 py-0.5 rounded-lg whitespace-nowrap">
              {adminEntries.length} أمين
            </span>
          }
          isOpen={Boolean(openCards.pin)}
          onToggle={() => toggleCard('pin')}
        >
          <div className="space-y-4">
            {/* Existing Admins List */}
            <div className="divide-y divide-slate-100 rounded-xl border border-slate-200/80 bg-white overflow-hidden">
              {adminEntries.map(([adminName, adminPin]) => {
                const isCurrent = adminName === currentAdminName;
                const isEditing = editingAdminName === adminName;
                const canDelete = adminEntries.length > 1 && !isCurrent;

                return (
                  <div key={adminName} className="p-3 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-xs sm:text-sm font-extrabold text-slate-900 truncate">
                            {adminName}
                          </span>
                          {isCurrent && (
                            <span className="text-[10px] font-bold text-amber-800 bg-amber-50 border border-amber-200/80 px-1.5 py-0.5 rounded-md whitespace-nowrap">
                              الحالي
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1">
                          <KeyRound className="w-3 h-3 text-slate-400 shrink-0" />
                          <span>الرقم السري:</span>
                          <span dir="ltr" className="font-code font-bold text-slate-700 tracking-wider">
                            {adminPin}
                          </span>
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {!isEditing ? (
                          <button
                            type="button"
                            onClick={() => handleStartEditAdmin(adminName, adminPin)}
                            className="min-h-[34px] px-2.5 rounded-lg border border-slate-200 bg-slate-50 text-slate-700 hover:bg-blue-50 hover:text-blue-900 hover:border-blue-200 text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5 shrink-0" />
                            <span>تعديل</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setEditingAdminName(null)}
                            className="min-h-[34px] px-2.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5 shrink-0" />
                            <span>إلغاء</span>
                          </button>
                        )}

                        {canDelete && confirmDeleteAdmin !== adminName && (
                          <button
                            type="button"
                            onClick={() => {
                              setConfirmDeleteAdmin(adminName);
                              setEditingAdminName(null);
                            }}
                            aria-label={`حذف ${adminName}`}
                            title="حذف أمين الخدمة"
                            className="min-h-[34px] min-w-[34px] rounded-lg border border-rose-200 bg-rose-50/70 text-rose-700 hover:bg-rose-100 flex items-center justify-center transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Inline Edit Panel */}
                    {isEditing && (
                      <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3 space-y-2.5">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <div>
                            <label className="block text-[11px] font-bold text-slate-600 mb-1">
                              اسم أمين الخدمة
                            </label>
                            <input
                              type="text"
                              value={editNameDraft}
                              onChange={(e) => setEditNameDraft(e.target.value)}
                              className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 text-xs sm:text-sm font-semibold text-slate-900 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/15"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-bold text-slate-600 mb-1">
                              الرقم السري (4 أرقام على الأقل)
                            </label>
                            <input
                              type="text"
                              inputMode="numeric"
                              maxLength={8}
                              dir="ltr"
                              value={editPinDraft}
                              onChange={(e) => setEditPinDraft(e.target.value)}
                              className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 text-center font-code text-sm font-bold tracking-[0.25em] text-slate-900 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/15"
                            />
                          </div>
                        </div>
                        {editAdminError && (
                          <p className="text-[11px] font-semibold text-rose-700">{editAdminError}</p>
                        )}
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingAdminName(null)}
                            className="min-h-[36px] px-3 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                          >
                            إلغاء
                          </button>
                          <button
                            type="button"
                            disabled={savingAdmins}
                            onClick={() => void handleSaveEditAdmin(adminName)}
                            className="min-h-[36px] px-4 rounded-lg bg-blue-900 text-white text-xs font-bold hover:bg-blue-800 disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5 shrink-0" />
                            <span>حفظ التعديل</span>
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Inline 2-step Delete Confirmation */}
                    {confirmDeleteAdmin === adminName && (
                      <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2.5 flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs font-bold text-rose-900">
                          هل تريد حذف حساب «{adminName}» من الإدارة؟
                        </p>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={savingAdmins}
                            onClick={() => void handleDeleteAdmin(adminName)}
                            className="min-h-[32px] px-3 rounded-lg bg-rose-700 text-white text-[11px] font-bold hover:bg-rose-800 disabled:opacity-50 cursor-pointer"
                          >
                            تأكيد الحذف
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteAdmin(null)}
                            className="min-h-[32px] px-3 rounded-lg border border-rose-200 bg-white text-[11px] font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                          >
                            إلغاء
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Add New Admin Form */}
            <form
              onSubmit={handleAddAdmin}
              className="rounded-xl bg-slate-50/90 border border-slate-200/80 p-3.5 space-y-2.5"
            >
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-800">
                <UserPlus className="w-4 h-4 text-blue-900 shrink-0" />
                <span>إضافة أمين خدمة جديد</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                <input
                  type="text"
                  value={newAdminName}
                  onChange={(e) => {
                    setNewAdminName(e.target.value);
                    setAddAdminError('');
                  }}
                  placeholder="اسم أمين الخدمة (مثال: مينا محسن)"
                  className="sm:col-span-6 min-h-[42px] rounded-xl border border-slate-300 bg-white px-3 text-xs sm:text-sm font-semibold text-slate-900 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/15"
                />
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={8}
                  dir="ltr"
                  value={newAdminPin}
                  onChange={(e) => {
                    setNewAdminPin(e.target.value);
                    setAddAdminError('');
                  }}
                  placeholder="الرقم السري (4+ أرقام)"
                  className="sm:col-span-3 min-h-[42px] rounded-xl border border-slate-300 bg-white px-3 text-center font-code text-sm font-bold tracking-[0.2em] text-slate-900 placeholder:tracking-normal placeholder:font-sans placeholder:font-medium placeholder:text-xs focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/15"
                />
                <button
                  type="submit"
                  disabled={savingAdmins}
                  className="sm:col-span-3 min-h-[42px] px-4 rounded-xl bg-blue-900 text-white text-xs sm:text-sm font-bold hover:bg-blue-800 disabled:opacity-50 transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <UserPlus className="w-4 h-4 shrink-0" />
                  <span>إضافة</span>
                </button>
              </div>
              {addAdminError && (
                <p className="text-[11px] font-semibold text-rose-700">{addAdminError}</p>
              )}
            </form>
          </div>
        </SettingsAccordion>

        {/* 4. Reset Local Sample Data (Preview Mode Only, Collapsed by default) */}
        {!isOnlineDatabase && (
          <SettingsAccordion
            title="بيانات المعاينة المحلية"
            subtitle="استعادة البيانات التجريبية الافتراضية في وضع المعاينة المحلي"
            icon={<RotateCcw className="w-5 h-5" />}
            isOpen={Boolean(openCards.sample)}
            onToggle={() => toggleCard('sample')}
          >
            <div className="space-y-3">
              <p className="text-xs text-slate-500">
                في وضع المعاينة المحلي، يمكنك استعادة البيانات التجريبية الافتراضية في أي وقت.
              </p>
              {!confirmReset ? (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="min-h-[44px] px-4 rounded-xl border border-slate-300 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>استعادة البيانات التجريبية الافتراضية</span>
                </button>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      await onResetSampleData();
                      setConfirmReset(false);
                    }}
                    className="min-h-[44px] px-4 rounded-xl bg-rose-700 text-white text-xs sm:text-sm font-bold hover:bg-rose-800 cursor-pointer"
                  >
                    تأكيد الاستعادة
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="min-h-[44px] px-4 rounded-xl border border-slate-300 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    إلغاء
                  </button>
                </div>
              )}
            </div>
          </SettingsAccordion>
        )}
      </div>
    </div>
  );
};

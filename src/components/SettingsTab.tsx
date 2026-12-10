import React, { useMemo, useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  Check,
  ChevronDown,
  Download,
  FileSpreadsheet,
  KeyRound,
  RotateCcw,
} from 'lucide-react';
import type { AppSettings, YouthRecord } from '../types/visitation';
import { isArchivedRecord, normalizeDigits } from '../utils/helpers';
import { exportArchivedYouthExcel } from '../utils/excel';
import { ImportExportTab } from './ImportExportTab';

interface SettingsTabProps {
  settings: AppSettings;
  isOnlineDatabase: boolean;
  allRecords: YouthRecord[];
  allServants: string[];
  busyArchiveCode?: string | null;
  onUpdateAdminPin: (newPin: string) => Promise<void>;
  onApplyImport: (
    mergedAll: YouthRecord[],
    upsertedRows: YouthRecord[],
    markAsLatest: boolean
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
  isOnlineDatabase,
  allRecords,
  allServants,
  busyArchiveCode = null,
  onUpdateAdminPin,
  onApplyImport,
  onRestoreArchived,
  onToast,
  onResetSampleData,
}) => {
  const [newAdminPin, setNewAdminPin] = useState(settings.admin_pin || '1234');
  const [pinSaved, setPinSaved] = useState(false);
  const [pinError, setPinError] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);

  // All cards collapsed by default
  const [openCards, setOpenCards] = useState<Record<string, boolean>>({});

  const toggleCard = (key: string) => {
    setOpenCards((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const archivedRecords = useMemo(() => {
    return allRecords
      .filter(isArchivedRecord)
      .sort((a, b) =>
        (b.archived_at || b.archive_requested_at || b.updated_at || '').localeCompare(
          a.archived_at || a.archive_requested_at || a.updated_at || ''
        )
      );
  }, [allRecords]);

  const handleSaveAdminPin = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinError('');
    const clean = normalizeDigits(newAdminPin).trim();
    if (clean.length < 4) {
      setPinError('يجب أن يتكون الرقم السري من 4 أرقام على الأقل.');
      return;
    }
    await onUpdateAdminPin(clean);
    setPinSaved(true);
    setTimeout(() => setPinSaved(false), 2500);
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
        {/* 1. Smart Excel Import & Export Card (Collapsed by default) */}
        <SettingsAccordion
          title="الاستيراد الذكي والتصدير (Excel)"
          subtitle="إضافة شباب جدد مع حماية المكرر أو تصدير بيانات البرنامج"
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

        {/* 3. Admin PIN Card (Collapsed by default) */}
        <SettingsAccordion
          title="الرقم السري لأمين الخدمة"
          subtitle="تعديل رمز الدخول لصلاحيات الإدارة"
          icon={<KeyRound className="w-4 h-4 sm:w-5 sm:h-5" />}
          isOpen={Boolean(openCards.pin)}
          onToggle={() => toggleCard('pin')}
        >
          <form onSubmit={handleSaveAdminPin} className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              inputMode="numeric"
              maxLength={8}
              value={newAdminPin}
              onChange={(e) => setNewAdminPin(e.target.value)}
              dir="ltr"
              className="flex-1 min-h-[46px] rounded-xl border border-slate-300 px-4 text-center font-code text-base font-bold tracking-[0.3em] text-slate-900 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/15"
            />
            <button
              type="submit"
              className="min-h-[46px] px-6 rounded-xl bg-blue-900 text-white text-sm font-bold hover:bg-blue-800 transition-colors flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
            >
              {pinSaved ? <Check className="w-4 h-4" /> : null}
              <span>{pinSaved ? 'تم تحديث الرقم السري' : 'حفظ الرقم السري'}</span>
            </button>
          </form>
          {pinError && <p className="text-xs text-rose-700 mt-2">{pinError}</p>}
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

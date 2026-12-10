import React, { useState } from 'react';
import { Check, ChevronDown, FileSpreadsheet, KeyRound, RotateCcw } from 'lucide-react';
import type { AppSettings, YouthRecord } from '../types/visitation';
import { normalizeDigits } from '../utils/helpers';
import { ImportExportTab } from './ImportExportTab';

interface SettingsTabProps {
  settings: AppSettings;
  isOnlineDatabase: boolean;
  allRecords: YouthRecord[];
  allServants: string[];
  onUpdateAdminPin: (newPin: string) => Promise<void>;
  onApplyImport: (
    mergedAll: YouthRecord[],
    upsertedRows: YouthRecord[],
    markAsLatest: boolean
  ) => Promise<void>;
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

    {isOpen && <div className="border-t border-slate-100 p-4 sm:p-5">{children}</div>}
  </section>
);

export const SettingsTab: React.FC<SettingsTabProps> = ({
  settings,
  isOnlineDatabase,
  allRecords,
  allServants,
  onUpdateAdminPin,
  onApplyImport,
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
          اضغط على أي قسم لفتحه — الاستيراد والتصدير وإعدادات الدخول لأمين الخدمة
        </p>
      </div>

      <div className="space-y-2.5">
        {/* 1. Smart Excel Import & Export Card (Collapsed by default) */}
        <SettingsAccordion
          title="الاستيراد الذكي والتصدير (Excel)"
          subtitle="رفع كشف الأسبوع أو تصدير بيانات البرنامج"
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

        {/* 2. Admin PIN Card (Collapsed by default) */}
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

        {/* 3. Reset Local Sample Data (Preview Mode Only, Collapsed by default) */}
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

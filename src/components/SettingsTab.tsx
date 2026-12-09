import React, { useState } from 'react';
import { Check, Database, KeyRound, RotateCcw, Smartphone } from 'lucide-react';
import type { AppSettings } from '../types/visitation';
import { normalizeDigits } from '../utils/helpers';
import { PWAInstallButton } from './PWAInstallButton';

interface SettingsTabProps {
  settings: AppSettings;
  isOnlineDatabase: boolean;
  onUpdateAdminPin: (newPin: string) => Promise<void>;
  onOpenSqlModal: () => void;
  onResetSampleData: () => Promise<void>;
}

export const SettingsTab: React.FC<SettingsTabProps> = ({
  settings,
  isOnlineDatabase,
  onUpdateAdminPin,
  onOpenSqlModal,
  onResetSampleData,
}) => {
  const [newAdminPin, setNewAdminPin] = useState(settings.admin_pin || '1234');
  const [pinSaved, setPinSaved] = useState(false);
  const [pinError, setPinError] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);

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
    <div className="space-y-6 max-w-3xl">
      <div>
        <h2 className="text-xl font-bold text-slate-900">إعدادات النظام وقاعدة البيانات</h2>
        <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
          تغيير الرقم السري لأمين الخدمة، وتجهيز قاعدة بيانات Supabase، وتثبيت تطبيق راعِينا
        </p>
      </div>

      {/* Admin PIN Settings */}
      <section className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-xl bg-blue-900/10 text-blue-900 flex items-center justify-center shrink-0">
            <KeyRound className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">الرقم السري لأمين الخدمة (Admin PIN)</h3>
            <p className="text-xs text-slate-500">يُستخدم للدخول لصلاحيات الإدارة والاستيراد والتحليلات</p>
          </div>
        </div>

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
      </section>

      {/* Supabase SQL Configuration */}
      <section className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-600/10 text-amber-700 flex items-center justify-center shrink-0">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                إعدادات قاعدة البيانات (Supabase SQL)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {isOnlineDatabase
                  ? 'التطبيق متصل حالياً بقاعدة بيانات Supabase للمزامنة الأونلاين.'
                  : 'يعمل حالياً في وضع المعاينة المحلي (localStorage). اربط Supabase عبر متغيرات البيئة في Vercel.'}
              </p>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenSqlModal}
          className="min-h-[46px] px-5 rounded-xl bg-slate-900 text-white text-sm font-bold hover:bg-slate-800 transition-colors flex items-center gap-2 cursor-pointer"
        >
          <Database className="w-4 h-4" />
          <span>عرض ونسخ كود إنشاء الجداول (Supabase SQL)</span>
        </button>
      </section>

      {/* PWA Installation Section */}
      <section className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-900/10 text-blue-900 flex items-center justify-center shrink-0">
            <Smartphone className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">تثبيت تطبيق راعِينا على الهاتف (PWA)</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              يمكن للخدام تثبيت التطبيق على الشاشة الرئيسية لأندرويد وآيفون للوصول السريع بملء الشاشة.
            </p>
          </div>
        </div>
        <div className="max-w-xs">
          <PWAInstallButton variant="full" showFallbackHint />
        </div>
      </section>

      {/* Reset Local Sample Data (Preview Mode Only) */}
      {!isOnlineDatabase && (
        <section className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6">
          <h3 className="text-base font-bold text-slate-900">بيانات المعاينة المحلية</h3>
          <p className="text-xs text-slate-500 mt-1 mb-4">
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
        </section>
      )}
    </div>
  );
};



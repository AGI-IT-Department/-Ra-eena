import React, { useState } from 'react';
import { KeyRound, ShieldCheck, User, Users } from 'lucide-react';
import type { AppSettings, AuthSession } from '../types/visitation';
import { normalizeDigits } from '../utils/helpers';
import { RaeenaLogo } from './RaeenaLogo';
import { PWAInstallButton } from './PWAInstallButton';

interface LoginScreenProps {
  servants: string[];
  settings: AppSettings;
  isLocalPreview: boolean;
  onLogin: (session: AuthSession) => void;
}

function normalizeArabicName(input: string): string {
  return input
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .toLowerCase();
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  servants,
  settings,
  isLocalPreview,
  onLogin,
}) => {
  const [activeTab, setActiveTab] = useState<'servant' | 'admin'>('servant');
  const [servantNameInput, setServantNameInput] = useState('');
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const normalizedPin = normalizeDigits(pin).trim();

    if (activeTab === 'servant') {
      const typed = servantNameInput.trim();
      if (!typed) {
        setError('يرجى كتابة اسم الخادم.');
        return;
      }

      if (servants.length === 0) {
        setError('لا يوجد خدام مسجلون بعد. يرجى الدخول بحساب الإدارة لإضافة الخدام أولاً.');
        return;
      }

      const normTyped = normalizeArabicName(typed);
      const matchedServant = servants.find((s) => normalizeArabicName(s) === normTyped);

      if (!matchedServant) {
        setError('اسم الخادم أو الرقم السري غير صحيح. تأكد من البيانات المرسلة لك.');
        return;
      }

      const expectedPin = settings.servant_pins[matchedServant] || '0000';
      if (normalizedPin !== expectedPin) {
        setError('اسم الخادم أو الرقم السري غير صحيح. تأكد من البيانات المرسلة لك.');
        return;
      }

      onLogin({ role: 'servant', servantName: matchedServant });
    } else {
      const expectedAdminPin = settings.admin_pin || '1234';
      if (normalizedPin !== expectedAdminPin) {
        setError('الرقم السري لأمين الخدمة غير صحيح.');
        return;
      }
      onLogin({ role: 'admin' });
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {isLocalPreview && (
        <div className="bg-amber-50 border-b border-amber-200/80 px-4 py-2 text-center text-xs font-medium text-amber-900">
          وضع المعاينة المحلي - اربط Supabase للمزامنة الأونلاين
        </div>
      )}

      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 max-w-6xl w-full mx-auto items-center px-4 py-8 sm:px-6 lg:gap-12">
        {/* Pastoral Identity Panel */}
        <section className="lg:col-span-6 flex flex-col items-center lg:items-start text-center lg:text-right mb-8 lg:mb-0">
          <div className="flex items-center gap-4 mb-5">
            <RaeenaLogo size={68} className="shadow-md rounded-[22px] shrink-0" />
            <div className="text-right">
              <h1 className="text-3xl sm:text-4xl font-extrabold text-blue-950 tracking-tight">
                راعِينا <span className="text-amber-600 font-bold text-2xl sm:text-3xl">| Ra&apos;eena</span>
              </h1>
              <p className="text-sm sm:text-base font-semibold text-amber-700 mt-1">
                &laquo;أَنَا هُوَ الرَّاعِي الصَّالِحُ&raquo;
              </p>
            </div>
          </div>

          <p className="text-slate-600 text-sm sm:text-base leading-relaxed max-w-lg mb-6">
            نظام راعِينا لمتابعة افتقاد الشباب الكنسي — يجمع بيانات الخدام والشباب في مكان واحد مع
            التواصل السريع عبر واتساب، وحفظ جهات الاتصال، واستيراد وتصدير كشوفات الإكسل بسلاسة.
          </p>

          <div className="hidden lg:grid grid-cols-3 gap-5 w-full max-w-lg pt-6 border-t border-slate-200/90 text-right">
            <div>
              <p className="text-lg font-bold text-blue-950 tabular-nums">18</p>
              <p className="text-xs text-slate-500 mt-0.5">عمود إكسل مطابق</p>
            </div>
            <div>
              <p className="text-lg font-bold text-blue-950">ضغطة واحدة</p>
              <p className="text-xs text-slate-500 mt-0.5">واتساب واتصال وـ vCard</p>
            </div>
            <div>
              <p className="text-lg font-bold text-blue-950">تطبيق PWA</p>
              <p className="text-xs text-slate-500 mt-0.5">يعمل على أندرويد وآيفون</p>
            </div>
          </div>

          <div className="mt-5 w-full max-w-xs lg:w-auto">
            <PWAInstallButton variant="full" showFallbackHint />
          </div>
        </section>

        {/* Login Form Card */}
        <section className="lg:col-span-6 w-full max-w-md mx-auto">
          <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm p-6 sm:p-8">
            <div className="mb-6">
              <h2 className="text-xl font-bold text-slate-900">تسجيل الدخول للخدمة</h2>
              <p className="text-xs sm:text-sm text-slate-500 mt-1">
                اختر نوع الحساب وأدخل بياناتك للمتابعة
              </p>
            </div>

            {/* Role Tabs */}
            <div
              role="tablist"
              className="grid grid-cols-2 gap-1.5 p-1.5 rounded-2xl bg-slate-100 mb-6"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'servant'}
                onClick={() => {
                  setActiveTab('servant');
                  setPin('');
                  setError('');
                }}
                className={`min-h-[44px] flex items-center justify-center gap-2 rounded-xl text-xs sm:text-sm font-bold transition-all whitespace-nowrap cursor-pointer ${
                  activeTab === 'servant'
                    ? 'bg-blue-900 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Users className="w-4 h-4 shrink-0" />
                <span>دخول الخدام</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'admin'}
                onClick={() => {
                  setActiveTab('admin');
                  setPin('');
                  setError('');
                }}
                className={`min-h-[44px] flex items-center justify-center gap-2 rounded-xl text-xs sm:text-sm font-bold transition-all whitespace-nowrap cursor-pointer ${
                  activeTab === 'admin'
                    ? 'bg-blue-900 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>أمين الخدمة / الإدارة</span>
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              {activeTab === 'servant' && (
                <div>
                  <label
                    htmlFor="servant-name-input"
                    className="block text-sm font-semibold text-slate-700 mb-2"
                  >
                    اسم الخادم
                  </label>
                  <div className="relative">
                    <input
                      id="servant-name-input"
                      type="text"
                      value={servantNameInput}
                      onChange={(e) => setServantNameInput(e.target.value)}
                      placeholder="اكتب اسمك كما هو مسجل في الخدمة..."
                      autoComplete="username"
                      required
                      className="w-full min-h-[48px] rounded-xl border border-slate-300 bg-white pr-11 pl-4 text-sm font-semibold text-slate-900 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/15"
                    />
                    <User className="w-4 h-4 text-slate-400 pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2" />
                  </div>
                </div>
              )}

              <div>
                <label htmlFor="pin-input" className="block text-sm font-semibold text-slate-700 mb-2">
                  {activeTab === 'servant' ? 'الرقم السري للخادم' : 'الرقم السري للإدارة'}
                </label>
                <div className="relative">
                  <input
                    id="pin-input"
                    type="password"
                    inputMode="numeric"
                    maxLength={8}
                    value={pin}
                    onChange={(e) => setPin(e.target.value)}
                    placeholder="••••"
                    dir="ltr"
                    autoComplete="current-password"
                    required
                    className="w-full min-h-[48px] rounded-xl border border-slate-300 bg-white px-11 text-center text-lg font-code tracking-[0.45em] text-slate-900 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/15"
                  />
                  <KeyRound className="w-4 h-4 text-slate-400 pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2" />
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs sm:text-sm font-medium text-rose-800"
                >
                  {error}
                </div>
              )}

              <button
                type="submit"
                className="w-full min-h-[48px] rounded-xl bg-blue-900 text-white text-sm sm:text-base font-bold hover:bg-blue-800 active:scale-[0.99] transition-all shadow-sm cursor-pointer"
              >
                {activeTab === 'servant' ? 'دخول لمتابعة شبابي' : 'دخول لوحة أمين الخدمة'}
              </button>
            </form>
          </div>
        </section>
      </div>
    </div>
  );
};

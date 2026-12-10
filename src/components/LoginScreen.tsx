import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, KeyRound, Search, ShieldCheck, Users, X } from 'lucide-react';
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
  const [selectedAdminName, setSelectedAdminName] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');

  const comboRef = useRef<HTMLDivElement>(null);
  const pinInputRef = useRef<HTMLInputElement>(null);

  const adminNames = useMemo(() => {
    const names = Object.keys(settings.admin_accounts || {})
      .map((n) => n.trim())
      .filter(Boolean);
    return names.length > 0 ? names : ['أمين الخدمة'];
  }, [settings.admin_accounts]);

  useEffect(() => {
    if (adminNames.length === 1) {
      setSelectedAdminName(adminNames[0]);
    } else if (selectedAdminName && !adminNames.includes(selectedAdminName)) {
      setSelectedAdminName('');
    }
  }, [adminNames, selectedAdminName]);

  const matchingServants = useMemo(() => {
    const q = normalizeArabicName(servantNameInput);
    if (!q) return servants;
    return servants.filter((name) => normalizeArabicName(name).includes(q));
  }, [servants, servantNameInput]);

  useEffect(() => {
    setHighlightedIndex(0);
  }, [servantNameInput]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (comboRef.current && !comboRef.current.contains(event.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelectServant = (name: string) => {
    setServantNameInput(name);
    setDropdownOpen(false);
    setError('');
    setTimeout(() => pinInputRef.current?.focus(), 0);
  };

  const handleNameKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!dropdownOpen || matchingServants.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev + 1) % matchingServants.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev - 1 + matchingServants.length) % matchingServants.length);
    } else if (e.key === 'Enter' && servantNameInput.trim()) {
      const exact = servants.find(
        (s) => normalizeArabicName(s) === normalizeArabicName(servantNameInput)
      );
      if (!exact && matchingServants[highlightedIndex]) {
        e.preventDefault();
        handleSelectServant(matchingServants[highlightedIndex]);
      }
    } else if (e.key === 'Escape') {
      setDropdownOpen(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const normalizedPin = normalizeDigits(pin).trim();

    if (activeTab === 'servant') {
      const typed = servantNameInput.trim();
      if (!typed) {
        setError('يرجى كتابة اسم الخادم أو اختياره من نتائج البحث.');
        return;
      }

      if (servants.length === 0) {
        setError('لا يوجد خدام مسجلون بعد. يرجى الدخول بحساب الإدارة لإضافة الخدام أولاً.');
        return;
      }

      const normTyped = normalizeArabicName(typed);
      let matchedServant = servants.find((s) => normalizeArabicName(s) === normTyped);

      // If not exact match, allow unique partial match seamlessly
      if (!matchedServant && matchingServants.length === 1) {
        matchedServant = matchingServants[0];
      }

      if (!matchedServant) {
        setError('يرجى اختيار اسمك من نتائج البحث والتأكد من الرقم السري.');
        return;
      }

      const expectedPin = settings.servant_pins[matchedServant] || '0000';
      if (normalizedPin !== expectedPin) {
        setError('اسم الخادم أو الرقم السري غير صحيح. تأكد من البيانات المرسلة لك.');
        return;
      }

      onLogin({ role: 'servant', servantName: matchedServant });
    } else {
      const chosenAdmin =
        selectedAdminName.trim() || (adminNames.length === 1 ? adminNames[0] : '');
      if (!chosenAdmin) {
        setError('يرجى اختيار اسم أمين الخدمة أولاً.');
        return;
      }

      const expectedAdminPin =
        settings.admin_accounts?.[chosenAdmin] || settings.admin_pin || '1234';
      if (normalizedPin !== expectedAdminPin) {
        setError('اسم أمين الخدمة أو الرقم السري غير صحيح.');
        return;
      }
      onLogin({ role: 'admin', adminName: chosenAdmin });
    }
  };

  const showSuggestions = dropdownOpen && servantNameInput.trim().length > 0;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {isLocalPreview && (
        <div className="bg-amber-50 border-b border-amber-200/80 px-4 py-2 text-center text-xs font-medium text-amber-900">
          وضع المعاينة المحلي - اربط Supabase للمزامنة الأونلاين
        </div>
      )}

      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 max-w-6xl w-full mx-auto items-center px-4 py-3.5 sm:py-6 lg:py-8 sm:px-6 lg:gap-12">
        {/* Pastoral Identity Panel */}
        <section className="lg:col-span-6 flex flex-col items-stretch lg:items-start text-right mb-3.5 lg:mb-0 max-w-md lg:max-w-xl w-full mx-auto lg:mx-0">
          {/* Top Brand Row + Compact Top-Left Install Icon */}
          <div className="flex items-center justify-between gap-2.5 w-full mb-3 lg:mb-5">
            <div className="flex items-center gap-3 min-w-0">
              <RaeenaLogo
                size={54}
                className="shadow-md ring-1 ring-sky-200/80 rounded-2xl shrink-0"
              />
              <div className="text-right min-w-0">
                <h1 className="flex items-center gap-2 text-2xl sm:text-3xl lg:text-4xl font-black tracking-tight leading-normal">
                  <span className="text-[#0B4A8B] py-0.5">راعِينا</span>
                  <span className="text-amber-400/80 font-light text-xl sm:text-2xl lg:text-3xl select-none">
                    |
                  </span>
                  <span
                    dir="ltr"
                    className="text-[#C8881C] font-extrabold text-xl sm:text-2xl lg:text-[28px] tracking-wide"
                  >
                    Ra&apos;eena
                  </span>
                </h1>
                <p className="text-[11px] sm:text-xs lg:text-sm font-bold text-[#006CBE]/85 -mt-0.5 tracking-wide">
                  خدمة افتقاد الشباب
                </p>
              </div>
            </div>

            <PWAInstallButton variant="icon" showFallbackHint />
          </div>

          {/* Compact Scripture Verse */}
          <blockquote className="w-full rounded-xl sm:rounded-2xl border-r-[3px] border-[#D4942A] bg-gradient-to-l from-amber-50/90 via-amber-50/40 to-white/70 px-3.5 py-2.5 sm:px-4 sm:py-3.5 mb-2.5 lg:mb-4 text-right shadow-[0_1px_2px_rgba(180,105,14,0.05)]">
            <p className="text-[12.5px] sm:text-[14.5px] lg:text-[15.5px] font-bold leading-[1.7] sm:leading-[1.85] text-[#8F560B]">
              «أنا هو الراعي الصالح... أنا أرعى غنمي وأربضها، وأطلب الضال، وأسترد المطرود، وأجبر
              الكسير، وأعصب الجريح»
            </p>
            <footer className="mt-1 text-left text-[11px] sm:text-xs font-extrabold text-[#B87314]/90 tracking-wide">
              (يو 10 | حز 34)
            </footer>
          </blockquote>

          {/* Compact App Description */}
          <p className="text-slate-600 text-[12px] sm:text-sm lg:text-[15px] font-medium leading-[1.65] sm:leading-[1.85] w-full">
            <strong className="font-extrabold text-[#0B4A8B]">راعينا</strong> — لوحة متكاملة لإدارة
            خدمة الافتقاد؛ تجمع بين سرعة الوصول للشباب ومتابعة الخدام وتوزيع الحالات، مع مؤشرات
            وأدوات ذكية تدعم نمو الخدمة واستمراريتها.
          </p>
        </section>

        {/* Login Form Card */}
        <section className="lg:col-span-6 w-full max-w-md mx-auto">
          <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/90 shadow-sm p-4 sm:p-7">
            <div className="mb-3.5 sm:mb-5">
              <h2 className="text-base sm:text-xl font-bold text-slate-900">تسجيل الدخول للخدمة</h2>
              <p className="text-[11px] sm:text-sm text-slate-500 mt-0.5">
                اختر نوع الحساب وأدخل بياناتك للمتابعة
              </p>
            </div>

            {/* Role Tabs */}
            <div
              role="tablist"
              className="grid grid-cols-2 gap-1.5 p-1 sm:p-1.5 rounded-xl sm:rounded-2xl bg-slate-100 mb-3.5 sm:mb-5"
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
                className={`min-h-[40px] sm:min-h-[44px] flex items-center justify-center gap-2 rounded-lg sm:rounded-xl text-xs sm:text-sm font-bold transition-all whitespace-nowrap cursor-pointer ${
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
                className={`min-h-[40px] sm:min-h-[44px] flex items-center justify-center gap-2 rounded-lg sm:rounded-xl text-xs sm:text-sm font-bold transition-all whitespace-nowrap cursor-pointer ${
                  activeTab === 'admin'
                    ? 'bg-blue-900 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>أمين الخدمة / الإدارة</span>
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3 sm:space-y-4">
              {activeTab === 'servant' && (
                <div ref={comboRef} className="relative">
                  <label
                    htmlFor="servant-name-input"
                    className="block text-xs sm:text-sm font-semibold text-slate-700 mb-1.5"
                  >
                    اسم الخادم
                  </label>
                  <div className="relative">
                    <input
                      id="servant-name-input"
                      type="text"
                      value={servantNameInput}
                      onFocus={() => setDropdownOpen(true)}
                      onChange={(e) => {
                        setServantNameInput(e.target.value);
                        setDropdownOpen(true);
                        setError('');
                      }}
                      onKeyDown={handleNameKeyDown}
                      placeholder="اكتب أول حروف من اسمك للبحث..."
                      autoComplete="off"
                      role="combobox"
                      aria-expanded={showSuggestions}
                      aria-controls="servant-search-listbox"
                      aria-autocomplete="list"
                      required
                      className="w-full min-h-[44px] sm:min-h-[48px] rounded-xl border border-slate-300 bg-white pr-11 pl-10 text-sm font-semibold text-slate-900 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/15"
                    />
                    <Search className="w-4 h-4 text-slate-400 pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2" />
                    {servantNameInput && (
                      <button
                        type="button"
                        onClick={() => {
                          setServantNameInput('');
                          setDropdownOpen(false);
                        }}
                        className="absolute left-2.5 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                        aria-label="مسح الاسم"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  {/* Live Search Suggestions Dropdown (appears as servant types) */}
                  {showSuggestions && (
                    <ul
                      id="servant-search-listbox"
                      role="listbox"
                      className="absolute z-30 mt-1.5 w-full max-h-56 overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-lg py-1.5"
                    >
                      {matchingServants.length === 0 ? (
                        <li className="px-4 py-3 text-xs text-slate-500 text-center">
                          لا يوجد خادم مطابق بهذا الاسم
                        </li>
                      ) : (
                        matchingServants.map((name, idx) => {
                          const isExact =
                            normalizeArabicName(name) === normalizeArabicName(servantNameInput);
                          const isHighlighted = idx === highlightedIndex;
                          return (
                            <li key={name} role="option" aria-selected={isExact}>
                              <button
                                type="button"
                                onMouseDown={(e) => {
                                  e.preventDefault();
                                  handleSelectServant(name);
                                }}
                                className={`w-full min-h-[44px] px-4 py-2 text-right text-sm font-semibold flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                                  isExact
                                    ? 'bg-blue-900/8 text-blue-950'
                                    : isHighlighted
                                    ? 'bg-slate-100 text-slate-900'
                                    : 'text-slate-700 hover:bg-slate-50'
                                }`}
                              >
                                <span className="truncate">{name}</span>
                                {isExact && <Check className="w-4 h-4 text-blue-900 shrink-0" />}
                              </button>
                            </li>
                          );
                        })
                      )}
                    </ul>
                  )}
                </div>
              )}

              {activeTab === 'admin' && (
                <div>
                  <label
                    htmlFor="admin-name-select"
                    className="block text-xs sm:text-sm font-semibold text-slate-700 mb-1.5"
                  >
                    اسم أمين الخدمة
                  </label>
                  <div className="relative">
                    <select
                      id="admin-name-select"
                      value={selectedAdminName}
                      onChange={(e) => {
                        setSelectedAdminName(e.target.value);
                        setError('');
                        if (e.target.value) {
                          setTimeout(() => pinInputRef.current?.focus(), 0);
                        }
                      }}
                      required
                      className="w-full min-h-[44px] sm:min-h-[48px] rounded-xl border border-slate-300 bg-white pr-11 pl-10 text-sm font-semibold text-slate-900 appearance-none focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/15 cursor-pointer"
                    >
                      {adminNames.length > 1 && (
                        <option value="">اختر اسمك من أمناء الخدمة...</option>
                      )}
                      {adminNames.map((name) => (
                        <option key={name} value={name}>
                          {name}
                        </option>
                      ))}
                    </select>
                    <ShieldCheck className="w-4 h-4 text-slate-400 pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2" />
                    <ChevronDown className="w-4 h-4 text-slate-400 pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2" />
                  </div>
                </div>
              )}

              <div>
                <label htmlFor="pin-input" className="block text-xs sm:text-sm font-semibold text-slate-700 mb-1.5">
                  {activeTab === 'servant' ? 'الرقم السري للخادم' : 'الرقم السري لأمين الخدمة'}
                </label>
                <div className="relative">
                  <input
                    ref={pinInputRef}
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
                    className="w-full min-h-[44px] sm:min-h-[48px] rounded-xl border border-slate-300 bg-white px-11 text-center text-lg font-code tracking-[0.45em] text-slate-900 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/15"
                  />
                  <KeyRound className="w-4 h-4 text-slate-400 pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2" />
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-xs sm:text-sm font-medium text-rose-800"
                >
                  {error}
                </div>
              )}

              <button
                type="submit"
                className="w-full min-h-[44px] sm:min-h-[48px] rounded-xl bg-blue-900 text-white text-sm sm:text-base font-bold hover:bg-blue-800 active:scale-[0.99] transition-all shadow-sm cursor-pointer"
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

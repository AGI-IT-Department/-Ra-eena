import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Check,
  KeyRound,
  MessageCircle,
  Plus,
  Search,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import type { AppSettings, YouthRecord } from '../types/visitation';
import {
  buildPersonalWhatsAppUrl,
  buildServantListWhatsAppMessage,
  isAbsentTwoToThreeWeeks,
  isArchivedRecord,
  isMissingInfo,
  normalizeDigits,
} from '../utils/helpers';

interface ServantsTabProps {
  records: YouthRecord[];
  settings: AppSettings;
  allServants: string[];
  onUpdateServantPin: (servantName: string, newPin: string) => Promise<void>;
  onAddServant: (servantName: string, pin: string) => Promise<void>;
  onRemoveServant: (servantName: string) => Promise<void>;
  onTransferServantYouth: (fromServant: string, toServant: string) => Promise<void>;
  onOpenAddYouthForServant: (servantName: string) => void;
  onSelectServantFilter: (servantName: string) => void;
}

export const ServantsTab: React.FC<ServantsTabProps> = ({
  records,
  settings,
  allServants,
  onUpdateServantPin,
  onAddServant,
  onRemoveServant,
  onTransferServantYouth,
  onOpenAddYouthForServant,
  onSelectServantFilter,
}) => {
  const [search, setSearch] = useState('');
  const [editingPins, setEditingPins] = useState<Record<string, string>>({});
  const [savedServant, setSavedServant] = useState<string | null>(null);

  // Bulk transfer state
  const [transferSource, setTransferSource] = useState<string | null>(null);
  const [transferTarget, setTransferTarget] = useState('');
  const [transferring, setTransferring] = useState(false);

  // Manual Add Servant Form State
  const [showAddForm, setShowAddForm] = useState(false);
  const [newServantName, setNewServantName] = useState('');
  const [newServantPin, setNewServantPin] = useState('0000');
  const [addError, setAddError] = useState('');
  const [addingServant, setAddingServant] = useState(false);

  const servantSummaries = useMemo(() => {
    const map = new Map<string, YouthRecord[]>();

    // Include all manually added servants from settings.servant_pins even if they have 0 youth yet
    Object.keys(settings.servant_pins || {}).forEach((name) => {
      const clean = name.trim();
      if (clean && !map.has(clean)) {
        map.set(clean, []);
      }
    });

    records.forEach((rec) => {
      if (isArchivedRecord(rec)) return;
      const name = rec.servant_name?.trim() || 'غير معين';
      const arr = map.get(name) || [];
      arr.push(rec);
      map.set(name, arr);
    });

    return Array.from(map.entries())
      .map(([name, list]) => {
        const sortedList = [...list].sort((a, b) => b.consecutive_absent - a.consecutive_absent);
        return {
          name,
          records: sortedList,
          total: sortedList.length,
          missing: sortedList.filter(isMissingInfo).length,
          absent2to3: sortedList.filter(isAbsentTwoToThreeWeeks).length,
          visits: sortedList.filter((r) => r.visit_required === 'نعم').length,
        };
      })
      .sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, 'ar'));
  }, [records, settings.servant_pins]);

  const filtered = servantSummaries.filter((s) =>
    s.name.toLowerCase().includes(search.trim().toLowerCase())
  );

  const handleSavePin = async (servantName: string) => {
    const rawPin = editingPins[servantName] ?? settings.servant_pins[servantName] ?? '0000';
    const cleanPin = normalizeDigits(rawPin).trim();
    if (cleanPin.length < 4) return;
    await onUpdateServantPin(servantName, cleanPin);
    setSavedServant(servantName);
    setTimeout(() => setSavedServant(null), 2000);
  };

  const handleAddServantSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddError('');
    const cleanName = newServantName.trim();
    const cleanPin = normalizeDigits(newServantPin).trim() || '0000';

    if (!cleanName) {
      setAddError('يرجى كتابة اسم الخادم.');
      return;
    }
    if (cleanPin.length < 4) {
      setAddError('يجب أن يتكون الرقم السري من 4 أرقام على الأقل.');
      return;
    }
    if (servantSummaries.some((s) => s.name === cleanName)) {
      setAddError('هذا الخادم مسجل بالفعل في القائمة.');
      return;
    }

    setAddingServant(true);
    try {
      await onAddServant(cleanName, cleanPin);
      setNewServantName('');
      setNewServantPin('0000');
      setShowAddForm(false);
    } finally {
      setAddingServant(false);
    }
  };

  const handleConfirmTransfer = async (fromName: string) => {
    const target = transferTarget.trim();
    if (!target || target === fromName) return;
    setTransferring(true);
    try {
      await onTransferServantYouth(fromName, target);
      setTransferSource(null);
      setTransferTarget('');
    } finally {
      setTransferring(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">إدارة الخدام وإرسال القوائم</h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            إضافة خدام جدد، نقل الشباب بين الخدام، تخصيص الأرقام السرية، وإرسال القوائم عبر الواتساب الشخصي
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <div className="relative sm:w-56">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="بحث باسم الخادم..."
              className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-white pr-10 pl-3.5 text-sm text-slate-900 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/15"
            />
            <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          <button
            type="button"
            onClick={() => {
              setShowAddForm((prev) => !prev);
              setAddError('');
            }}
            className="min-h-[44px] px-4 rounded-xl bg-blue-900 text-white text-xs sm:text-sm font-bold hover:bg-blue-800 transition-colors flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>إضافة خادم جديد</span>
          </button>
        </div>
      </div>

      {/* Inline Add Servant Form */}
      {showAddForm && (
        <form
          onSubmit={handleAddServantSubmit}
          className="bg-white rounded-2xl border border-blue-900/25 p-5 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm sm:text-base font-bold text-blue-950">إضافة خادم جديد يدوياً</h3>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
            >
              إلغاء
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-6">
              <label htmlFor="new-servant-name" className="block text-xs font-bold text-slate-700 mb-1.5">
                اسم الخادم
              </label>
              <input
                id="new-servant-name"
                type="text"
                required
                value={newServantName}
                onChange={(e) => setNewServantName(e.target.value)}
                placeholder="مثال: جرجس نبيل"
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm text-slate-900 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/15"
              />
            </div>

            <div className="sm:col-span-3">
              <label htmlFor="new-servant-pin" className="block text-xs font-bold text-slate-700 mb-1.5">
                الرقم السري (PIN)
              </label>
              <input
                id="new-servant-pin"
                type="text"
                inputMode="numeric"
                maxLength={8}
                dir="ltr"
                value={newServantPin}
                onChange={(e) => setNewServantPin(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-center font-code text-sm font-bold text-slate-900 focus:border-blue-900 focus:outline-none"
              />
            </div>

            <div className="sm:col-span-3 flex items-end">
              <button
                type="submit"
                disabled={addingServant}
                className="w-full min-h-[44px] rounded-xl bg-blue-900 text-white text-sm font-bold hover:bg-blue-800 disabled:opacity-60 transition-colors cursor-pointer"
              >
                {addingServant ? 'جاري الحفظ...' : 'حفظ الخادم'}
              </button>
            </div>
          </div>

          {addError && <p className="text-xs font-medium text-rose-700">{addError}</p>}
        </form>
      )}

      {filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center">
          <Users className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <p className="text-sm font-semibold text-slate-700">لا يوجد خدام مطابقون للبحث</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((servant) => {
            const currentPin =
              editingPins[servant.name] !== undefined
                ? editingPins[servant.name]
                : settings.servant_pins[servant.name] || '0000';

            const loginCredentialsText = [
              `سلام ونعمة يا خادمنا الغالي ${servant.name} 🤍`,
              `بيانات دخولك على تطبيق راعِينا | Ra'eena:`,
              `• الرابط: ${typeof window !== 'undefined' ? window.location.origin : ''}`,
              `• اسم الخادم: ${servant.name}`,
              `• الرقم السري: ${currentPin}`,
              `يمكنك تعديل اسمك أو رقمك السري بسهولة بعد الدخول.`,
            ].join('\n');
            const loginWaUrl = buildPersonalWhatsAppUrl(null, loginCredentialsText);

            const listWaText = buildServantListWhatsAppMessage(servant.name, servant.records);
            const listWaUrl = buildPersonalWhatsAppUrl(null, listWaText);

            const otherServants = allServants.filter((s) => s !== servant.name);
            const isTransferOpen = transferSource === servant.name;

            return (
              <div
                key={servant.name}
                className="bg-white rounded-2xl border border-slate-200/90 p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-base sm:text-lg font-bold text-slate-900 truncate">
                        {servant.name}
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                        إجمالي الشباب المسندين: <strong className="text-blue-950">{servant.total}</strong>
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onOpenAddYouthForServant(servant.name)}
                        className="min-h-[38px] px-2.5 rounded-xl bg-blue-900/5 border border-blue-900/15 text-xs font-bold text-blue-900 hover:bg-blue-900/10 transition-colors flex items-center gap-1 whitespace-nowrap cursor-pointer"
                        title="إضافة شاب لهذا الخادم"
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                        <span>إضافة شاب</span>
                      </button>
                      {servant.total > 0 ? (
                        <button
                          type="button"
                          onClick={() => onSelectServantFilter(servant.name)}
                          className="min-h-[38px] px-3 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap cursor-pointer"
                        >
                          عرض
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void onRemoveServant(servant.name)}
                          className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl border border-slate-200 text-slate-500 hover:text-rose-700 hover:border-rose-200 hover:bg-rose-50 transition-colors cursor-pointer"
                          title="حذف الخادم"
                          aria-label={`حذف الخادم ${servant.name}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Clean tabular metrics row */}
                  <div className="grid grid-cols-3 gap-3 mt-4 pt-3.5 border-t border-slate-100 text-xs">
                    <div>
                      <p className="text-slate-400">بيانات ناقصة</p>
                      <p className="text-base font-bold text-amber-700 tabular-nums mt-0.5">
                        {servant.missing}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-400">غياب 2–3 أسابيع</p>
                      <p className="text-base font-bold text-blue-900 tabular-nums mt-0.5">
                        {servant.absent2to3}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-400">مطلوب زيارة</p>
                      <p className="text-base font-bold text-rose-700 tabular-nums mt-0.5">
                        {servant.visits}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Servant PIN, Bulk Transfer & WhatsApp Actions */}
                <div className="pt-3.5 border-t border-slate-100 space-y-3">
                  <div className="flex items-center gap-2">
                    <div className="relative flex-1">
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={8}
                        value={currentPin}
                        onChange={(e) =>
                          setEditingPins((prev) => ({ ...prev, [servant.name]: e.target.value }))
                        }
                        dir="ltr"
                        aria-label={`الرقم السري للخادم ${servant.name}`}
                        className="w-full min-h-[42px] rounded-xl border border-slate-200 bg-slate-50 px-9 text-center font-code text-sm font-semibold text-slate-900 focus:bg-white focus:border-blue-900 focus:outline-none"
                      />
                      <KeyRound className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSavePin(servant.name)}
                      className="min-h-[42px] px-4 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer"
                    >
                      {savedServant === servant.name ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>تم الحفظ</span>
                        </>
                      ) : (
                        <span>حفظ PIN</span>
                      )}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <a
                      href={loginWaUrl}
                      target={loginWaUrl.startsWith('http') ? '_blank' : undefined}
                      rel={loginWaUrl.startsWith('http') ? 'noopener noreferrer' : undefined}
                      className="min-h-[44px] flex items-center justify-center gap-1.5 rounded-xl border border-blue-900/20 bg-blue-900/5 text-blue-950 text-xs font-bold hover:bg-blue-900/10 transition-colors px-3"
                    >
                      <KeyRound className="w-4 h-4 shrink-0" />
                      <span>إرسال بيانات الدخول</span>
                    </a>

                    {servant.total > 0 ? (
                      <a
                        href={listWaUrl}
                        target={listWaUrl.startsWith('http') ? '_blank' : undefined}
                        rel={listWaUrl.startsWith('http') ? 'noopener noreferrer' : undefined}
                        className="min-h-[44px] flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 transition-colors px-3"
                      >
                        <MessageCircle className="w-4 h-4 shrink-0" />
                        <span>إرسال قائمة الشباب</span>
                      </a>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onOpenAddYouthForServant(servant.name)}
                        className="min-h-[44px] flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-300 text-slate-600 hover:border-blue-900 hover:text-blue-900 text-xs font-bold transition-colors px-3 cursor-pointer"
                      >
                        <UserPlus className="w-4 h-4 shrink-0" />
                        <span>إسناد أول شاب</span>
                      </button>
                    )}
                  </div>

                  {/* Bulk Transfer All Youth from this Servant */}
                  {servant.total > 0 && otherServants.length > 0 && (
                    <div className="pt-1">
                      {!isTransferOpen ? (
                        <button
                          type="button"
                          onClick={() => {
                            setTransferSource(servant.name);
                            setTransferTarget(otherServants[0] || '');
                          }}
                          className="w-full min-h-[38px] flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 text-slate-600 hover:text-blue-900 hover:border-blue-900/30 hover:bg-slate-50 text-xs font-semibold transition-colors cursor-pointer"
                        >
                          <ArrowLeftRight className="w-3.5 h-3.5 shrink-0" />
                          <span>نقل كل شباب الخادم ({servant.total}) لخادم آخر</span>
                        </button>
                      ) : (
                        <div className="rounded-xl border border-amber-300 bg-amber-50/70 p-3 space-y-2.5">
                          <p className="text-xs font-bold text-amber-950">
                            نقل جميع شباب «{servant.name}» ({servant.total} شاب) إلى:
                          </p>
                          <select
                            value={transferTarget}
                            onChange={(e) => setTransferTarget(e.target.value)}
                            aria-label="اختيار الخادم البديل"
                            className="w-full min-h-[42px] rounded-xl border border-amber-300 bg-white px-3 text-xs sm:text-sm font-semibold text-slate-900 focus:border-blue-900 focus:outline-none"
                          >
                            {otherServants.map((sName) => (
                              <option key={sName} value={sName}>
                                {sName}
                              </option>
                            ))}
                          </select>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={transferring || !transferTarget}
                              onClick={() => void handleConfirmTransfer(servant.name)}
                              className="flex-1 min-h-[40px] rounded-xl bg-amber-600 text-white text-xs font-bold hover:bg-amber-700 disabled:opacity-60 transition-colors cursor-pointer"
                            >
                              {transferring ? 'جاري النقل...' : 'تأكيد النقل الآن'}
                            </button>
                            <button
                              type="button"
                              disabled={transferring}
                              onClick={() => {
                                setTransferSource(null);
                                setTransferTarget('');
                              }}
                              className="min-h-[40px] px-3 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                            >
                              إلغاء
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};


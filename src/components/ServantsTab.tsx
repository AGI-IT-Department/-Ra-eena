import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  Check,
  ChevronDown,
  GitMerge,
  History,
  KeyRound,
  MessageCircle,
  Phone,
  Plus,
  Search,
  Share2,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type { AppSettings, YouthRecord } from '../types/visitation';
import {
  buildPersonalWhatsAppUrl,
  buildServantListWhatsAppMessage,
  formatPhoneDisplay,
  isAbsentTwoToThreeWeeks,
  isArchivedRecord,
  isMissingInfo,
  normalizeDigits,
  normalizeUAEPhone,
} from '../utils/helpers';
import { findLikelyDuplicateServantPairs } from '../utils/servantMatcher';

interface ServantsTabProps {
  records: YouthRecord[];
  settings: AppSettings;
  allServants: string[];
  onUpdateServantPin: (servantName: string, newPin: string) => Promise<void>;
  onUpdateServantPhone: (servantName: string, newPhone: string) => Promise<void>;
  onAddServant: (servantName: string, pin: string, phone?: string) => Promise<void>;
  onRemoveServant: (servantName: string) => Promise<void>;
  onMergeServants?: (fromServant: string, toServant: string) => Promise<void>;
  onDismissDuplicatePairs?: (pairIds: string[]) => Promise<void>;
  onTransferServantYouth: (
    fromServant: string,
    toServant: string,
    youthCodes: string[]
  ) => Promise<void>;
  onOpenAddYouthForServant: (servantName: string) => void;
  onSelectServantFilter: (servantName: string) => void;
  onOpenWeeklyShare?: (servantName?: string) => void;
}

export const ServantsTab: React.FC<ServantsTabProps> = ({
  records,
  settings,
  allServants,
  onUpdateServantPin,
  onUpdateServantPhone,
  onAddServant,
  onRemoveServant,
  onMergeServants,
  onDismissDuplicatePairs,
  onTransferServantYouth,
  onOpenAddYouthForServant,
  onSelectServantFilter,
  onOpenWeeklyShare,
}) => {
  const [search, setSearch] = useState('');
  const [scopeMode, setScopeMode] = useState<'all' | 'weekly'>('all');
  const [localDismissedPairs, setLocalDismissedPairs] = useState<Record<string, boolean>>({});
  const [mergingPairId, setMergingPairId] = useState<string | null>(null);
  const [expandedServants, setExpandedServants] = useState<Record<string, boolean>>({});
  const [editingPins, setEditingPins] = useState<Record<string, string>>({});
  const [savedServant, setSavedServant] = useState<string | null>(null);
  const [editingPhones, setEditingPhones] = useState<Record<string, string>>({});
  const [savedPhoneServant, setSavedPhoneServant] = useState<string | null>(null);
  const [activeEditor, setActiveEditor] = useState<Record<string, 'phone' | 'pin' | null>>({});

  const isSearchActive = search.trim().length > 0;

  useEffect(() => {
    setExpandedServants({});
  }, [isSearchActive]);

  const toggleServantExpand = (servantName: string) => {
    setExpandedServants((prev) => {
      const currentlyOpen =
        prev[servantName] !== undefined ? prev[servantName] : isSearchActive;
      return { ...prev, [servantName]: !currentlyOpen };
    });
  };

  // Selective / Bulk transfer state
  const [transferSource, setTransferSource] = useState<string | null>(null);
  const [transferTarget, setTransferTarget] = useState('');
  const [selectedYouthCodes, setSelectedYouthCodes] = useState<string[]>([]);
  const [transferSearch, setTransferSearch] = useState('');
  const [transferring, setTransferring] = useState(false);

  // Manual Add Servant Form State
  const [showAddForm, setShowAddForm] = useState(false);
  const [newServantName, setNewServantName] = useState('');
  const [newServantPhone, setNewServantPhone] = useState('');
  const [newServantPin, setNewServantPin] = useState('0000');
  const [addError, setAddError] = useState('');
  const [addingServant, setAddingServant] = useState(false);

  const activeTotalCount = useMemo(
    () => records.filter((r) => !isArchivedRecord(r)).length,
    [records]
  );

  const weeklyActiveCount = useMemo(
    () => records.filter((r) => !isArchivedRecord(r) && r.is_latest_batch).length,
    [records]
  );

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
      if (scopeMode === 'weekly' && !rec.is_latest_batch) return;
      const name = rec.servant_name?.trim() || 'غير معين';
      const arr = map.get(name) || [];
      arr.push(rec);
      map.set(name, arr);
    });

    return Array.from(map.entries())
      .map(([name, list]) => {
        const sortedList = [...list].sort((a, b) => b.consecutive_absent - a.consecutive_absent);

        let visitedCount = 0;
        let lastVisitationDate: string | null = null;
        let lastVisitationMs = 0;

        sortedList.forEach((rec) => {
          const history = rec.call_history || [];
          if (history.length > 0) {
            visitedCount += 1;
            history.forEach((entry) => {
              const rawDate =
                entry.eventDate?.trim() || (entry.date ? entry.date.slice(0, 10) : '');
              const ts = rawDate ? new Date(rawDate).getTime() : 0;
              if (rawDate && !Number.isNaN(ts) && ts >= lastVisitationMs) {
                lastVisitationMs = ts;
                lastVisitationDate = rawDate;
              }
            });
          }
        });

        const visitationPct =
          sortedList.length > 0 ? Math.round((visitedCount / sortedList.length) * 100) : 0;

        return {
          name,
          records: sortedList,
          total: sortedList.length,
          visitedCount,
          visitationPct,
          lastVisitationDate,
          missing: sortedList.filter(isMissingInfo).length,
          absent2to3: sortedList.filter(isAbsentTwoToThreeWeeks).length,
          visits: sortedList.filter((r) => r.visit_required === 'نعم').length,
        };
      })
      .sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, 'ar'));
  }, [records, settings.servant_pins, scopeMode]);

  const duplicateSuggestions = useMemo(() => {
    const map = new Map<string, { total: number; visitedCount: number }>();
    Object.keys(settings.servant_pins || {}).forEach((name) => {
      const clean = name.trim();
      if (clean && !map.has(clean)) map.set(clean, { total: 0, visitedCount: 0 });
    });
    records.forEach((rec) => {
      if (isArchivedRecord(rec)) return;
      const name = rec.servant_name?.trim();
      if (!name || name === 'غير معين') return;
      const entry = map.get(name) || { total: 0, visitedCount: 0 };
      entry.total += 1;
      if ((rec.call_history || []).length > 0) entry.visitedCount += 1;
      map.set(name, entry);
    });

    const liteList = Array.from(map.entries()).map(([name, stat]) => ({
      name,
      total: stat.total,
      visitedCount: stat.visitedCount,
      hasPhone: Boolean(settings.servant_phones?.[name]?.trim()),
      hasCustomPin: Boolean(
        settings.servant_pins?.[name] && settings.servant_pins[name] !== '0000'
      ),
    }));

    const savedDismissed = new Set(settings.dismissed_duplicate_pairs || []);
    return findLikelyDuplicateServantPairs(liteList).filter(
      (p) => !savedDismissed.has(p.id) && !localDismissedPairs[p.id]
    );
  }, [
    records,
    settings.servant_pins,
    settings.servant_phones,
    settings.dismissed_duplicate_pairs,
    localDismissedPairs,
  ]);

  const handleDismissPairs = async (pairIds: string[]) => {
    if (pairIds.length === 0) return;
    setLocalDismissedPairs((prev) => {
      const next = { ...prev };
      pairIds.forEach((id) => {
        next[id] = true;
      });
      return next;
    });
    if (onDismissDuplicatePairs) {
      await onDismissDuplicatePairs(pairIds);
    }
  };

  const filtered = servantSummaries.filter((s) =>
    s.name.toLowerCase().includes(search.trim().toLowerCase())
  );

  const handleSavePin = async (servantName: string) => {
    const rawPin = editingPins[servantName] ?? settings.servant_pins[servantName] ?? '0000';
    const cleanPin = normalizeDigits(rawPin).trim();
    if (cleanPin.length < 4) return;
    await onUpdateServantPin(servantName, cleanPin);
    setActiveEditor((prev) => ({ ...prev, [servantName]: null }));
    setSavedServant(servantName);
    setTimeout(() => setSavedServant(null), 2000);
  };

  const handleSavePhone = async (servantName: string) => {
    const rawPhone =
      editingPhones[servantName] !== undefined
        ? editingPhones[servantName]
        : settings.servant_phones?.[servantName] || '';
    const normalized = normalizeUAEPhone(rawPhone);
    await onUpdateServantPhone(servantName, normalized);
    setEditingPhones((prev) => ({ ...prev, [servantName]: normalized }));
    setActiveEditor((prev) => ({ ...prev, [servantName]: null }));
    setSavedPhoneServant(servantName);
    setTimeout(() => setSavedPhoneServant(null), 2000);
  };

  const handleAddServantSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddError('');
    const cleanName = newServantName.trim();
    const cleanPin = normalizeDigits(newServantPin).trim() || '0000';
    const cleanPhone = normalizeUAEPhone(newServantPhone);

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
      await onAddServant(cleanName, cleanPin, cleanPhone);
      setNewServantName('');
      setNewServantPhone('');
      setNewServantPin('0000');
      setShowAddForm(false);
    } finally {
      setAddingServant(false);
    }
  };

  const handleConfirmTransfer = async (fromName: string) => {
    const target = transferTarget.trim();
    if (!target || target === fromName || selectedYouthCodes.length === 0) return;
    setTransferring(true);
    try {
      await onTransferServantYouth(fromName, target, selectedYouthCodes);
      setTransferSource(null);
      setTransferTarget('');
      setSelectedYouthCodes([]);
      setTransferSearch('');
    } finally {
      setTransferring(false);
    }
  };

  const toggleYouthSelection = (code: string) => {
    setSelectedYouthCodes((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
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

          <div className="flex items-center gap-2">
            {onOpenWeeklyShare && allServants.length > 0 && (
              <button
                type="button"
                onClick={() => onOpenWeeklyShare()}
                className="flex-1 sm:flex-initial min-h-[44px] px-3.5 rounded-xl bg-emerald-600 text-white text-xs sm:text-sm font-bold hover:bg-emerald-700 transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Share2 className="w-4 h-4 shrink-0" />
                <span>مشاركة افتقاد أسبوعي</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setShowAddForm((prev) => !prev);
                setAddError('');
              }}
              className="flex-1 sm:flex-initial min-h-[44px] px-4 rounded-xl bg-blue-900 text-white text-xs sm:text-sm font-bold hover:bg-blue-800 transition-colors flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span>إضافة خادم جديد</span>
            </button>
          </div>
        </div>
      </div>

      {/* Scope Toggle: All Youth vs Active Weekly Batch (for viewing & WhatsApp sending) */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-white border border-slate-200/90 px-3 py-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setScopeMode('all')}
            className={`min-h-[34px] px-3 rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer ${
              scopeMode === 'all'
                ? 'bg-blue-900 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200/70'
            }`}
          >
            <span>كل الشباب</span>
            <span
              className={`font-code text-[10.5px] px-1.5 py-0.5 rounded-md tabular-nums ${
                scopeMode === 'all' ? 'bg-white/20 text-white' : 'bg-white text-slate-700'
              }`}
            >
              {activeTotalCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setScopeMode('weekly')}
            className={`min-h-[34px] px-3 rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer ${
              scopeMode === 'weekly'
                ? 'bg-amber-600 text-white'
                : 'bg-amber-50 text-amber-900 border border-amber-200/80 hover:bg-amber-100/70'
            }`}
          >
            <span>الأسبوع الجديد فقط</span>
            <span
              className={`font-code text-[10.5px] px-1.5 py-0.5 rounded-md tabular-nums ${
                scopeMode === 'weekly' ? 'bg-white/20 text-white' : 'bg-white text-amber-800'
              }`}
            >
              {weeklyActiveCount}
            </span>
          </button>
        </div>

        <p className="text-[11px] text-slate-500">
          {scopeMode === 'weekly'
            ? 'يعرض ويرسل عبر واتساب أسماء الأسبوع الجديد فقط لكل خادم'
            : 'يعرض إجمالي الشباب النشطين المسندين لكل خادم'}
        </p>
      </div>

      {/* Smart Duplicate Servant Merge Suggestions (e.g., راني -> راني ميلاد, فيكتور -> فيكتور مجدي) */}
      {onMergeServants && duplicateSuggestions.length > 0 && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50/80 p-3.5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
                <GitMerge className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-extrabold text-slate-900">
                  تم اكتشاف أسماء خدام متشابهة ({duplicateSuggestions.length})
                </p>
                <p className="text-[11px] text-slate-600 leading-snug">
                  يمكنك دمج الاسم القديم (من الإكسل) داخل حساب الخادم الحالي وحفظ الربط تلقائياً للمرات القادمة
                </p>
              </div>
            </div>

            {duplicateSuggestions.length > 1 && (
              <button
                type="button"
                disabled={Boolean(mergingPairId)}
                onClick={() => void handleDismissPairs(duplicateSuggestions.map((p) => p.id))}
                className="min-h-[32px] px-2.5 rounded-xl border border-amber-300 bg-white text-amber-950 hover:bg-amber-100/70 text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer"
              >
                الكل مختلفون (حفظ وإخفاء)
              </button>
            )}
          </div>

          <div className="space-y-2">
            {duplicateSuggestions.map((pair) => {
              const isMerging = mergingPairId === pair.id;
              return (
                <div
                  key={pair.id}
                  className="rounded-xl bg-white border border-amber-200/90 px-3 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-1.5 text-xs sm:text-sm font-extrabold text-slate-900">
                      <span className="text-rose-800">{pair.sourceName}</span>
                      <span className="font-code text-[10px] font-bold text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded-md tabular-nums">
                        {pair.sourceCount}
                      </span>
                      <ArrowLeft className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                      <span className="text-emerald-800">{pair.targetName}</span>
                      <span className="font-code text-[10px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200/70 px-1.5 py-0.5 rounded-md tabular-nums">
                        {pair.targetCount}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500">{pair.reason}</p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={isMerging}
                      onClick={async () => {
                        setMergingPairId(pair.id);
                        try {
                          await onMergeServants(pair.sourceName, pair.targetName);
                        } finally {
                          setMergingPairId(null);
                        }
                      }}
                      className="min-h-[34px] px-3 rounded-xl bg-blue-900 text-white text-xs font-bold hover:bg-blue-800 disabled:opacity-50 flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                    >
                      <GitMerge className="w-3.5 h-3.5 shrink-0" />
                      <span>{isMerging ? 'جاري الدمج...' : `دمج في «${pair.targetName}»`}</span>
                    </button>
                    <button
                      type="button"
                      disabled={isMerging}
                      onClick={() => void handleDismissPairs([pair.id])}
                      className="min-h-[34px] px-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 text-[11px] font-bold whitespace-nowrap cursor-pointer"
                    >
                      شخصان مختلفان
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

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
            <div className="sm:col-span-4">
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

            <div className="sm:col-span-4">
              <label htmlFor="new-servant-phone" className="block text-xs font-bold text-slate-700 mb-1.5">
                رقم التليفون / الواتساب (اختياري)
              </label>
              <input
                id="new-servant-phone"
                type="tel"
                dir="ltr"
                value={newServantPhone}
                onChange={(e) => setNewServantPhone(e.target.value)}
                placeholder="501234567"
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-left font-code text-sm text-slate-900 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/15"
              />
            </div>

            <div className="sm:col-span-2">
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
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-center font-code text-sm font-bold text-slate-900 focus:border-blue-900 focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2 flex items-end">
              <button
                type="submit"
                disabled={addingServant}
                className="w-full min-h-[44px] rounded-xl bg-blue-900 text-white text-sm font-bold hover:bg-blue-800 disabled:opacity-60 transition-colors cursor-pointer"
              >
                {addingServant ? 'حفظ...' : 'حفظ الخادم'}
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
        <div className="space-y-2.5">
          {filtered.map((servant) => {
            const isExpanded =
              expandedServants[servant.name] !== undefined
                ? expandedServants[servant.name]
                : isSearchActive;
            const currentPin =
              editingPins[servant.name] !== undefined
                ? editingPins[servant.name]
                : settings.servant_pins[servant.name] || '0000';
            const savedPhone = settings.servant_phones?.[servant.name] || '';
            const currentPhone =
              editingPhones[servant.name] !== undefined ? editingPhones[servant.name] : savedPhone;

            const rateTone =
              servant.visitationPct >= 70
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200/80'
                : servant.visitationPct > 0
                ? 'bg-amber-50 text-amber-800 border-amber-200/80'
                : 'bg-rose-50 text-rose-700 border-rose-200/80';

            if (!isExpanded) {
              return (
                <div
                  key={servant.name}
                  className="bg-white rounded-2xl border border-slate-200/90 hover:border-blue-900/30 hover:shadow-2xs transition-all"
                >
                  <button
                    type="button"
                    onClick={() => toggleServantExpand(servant.name)}
                    aria-expanded={false}
                    className="w-full min-h-[54px] px-3 sm:px-4 py-2.5 flex items-center justify-between gap-2 text-right cursor-pointer"
                  >
                    <div className="flex items-center gap-1.5 min-w-0 flex-1">
                      <h3 className="text-sm sm:text-base font-bold text-slate-900 truncate">
                        {servant.name}
                      </h3>
                      {savedPhone ? (
                        <Phone
                          className="w-3.5 h-3.5 text-emerald-600 shrink-0"
                          aria-label="رقم التليفون مسجل"
                        />
                      ) : (
                        <span
                          className="hidden sm:inline-flex text-[10px] font-bold text-amber-700 bg-amber-50 border border-amber-200/80 px-1.5 py-0.5 rounded-md whitespace-nowrap shrink-0"
                          title="رقم التليفون غير مسجل"
                        >
                          بدون رقم
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                      {/* Last Visitation Date */}
                      {servant.lastVisitationDate ? (
                        <span
                          className="inline-flex items-center gap-1 bg-blue-50 text-blue-900 border border-blue-200/80 px-2 py-0.5 rounded-lg whitespace-nowrap"
                          title="تاريخ آخر مرة افتقد"
                        >
                          <History className="w-3 h-3 text-blue-800 shrink-0" />
                          <span dir="ltr" className="font-code text-[11px] font-extrabold tabular-nums">
                            {servant.lastVisitationDate}
                          </span>
                        </span>
                      ) : (
                        <span
                          className="text-[10px] sm:text-[11px] font-bold text-slate-500 bg-slate-100 border border-slate-200/80 px-2 py-0.5 rounded-lg whitespace-nowrap"
                          title="لم يسجل افتقاد بعد"
                        >
                          لم يفتقد
                        </span>
                      )}

                      {/* Visitation Percentage */}
                      <span
                        className={`font-code text-[11px] sm:text-xs font-extrabold tabular-nums px-2 py-0.5 rounded-lg border whitespace-nowrap ${rateTone}`}
                        title={`نسبة الافتقاد: ${servant.visitedCount} من ${servant.total}`}
                      >
                        {servant.visitationPct}%
                      </span>

                      {/* Total Youth Count */}
                      <span className="font-code text-[11px] sm:text-xs font-extrabold tabular-nums text-blue-900 bg-blue-50/70 border border-blue-200/70 px-2 py-0.5 rounded-lg whitespace-nowrap">
                        {servant.total} <span className="hidden xs:inline sm:inline">{servant.total === 1 ? 'شاب' : 'شباب'}</span>
                      </span>

                      <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                    </div>
                  </button>
                </div>
              );
            }

            const loginCredentialsText = [
              `سلام ونعمة يا خادمنا الغالي ${servant.name} 🤍`,
              `بيانات دخولك على تطبيق راعِينا | Ra'eena:`,
              `• الرابط: ${typeof window !== 'undefined' ? window.location.origin : ''}`,
              `• اسم الخادم: ${servant.name}`,
              `• الرقم السري: ${currentPin}`,
              `يمكنك تعديل اسمك أو رقم تليفونك أو رقمك السري بسهولة بعد الدخول.`,
            ].join('\n');
            const loginWaUrl = buildPersonalWhatsAppUrl(savedPhone || null, loginCredentialsText);

            const listWaText = buildServantListWhatsAppMessage(servant.name, servant.records);
            const listWaUrl = buildPersonalWhatsAppUrl(savedPhone || null, listWaText);

            const otherServants = allServants.filter((s) => s !== servant.name);
            const isTransferOpen = transferSource === servant.name;

            return (
              <div
                key={servant.name}
                className="bg-white rounded-2xl border border-blue-900/25 shadow-xs p-3.5 sm:p-4 space-y-3"
              >
                {/* Compact Header Row */}
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => toggleServantExpand(servant.name)}
                    aria-expanded={true}
                    className="min-w-0 flex-1 text-right cursor-pointer group"
                    title="اضغط لإغلاق البطاقة"
                  >
                    <div className="flex items-center gap-1.5">
                      <h3 className="text-sm sm:text-base font-extrabold text-slate-900 truncate group-hover:text-blue-900 transition-colors">
                        {servant.name}
                      </h3>
                      <span className="p-0.5 rounded-md bg-slate-100 text-blue-900 group-hover:bg-blue-50 transition-colors shrink-0">
                        <ChevronDown className="w-3.5 h-3.5 rotate-180" />
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-1 text-[11px]">
                      <span className="font-bold text-blue-950 bg-blue-50/80 border border-blue-200/70 px-1.5 py-0.5 rounded-md tabular-nums">
                        {servant.total} {servant.total === 1 ? 'شاب' : 'شباب'}
                      </span>
                      {savedPhone ? (
                        <span
                          dir="ltr"
                          className="inline-flex items-center gap-1 font-code font-semibold text-emerald-700"
                        >
                          <Phone className="w-3 h-3 shrink-0" />
                          <span>{formatPhoneDisplay(savedPhone)}</span>
                        </span>
                      ) : (
                        <span className="text-amber-700 font-semibold">بدون رقم تليفون</span>
                      )}
                    </div>
                  </button>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onOpenAddYouthForServant(servant.name)}
                      className="min-h-[34px] px-2.5 rounded-xl bg-blue-900 text-white text-[11px] font-bold hover:bg-blue-800 transition-colors flex items-center gap-1 whitespace-nowrap cursor-pointer"
                      title="إضافة شاب لهذا الخادم"
                    >
                      <UserPlus className="w-3.5 h-3.5 shrink-0" />
                      <span>إضافة شاب</span>
                    </button>
                    {servant.total > 0 ? (
                      <button
                        type="button"
                        onClick={() => onSelectServantFilter(servant.name)}
                        className="min-h-[34px] px-2.5 rounded-xl border border-slate-200 bg-white text-[11px] font-bold text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap cursor-pointer"
                      >
                        عرض
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void onRemoveServant(servant.name)}
                        className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-xl border border-slate-200 text-slate-500 hover:text-rose-700 hover:border-rose-200 hover:bg-rose-50 transition-colors cursor-pointer"
                        title="حذف الخادم"
                        aria-label={`حذف الخادم ${servant.name}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Symmetric 4-Column Compact Metrics Strip */}
                <div className="grid grid-cols-4 gap-1.5 rounded-xl bg-slate-50/90 border border-slate-200/70 p-2 text-center">
                  <div className="px-1">
                    <p className="text-[10px] font-semibold text-slate-500">الافتقاد</p>
                    <p
                      className={`font-code text-xs sm:text-sm font-extrabold tabular-nums mt-0.5 ${
                        servant.visitationPct >= 70
                          ? 'text-emerald-700'
                          : servant.visitationPct > 0
                          ? 'text-amber-700'
                          : 'text-rose-700'
                      }`}
                    >
                      {servant.visitationPct}%
                    </p>
                    <p className="font-code text-[10px] text-slate-400 tabular-nums">
                      {servant.visitedCount}/{servant.total}
                    </p>
                  </div>

                  <div className="px-1 border-r border-slate-200/70">
                    <p className="text-[10px] font-semibold text-slate-500">آخر افتقاد</p>
                    <p
                      dir="ltr"
                      className="font-code text-[11px] sm:text-xs font-extrabold text-blue-900 tabular-nums mt-1 truncate"
                    >
                      {servant.lastVisitationDate || '—'}
                    </p>
                  </div>

                  <div className="px-1 border-r border-slate-200/70">
                    <p className="text-[10px] font-semibold text-slate-500">ناقص</p>
                    <p className="font-code text-xs sm:text-sm font-extrabold text-amber-700 tabular-nums mt-0.5">
                      {servant.missing}
                    </p>
                  </div>

                  <div className="px-1 border-r border-slate-200/70">
                    <p className="text-[10px] font-semibold text-slate-500">زيارة</p>
                    <p className="font-code text-xs sm:text-sm font-extrabold text-rose-700 tabular-nums mt-0.5">
                      {servant.visits}
                    </p>
                  </div>
                </div>

                {/* Two Compact Buttons for Phone & PIN (Open Textbox Only on Click) */}
                {(() => {
                  const openEditor = activeEditor[servant.name] || null;
                  const toggleEditor = (field: 'phone' | 'pin') => {
                    setActiveEditor((prev) => ({
                      ...prev,
                      [servant.name]: prev[servant.name] === field ? null : field,
                    }));
                  };

                  return (
                    <div className="space-y-2">
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => toggleEditor('phone')}
                          aria-expanded={openEditor === 'phone'}
                          className={`min-h-[38px] flex items-center justify-center gap-1.5 rounded-xl border text-[11px] sm:text-xs font-bold transition-colors px-2.5 cursor-pointer ${
                            openEditor === 'phone'
                              ? 'border-emerald-700 bg-emerald-700 text-white'
                              : savedPhoneServant === servant.name
                              ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                              : 'border-slate-200 bg-slate-50/80 text-slate-700 hover:border-emerald-300 hover:bg-emerald-50/60 hover:text-emerald-800'
                          }`}
                        >
                          {savedPhoneServant === servant.name ? (
                            <>
                              <Check className="w-3.5 h-3.5 shrink-0" />
                              <span>تم حفظ الرقم</span>
                            </>
                          ) : (
                            <>
                              <Phone className="w-3.5 h-3.5 shrink-0" />
                              <span className="truncate">
                                {savedPhone ? 'تعديل الرقم' : 'إضافة رقم'}
                              </span>
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => toggleEditor('pin')}
                          aria-expanded={openEditor === 'pin'}
                          className={`min-h-[38px] flex items-center justify-center gap-1.5 rounded-xl border text-[11px] sm:text-xs font-bold transition-colors px-2.5 cursor-pointer ${
                            openEditor === 'pin'
                              ? 'border-slate-900 bg-slate-900 text-white'
                              : savedServant === servant.name
                              ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                              : 'border-slate-200 bg-slate-50/80 text-slate-700 hover:border-slate-400 hover:bg-slate-100'
                          }`}
                        >
                          {savedServant === servant.name ? (
                            <>
                              <Check className="w-3.5 h-3.5 shrink-0" />
                              <span>تم حفظ PIN</span>
                            </>
                          ) : (
                            <>
                              <KeyRound className="w-3.5 h-3.5 shrink-0" />
                              <span className="truncate">تعديل PIN</span>
                            </>
                          )}
                        </button>
                      </div>

                      {openEditor === 'phone' && (
                        <div className="flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50/50 p-2">
                          <div className="relative flex-1 min-w-0">
                            <input
                              type="tel"
                              autoFocus
                              value={currentPhone}
                              onChange={(e) =>
                                setEditingPhones((prev) => ({
                                  ...prev,
                                  [servant.name]: e.target.value,
                                }))
                              }
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  void handleSavePhone(servant.name);
                                } else if (e.key === 'Escape') {
                                  toggleEditor('phone');
                                }
                              }}
                              dir="ltr"
                              placeholder="501234567"
                              aria-label={`رقم تليفون الخادم ${servant.name}`}
                              className="w-full min-h-[38px] rounded-xl border border-emerald-200 bg-white pr-8 pl-2.5 text-left font-code text-xs font-semibold text-slate-900 focus:border-emerald-700 focus:outline-none"
                            />
                            <Phone className="w-3.5 h-3.5 text-emerald-600 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                          </div>
                          <button
                            type="button"
                            onClick={() => void handleSavePhone(servant.name)}
                            className="min-h-[38px] px-3 rounded-xl bg-emerald-700 text-white text-[11px] font-bold hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            حفظ
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleEditor('phone')}
                            aria-label="إغلاق تعديل الرقم"
                            className="min-h-[38px] min-w-[34px] flex items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 hover:text-slate-800 cursor-pointer shrink-0"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}

                      {openEditor === 'pin' && (
                        <div className="flex items-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 p-2">
                          <div className="relative flex-1 min-w-0">
                            <input
                              type="text"
                              inputMode="numeric"
                              maxLength={8}
                              autoFocus
                              value={currentPin}
                              onChange={(e) =>
                                setEditingPins((prev) => ({
                                  ...prev,
                                  [servant.name]: e.target.value,
                                }))
                              }
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  void handleSavePin(servant.name);
                                } else if (e.key === 'Escape') {
                                  toggleEditor('pin');
                                }
                              }}
                              dir="ltr"
                              aria-label={`الرقم السري للخادم ${servant.name}`}
                              className="w-full min-h-[38px] rounded-xl border border-slate-300 bg-white px-8 text-center font-code text-xs font-bold tracking-[0.2em] text-slate-900 focus:border-blue-900 focus:outline-none"
                            />
                            <KeyRound className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                          </div>
                          <button
                            type="button"
                            onClick={() => void handleSavePin(servant.name)}
                            className="min-h-[38px] px-3 rounded-xl bg-slate-900 text-white text-[11px] font-bold hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            حفظ
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleEditor('pin')}
                            aria-label="إغلاق تعديل الرقم السري"
                            className="min-h-[38px] min-w-[34px] flex items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 hover:text-slate-800 cursor-pointer shrink-0"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* Compact Side-by-Side WhatsApp & Transfer Actions */}
                <div className="space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <a
                      href={loginWaUrl}
                      target={loginWaUrl.startsWith('http') ? '_blank' : undefined}
                      rel={loginWaUrl.startsWith('http') ? 'noopener noreferrer' : undefined}
                      className="min-h-[40px] flex items-center justify-center gap-1.5 rounded-xl border border-blue-900/20 bg-blue-50/70 text-blue-950 text-[11px] sm:text-xs font-bold hover:bg-blue-100/70 transition-colors px-2.5"
                    >
                      <KeyRound className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">بيانات الدخول</span>
                    </a>

                    {servant.total > 0 ? (
                      <a
                        href={listWaUrl}
                        target={listWaUrl.startsWith('http') ? '_blank' : undefined}
                        rel={listWaUrl.startsWith('http') ? 'noopener noreferrer' : undefined}
                        className="min-h-[40px] flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 text-white text-[11px] sm:text-xs font-bold hover:bg-emerald-700 transition-colors px-2.5"
                      >
                        <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">قائمة الشباب</span>
                      </a>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onOpenAddYouthForServant(servant.name)}
                        className="min-h-[40px] flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-300 text-slate-600 hover:border-blue-900 hover:text-blue-900 text-[11px] sm:text-xs font-bold transition-colors px-2.5 cursor-pointer"
                      >
                        <UserPlus className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">إسناد أول شاب</span>
                      </button>
                    )}
                  </div>

                  {/* Direct Weekly Visitation Summary Share for this Servant */}
                  {onOpenWeeklyShare && servant.total > 0 && (
                    <button
                      type="button"
                      onClick={() => onOpenWeeklyShare(servant.name)}
                      className="w-full min-h-[38px] flex items-center justify-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50/80 text-emerald-900 hover:bg-emerald-100/80 text-[11px] sm:text-xs font-bold transition-colors px-3 cursor-pointer"
                    >
                      <Share2 className="w-3.5 h-3.5 shrink-0" />
                      <span>مشاركة الافتقاد الأسبوعي للخادم (واتساب)</span>
                    </button>
                  )}

                  {/* Selective or Bulk Transfer Youth from this Servant */}
                  {servant.total > 0 && otherServants.length > 0 && (
                    <div>
                      {!isTransferOpen ? (
                        <button
                          type="button"
                          onClick={() => {
                            setTransferSource(servant.name);
                            setTransferTarget(otherServants[0] || '');
                            setSelectedYouthCodes(servant.records.map((r) => r.youth_code));
                            setTransferSearch('');
                          }}
                          className="w-full min-h-[38px] flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50/70 text-slate-700 hover:text-blue-900 hover:border-blue-900/30 hover:bg-slate-100/70 text-[11px] sm:text-xs font-bold transition-colors px-3 cursor-pointer"
                        >
                          <ArrowLeftRight className="w-3.5 h-3.5 shrink-0" />
                          <span>نقل شباب الخادم ({servant.total})</span>
                        </button>
                      ) : (() => {
                        const visibleTransferYouth = servant.records.filter((r) => {
                          const q = transferSearch.trim().toLowerCase();
                          if (!q) return true;
                          return (
                            r.youth_name.toLowerCase().includes(q) ||
                            r.youth_code.toLowerCase().includes(q)
                          );
                        });
                        const allSelected = selectedYouthCodes.length === servant.records.length;

                        return (
                          <div className="rounded-xl border border-amber-300 bg-amber-50/75 p-3.5 space-y-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <p className="text-xs font-extrabold text-amber-950">
                                اختر الشباب المطلوب نقلهم من «{servant.name}»
                              </p>
                              <span className="text-[11px] font-bold text-amber-900 tabular-nums">
                                محدد {selectedYouthCodes.length} من {servant.total}
                              </span>
                            </div>

                            {/* Quick Select All / Deselect All */}
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  setSelectedYouthCodes(servant.records.map((r) => r.youth_code))
                                }
                                className={`min-h-[32px] px-2.5 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                                  allSelected
                                    ? 'bg-blue-900 text-white border-blue-900'
                                    : 'bg-white text-slate-700 border-amber-200 hover:bg-amber-100/60'
                                }`}
                              >
                                تحديد الكل ({servant.total})
                              </button>
                              <button
                                type="button"
                                onClick={() => setSelectedYouthCodes([])}
                                className={`min-h-[32px] px-2.5 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                                  selectedYouthCodes.length === 0
                                    ? 'bg-slate-800 text-white border-slate-800'
                                    : 'bg-white text-slate-700 border-amber-200 hover:bg-amber-100/60'
                                }`}
                              >
                                إلغاء التحديد (اختيار يدوي)
                              </button>
                            </div>

                            {/* Optional Search inside youth list */}
                            {servant.records.length > 5 && (
                              <input
                                type="search"
                                value={transferSearch}
                                onChange={(e) => setTransferSearch(e.target.value)}
                                placeholder="ابحث باسم الشاب داخل القائمة..."
                                className="w-full min-h-[36px] rounded-lg border border-amber-200 bg-white px-3 text-xs text-slate-900 focus:border-blue-900 focus:outline-none"
                              />
                            )}

                            {/* Youth Selection Checklist */}
                            <div className="max-h-48 overflow-y-auto rounded-xl border border-amber-200/90 bg-white divide-y divide-slate-100">
                              {visibleTransferYouth.length === 0 ? (
                                <p className="p-3 text-center text-xs text-slate-500">
                                  لا توجد أسماء مطابقة للبحث
                                </p>
                              ) : (
                                visibleTransferYouth.map((rec) => {
                                  const checked = selectedYouthCodes.includes(rec.youth_code);
                                  return (
                                    <label
                                      key={rec.youth_code}
                                      className={`flex items-center justify-between gap-2 px-3 py-2.5 text-xs cursor-pointer transition-colors ${
                                        checked ? 'bg-blue-900/5' : 'hover:bg-slate-50'
                                      }`}
                                    >
                                      <span className="flex items-center gap-2.5 min-w-0">
                                        <input
                                          type="checkbox"
                                          checked={checked}
                                          onChange={() => toggleYouthSelection(rec.youth_code)}
                                          className="w-4 h-4 rounded accent-blue-900 shrink-0 cursor-pointer"
                                        />
                                        <span className="font-bold text-slate-900 truncate">
                                          {rec.youth_name}
                                        </span>
                                      </span>
                                      <span className="font-code text-[11px] text-slate-500 shrink-0">
                                        #{rec.youth_code}
                                      </span>
                                    </label>
                                  );
                                })
                              )}
                            </div>

                            {/* Target Servant Dropdown */}
                            <div className="space-y-1">
                              <label className="block text-[11px] font-bold text-amber-950">
                                نقل المحددين إلى الخادم:
                              </label>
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
                            </div>

                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                disabled={
                                  transferring || !transferTarget || selectedYouthCodes.length === 0
                                }
                                onClick={() => void handleConfirmTransfer(servant.name)}
                                className="flex-1 min-h-[40px] rounded-xl bg-amber-600 text-white text-xs font-bold hover:bg-amber-700 disabled:opacity-50 transition-colors cursor-pointer"
                              >
                                {transferring
                                  ? 'جاري النقل...'
                                  : `تأكيد نقل (${selectedYouthCodes.length}) شاب الآن`}
                              </button>
                              <button
                                type="button"
                                disabled={transferring}
                                onClick={() => {
                                  setTransferSource(null);
                                  setTransferTarget('');
                                  setSelectedYouthCodes([]);
                                  setTransferSearch('');
                                }}
                                className="min-h-[40px] px-3 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                              >
                                إلغاء
                              </button>
                            </div>
                          </div>
                        );
                      })()}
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


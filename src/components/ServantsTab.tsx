import React, { useMemo, useState } from 'react';
import { Check, KeyRound, MessageCircle, Search, Users } from 'lucide-react';
import type { AppSettings, YouthRecord } from '../types/visitation';
import {
  buildServantListWhatsAppMessage,
  isAbsentTwoToThreeWeeks,
  isMissingInfo,
  normalizeDigits,
} from '../utils/helpers';

interface ServantsTabProps {
  records: YouthRecord[];
  settings: AppSettings;
  onUpdateServantPin: (servantName: string, newPin: string) => Promise<void>;
  onSelectServantFilter: (servantName: string) => void;
}

export const ServantsTab: React.FC<ServantsTabProps> = ({
  records,
  settings,
  onUpdateServantPin,
  onSelectServantFilter,
}) => {
  const [search, setSearch] = useState('');
  const [editingPins, setEditingPins] = useState<Record<string, string>>({});
  const [savedServant, setSavedServant] = useState<string | null>(null);

  const servantSummaries = useMemo(() => {
    const map = new Map<string, YouthRecord[]>();
    records.forEach((rec) => {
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
      .sort((a, b) => b.total - a.total);
  }, [records]);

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

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">إدارة الخدام وإرسال القوائم</h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            تخصيص الرقم السري لكل خادم وإرسال قائمة الافتقاد المخصصة له عبر واتساب بضغطة واحدة
          </p>
        </div>

        <div className="relative w-full sm:w-64">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="بحث باسم الخادم..."
            className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-white pr-10 pl-3.5 text-sm text-slate-900 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/15"
          />
          <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        </div>
      </div>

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
            const waText = buildServantListWhatsAppMessage(servant.name, servant.records);
            const waUrl = `https://wa.me/?text=${encodeURIComponent(waText)}`;

            return (
              <div
                key={servant.name}
                className="bg-white rounded-2xl border border-slate-200/90 p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-base sm:text-lg font-bold text-slate-900">
                        {servant.name}
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                        إجمالي الشباب المسندين: <strong className="text-blue-950">{servant.total}</strong>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onSelectServantFilter(servant.name)}
                      className="min-h-[38px] px-3 rounded-xl border border-slate-200 text-xs font-semibold text-blue-900 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      عرض الشباب
                    </button>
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

                {/* Servant PIN & WhatsApp Send List Actions */}
                <div className="pt-3.5 border-t border-slate-100 space-y-3">
                  <div className="flex items-center gap-2">
                    <div className="relative flex-1">
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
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

                  <a
                    href={waUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full min-h-[44px] flex items-center justify-center gap-2 rounded-xl bg-emerald-600 text-white text-xs sm:text-sm font-bold hover:bg-emerald-700 transition-colors"
                  >
                    <MessageCircle className="w-4 h-4 shrink-0" />
                    <span>إرسال قائمة الافتقاد للخادم عبر واتساب</span>
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

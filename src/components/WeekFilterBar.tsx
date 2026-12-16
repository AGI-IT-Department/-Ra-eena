import React from 'react';
import { Layers, RotateCcw } from 'lucide-react';
import type { WeekFilterOption } from '../utils/weekBatches';

interface WeekFilterBarProps {
  options: WeekFilterOption[];
  selectedKey: string;
  onSelect: (key: string) => void;
  title?: string;
  helperText?: string;
}

export const WeekFilterBar: React.FC<WeekFilterBarProps> = ({
  options,
  selectedKey,
  onSelect,
  title = 'تصفية حسب الأسبوع',
  helperText,
}) => {
  if (options.length === 0) return null;

  return (
    <section
      aria-label={title}
      className="bg-white rounded-2xl border border-slate-200/90 p-3 sm:p-3.5 space-y-2.5"
    >
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-800">
          <Layers className="w-4 h-4 text-blue-900 shrink-0" />
          <span>{title}</span>
        </div>

        <div className="flex items-center gap-2.5">
          {helperText && (
            <span className="text-[11px] text-slate-500 hidden sm:inline">{helperText}</span>
          )}
          {selectedKey !== 'all' && (
            <button
              type="button"
              onClick={() => onSelect('all')}
              className="text-[11px] font-bold text-blue-900 hover:underline flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>عرض الكل</span>
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {options.map((opt) => {
          const isSelected = selectedKey === opt.key;
          return (
            <button
              key={opt.key}
              type="button"
              onClick={() => onSelect(opt.key)}
              aria-pressed={isSelected}
              className={`min-h-[34px] px-3 py-1.5 rounded-xl border text-xs font-bold transition-all inline-flex items-center gap-1.5 cursor-pointer ${
                isSelected
                  ? 'bg-blue-900 border-blue-900 text-white shadow-2xs'
                  : opt.isCurrentBatch
                  ? 'bg-amber-50/75 border-amber-300/90 text-amber-950 hover:bg-amber-50'
                  : 'bg-slate-50/80 border-slate-200 text-slate-700 hover:bg-white hover:border-blue-900/35'
              }`}
            >
              <span
                dir={/^W\d+$/i.test(opt.label) ? 'ltr' : undefined}
                className={/^W\d+$/i.test(opt.label) ? 'font-code font-extrabold tracking-wide' : undefined}
              >
                {opt.label}
              </span>
              {opt.isCurrentBatch && opt.kind !== 'all' && (
                <span
                  className={`text-[10px] font-extrabold px-1.5 py-0.25 rounded-md ${
                    isSelected
                      ? 'bg-amber-400/25 text-amber-200'
                      : 'bg-amber-200/70 text-amber-900'
                  }`}
                >
                  الأحدث
                </span>
              )}
              <span
                className={`font-code text-[11px] font-extrabold tabular-nums px-1.5 py-0.5 rounded-md ${
                  isSelected
                    ? 'bg-white/20 text-white'
                    : 'bg-white border border-slate-200/80 text-slate-700'
                }`}
              >
                {opt.count}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
};

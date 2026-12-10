import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import type { AppSettings, ImportSummary, YouthRecord } from '../types/visitation';
import {
  downloadExcelTemplate,
  exportFullProgramExcel,
  mergeRollingImport,
  parseVisitationExcel,
} from '../utils/excel';

interface ImportExportTabProps {
  allRecords: YouthRecord[];
  allServants: string[];
  settings: AppSettings;
  embedded?: boolean;
  onApplyImport: (
    mergedAll: YouthRecord[],
    upsertedRows: YouthRecord[],
    markAsLatest: boolean
  ) => Promise<void>;
  onToast: (message: string) => void;
}

export const ImportExportTab: React.FC<ImportExportTabProps> = ({
  allRecords,
  allServants,
  settings,
  embedded = false,
  onApplyImport,
  onToast,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [markAsLatest, setMarkAsLatest] = useState(true);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState('');
  const [summary, setSummary] = useState<ImportSummary | null>(null);
  const [dragOver, setDragOver] = useState(false);

  const processFile = async (file: File) => {
    setError('');
    setImporting(true);
    try {
      const { rows, skipped } = await parseVisitationExcel(file);
      if (rows.length === 0) {
        throw new Error('لم يتم العثور على صفوف صالحة تحتوي على عمود "كود الشاب".');
      }

      const result = mergeRollingImport(allRecords, rows, {
        markAsLatest,
        fileName: file.name,
        skipped,
      });

      if (result.upsertedRows.length > 0) {
        await onApplyImport(result.mergedAll, result.upsertedRows, markAsLatest);
      }

      setSummary(result.summary);

      const dupCount = result.summary.duplicates.length;
      if (result.summary.added > 0 && dupCount > 0) {
        onToast(
          `تمت إضافة ${result.summary.added} شاب جديد بتاريخ اليوم، وتجاهل ${dupCount} سجل مكرر.`
        );
      } else if (result.summary.added > 0) {
        onToast(
          `تمت إضافة ${result.summary.added} شاب جديد إلى قاعدة البيانات بتاريخ ${result.summary.addedDate}.`
        );
      } else if (dupCount > 0) {
        onToast(
          `لم تتم إضافة أي شاب جديد — جميع الصفوف (${dupCount}) مسجلة مسبقاً في قاعدة البيانات.`
        );
      } else {
        onToast('لم يتم العثور على سجلات جديدة للإضافة.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'حدث خطأ أثناء قراءة ملف الإكسل.');
    } finally {
      setImporting(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) void processFile(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void processFile(file);
  };

  const cardShellClass = embedded
    ? 'space-y-4'
    : 'bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 space-y-4';

  return (
    <div className="space-y-4">
      {!embedded && (
        <div>
          <h2 className="text-xl font-bold text-slate-900">الاستيراد الذكي والتصدير (Excel)</h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            إضافة بيانات جديدة على قاعدة البيانات مع تنبيه المكرر، أو تصدير كل بيانات البرنامج في ملف واحد
          </p>
        </div>
      )}

      {/* Clean Full-Program Export Action Bar */}
      <div className="rounded-xl bg-blue-950/[0.03] border border-blue-900/15 p-3 sm:p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="min-w-0">
          <p className="text-xs sm:text-sm font-extrabold text-blue-950">تصدير نسخة كاملة (Excel)</p>
          <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
            يشمل المخدومين ({allRecords.length}) · الخدام ({allServants.length}) · سجل المتابعات
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            exportFullProgramExcel(allRecords, settings, allServants);
            onToast('تم تصدير كل بيانات المخدومين والخدام وسجل التواصل في ملف Excel واحد.');
          }}
          disabled={allRecords.length === 0 && allServants.length === 0}
          className="min-h-[40px] px-4 rounded-xl bg-blue-900 text-white text-xs font-bold hover:bg-blue-800 disabled:opacity-50 transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-4 h-4 shrink-0" />
          <span>تصدير كل البيانات</span>
        </button>
      </div>

      {/* Add-Only Smart Import Section */}
      <section className={cardShellClass}>
        <div className="flex items-center justify-between gap-2 pt-1">
          <div>
            <h3 className="text-xs sm:text-sm font-extrabold text-slate-900">
              إضافة شباب جدد من ملف Excel
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              يضيف الجدد فقط ويحفظ تاريخ الإضافة تلقائياً
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              downloadExcelTemplate();
              onToast('تم تحميل نموذج ملف الإكسل بنجاح.');
            }}
            className="min-h-[34px] flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 text-[11px] font-bold text-blue-900 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 shrink-0" />
            <span>تحميل نموذج</span>
          </button>
        </div>

        {/* Sleek Upload Dropzone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') fileInputRef.current?.click();
          }}
          className={`rounded-xl border-2 border-dashed px-4 py-5 text-center transition-colors cursor-pointer ${
            dragOver
              ? 'border-blue-900 bg-blue-900/5'
              : 'border-slate-300 bg-slate-50/70 hover:border-blue-900/60 hover:bg-blue-50/30'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={handleFileChange}
            className="hidden"
          />
          <div className="w-10 h-10 rounded-xl bg-blue-900/10 text-blue-900 flex items-center justify-center mx-auto mb-2">
            <Upload className="w-5 h-5" />
          </div>
          <p className="text-xs sm:text-sm font-bold text-slate-900">
            {importing ? 'جاري فحص وإضافة البيانات الجديدة...' : 'اضغط لرفع ملف Excel (.xlsx / .xls)'}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            تطبيع تلقائي لأرقام الإمارات (+971) وفحص تلقائي للمكرر
          </p>
        </div>

        {/* Compact Latest Batch Checkbox */}
        <label className="flex items-center gap-2.5 rounded-xl bg-slate-50 border border-slate-200/80 px-3 py-2.5 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={markAsLatest}
            onChange={(e) => setMarkAsLatest(e.target.checked)}
            className="w-4 h-4 rounded border-slate-300 accent-blue-900 shrink-0"
          />
          <span className="text-xs font-bold text-slate-700">
            تمييز الشباب الجدد كأحدث دفعة استيراد
          </span>
        </label>

        {error && (
          <div
            role="alert"
            className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-semibold text-rose-800"
          >
            {error}
          </div>
        )}

        {/* Import Result & Duplicate Alert Report */}
        {summary && (
          <div className="space-y-2.5">
            <div
              className={`rounded-xl border p-3.5 space-y-2.5 ${
                summary.added > 0
                  ? 'bg-emerald-50/70 border-emerald-200'
                  : 'bg-amber-50/70 border-amber-200'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  {summary.added > 0 ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
                  )}
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-slate-900 truncate">
                      {summary.fileName}
                    </p>
                    <p className="text-[11px] text-slate-500 tabular-nums">
                      تاريخ الإضافة: <span dir="ltr" className="font-code font-bold">{summary.addedDate}</span>
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-200/70 text-center">
                <div className="rounded-lg bg-white/80 px-2 py-1.5">
                  <p className="text-[10px] font-semibold text-emerald-800">تمت إضافتهم</p>
                  <p className="font-code text-base font-extrabold text-emerald-700 tabular-nums">
                    {summary.added}
                  </p>
                </div>
                <div className="rounded-lg bg-white/80 px-2 py-1.5">
                  <p className="text-[10px] font-semibold text-amber-800">مكرر (لم يُضف)</p>
                  <p className="font-code text-base font-extrabold text-amber-700 tabular-nums">
                    {summary.duplicates.length}
                  </p>
                </div>
                <div className="rounded-lg bg-white/80 px-2 py-1.5">
                  <p className="text-[10px] font-semibold text-slate-600">إجمالي الصفوف</p>
                  <p className="font-code text-base font-extrabold text-slate-900 tabular-nums">
                    {summary.total}
                  </p>
                </div>
              </div>

              {summary.skipped > 0 && (
                <p className="text-[11px] text-amber-800">
                  تم تجاوز {summary.skipped} صف لعدم وجود قيمة في عمود &laquo;كود الشاب&raquo;.
                </p>
              )}
            </div>

            {/* Duplicate Items Alert List */}
            {summary.duplicates.length > 0 && (
              <div
                role="alert"
                className="rounded-xl border border-amber-300 bg-amber-50/80 p-3 space-y-2"
              >
                <div className="flex items-center gap-1.5 text-amber-950">
                  <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
                  <p className="text-xs font-extrabold">
                    تنبيه: تم العثور على {summary.duplicates.length} بيان مكرر ولم تتم إضافته
                  </p>
                </div>
                <div className="max-h-40 overflow-y-auto rounded-lg border border-amber-200/90 bg-white divide-y divide-amber-100">
                  {summary.duplicates.map((dup, idx) => (
                    <div
                      key={`${dup.youth_code}-${idx}`}
                      className="px-2.5 py-2 flex items-center justify-between gap-2 text-[11px]"
                    >
                      <div className="min-w-0 flex items-center gap-1.5">
                        <span className="font-bold text-slate-900 truncate">{dup.youth_name}</span>
                        <span className="font-code text-[10px] text-slate-500 shrink-0">
                          #{dup.youth_code}
                        </span>
                      </div>
                      <span className="text-[10px] font-bold text-amber-800 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded-md whitespace-nowrap shrink-0">
                        {dup.reason}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Concise Add-Only Guarantee Footer */}
        <div className="flex items-start gap-2 rounded-xl bg-emerald-50/60 border border-emerald-200/80 px-3 py-2.5 text-[11px] text-emerald-950 leading-relaxed">
          <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
          <p>
            <strong>حماية البيانات:</strong> رفع ملف جديد يضيف فقط الشباب الجدد على قاعدة البيانات دون
            إلغاء أو تعديل أي بيانات سابقة، مع تنبيه فوري بأي بيانات مكررة (بالكود أو الرقم أو الاسم).
          </p>
        </div>
      </section>
    </div>
  );
};

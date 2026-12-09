import React, { useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Filter,
  Info,
  Upload,
} from 'lucide-react';
import type { ImportSummary, YouthRecord } from '../types/visitation';
import {
  downloadExcelTemplate,
  exportVisitationExcel,
  mergeRollingImport,
  parseVisitationExcel,
} from '../utils/excel';

interface ImportExportTabProps {
  allRecords: YouthRecord[];
  filteredRecords: YouthRecord[];
  onApplyImport: (
    mergedAll: YouthRecord[],
    upsertedRows: YouthRecord[],
    markAsLatest: boolean
  ) => Promise<void>;
  onToast: (message: string) => void;
}

export const ImportExportTab: React.FC<ImportExportTabProps> = ({
  allRecords,
  filteredRecords,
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

      await onApplyImport(result.mergedAll, result.upsertedRows, markAsLatest);
      setSummary(result.summary);
      onToast(`تم استيراد ${result.summary.total} سجل بنجاح (${result.summary.added} جديد، ${result.summary.updated} محدّث).`);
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

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">الاستيراد الذكي والتصدير (Excel)</h2>
        <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
          استيراد الكشف الأسبوعي أو اليومي مع دمج ذكي يحافظ على ملاحظات الخدام، وتصدير ملف مطابق تماماً للـ 18 عموداً
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Rolling Import Panel */}
        <section className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 space-y-5">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-base font-bold text-slate-900">استيراد ملف Excel (.xlsx)</h3>
            <button
              type="button"
              onClick={() => {
                downloadExcelTemplate();
                onToast('تم تحميل نموذج ملف الإكسل بنجاح.');
              }}
              className="min-h-[38px] flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 text-xs font-semibold text-blue-900 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>تحميل نموذج جاهز</span>
            </button>
          </div>

          {/* Latest Batch Toggle */}
          <label className="flex items-start gap-3 rounded-xl bg-slate-50 border border-slate-200/80 p-4 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={markAsLatest}
              onChange={(e) => setMarkAsLatest(e.target.checked)}
              className="mt-1 w-4 h-4 rounded border-slate-300 text-blue-900 focus:ring-blue-900 shrink-0"
            />
            <div>
              <p className="text-sm font-bold text-slate-900">
                تمييز هذا الملف كأحدث دفعة (أحدث استيراد)
              </p>
              <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                عند التفعيل، يتم إلغاء وسم &laquo;أحدث استيراد&raquo; عن السجلات القديمة وتمييز صفوف هذا الملف فقط كأحدث دفعة.
              </p>
            </div>
          </label>

          {/* Dropzone */}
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
            className={`rounded-2xl border-2 border-dashed p-7 text-center transition-colors cursor-pointer ${
              dragOver
                ? 'border-blue-900 bg-blue-900/5'
                : 'border-slate-300 bg-slate-50/70 hover:border-blue-900/60 hover:bg-slate-50'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleFileChange}
              className="hidden"
            />
            <div className="w-12 h-12 rounded-2xl bg-blue-900/10 text-blue-900 flex items-center justify-center mx-auto mb-3">
              <Upload className="w-6 h-6" />
            </div>
            <p className="text-sm font-bold text-slate-900">
              {importing ? 'جاري قراءة ودمج الملف...' : 'اضغط لاختيار ملف الإكسل أو اسحبه هنا'}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              يدعم صيغ .xlsx و .xls مع التطبيع التلقائي لأرقام الإمارات (+971)
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs sm:text-sm font-medium text-rose-800"
            >
              {error}
            </div>
          )}

          {/* Import Summary Report */}
          {summary && (
            <div className="rounded-2xl bg-emerald-50/70 border border-emerald-200 p-4 space-y-3">
              <div className="flex items-center gap-2 text-emerald-900">
                <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
                <div>
                  <p className="text-sm font-bold">تقرير الاستيراد والدمج الذكي</p>
                  <p className="text-xs text-emerald-800/80">{summary.fileName}</p>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3 pt-2 border-t border-emerald-200/70">
                <div>
                  <p className="text-[11px] text-emerald-800">تمت إضافتهم (جديد)</p>
                  <p className="text-xl font-extrabold text-emerald-950 tabular-nums">{summary.added}</p>
                </div>
                <div>
                  <p className="text-[11px] text-emerald-800">تم تحديثهم (مدمج)</p>
                  <p className="text-xl font-extrabold text-blue-950 tabular-nums">{summary.updated}</p>
                </div>
                <div>
                  <p className="text-[11px] text-emerald-800">إجمالي المعالج</p>
                  <p className="text-xl font-extrabold text-slate-900 tabular-nums">{summary.total}</p>
                </div>
              </div>
              {summary.skipped > 0 && (
                <p className="text-xs text-amber-800">
                  تم تجاوز {summary.skipped} صف لعدم وجود قيمة في عمود &laquo;كود الشاب&raquo;.
                </p>
              )}
            </div>
          )}

          {/* Rolling Merge Policy Notice */}
          <div className="flex items-start gap-2.5 text-xs text-slate-600 leading-relaxed pt-2 border-t border-slate-100">
            <Info className="w-4 h-4 text-blue-900 shrink-0 mt-0.5" />
            <p>
              <strong>قاعدة الدمج الذكي:</strong> يتم مطابقة كل شاب بـ <strong>كود الشاب</strong>؛ تُحدَّث
              أرقام الحضور والانقطاع واسم الخادم تلقائياً، بينما تُحفظ البيانات النوعية المسجلة مسبقاً (الإمارة،
              سبب الغياب، كنيسة أخرى، حالة الزيارة، الملاحظات، وسجل المكالمات) إلا إذا احتوت خلية الإكسل الجديدة
              على قيمة غير فارغة.
            </p>
          </div>
        </section>

        {/* Export Panel */}
        <section className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 space-y-4">
          <div>
            <h3 className="text-base font-bold text-slate-900">تصدير البيانات إلى Excel</h3>
            <p className="text-xs text-slate-500 mt-1">
              يُصدّر ملفاً منظماً من اليمين لليسار بنفس الأعمدة الـ 18 الأصلية بالترتيب الدقيق.
            </p>
          </div>

          <div className="space-y-3 pt-1">
            <button
              type="button"
              onClick={() => {
                exportVisitationExcel(allRecords, 'راعينا_كامل_البيانات');
                onToast(`تم تصدير جميع السجلات (${allRecords.length}) إلى ملف Excel.`);
              }}
              disabled={allRecords.length === 0}
              className="w-full min-h-[52px] flex items-center justify-between gap-3 rounded-xl bg-blue-900 text-white px-4 py-3 hover:bg-blue-800 disabled:opacity-50 transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2.5 text-sm font-bold">
                <Download className="w-4 h-4 shrink-0" />
                <span>تصدير كل البيانات</span>
              </span>
              <span className="text-xs font-code bg-white/15 px-2.5 py-1 rounded-lg tabular-nums">
                {allRecords.length} شاب
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                exportVisitationExcel(filteredRecords, 'راعينا_بيانات_مفلترة');
                onToast(`تم تصدير البيانات المفلترة (${filteredRecords.length}) إلى ملف Excel.`);
              }}
              disabled={filteredRecords.length === 0}
              className="w-full min-h-[52px] flex items-center justify-between gap-3 rounded-xl border border-slate-300 bg-white text-slate-900 px-4 py-3 hover:bg-slate-50 disabled:opacity-50 transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2.5 text-sm font-bold">
                <Filter className="w-4 h-4 text-amber-600 shrink-0" />
                <span>تصدير البيانات المفلترة حالياً</span>
              </span>
              <span className="text-xs font-code bg-slate-100 text-slate-700 px-2.5 py-1 rounded-lg tabular-nums">
                {filteredRecords.length} شاب
              </span>
            </button>
          </div>

          <div className="pt-4 border-t border-slate-100">
            <p className="text-xs font-bold text-slate-700 mb-2">الأعمدة الـ 18 المعتمدة في التصدير:</p>
            <p className="text-[11px] text-slate-500 leading-relaxed">
              الأسبوع الأول · الخادم · كود الشاب · اسم الشاب · التليفون · آخر حضور سابق · تاريخ مرجع الحصر ·
              عدد الأسابيع خلال السنة 2026 · عدد اللقاءات التي حضرها · أسابيع الانقطاع المتتالي · أسابيع الغياب
              من أول شهر يناير 2026 · داخل أو خارج الإمارات · الإمارة والمنطقة الحالية · سبب الغياب · كنيسة
              أخرى · اقامة او زيارة · زيارة مطلوبة للشاب · ملاحظات
            </p>
          </div>
        </section>
      </div>
    </div>
  );
};

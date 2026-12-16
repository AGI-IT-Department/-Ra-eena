import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CalendarDays,
  Check,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  ShieldCheck,
  Upload,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import type { AppSettings, ImportSummary, YouthRecord } from '../types/visitation';
import { isArchivedRecord } from '../utils/helpers';
import {
  downloadExcelTemplate,
  exportFullProgramExcel,
  exportVisitationExcel,
  mergeRollingImport,
  parseVisitationExcel,
  type ParsedExcelRow,
} from '../utils/excel';
import {
  analyzeImportedServants,
  type AutoMappedServantItem,
  type ServantReviewItem,
} from '../utils/servantMatcher';
import { getNextWeekLabel } from '../utils/weekBatches';

interface PendingImportReview {
  fileName: string;
  rows: ParsedExcelRow[];
  skipped: number;
  autoResolvedMap: Record<string, string>;
  autoMappedList: AutoMappedServantItem[];
  needsReview: ServantReviewItem[];
}

interface ImportExportTabProps {
  allRecords: YouthRecord[];
  allServants: string[];
  settings: AppSettings;
  embedded?: boolean;
  onApplyImport: (
    mergedAll: YouthRecord[],
    upsertedRows: YouthRecord[],
    markAsLatest: boolean,
    weekLabel?: string,
    newAliases?: Record<string, string>
  ) => Promise<void>;
  onToggleServantWeeklyOnly?: (weeklyOnly: boolean) => Promise<void>;
  onToast: (message: string) => void;
}

export const ImportExportTab: React.FC<ImportExportTabProps> = ({
  allRecords,
  allServants,
  settings,
  embedded = false,
  onApplyImport,
  onToggleServantWeeklyOnly,
  onToast,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [markAsLatest, setMarkAsLatest] = useState(true);
  const [includeExistingInBatch, setIncludeExistingInBatch] = useState(false);
  const [weekLabelOverride, setWeekLabelOverride] = useState('');
  const [importing, setImporting] = useState(false);
  const [togglingVisibility, setTogglingVisibility] = useState(false);
  const [error, setError] = useState('');
  const [summary, setSummary] = useState<ImportSummary | null>(null);
  const [appliedMappingsNote, setAppliedMappingsNote] = useState<
    Array<{ from: string; to: string }>
  >([]);
  const [pendingReview, setPendingReview] = useState<PendingImportReview | null>(null);
  const [reviewSelections, setReviewSelections] = useState<Record<string, string>>({});
  const [rememberMappings, setRememberMappings] = useState(true);
  const [dragOver, setDragOver] = useState(false);

  const activeRecordsCount = useMemo(
    () => allRecords.filter((r) => !isArchivedRecord(r)).length,
    [allRecords]
  );

  const activeWeeklyBatchRecords = useMemo(
    () => allRecords.filter((r) => !isArchivedRecord(r) && r.is_latest_batch),
    [allRecords]
  );

  const nextAutoWeekLabel = useMemo(() => getNextWeekLabel(allRecords), [allRecords]);

  const handleSwitchServantVisibility = async (weeklyOnly: boolean) => {
    if (!onToggleServantWeeklyOnly || settings.servant_weekly_only === weeklyOnly) return;
    setTogglingVisibility(true);
    try {
      await onToggleServantWeeklyOnly(weeklyOnly);
    } finally {
      setTogglingVisibility(false);
    }
  };

  const commitImportRows = async (
    rows: ParsedExcelRow[],
    fileName: string,
    skipped: number,
    servantMap: Record<string, string>,
    aliasesToSave: Record<string, string>
  ) => {
    const mappedRows: ParsedExcelRow[] = rows.map((row) => {
      const cleanName = row.servant_name?.trim();
      const target = cleanName ? servantMap[cleanName] : undefined;
      return target ? { ...row, servant_name: target } : row;
    });

    const result = mergeRollingImport(allRecords, mappedRows, {
      markAsLatest,
      fileName,
      skipped,
      weekLabelOverride,
      includeExistingInBatch,
    });

    const hasAliasesToSave = Object.keys(aliasesToSave).length > 0;
    if (result.upsertedRows.length > 0 || hasAliasesToSave) {
      await onApplyImport(
        result.mergedAll,
        result.upsertedRows,
        markAsLatest,
        markAsLatest ? result.resolvedWeekLabel : undefined,
        hasAliasesToSave ? aliasesToSave : undefined
      );
    }

    setSummary(result.summary);
    setAppliedMappingsNote(
      Object.entries(servantMap)
        .filter(([from, to]) => from !== to)
        .map(([from, to]) => ({ from, to }))
    );

    const dupCount = result.summary.duplicates.length;
    const batchTotal = result.summary.added + result.summary.updated;
    if (batchTotal > 0) {
      const parts: string[] = [];
      if (result.summary.added > 0) parts.push(`إضافة ${result.summary.added} شاب جديد`);
      if (result.summary.updated > 0) {
        parts.push(`إدراج ${result.summary.updated} شاب مسجل مسبقاً في الأسبوع الجديد`);
      }
      if (dupCount > 0) parts.push(`تجاهل ${dupCount} مكرر`);
      onToast(
        markAsLatest
          ? `تم اعتماد الأسبوع الجديد للخدام (${parts.join(' · ')}) مع بقاء كل البيانات في لوحة الأدمن.`
          : `تم بنجاح: ${parts.join(' · ')}.`
      );
      setWeekLabelOverride('');
    } else if (dupCount > 0) {
      onToast(
        `لم تتم إضافة أي شاب جديد — جميع الصفوف (${dupCount}) مسجلة مسبقاً في قاعدة البيانات.`
      );
    } else {
      onToast('لم يتم العثور على سجلات جديدة للإضافة.');
    }
  };

  const processFile = async (file: File) => {
    setError('');
    setPendingReview(null);
    setImporting(true);
    try {
      const { rows, skipped } = await parseVisitationExcel(file);
      if (rows.length === 0) {
        throw new Error('لم يتم العثور على صفوف صالحة تحتوي على عمود "كود الشاب".');
      }

      const analysis = analyzeImportedServants(rows, allServants, settings.servant_aliases || {});

      // Pause and ask Admin to confirm similar or unmatched servant names before saving
      if (analysis.needsReview.length > 0) {
        const initialSelections: Record<string, string> = {};
        analysis.needsReview.forEach((item) => {
          initialSelections[item.excelName] = item.defaultSelection;
        });
        setReviewSelections(initialSelections);
        setRememberMappings(true);
        setPendingReview({
          fileName: file.name,
          rows,
          skipped,
          autoResolvedMap: analysis.autoResolvedMap,
          autoMappedList: analysis.autoMappedList,
          needsReview: analysis.needsReview,
        });
        return;
      }

      await commitImportRows(rows, file.name, skipped, analysis.autoResolvedMap, {});
    } catch (err) {
      setError(err instanceof Error ? err.message : 'حدث خطأ أثناء قراءة ملف الإكسل.');
    } finally {
      setImporting(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleConfirmServantReview = async () => {
    if (!pendingReview) return;
    setError('');
    setImporting(true);
    try {
      const finalMap: Record<string, string> = { ...pendingReview.autoResolvedMap };
      const aliasesToSave: Record<string, string> = {};

      pendingReview.needsReview.forEach((item) => {
        const chosen = reviewSelections[item.excelName] || '__new__';
        if (chosen && chosen !== '__new__' && chosen !== item.excelName) {
          finalMap[item.excelName] = chosen;
          if (rememberMappings) {
            aliasesToSave[item.excelName] = chosen;
          }
        }
      });

      const currentPending = pendingReview;
      setPendingReview(null);
      await commitImportRows(
        currentPending.rows,
        currentPending.fileName,
        currentPending.skipped,
        finalMap,
        aliasesToSave
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'حدث خطأ أثناء إتمام الاستيراد.');
    } finally {
      setImporting(false);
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

      {/* Clean Export Action Bar (Full Program + Active Weekly Batch Only) */}
      <div className="rounded-xl bg-blue-950/[0.03] border border-blue-900/15 p-3 sm:p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="min-w-0">
          <p className="text-xs sm:text-sm font-extrabold text-blue-950">تصدير بيانات البرنامج (Excel)</p>
          <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
            الكل: {allRecords.length} شاب · الأسبوع الجديد للخدام: {activeWeeklyBatchRecords.length} شاب · الخدام: {allServants.length}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              exportVisitationExcel(activeWeeklyBatchRecords, 'راعينا_الأسبوع_الجديد');
              onToast(`تم تصدير قائمة الأسبوع الجديد (${activeWeeklyBatchRecords.length} شاب) إلى ملف Excel.`);
            }}
            disabled={activeWeeklyBatchRecords.length === 0}
            className="min-h-[38px] px-3 rounded-xl border border-amber-300 bg-amber-50 text-amber-900 text-xs font-bold hover:bg-amber-100 disabled:opacity-50 transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <CalendarDays className="w-3.5 h-3.5 shrink-0" />
            <span>تصدير الأسبوع الجديد ({activeWeeklyBatchRecords.length})</span>
          </button>
          <button
            type="button"
            onClick={() => {
              exportFullProgramExcel(allRecords, settings, allServants);
              onToast('تم تصدير كل بيانات المخدومين والخدام وسجل التواصل في ملف Excel واحد.');
            }}
            disabled={allRecords.length === 0 && allServants.length === 0}
            className="min-h-[38px] px-3.5 rounded-xl bg-blue-900 text-white text-xs font-bold hover:bg-blue-800 disabled:opacity-50 transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 shrink-0" />
            <span>تصدير الكل</span>
          </button>
        </div>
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

        {/* Weekly Batch Label + Options */}
        <div className="space-y-2">
          <div className="flex flex-col sm:flex-row sm:items-center gap-2 rounded-xl bg-slate-50 border border-slate-200/80 px-3 py-2">
            <label
              htmlFor="import-week-label"
              className="text-[11px] font-bold text-slate-700 whitespace-nowrap shrink-0 flex items-center gap-1"
            >
              <CalendarDays className="w-3.5 h-3.5 text-amber-600 shrink-0" />
              <span>اسم الأسبوع الجديد (اختياري):</span>
            </label>
            <input
              id="import-week-label"
              type="text"
              value={weekLabelOverride}
              onChange={(e) => setWeekLabelOverride(e.target.value)}
              placeholder={`تلقائياً: ${nextAutoWeekLabel} (أو اكتب اسماً مخصصاً)`}
              className="flex-1 min-w-0 min-h-[34px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-900 focus:border-blue-900 focus:outline-none"
            />
          </div>

          <label className="flex items-start gap-2.5 rounded-xl bg-blue-50/70 border border-blue-200/80 px-3 py-2.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={markAsLatest}
              onChange={(e) => setMarkAsLatest(e.target.checked)}
              className="w-4 h-4 mt-0.5 rounded border-slate-300 accent-blue-900 shrink-0"
            />
            <span className="text-xs font-bold text-blue-950 leading-snug">
              اعتماد هذا الملف كدفعة الأسبوع الجديد للخدام
              <span className="block text-[11px] font-medium text-blue-900/75 mt-0.5">
                يظهر للخدام أسماء هذا الأسبوع فقط بينما تبقى جميع بيانات الشباب السابقة في صفحة الأدمن
              </span>
            </span>
          </label>

          <label className="flex items-start gap-2.5 rounded-xl bg-slate-50 border border-slate-200/80 px-3 py-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={includeExistingInBatch}
              onChange={(e) => setIncludeExistingInBatch(e.target.checked)}
              className="w-4 h-4 mt-0.5 rounded border-slate-300 accent-amber-600 shrink-0"
            />
            <span className="text-[11px] font-bold text-slate-700 leading-snug">
              إدراج الشباب المسجلين مسبقاً ضمن قائمة الأسبوع الجديد وتحديث أرقام الغياب فقط
              <span className="block font-medium text-slate-500 mt-0.5">
                عند التفعيل لا يتكرر الشاب ولا تُمسح ملاحظاته أو سجل افتقاده، ويظهر مجدداً للخادم هذا الأسبوع
              </span>
            </span>
          </label>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-semibold text-rose-800"
          >
            {error}
          </div>
        )}

        {/* Interactive Servant Name Matching Confirmation before committing import */}
        {pendingReview && (
          <div className="rounded-2xl border-2 border-amber-400 bg-amber-50/75 p-3.5 sm:p-4 space-y-3 shadow-xs">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-2 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0 mt-0.5">
                  <UserCheck className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-extrabold text-slate-900">
                    مراجعة أسماء الخدام قبل الحفظ ({pendingReview.needsReview.length})
                  </p>
                  <p className="text-[11px] text-slate-600 mt-0.5 leading-snug">
                    بعض أسماء الخدام في ملف «{pendingReview.fileName}» مختلفة عن المسجل حالياً — تأكد هل هو نفس الخادم أم خادم جديد
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPendingReview(null)}
                aria-label="إلغاء المراجعة"
                className="p-1 rounded-lg text-slate-500 hover:bg-amber-100 hover:text-slate-800 shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {pendingReview.autoMappedList.length > 0 && (
              <div className="rounded-xl bg-emerald-50/80 border border-emerald-200 px-3 py-2 text-[11px] text-emerald-950 space-y-1">
                <p className="font-bold">
                  تمت المطابقة التلقائية لـ {pendingReview.autoMappedList.length} اسم خادم محفوظ مسبقاً:
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {pendingReview.autoMappedList.map((m) => (
                    <span
                      key={m.excelName}
                      className="inline-flex items-center gap-1 rounded-md bg-white border border-emerald-200 px-2 py-0.5 font-semibold"
                    >
                      <span>{m.excelName}</span>
                      <ArrowLeft className="w-3 h-3 text-emerald-700 shrink-0" />
                      <strong className="text-emerald-800">{m.targetName}</strong>
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-2.5 max-h-[360px] overflow-y-auto pl-0.5">
              {pendingReview.needsReview.map((item) => {
                const selected = reviewSelections[item.excelName] ?? item.defaultSelection;
                const isNew = selected === '__new__';
                const candidateNames = new Set(item.candidates.map((c) => c.servantName));
                const isCustomManualPick = !isNew && !candidateNames.has(selected);

                return (
                  <div
                    key={item.excelName}
                    className="rounded-xl bg-white border border-amber-200/90 p-3 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                        <span className="text-[11px] font-semibold text-slate-500">في الإكسل:</span>
                        <span className="text-xs sm:text-sm font-extrabold text-slate-900">
                          {item.excelName}
                        </span>
                        <span className="font-code text-[10px] font-bold text-blue-900 bg-blue-50 border border-blue-200/70 px-1.5 py-0.5 rounded-md tabular-nums">
                          {item.rowCount} {item.rowCount === 1 ? 'شاب' : 'شباب'}
                        </span>
                      </div>

                      {item.candidates.length > 0 ? (
                        <span className="text-[10px] font-extrabold text-amber-900 bg-amber-100/90 px-2 py-0.5 rounded-md">
                          متشابه مع خادم مسجل — هل هو نفسه؟
                        </span>
                      ) : (
                        <span className="text-[10px] font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md">
                          غير مسجل سابقاً
                        </span>
                      )}
                    </div>

                    {/* Quick Match Buttons */}
                    <div className="flex flex-wrap gap-1.5">
                      {item.candidates.map((cand) => {
                        const active = selected === cand.servantName;
                        return (
                          <button
                            key={cand.servantName}
                            type="button"
                            onClick={() =>
                              setReviewSelections((prev) => ({
                                ...prev,
                                [item.excelName]: cand.servantName,
                              }))
                            }
                            className={`min-h-[34px] px-2.5 py-1 rounded-lg border text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                              active
                                ? 'border-emerald-700 bg-emerald-700 text-white'
                                : 'border-emerald-200 bg-emerald-50/70 text-emerald-950 hover:bg-emerald-100/80'
                            }`}
                          >
                            <Check className="w-3.5 h-3.5 shrink-0" />
                            <span>نعم، هو «{cand.servantName}»</span>
                            <span
                              className={`text-[10px] font-medium ${
                                active ? 'text-emerald-100' : 'text-emerald-700'
                              }`}
                            >
                              ({cand.reason})
                            </span>
                          </button>
                        );
                      })}

                      <button
                        type="button"
                        onClick={() =>
                          setReviewSelections((prev) => ({
                            ...prev,
                            [item.excelName]: '__new__',
                          }))
                        }
                        className={`min-h-[34px] px-2.5 py-1 rounded-lg border text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                          isNew
                            ? 'border-blue-900 bg-blue-900 text-white'
                            : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        <UserPlus className="w-3.5 h-3.5 shrink-0" />
                        <span>لا، خادم جديد</span>
                      </button>
                    </div>

                    {/* Fallback dropdown to pick any other existing servant */}
                    <div className="flex items-center gap-2 pt-0.5">
                      <span className="text-[11px] font-semibold text-slate-500 whitespace-nowrap">
                        أو اختر خادماً آخر:
                      </span>
                      <select
                        value={isCustomManualPick ? selected : ''}
                        onChange={(e) => {
                          const val = e.target.value;
                          if (val) {
                            setReviewSelections((prev) => ({
                              ...prev,
                              [item.excelName]: val,
                            }));
                          }
                        }}
                        aria-label={`اختيار خادم بديل لـ ${item.excelName}`}
                        className={`flex-1 min-w-0 min-h-[32px] rounded-lg border px-2 text-xs font-semibold focus:border-blue-900 focus:outline-none ${
                          isCustomManualPick
                            ? 'border-emerald-500 bg-emerald-50/60 text-emerald-950'
                            : 'border-slate-200 bg-slate-50 text-slate-700'
                        }`}
                      >
                        <option value="">— اختر من قائمة الخدام الحاليين —</option>
                        {allServants.map((name) => (
                          <option key={name} value={name}>
                            {name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                );
              })}
            </div>

            <label className="flex items-center gap-2 text-[11px] font-bold text-slate-800 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={rememberMappings}
                onChange={(e) => setRememberMappings(e.target.checked)}
                className="w-4 h-4 rounded accent-blue-900 shrink-0"
              />
              <span>حفظ هذا الربط تلقائياً للمرات القادمة (لا يسألني عن نفس الاسم مرة أخرى)</span>
            </label>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={importing}
                onClick={() => setPendingReview(null)}
                className="min-h-[38px] px-3.5 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={importing}
                onClick={() => void handleConfirmServantReview()}
                className="min-h-[38px] px-4 rounded-xl bg-blue-900 text-white text-xs font-bold hover:bg-blue-800 disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{importing ? 'جاري الحفظ...' : 'تأكيد المطابقة وإتمام الاستيراد'}</span>
              </button>
            </div>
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
                  <p className="text-[10px] font-semibold text-emerald-800">
                    {summary.updated > 0 ? 'جدد + أُدرجوا للأسبوع' : 'تمت إضافتهم'}
                  </p>
                  <p className="font-code text-base font-extrabold text-emerald-700 tabular-nums">
                    {summary.added + summary.updated}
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

              {appliedMappingsNote.length > 0 && (
                <div className="rounded-lg bg-white/85 border border-emerald-200/80 px-2.5 py-2 text-[11px] text-emerald-950 space-y-1">
                  <p className="font-bold">تم ربط أسماء الخدام تلقائياً عند الاستيراد:</p>
                  <div className="flex flex-wrap gap-1.5">
                    {appliedMappingsNote.map((m) => (
                      <span
                        key={`${m.from}-${m.to}`}
                        className="inline-flex items-center gap-1 rounded-md bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 font-semibold"
                      >
                        <span>{m.from}</span>
                        <ArrowLeft className="w-3 h-3 text-emerald-700 shrink-0" />
                        <strong className="text-emerald-900">{m.to}</strong>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {onToggleServantWeeklyOnly && (
                <div className="pt-2 border-t border-slate-200/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-slate-700">
                    ما يظهر للخدام الآن بعد الاستيراد:
                  </span>
                  <div className="inline-flex rounded-xl border border-slate-200 bg-white p-0.5 self-start sm:self-auto">
                    <button
                      type="button"
                      disabled={togglingVisibility}
                      onClick={() => void handleSwitchServantVisibility(true)}
                      className={`min-h-[30px] px-2.5 rounded-lg text-[11px] font-bold transition-colors whitespace-nowrap cursor-pointer ${
                        settings.servant_weekly_only
                          ? 'bg-amber-600 text-white'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      الجديد فقط ({activeWeeklyBatchRecords.length})
                    </button>
                    <button
                      type="button"
                      disabled={togglingVisibility}
                      onClick={() => void handleSwitchServantVisibility(false)}
                      className={`min-h-[30px] px-2.5 rounded-lg text-[11px] font-bold transition-colors whitespace-nowrap cursor-pointer ${
                        !settings.servant_weekly_only
                          ? 'bg-blue-900 text-white'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      الكل ({activeRecordsCount})
                    </button>
                  </div>
                </div>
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

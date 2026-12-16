import * as XLSX from 'xlsx';
import {
  EXCEL_COLUMNS,
  type AppSettings,
  type DuplicateImportItem,
  type FollowUpType,
  type ImportSummary,
  type YouthRecord,
} from '../types/visitation';
import { getNextWeekLabel, normalizeWeekLabel } from './weekBatches';
import {
  getLastContactTimestamp,
  isAbsentTwoToThreeWeeks,
  isArchivedRecord,
  isContactedWithinDays,
  isMissingInfo,
  normalizeDigits,
  normalizeUAEPhone,
} from './helpers';

function normalizeHeader(h: string): string {
  return String(h || '')
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي');
}

const HEADER_TO_KEY = new Map<string, keyof YouthRecord>(
  EXCEL_COLUMNS.map((c) => [normalizeHeader(c.header), c.key])
);

// Additional fuzzy header aliases commonly seen in Arabic church spreadsheets
HEADER_TO_KEY.set(normalizeHeader('الاسبوع'), 'week_label');
HEADER_TO_KEY.set(normalizeHeader('اسم الخادم'), 'servant_name');
HEADER_TO_KEY.set(normalizeHeader('الكود'), 'youth_code');
HEADER_TO_KEY.set(normalizeHeader('الاسم'), 'youth_name');
HEADER_TO_KEY.set(normalizeHeader('رقم التليفون'), 'phone');
HEADER_TO_KEY.set(normalizeHeader('الهاتف'), 'phone');
HEADER_TO_KEY.set(normalizeHeader('الموبايل'), 'phone');
HEADER_TO_KEY.set(normalizeHeader('الامارة والمنطقة'), 'emirate_area');
HEADER_TO_KEY.set(normalizeHeader('اقامة أو زيارة'), 'residency_status');
HEADER_TO_KEY.set(normalizeHeader('إقامة أو زيارة'), 'residency_status');
HEADER_TO_KEY.set(normalizeHeader('العمل'), 'job');
HEADER_TO_KEY.set(normalizeHeader('الشغل'), 'job');
HEADER_TO_KEY.set(normalizeHeader('بيشتغل ايه'), 'job');
HEADER_TO_KEY.set(normalizeHeader('عيد الميلاد'), 'birth_date');
HEADER_TO_KEY.set(normalizeHeader('الميلاد'), 'birth_date');
HEADER_TO_KEY.set(normalizeHeader('بقاله قد ايه في البلد'), 'time_in_country');
HEADER_TO_KEY.set(normalizeHeader('المدة في البلد'), 'time_in_country');
HEADER_TO_KEY.set(normalizeHeader('المدة في الامارات'), 'time_in_country');
HEADER_TO_KEY.set(normalizeHeader('اب الاعتراف'), 'confession_father');

function parseNum(val: unknown): number {
  if (val === null || val === undefined || val === '') return 0;
  const cleaned = normalizeDigits(String(val)).replace(/[^\d.-]/g, '');
  const n = Number(cleaned);
  return Number.isFinite(n) ? Math.max(0, Math.round(n)) : 0;
}

function parseStr(val: unknown): string {
  if (val === null || val === undefined) return '';
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    const y = val.getFullYear();
    const m = String(val.getMonth() + 1).padStart(2, '0');
    const d = String(val.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  return String(val).trim();
}

export interface ParsedExcelRow {
  week_label: string;
  servant_name: string;
  youth_code: string;
  youth_name: string;
  phone: string;
  last_attendance: string;
  reference_date: string;
  total_weeks_2026: number;
  attended_count: number;
  consecutive_absent: number;
  total_absent_2026: number;
  in_or_out_uae: string;
  emirate_area: string;
  absence_reason: string;
  another_church: string;
  residency_status: string;
  visit_required: string;
  notes: string;
  job: string;
  birth_date: string;
  time_in_country: string;
  confession_father: string;
}

export async function parseVisitationExcel(file: File): Promise<{
  rows: ParsedExcelRow[];
  skipped: number;
}> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array', cellDates: true });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    throw new Error('ملف الإكسل فارغ ولا يحتوي على أوراق عمل.');
  }

  const sheet = workbook.Sheets[firstSheetName];
  const rawMatrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    defval: '',
    blankrows: false,
  });

  if (rawMatrix.length < 2) {
    throw new Error('لم يتم العثور على صفوف بيانات داخل الملف.');
  }

  // Locate header row (usually row 0, or scan first 5 rows for كود الشاب / اسم الشاب)
  let headerRowIndex = 0;
  for (let i = 0; i < Math.min(5, rawMatrix.length); i++) {
    const row = rawMatrix[i];
    const hasKeyHeader = row.some((cell) => {
      const norm = normalizeHeader(String(cell || ''));
      return norm === normalizeHeader('كود الشاب') || norm === normalizeHeader('اسم الشاب');
    });
    if (hasKeyHeader) {
      headerRowIndex = i;
      break;
    }
  }

  const headerRow = rawMatrix[headerRowIndex].map((cell) => String(cell || ''));
  const colIndexToKey = new Map<number, keyof YouthRecord>();
  headerRow.forEach((header, index) => {
    const key = HEADER_TO_KEY.get(normalizeHeader(header));
    if (key) {
      colIndexToKey.set(index, key);
    }
  });

  // Fallback to exact 18 positional columns if headers didn't match at all
  if (colIndexToKey.size === 0 && headerRow.length >= 4) {
    EXCEL_COLUMNS.forEach((col, idx) => {
      if (idx < headerRow.length) colIndexToKey.set(idx, col.key);
    });
  }

  const rows: ParsedExcelRow[] = [];
  let skipped = 0;

  for (let r = headerRowIndex + 1; r < rawMatrix.length; r++) {
    const rawRow = rawMatrix[r];
    if (!rawRow || rawRow.every((cell) => parseStr(cell) === '')) {
      continue;
    }

    const record: Record<string, unknown> = {};
    colIndexToKey.forEach((key, colIdx) => {
      record[key] = rawRow[colIdx];
    });

    const youthCode = normalizeDigits(parseStr(record.youth_code)).trim();
    const youthName = parseStr(record.youth_name);
    if (!youthCode) {
      skipped += 1;
      continue;
    }

    rows.push({
      week_label: parseStr(record.week_label),
      servant_name: parseStr(record.servant_name) || 'غير معين',
      youth_code: youthCode,
      youth_name: youthName || `شاب #${youthCode}`,
      phone: normalizeUAEPhone(parseStr(record.phone)),
      last_attendance: parseStr(record.last_attendance),
      reference_date: parseStr(record.reference_date),
      total_weeks_2026: parseNum(record.total_weeks_2026),
      attended_count: parseNum(record.attended_count),
      consecutive_absent: parseNum(record.consecutive_absent),
      total_absent_2026: parseNum(record.total_absent_2026),
      in_or_out_uae: parseStr(record.in_or_out_uae),
      emirate_area: parseStr(record.emirate_area),
      absence_reason: parseStr(record.absence_reason),
      another_church: parseStr(record.another_church),
      residency_status: parseStr(record.residency_status),
      visit_required: parseStr(record.visit_required),
      notes: parseStr(record.notes),
      job: parseStr(record.job),
      birth_date: parseStr(record.birth_date),
      time_in_country: parseStr(record.time_in_country),
      confession_father: parseStr(record.confession_father),
    });
  }

  return { rows, skipped };
}

function normalizeArabicNameKey(name: string): string {
  return String(name || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي');
}

function normalizePhoneKey(phone: string): string {
  const digits = normalizeDigits(normalizeUAEPhone(phone)).replace(/\D/g, '');
  return digits.length >= 7 ? digits : '';
}

/**
 * Smart Weekly & Add-Only Import with Duplicate Protection:
 * - NEVER deletes existing records in the database or erases pastoral notes/call history.
 * - Detects duplicates by youth_code, normalized phone, or normalized youth_name
 *   (both against existing DB records and within the uploaded Excel file).
 * - By default (includeExistingInBatch = false): duplicates are skipped and reported in summary.duplicates.
 * - When includeExistingInBatch = true: matched existing youth are safely included in the new weekly
 *   batch (is_latest_batch = true) with ONLY their absence/attendance counts refreshed, preserving 100%
 *   of their notes, call history, phone, emirate, job, and personal fields.
 * - Genuinely new youth are appended with added_at = today (YYYY-MM-DD).
 */
export function mergeRollingImport(
  existingRecords: YouthRecord[],
  importedRows: ParsedExcelRow[],
  options: {
    markAsLatest: boolean;
    fileName: string;
    skipped: number;
    weekLabelOverride?: string;
    includeExistingInBatch?: boolean;
  }
): {
  mergedAll: YouthRecord[];
  upsertedRows: YouthRecord[];
  resolvedWeekLabel: string;
  summary: ImportSummary;
} {
  const now = new Date().toISOString();
  const todayIso = now.slice(0, 10);
  const customWeekLabel = (options.weekLabelOverride || '').trim();
  const includeExisting = Boolean(options.includeExistingInBatch);

  const existingByCode = new Map<string, YouthRecord>();
  const existingByPhone = new Map<string, YouthRecord>();
  const existingByName = new Map<string, YouthRecord>();

  existingRecords.forEach((rec) => {
    const codeKey = normalizeDigits(rec.youth_code).trim();
    if (codeKey) existingByCode.set(codeKey, rec);
    const phoneKey = normalizePhoneKey(rec.phone);
    if (phoneKey) existingByPhone.set(phoneKey, rec);
    const nameKey = normalizeArabicNameKey(rec.youth_name);
    if (nameKey) existingByName.set(nameKey, rec);
  });

  const seenFileCodes = new Set<string>();
  const seenFilePhones = new Set<string>();
  const seenFileNames = new Set<string>();

  const addedRows: YouthRecord[] = [];
  const updatedMap = new Map<string, YouthRecord>();
  const duplicates: DuplicateImportItem[] = [];

  const nextSequentialWeekLabel = getNextWeekLabel(existingRecords);
  const firstImportedWeek = normalizeWeekLabel(
    importedRows.find((r) => r.week_label.trim())?.week_label.trim() || ''
  );
  const normalizedCustomWeek = customWeekLabel ? normalizeWeekLabel(customWeekLabel) : '';
  const resolvedWeekLabel = normalizedCustomWeek || firstImportedWeek || nextSequentialWeekLabel;

  for (const row of importedRows) {
    const codeKey = normalizeDigits(row.youth_code).trim();
    const phoneKey = normalizePhoneKey(row.phone);
    const nameKey = normalizeArabicNameKey(row.youth_name);

    if (
      (codeKey && seenFileCodes.has(codeKey)) ||
      (phoneKey && seenFilePhones.has(phoneKey)) ||
      (nameKey && seenFileNames.has(nameKey))
    ) {
      duplicates.push({
        youth_code: row.youth_code,
        youth_name: row.youth_name,
        reason: 'مكرر داخل نفس ملف الإكسل',
      });
      continue;
    }

    const matchedExisting =
      (codeKey && existingByCode.get(codeKey)) ||
      (phoneKey && existingByPhone.get(phoneKey)) ||
      (nameKey && existingByName.get(nameKey)) ||
      null;

    if (matchedExisting) {
      if (includeExisting && !isArchivedRecord(matchedExisting)) {
        const refreshed: YouthRecord = {
          ...matchedExisting,
          week_label:
            normalizedCustomWeek ||
            normalizeWeekLabel(row.week_label) ||
            resolvedWeekLabel ||
            matchedExisting.week_label,
          servant_name:
            row.servant_name && row.servant_name !== 'غير معين'
              ? row.servant_name
              : matchedExisting.servant_name,
          last_attendance: row.last_attendance || matchedExisting.last_attendance,
          reference_date: row.reference_date || todayIso,
          total_weeks_2026: row.total_weeks_2026 || matchedExisting.total_weeks_2026,
          attended_count: row.attended_count || matchedExisting.attended_count,
          consecutive_absent: row.consecutive_absent,
          total_absent_2026: row.total_absent_2026 || matchedExisting.total_absent_2026,
          is_latest_batch: true,
          updated_at: now,
        };
        updatedMap.set(matchedExisting.youth_code, refreshed);
        if (codeKey) seenFileCodes.add(codeKey);
        if (phoneKey) seenFilePhones.add(phoneKey);
        if (nameKey) seenFileNames.add(nameKey);
        continue;
      }

      const reason =
        codeKey && existingByCode.has(codeKey)
          ? 'كود الشاب مسجل مسبقاً'
          : phoneKey && existingByPhone.has(phoneKey)
          ? 'رقم التليفون مسجل مسبقاً'
          : 'الاسم مسجل مسبقاً';

      duplicates.push({
        youth_code: row.youth_code,
        youth_name: row.youth_name,
        reason,
      });
      continue;
    }

    if (codeKey) seenFileCodes.add(codeKey);
    if (phoneKey) seenFilePhones.add(phoneKey);
    if (nameKey) seenFileNames.add(nameKey);

    const created: YouthRecord = {
      ...row,
      week_label: normalizedCustomWeek || normalizeWeekLabel(row.week_label) || resolvedWeekLabel,
      reference_date: row.reference_date || todayIso,
      added_at: todayIso,
      archive_status: 'active',
      is_latest_batch: true,
      call_history: [],
      updated_at: now,
    };
    addedRows.push(created);
  }

  const updatedExistingRows = Array.from(updatedMap.values());
  const upsertedRows = [...addedRows, ...updatedExistingRows];
  const hasBatchChanges = upsertedRows.length > 0;

  const preservedExisting = existingRecords.map((rec) => {
    const refreshed = updatedMap.get(rec.youth_code);
    if (refreshed) return refreshed;
    if (hasBatchChanges && options.markAsLatest) {
      return { ...rec, is_latest_batch: false };
    }
    return { ...rec };
  });

  const mergedAll = [...addedRows, ...preservedExisting];

  return {
    mergedAll,
    upsertedRows,
    resolvedWeekLabel,
    summary: {
      added: addedRows.length,
      updated: updatedExistingRows.length,
      skipped: options.skipped,
      duplicates,
      total: importedRows.length,
      markedAsLatest: options.markAsLatest,
      fileName: options.fileName,
      addedDate: todayIso,
    },
  };
}

/**
 * Exports YouthRecord[] to .xlsx with exact 18 Arabic column headers in original order
 */
export function exportVisitationExcel(records: YouthRecord[], filenamePrefix = 'راعينا_الافتقاد'): void {
  const sheetData = records.map((rec) => {
    const obj: Record<string, string | number> = {};
    EXCEL_COLUMNS.forEach((col) => {
      const value = rec[col.key];
      obj[col.header] = typeof value === 'number' ? value : String(value ?? '');
    });
    return obj;
  });

  const worksheet = XLSX.utils.json_to_sheet(sheetData, {
    header: EXCEL_COLUMNS.map((c) => c.header),
  });

  // Set column widths for crisp Arabic readability
  worksheet['!cols'] = [
    { wch: 16 }, // الأسبوع الأول
    { wch: 18 }, // الخادم
    { wch: 12 }, // كود الشاب
    { wch: 24 }, // اسم الشاب
    { wch: 17 }, // التليفون
    { wch: 16 }, // آخر حضور سابق
    { wch: 16 }, // تاريخ مرجع الحصر
    { wch: 24 }, // عدد الأسابيع خلال السنة 2026
    { wch: 22 }, // عدد اللقاءات التي حضرها
    { wch: 22 }, // أسابيع الانقطاع المتتالي
    { wch: 28 }, // أسابيع الغياب من أول شهر يناير 2026
    { wch: 22 }, // داخل أو خارج الإمارات
    { wch: 24 }, // الإمارة والمنطقة الحالية
    { wch: 22 }, // سبب الغياب
    { wch: 20 }, // كنيسة أخرى
    { wch: 16 }, // اقامة او زيارة
    { wch: 20 }, // زيارة مطلوبة للشاب
    { wch: 32 }, // ملاحظات
    { wch: 20 }, // الوظيفة
    { wch: 15 }, // تاريخ الميلاد
    { wch: 20 }, // مدة التواجد في البلد
    { wch: 20 }, // أب الاعتراف
  ];

  const workbook = XLSX.utils.book_new();
  workbook.Workbook = {
    Views: [{ RTL: true }],
  };
  XLSX.utils.book_append_sheet(workbook, worksheet, 'الافتقاد');

  const dateTag = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(workbook, `${filenamePrefix}_${dateTag}.xlsx`);
}

function mapArchiveStatusLabel(status?: YouthRecord['archive_status']): string {
  if (status === 'archived') return 'مؤرشف';
  if (status === 'pending_archive') return 'طلب أرشفة';
  return 'نشط';
}

function mapPriorityLabel(priority?: YouthRecord['priority']): string {
  if (priority === 'urgent') return 'عاجل';
  if (priority === 'attention') return 'يحتاج متابعة';
  return 'عادي';
}

function mapFollowUpTypeLabel(type?: FollowUpType): string {
  switch (type) {
    case 'call':
      return 'مكالمة';
    case 'whatsapp':
      return 'واتساب';
    case 'visit':
      return 'زيارة منزلية';
    case 'attendance':
      return 'حضور';
    case 'update':
      return 'تحديث بيانات';
    case 'note':
    default:
      return 'ملاحظة';
  }
}

/**
 * Exports ALL data in the program into a single RTL Excel workbook (.xlsx):
 * - Sheet 1: بيانات المخدومين (ALL youth records with EVERY single field)
 * - Sheet 2: بيانات الخدام (ALL servants with phone, PIN, and workload/engagement stats)
 * - Sheet 3: سجل التواصل والمتابعة (Full call/WhatsApp/visit/notes history across all youth)
 */
export function exportFullProgramExcel(
  records: YouthRecord[],
  settings: AppSettings,
  allServants: string[],
  filenamePrefix = 'راعينا_كامل_بيانات_البرنامج'
): void {
  const workbook = XLSX.utils.book_new();
  workbook.Workbook = {
    Views: [{ RTL: true }],
  };

  // --- Sheet 1: ALL Youth Records & ALL Fields ---
  const youthExtraHeaders = [
    'تاريخ الإضافة',
    'حالة الملف',
    'الأولوية',
    'موعد المتابعة القادم',
    'طلبة الصلاة',
    'تاريخ الزيارة',
    'مرافق الزيارة',
    'رابط موقع الزيارة',
    'سبب الأرشفة',
    'مقدم طلب الأرشفة',
    'تاريخ طلب الأرشفة',
    'تاريخ الأرشفة',
    'أحدث دفعة استيراد',
    'عدد مرات التواصل',
    'تاريخ آخر تواصل',
    'آخر تحديث',
  ];
  const youthHeaders = [...EXCEL_COLUMNS.map((c) => c.header), ...youthExtraHeaders];

  const youthRows = records.map((rec) => {
    const row: Record<string, string | number> = {};
    EXCEL_COLUMNS.forEach((col) => {
      const value = rec[col.key];
      row[col.header] = typeof value === 'number' ? value : String(value ?? '');
    });

    const lastContactTs = getLastContactTimestamp(rec);
    const lastContactIso = lastContactTs ? new Date(lastContactTs).toISOString().slice(0, 10) : '';

    row['تاريخ الإضافة'] =
      rec.added_at || rec.reference_date || (rec.updated_at ? rec.updated_at.slice(0, 10) : '');
    row['حالة الملف'] = mapArchiveStatusLabel(rec.archive_status);
    row['الأولوية'] = mapPriorityLabel(rec.priority);
    row['موعد المتابعة القادم'] = rec.next_followup_date || '';
    row['طلبة الصلاة'] = rec.prayer_request || '';
    row['تاريخ الزيارة'] = rec.visit_date || '';
    row['مرافق الزيارة'] = rec.visit_companion || '';
    row['رابط موقع الزيارة'] = rec.visit_map_url || '';
    row['سبب الأرشفة'] = rec.archive_reason || '';
    row['مقدم طلب الأرشفة'] = rec.archive_requested_by || '';
    row['تاريخ طلب الأرشفة'] = rec.archive_requested_at || '';
    row['تاريخ الأرشفة'] = rec.archived_at || '';
    row['أحدث دفعة استيراد'] = rec.is_latest_batch ? 'نعم' : 'لا';
    row['عدد مرات التواصل'] = (rec.call_history || []).length;
    row['تاريخ آخر تواصل'] = lastContactIso;
    row['آخر تحديث'] = rec.updated_at ? rec.updated_at.slice(0, 19).replace('T', ' ') : '';
    return row;
  });

  const youthSheet = XLSX.utils.json_to_sheet(youthRows, { header: youthHeaders });
  youthSheet['!cols'] = [
    { wch: 16 }, // الأسبوع الأول
    { wch: 18 }, // الخادم
    { wch: 12 }, // كود الشاب
    { wch: 24 }, // اسم الشاب
    { wch: 17 }, // التليفون
    { wch: 16 }, // آخر حضور سابق
    { wch: 16 }, // تاريخ مرجع الحصر
    { wch: 24 }, // عدد الأسابيع خلال السنة 2026
    { wch: 22 }, // عدد اللقاءات التي حضرها
    { wch: 22 }, // أسابيع الانقطاع المتتالي
    { wch: 28 }, // أسابيع الغياب من أول شهر يناير 2026
    { wch: 22 }, // داخل أو خارج الإمارات
    { wch: 24 }, // الإمارة والمنطقة الحالية
    { wch: 22 }, // سبب الغياب
    { wch: 20 }, // كنيسة أخرى
    { wch: 16 }, // اقامة او زيارة
    { wch: 20 }, // زيارة مطلوبة للشاب
    { wch: 32 }, // ملاحظات
    { wch: 20 }, // الوظيفة
    { wch: 15 }, // تاريخ الميلاد
    { wch: 20 }, // مدة التواجد في البلد
    { wch: 20 }, // أب الاعتراف
    { wch: 15 }, // تاريخ الإضافة
    { wch: 14 }, // حالة الملف
    { wch: 14 }, // الأولوية
    { wch: 18 }, // موعد المتابعة القادم
    { wch: 30 }, // طلبة الصلاة
    { wch: 16 }, // تاريخ الزيارة
    { wch: 20 }, // مرافق الزيارة
    { wch: 28 }, // رابط موقع الزيارة
    { wch: 24 }, // سبب الأرشفة
    { wch: 18 }, // مقدم طلب الأرشفة
    { wch: 16 }, // تاريخ طلب الأرشفة
    { wch: 16 }, // تاريخ الأرشفة
    { wch: 16 }, // أحدث دفعة استيراد
    { wch: 16 }, // عدد مرات التواصل
    { wch: 16 }, // تاريخ آخر تواصل
    { wch: 20 }, // آخر تحديث
  ];
  XLSX.utils.book_append_sheet(workbook, youthSheet, 'بيانات المخدومين');

  // --- Sheet 2: ALL Servants ---
  const servantSet = new Set<string>(allServants);
  Object.keys(settings.servant_pins || {}).forEach((n) => n.trim() && servantSet.add(n.trim()));
  Object.keys(settings.servant_phones || {}).forEach((n) => n.trim() && servantSet.add(n.trim()));
  records.forEach((r) => r.servant_name?.trim() && servantSet.add(r.servant_name.trim()));
  const sortedServants = Array.from(servantSet).sort((a, b) => a.localeCompare(b, 'ar'));

  const servantHeaders = [
    'اسم الخادم',
    'رقم التليفون',
    'الرقم السري (PIN)',
    'إجمالي المخدومين',
    'المخدومين النشطين',
    'المؤرشفين',
    'بيانات ناقصة',
    'غياب 2-3 أسابيع',
    'مطلوب زيارة',
    'تم التواصل آخر 7 أيام',
    'نسبة التواصل الأسبوعية (%)',
  ];

  const servantRows = sortedServants.map((name) => {
    const owned = records.filter((r) => r.servant_name?.trim() === name);
    const activeOwned = owned.filter((r) => !isArchivedRecord(r));
    const archivedOwned = owned.length - activeOwned.length;
    const missingCount = activeOwned.filter(isMissingInfo).length;
    const absent2to3Count = activeOwned.filter(isAbsentTwoToThreeWeeks).length;
    const visitCount = activeOwned.filter((r) => r.visit_required === 'نعم').length;
    const contacted7d = activeOwned.filter((r) => isContactedWithinDays(r, 7)).length;
    const weeklyPct = activeOwned.length > 0 ? Math.round((contacted7d / activeOwned.length) * 100) : 0;

    return {
      'اسم الخادم': name,
      'رقم التليفون': settings.servant_phones?.[name] || '',
      'الرقم السري (PIN)': settings.servant_pins?.[name] || '0000',
      'إجمالي المخدومين': owned.length,
      'المخدومين النشطين': activeOwned.length,
      'المؤرشفين': archivedOwned,
      'بيانات ناقصة': missingCount,
      'غياب 2-3 أسابيع': absent2to3Count,
      'مطلوب زيارة': visitCount,
      'تم التواصل آخر 7 أيام': contacted7d,
      'نسبة التواصل الأسبوعية (%)': weeklyPct,
    };
  });

  const servantSheet = XLSX.utils.json_to_sheet(servantRows, { header: servantHeaders });
  servantSheet['!cols'] = [
    { wch: 22 },
    { wch: 18 },
    { wch: 16 },
    { wch: 16 },
    { wch: 18 },
    { wch: 14 },
    { wch: 14 },
    { wch: 16 },
    { wch: 14 },
    { wch: 20 },
    { wch: 22 },
  ];
  XLSX.utils.book_append_sheet(workbook, servantSheet, 'بيانات الخدام');

  // --- Sheet 3: Full Follow-Up & Contact History ---
  const logHeaders = [
    'كود الشاب',
    'اسم الشاب',
    'الخادم المسؤول',
    'تاريخ الحدث',
    'نوع التواصل',
    'بواسطة',
    'التفاصيل / الملاحظة',
    'وقت التسجيل',
  ];

  const logRows: Array<Record<string, string>> = [];
  records.forEach((rec) => {
    (rec.call_history || []).forEach((entry) => {
      logRows.push({
        'كود الشاب': rec.youth_code,
        'اسم الشاب': rec.youth_name,
        'الخادم المسؤول': rec.servant_name,
        'تاريخ الحدث': entry.eventDate || (entry.date ? entry.date.slice(0, 10) : ''),
        'نوع التواصل': mapFollowUpTypeLabel(entry.type),
        'بواسطة': entry.servant || '',
        'التفاصيل / الملاحظة': entry.note || '',
        'وقت التسجيل': entry.date ? entry.date.slice(0, 19).replace('T', ' ') : '',
      });
    });
  });

  logRows.sort((a, b) => (b['وقت التسجيل'] || '').localeCompare(a['وقت التسجيل'] || ''));

  const logSheet = XLSX.utils.json_to_sheet(logRows, { header: logHeaders });
  logSheet['!cols'] = [
    { wch: 12 },
    { wch: 24 },
    { wch: 18 },
    { wch: 15 },
    { wch: 16 },
    { wch: 18 },
    { wch: 42 },
    { wch: 20 },
  ];
  XLSX.utils.book_append_sheet(workbook, logSheet, 'سجل التواصل والمتابعة');

  const dateTag = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(workbook, `${filenamePrefix}_${dateTag}.xlsx`);
}

/**
 * Downloads an empty/sample Excel template with the exact 18 headers
 */
export function downloadExcelTemplate(): void {
  const sampleRow: Record<string, string | number> = {
    'الأسبوع الأول': 'الأسبوع 14 - أبريل',
    'الخادم': 'مينا سامي',
    'كود الشاب': '1099',
    'اسم الشاب': 'أبانوب مجدي جرجس',
    'التليفون': '501234567',
    'آخر حضور سابق': '2026-03-14',
    'تاريخ مرجع الحصر': '2026-04-04',
    'عدد الأسابيع خلال السنة 2026': 14,
    'عدد اللقاءات التي حضرها': 11,
    'أسابيع الانقطاع المتتالي': 3,
    'أسابيع الغياب من أول شهر يناير 2026': 3,
    'داخل أو خارج الإمارات': 'داخل الإمارات',
    'الإمارة والمنطقة الحالية': 'دبي - النهدة',
    'سبب الغياب': 'عمل / شفتات',
    'كنيسة أخرى': 'لا',
    'اقامة او زيارة': 'إقامة',
    'زيارة مطلوبة للشاب': 'نعم',
    'ملاحظات': 'يفضل الاتصال بعد الساعة 7 مساءً',
    'الوظيفة': 'مهندس مدني',
    'تاريخ الميلاد': '1998-05-14',
    'مدة التواجد في البلد': '1 - 3 سنوات',
    'أب الاعتراف': 'أبونا بيشوي',
  };

  const worksheet = XLSX.utils.json_to_sheet([sampleRow], {
    header: EXCEL_COLUMNS.map((c) => c.header),
  });
  const workbook = XLSX.utils.book_new();
  workbook.Workbook = { Views: [{ RTL: true }] };
  XLSX.utils.book_append_sheet(workbook, worksheet, 'نموذج راعينا');
  XLSX.writeFile(workbook, 'نموذج_استيراد_راعينا.xlsx');
}

/**
 * Exports all archived youth records with their archive date and reason to a dedicated RTL Excel workbook.
 */
export function exportArchivedYouthExcel(
  archivedRecords: YouthRecord[],
  filenamePrefix = 'راعينا_الأرشيف'
): void {
  const headers = [
    'كود الشاب',
    'اسم الشاب',
    'الخادم',
    'التليفون',
    'تاريخ الإضافة',
    'تاريخ النقل للأرشيف',
    'سبب النقل للأرشيف',
    'مقدم طلب النقل',
    'آخر حضور سابق',
    'ملاحظات',
  ];

  const rows = archivedRecords.map((rec) => ({
    'كود الشاب': rec.youth_code,
    'اسم الشاب': rec.youth_name,
    'الخادم': rec.servant_name,
    'التليفون': rec.phone || '',
    'تاريخ الإضافة':
      rec.added_at || rec.reference_date || (rec.updated_at ? rec.updated_at.slice(0, 10) : ''),
    'تاريخ النقل للأرشيف':
      rec.archived_at || rec.archive_requested_at || (rec.updated_at ? rec.updated_at.slice(0, 10) : ''),
    'سبب النقل للأرشيف': rec.archive_reason || 'غير محدد',
    'مقدم طلب النقل': rec.archive_requested_by || 'أمين الخدمة',
    'آخر حضور سابق': rec.last_attendance || '',
    'ملاحظات': rec.notes || '',
  }));

  const worksheet = XLSX.utils.json_to_sheet(rows, { header: headers });
  worksheet['!cols'] = [
    { wch: 12 },
    { wch: 24 },
    { wch: 18 },
    { wch: 18 },
    { wch: 16 },
    { wch: 18 },
    { wch: 28 },
    { wch: 18 },
    { wch: 16 },
    { wch: 32 },
  ];

  const workbook = XLSX.utils.book_new();
  workbook.Workbook = { Views: [{ RTL: true }] };
  XLSX.utils.book_append_sheet(workbook, worksheet, 'الأرشيف');

  const dateTag = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(workbook, `${filenamePrefix}_${dateTag}.xlsx`);
}

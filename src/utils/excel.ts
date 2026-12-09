import * as XLSX from 'xlsx';
import { EXCEL_COLUMNS, type ImportSummary, type YouthRecord } from '../types/visitation';
import { normalizeDigits, normalizeUAEPhone } from './helpers';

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

/**
 * Smart Rolling Merge Logic:
 * - Preserves existing qualitative fields unless imported Excel cell has a non-empty value.
 * - Updates quantitative/attendance fields from the latest sheet.
 * - Sets is_latest_batch = false on older records if markAsLatest is enabled.
 */
export function mergeRollingImport(
  existingRecords: YouthRecord[],
  importedRows: ParsedExcelRow[],
  options: { markAsLatest: boolean; fileName: string; skipped: number }
): {
  mergedAll: YouthRecord[];
  upsertedRows: YouthRecord[];
  summary: ImportSummary;
} {
  const now = new Date().toISOString();
  const existingMap = new Map<string, YouthRecord>();
  existingRecords.forEach((rec) => {
    existingMap.set(
      rec.youth_code,
      options.markAsLatest ? { ...rec, is_latest_batch: false } : { ...rec }
    );
  });

  // Deduplicate rows in the same Excel file by youth_code (last row wins)
  const dedupedImported = new Map<string, ParsedExcelRow>();
  importedRows.forEach((row) => dedupedImported.set(row.youth_code, row));

  let added = 0;
  let updated = 0;
  const upsertedRows: YouthRecord[] = [];

  dedupedImported.forEach((row, code) => {
    const existing = existingMap.get(code);
    if (existing) {
      updated += 1;
      const merged: YouthRecord = {
        ...existing,
        week_label: row.week_label || existing.week_label,
        servant_name: row.servant_name || existing.servant_name,
        youth_name: row.youth_name || existing.youth_name,
        phone: row.phone || existing.phone,
        last_attendance: row.last_attendance || existing.last_attendance,
        reference_date: row.reference_date || existing.reference_date,
        total_weeks_2026: row.total_weeks_2026,
        attended_count: row.attended_count,
        consecutive_absent: row.consecutive_absent,
        total_absent_2026: row.total_absent_2026,
        // Preserve qualitative fields unless Excel cell has non-empty value
        in_or_out_uae: row.in_or_out_uae || existing.in_or_out_uae,
        emirate_area: row.emirate_area || existing.emirate_area,
        absence_reason: row.absence_reason || existing.absence_reason,
        another_church: row.another_church || existing.another_church,
        residency_status: row.residency_status || existing.residency_status,
        visit_required: row.visit_required || existing.visit_required,
        notes: row.notes || existing.notes,
        job: row.job || existing.job || '',
        birth_date: row.birth_date || existing.birth_date || '',
        time_in_country: row.time_in_country || existing.time_in_country || '',
        confession_father: row.confession_father || existing.confession_father || '',
        call_history: existing.call_history || [],
        is_latest_batch: options.markAsLatest ? true : existing.is_latest_batch,
        updated_at: now,
      };
      existingMap.set(code, merged);
      upsertedRows.push(merged);
    } else {
      added += 1;
      const created: YouthRecord = {
        ...row,
        is_latest_batch: true,
        call_history: [],
        updated_at: now,
      };
      existingMap.set(code, created);
      upsertedRows.push(created);
    }
  });

  return {
    mergedAll: Array.from(existingMap.values()),
    upsertedRows,
    summary: {
      added,
      updated,
      skipped: options.skipped,
      total: added + updated,
      markedAsLatest: options.markAsLatest,
      fileName: options.fileName,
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

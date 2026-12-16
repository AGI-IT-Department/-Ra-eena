import type { YouthRecord } from '../types/visitation';
import { formatShortEnglishDate, isArchivedRecord } from './helpers';

export interface WeekFilterOption {
  key: string;
  label: string;
  count: number;
  kind: 'all' | 'latest_batch' | 'week_label' | 'added_date' | 'unlabeled' | 'older_batches';
  isCurrentBatch?: boolean;
}

const ARABIC_WEEK_NAMES: Record<number, string> = {
  1: 'الأسبوع الأول',
  2: 'الأسبوع الثاني',
  3: 'الأسبوع الثالث',
  4: 'الأسبوع الرابع',
  5: 'الأسبوع الخامس',
  6: 'الأسبوع السادس',
  7: 'الأسبوع السابع',
  8: 'الأسبوع الثامن',
  9: 'الأسبوع التاسع',
  10: 'الأسبوع العاشر',
  11: 'الأسبوع الحادي عشر',
  12: 'الأسبوع الثاني عشر',
};

const ARABIC_ORDINAL_RANK: Array<[RegExp, number]> = [
  [/الحادي\s*عشر|الحادى\s*عشر/, 11],
  [/الثاني\s*عشر|الثانى\s*عشر|التاني\s*عشر|التانى\s*عشر/, 12],
  [/الثالث\s*عشر|التالت\s*عشر/, 13],
  [/الرابع\s*عشر/, 14],
  [/الخامس\s*عشر/, 15],
  [/الأول|الاول|أول|اول/, 1],
  [/الثاني|الثانى|التاني|التانى|ثاني|ثانى|تاني|تانى/, 2],
  [/الثالث|التالت|ثالث|تالت/, 3],
  [/الرابع|رابع/, 4],
  [/الخامس|خامس/, 5],
  [/السادس|سادس/, 6],
  [/السابع|سابع/, 7],
  [/الثامن|التامن|ثامن|تامن/, 8],
  [/التاسع|تاسع/, 9],
  [/العاشر|عاشر/, 10],
];

function toAsciiDigits(text: string): string {
  return text
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
}

export function formatWeekNumberArabic(weekNum: number): string {
  const n = Math.max(1, Math.floor(weekNum));
  return ARABIC_WEEK_NAMES[n] || `الأسبوع ${n}`;
}

/**
 * Extracts a week sequence number (1, 2, 3, ...) from strings like:
 * "1", "2", "الأسبوع الأول", "الاسبوع التاني", "الأسبوع 14", "week 3".
 * Returns null for non-week custom labels like "إضافة يدوية" or ISO dates.
 */
export function parseWeekNumber(rawLabel: string): number | null {
  const clean = toAsciiDigits((rawLabel || '').trim());
  if (!clean) return null;

  // Ignore ISO date labels like "دفعة 2026-12-15"
  if (/\d{4}-\d{2}-\d{2}/.test(clean)) return null;

  // Bare integer like "1", "2", "14"
  if (/^\d{1,3}$/.test(clean)) {
    const parsed = Number(clean);
    return parsed >= 1 ? parsed : null;
  }

  // "الأسبوع 3" / "اسبوع 14" / "week 2" / "W2"
  const explicitNum = /(?:الأسبوع|الاسبوع|أسبوع|اسبوع|week|w)\s*[-:#]?\s*(\d{1,3})\b/i.exec(clean);
  if (explicitNum) {
    const parsed = Number(explicitNum[1]);
    return parsed >= 1 ? parsed : null;
  }

  // Arabic ordinal names (e.g. "الأسبوع الأول", "الاسبوع التاني", "الأول")
  const hasWeekHint = /الأسبوع|الاسبوع|أسبوع|اسبوع/.test(clean) || clean.split(/\s+/).length <= 2;
  if (hasWeekHint) {
    for (const [pattern, rank] of ARABIC_ORDINAL_RANK) {
      if (pattern.test(clean)) {
        return rank;
      }
    }
  }

  return null;
}

/**
 * Normalizes any numeric or variant week label into clean standard Arabic:
 * "1" -> "الأسبوع الأول", "2" / "الاسبوع التاني" -> "الأسبوع الثاني", etc.
 * Preserves non-numeric custom labels untouched.
 */
export function normalizeWeekLabel(rawLabel: string): string {
  const trimmed = (rawLabel || '').trim();
  if (!trimmed) return '';
  const num = parseWeekNumber(trimmed);
  if (num !== null) {
    return formatWeekNumberArabic(num);
  }
  return trimmed;
}

export function getWeekLabelSortRank(label: string): number {
  const num = parseWeekNumber(label);
  if (num !== null) return num;

  const ascii = toAsciiDigits(label);
  const isoMatch = /(\d{4})-(\d{2})-(\d{2})/.exec(ascii);
  if (isoMatch) {
    const ts = new Date(isoMatch[0]).getTime();
    if (!Number.isNaN(ts)) return 100000 + ts / 86400000;
  }
  return 9999;
}

/**
 * Determines the highest existing week number across records and returns the next sequential label.
 * Example: if records have "الأسبوع الأول" (or "1"), returns "الأسبوع الثاني".
 */
export function getNextWeekNumber(records: YouthRecord[]): number {
  let maxWeek = 0;
  for (const rec of records) {
    const num = parseWeekNumber(rec.week_label || '');
    if (num !== null && num > maxWeek) {
      maxWeek = num;
    }
  }
  return maxWeek + 1;
}

export function getNextWeekLabel(records: YouthRecord[]): string {
  return formatWeekNumberArabic(getNextWeekNumber(records));
}

/**
 * One-time safe normalization & backfill:
 * 1) Standardizes bare numbers or variant spellings (e.g., "1" -> "الأسبوع الأول").
 * 2) Assigns unlabeled `is_latest_batch` records (e.g., the 82 Week-2 records) to the next
 *    sequential Arabic week (e.g., "الأسبوع الثاني").
 * Returns both the normalized array and only the rows whose `week_label` changed so they can be persisted.
 */
export function computeWeekLabelBackfill(records: YouthRecord[]): {
  normalizedRecords: YouthRecord[];
  changedRows: Array<{ youth_code: string; week_label: string }>;
  latestWeekLabel: string;
} {
  let maxLabeledWeek = 0;
  let hasUnlabeledLatest = false;

  for (const rec of records) {
    const raw = (rec.week_label || '').trim();
    if (raw) {
      const num = parseWeekNumber(raw);
      if (num !== null && num > maxLabeledWeek) {
        maxLabeledWeek = num;
      }
    } else if (rec.is_latest_batch && !isArchivedRecord(rec)) {
      hasUnlabeledLatest = true;
    }
  }

  const nextWeekForUnlabeledLatest = hasUnlabeledLatest
    ? formatWeekNumberArabic(maxLabeledWeek + 1)
    : '';

  const changedRows: Array<{ youth_code: string; week_label: string }> = [];
  const normalizedRecords = records.map((rec) => {
    const raw = (rec.week_label || '').trim();
    let targetLabel = raw;

    if (raw) {
      targetLabel = normalizeWeekLabel(raw);
    } else if (rec.is_latest_batch && nextWeekForUnlabeledLatest) {
      targetLabel = nextWeekForUnlabeledLatest;
    }

    if (targetLabel !== (rec.week_label || '')) {
      changedRows.push({ youth_code: rec.youth_code, week_label: targetLabel });
      return { ...rec, week_label: targetLabel };
    }
    return rec;
  });

  // Determine the label of the latest batch for settings.active_week_label
  let latestWeekLabel = nextWeekForUnlabeledLatest;
  if (!latestWeekLabel) {
    const latestLabeled = normalizedRecords.find(
      (r) => !isArchivedRecord(r) && r.is_latest_batch && r.week_label.trim()
    );
    latestWeekLabel = latestLabeled?.week_label.trim() || '';
  }

  return { normalizedRecords, changedRows, latestWeekLabel };
}

/**
 * Builds clean, deduplicated weekly filter options across Analytics, Follow-up, and Servants tabs:
 * [الكل, الأسبوع الأول, الأسبوع الثاني (الأحدث), ...]
 */
export function buildWeekFilterOptions(
  records: YouthRecord[],
  activeWeekLabel = ''
): WeekFilterOption[] {
  const activeAll = records.filter((r) => !isArchivedRecord(r));
  const totalActive = activeAll.length;
  const latestRecords = activeAll.filter((r) => r.is_latest_batch);
  const latestCodesSignature = latestRecords
    .map((r) => r.youth_code)
    .sort()
    .join('|');

  const weekBuckets = new Map<string, YouthRecord[]>();
  const unlabeledRecords: YouthRecord[] = [];

  activeAll.forEach((r) => {
    const normalized = normalizeWeekLabel(r.week_label || '');
    if (!normalized) {
      unlabeledRecords.push(r);
      return;
    }
    const list = weekBuckets.get(normalized) || [];
    list.push(r);
    weekBuckets.set(normalized, list);
  });

  // If unlabeled records exist AND they are all in the latest batch, treat them seamlessly
  // as the next sequential week even before async DB persistence completes
  if (
    unlabeledRecords.length > 0 &&
    unlabeledRecords.every((r) => r.is_latest_batch) &&
    unlabeledRecords.length === latestRecords.length
  ) {
    let maxWeek = 0;
    for (const lbl of weekBuckets.keys()) {
      const n = parseWeekNumber(lbl);
      if (n !== null && n > maxWeek) maxWeek = n;
    }
    const inferredLabel = formatWeekNumberArabic(maxWeek + 1);
    weekBuckets.set(inferredLabel, [...unlabeledRecords]);
    unlabeledRecords.length = 0;
  }

  const sortedWeekLabels = Array.from(weekBuckets.entries()).sort(([a], [b]) => {
    const rankDiff = getWeekLabelSortRank(a) - getWeekLabelSortRank(b);
    if (rankDiff !== 0) return rankDiff;
    return a.localeCompare(b, 'ar');
  });

  const options: WeekFilterOption[] = [
    {
      key: 'all',
      label: 'الكل',
      count: totalActive,
      kind: 'all',
    },
  ];

  // Check if one of the named week buckets already matches the exact latest batch
  let matchedLatestWeekLabel = '';
  if (latestRecords.length > 0 && latestRecords.length <= totalActive) {
    for (const [lbl, list] of sortedWeekLabels) {
      const sig = list
        .map((r) => r.youth_code)
        .sort()
        .join('|');
      if (sig === latestCodesSignature) {
        matchedLatestWeekLabel = lbl;
        break;
      }
    }
  }

  const hasMultipleDistinctWeekLabels =
    sortedWeekLabels.length >= 2 ||
    (sortedWeekLabels.length === 1 && unlabeledRecords.length > 0);

  if (hasMultipleDistinctWeekLabels) {
    // Only add a separate "أحدث دفعة" button if latest batch spans across multiple weeks (rare)
    if (
      latestRecords.length > 0 &&
      latestRecords.length < totalActive &&
      !matchedLatestWeekLabel
    ) {
      const cleanActiveLbl = normalizeWeekLabel(activeWeekLabel);
      options.push({
        key: 'latest_batch',
        label:
          cleanActiveLbl && !weekBuckets.has(cleanActiveLbl)
            ? cleanActiveLbl
            : 'الأسبوع الأحدث',
        count: latestRecords.length,
        kind: 'latest_batch',
        isCurrentBatch: true,
      });
    }

    sortedWeekLabels.forEach(([lbl, list]) => {
      const allLatest = list.length > 0 && list.every((r) => r.is_latest_batch);
      options.push({
        key: `week:${lbl}`,
        label: lbl,
        count: list.length,
        kind: 'week_label',
        isCurrentBatch: lbl === matchedLatestWeekLabel || allLatest,
      });
    });

    if (unlabeledRecords.length > 0) {
      options.push({
        key: 'unlabeled',
        label: 'بدون أسبوع محدد',
        count: unlabeledRecords.length,
        kind: 'unlabeled',
        isCurrentBatch: false,
      });
    }
  } else {
    // Fallback when all records share one week_label (or none)
    const dateCounts = new Map<string, YouthRecord[]>();
    activeAll.forEach((r) => {
      const d = (r.added_at || '').trim();
      if (d) {
        const list = dateCounts.get(d) || [];
        list.push(r);
        dateCounts.set(d, list);
      }
    });

    if (dateCounts.size >= 2) {
      Array.from(dateCounts.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .forEach(([isoDate, list], idx) => {
          const allLatest = list.length > 0 && list.every((r) => r.is_latest_batch);
          options.push({
            key: `date:${isoDate}`,
            label: `${formatWeekNumberArabic(idx + 1)} (${formatShortEnglishDate(isoDate)})`,
            count: list.length,
            kind: 'added_date',
            isCurrentBatch: allLatest,
          });
        });
    } else if (latestRecords.length > 0 && latestRecords.length < totalActive) {
      options.push({
        key: 'older_batches',
        label: 'الأسبوع الأول',
        count: totalActive - latestRecords.length,
        kind: 'older_batches',
        isCurrentBatch: false,
      });
      options.push({
        key: 'latest_batch',
        label: normalizeWeekLabel(activeWeekLabel) || 'الأسبوع الثاني',
        count: latestRecords.length,
        kind: 'latest_batch',
        isCurrentBatch: true,
      });
    } else if (sortedWeekLabels.length === 1) {
      const [onlyLabel, list] = sortedWeekLabels[0];
      options.push({
        key: `week:${onlyLabel}`,
        label: onlyLabel,
        count: list.length,
        kind: 'week_label',
        isCurrentBatch: true,
      });
    }
  }

  return options;
}

export function filterRecordsByWeekKey(
  records: YouthRecord[],
  weekKey: string,
  allRecordsContext?: YouthRecord[]
): YouthRecord[] {
  if (!weekKey || weekKey === 'all') return records;
  if (weekKey === 'latest_batch') {
    return records.filter((r) => r.is_latest_batch);
  }
  if (weekKey === 'older_batches') {
    return records.filter((r) => !r.is_latest_batch);
  }
  if (weekKey === 'unlabeled') {
    return records.filter((r) => !normalizeWeekLabel(r.week_label || ''));
  }
  if (weekKey.startsWith('week:')) {
    const targetWeek = weekKey.slice('week:'.length);

    // Check if targetWeek corresponds to inferred unlabeled latest batch
    const refList = allRecordsContext || records;
    const activeRef = refList.filter((r) => !isArchivedRecord(r));
    const latestActive = activeRef.filter((r) => r.is_latest_batch);
    const unlabeledLatest = latestActive.filter((r) => !normalizeWeekLabel(r.week_label || ''));
    let inferredLatestLabel = '';
    if (unlabeledLatest.length > 0 && unlabeledLatest.length === latestActive.length) {
      let maxWeek = 0;
      for (const r of activeRef) {
        const n = parseWeekNumber(r.week_label || '');
        if (n !== null && n > maxWeek) maxWeek = n;
      }
      inferredLatestLabel = formatWeekNumberArabic(maxWeek + 1);
    }

    return records.filter((r) => {
      const norm = normalizeWeekLabel(r.week_label || '');
      if (norm) return norm === targetWeek;
      if (inferredLatestLabel && r.is_latest_batch) {
        return inferredLatestLabel === targetWeek;
      }
      return false;
    });
  }
  if (weekKey.startsWith('date:')) {
    const targetDate = weekKey.slice('date:'.length);
    return records.filter((r) => (r.added_at || '').trim() === targetDate);
  }
  return records;
}

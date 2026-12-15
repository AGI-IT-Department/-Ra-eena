import type { ParsedExcelRow } from './excel';

/**
 * Arabic-aware name normalization for resilient matching:
 * - Unifies أ/إ/آ -> ا, ة -> ه, ى -> ي
 * - Strips diacritics and tatweel
 * - Collapses extra whitespace
 */
export function normalizeArabicServantName(name: string): string {
  return String(name || '')
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .toLowerCase();
}

const TITLE_PREFIXES = new Set(['م.', 'م', 'د.', 'د', 'ا.', 'ا', 'ابونا', 'مهندس', 'دكتور', 'استاذ']);

export function getServantFirstNameKey(name: string): string {
  const rawTokens = normalizeArabicServantName(name).split(' ').filter(Boolean);
  if (rawTokens.length === 0) return '';
  let idx = 0;
  while (idx < rawTokens.length - 1 && TITLE_PREFIXES.has(rawTokens[idx])) {
    idx += 1;
  }
  const tokens = rawTokens.slice(idx);
  if (tokens.length === 0) return '';
  if ((tokens[0] === 'عبد' || tokens[0] === 'ابو') && tokens.length >= 2) {
    return `${tokens[0]} ${tokens[1]}`;
  }
  return tokens[0];
}

function levenshteinDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;

  const prev = new Array<number>(b.length + 1);
  const curr = new Array<number>(b.length + 1);
  for (let j = 0; j <= b.length; j += 1) prev[j] = j;

  for (let i = 1; i <= a.length; i += 1) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= b.length; j += 1) prev[j] = curr[j];
  }
  return prev[b.length];
}

export interface ServantMatchCandidate {
  servantName: string;
  score: number;
  reason: string;
}

export function findSimilarServantCandidates(
  excelName: string,
  existingServants: string[]
): ServantMatchCandidate[] {
  const normExcel = normalizeArabicServantName(excelName);
  if (!normExcel || normExcel === normalizeArabicServantName('غير معين')) return [];

  const excelTokens = normExcel.split(' ').filter(Boolean);
  const excelFirst = getServantFirstNameKey(excelName);

  const candidates: ServantMatchCandidate[] = [];

  for (const existing of existingServants) {
    const cleanExisting = existing.trim();
    if (!cleanExisting) continue;
    const normExisting = normalizeArabicServantName(cleanExisting);
    if (!normExisting || normExisting === normExcel) continue;

    const existingTokens = normExisting.split(' ').filter(Boolean);
    const existingFirst = getServantFirstNameKey(cleanExisting);

    // 1. One name is a single word matching the exact first name of the other (e.g. راني <-> راني ميلاد)
    if (
      excelFirst &&
      excelFirst === existingFirst &&
      (excelTokens.length === 1 || existingTokens.length === 1)
    ) {
      candidates.push({
        servantName: cleanExisting,
        score: 100,
        reason: 'نفس الاسم الأول (اسم مختصر في الملف)',
      });
      continue;
    }

    // 2. Both have the exact same normalized first name (e.g. روماني عادل <-> روماني جمال)
    if (excelFirst && excelFirst === existingFirst) {
      candidates.push({
        servantName: cleanExisting,
        score: 90,
        reason: 'نفس الاسم الأول',
      });
      continue;
    }

    // 3. Very close typo in first name (e.g. فكتور <-> فيكتور مجدي)
    if (excelFirst.length >= 3 && existingFirst.length >= 3) {
      const dist = levenshteinDistance(excelFirst, existingFirst);
      const maxAllowed = Math.max(excelFirst.length, existingFirst.length) >= 6 ? 2 : 1;
      if (dist <= maxAllowed) {
        candidates.push({
          servantName: cleanExisting,
          score: 82 - dist * 4,
          reason: 'تشابه كبير في الاسم الأول',
        });
        continue;
      }
    }

    // 4. Shared meaningful word between names (length >= 4)
    const sharedWord = excelTokens.find(
      (t) => t.length >= 4 && existingTokens.includes(t)
    );
    if (sharedWord) {
      candidates.push({
        servantName: cleanExisting,
        score: 72,
        reason: `تشابه في جزء من الاسم (${sharedWord})`,
      });
    }
  }

  return candidates
    .sort((a, b) => b.score - a.score || a.servantName.localeCompare(b.servantName, 'ar'))
    .slice(0, 5);
}

export interface ServantReviewItem {
  excelName: string;
  rowCount: number;
  candidates: ServantMatchCandidate[];
  defaultSelection: string; // '__new__' or canonical existing servant name
}

export interface AutoMappedServantItem {
  excelName: string;
  targetName: string;
  rowCount: number;
  source: 'alias' | 'normalized';
}

export interface ServantImportAnalysis {
  autoResolvedMap: Record<string, string>;
  autoMappedList: AutoMappedServantItem[];
  needsReview: ServantReviewItem[];
}

export function analyzeImportedServants(
  rows: ParsedExcelRow[],
  existingServants: string[],
  servantAliases: Record<string, string>
): ServantImportAnalysis {
  const autoResolvedMap: Record<string, string> = {};
  const autoMappedList: AutoMappedServantItem[] = [];
  const needsReview: ServantReviewItem[] = [];

  if (existingServants.length === 0) {
    return { autoResolvedMap, autoMappedList, needsReview };
  }

  // Canonical lookup for existing servants (Arabic-normalized -> exact existing name)
  const existingByNorm = new Map<string, string>();
  existingServants.forEach((name) => {
    const clean = name.trim();
    if (!clean) return;
    const norm = normalizeArabicServantName(clean);
    if (norm && !existingByNorm.has(norm)) {
      existingByNorm.set(norm, clean);
    }
  });

  // Alias lookup (Arabic-normalized old name -> canonical target name)
  const aliasByNorm = new Map<string, string>();
  Object.entries(servantAliases || {}).forEach(([oldName, targetName]) => {
    const normOld = normalizeArabicServantName(oldName);
    const cleanTarget = targetName.trim();
    if (!normOld || !cleanTarget) return;
    const canonicalTarget = existingByNorm.get(normalizeArabicServantName(cleanTarget)) || cleanTarget;
    aliasByNorm.set(normOld, canonicalTarget);
  });

  // Count unique Excel servant names
  const countsByExcelName = new Map<string, number>();
  rows.forEach((row) => {
    const clean = row.servant_name?.trim();
    if (!clean || clean === 'غير معين') return;
    countsByExcelName.set(clean, (countsByExcelName.get(clean) || 0) + 1);
  });

  countsByExcelName.forEach((rowCount, excelName) => {
    const normExcel = normalizeArabicServantName(excelName);

    // 1. Exact or Arabic-normalized match with an existing servant
    const exactMatch = existingByNorm.get(normExcel);
    if (exactMatch) {
      if (exactMatch !== excelName) {
        autoResolvedMap[excelName] = exactMatch;
        autoMappedList.push({
          excelName,
          targetName: exactMatch,
          rowCount,
          source: 'normalized',
        });
      }
      return;
    }

    // 2. Saved alias from previous rename or confirmed import mapping
    const aliasTarget = aliasByNorm.get(normExcel);
    if (aliasTarget) {
      autoResolvedMap[excelName] = aliasTarget;
      autoMappedList.push({
        excelName,
        targetName: aliasTarget,
        rowCount,
        source: 'alias',
      });
      return;
    }

    // 3. Unmatched servant name — check similarity against existing servants
    const candidates = findSimilarServantCandidates(excelName, existingServants);

    // Pre-select the single clear top match when there is 1 strong candidate (score >= 90)
    // or when the top candidate is clearly stronger than the second.
    let defaultSelection = '__new__';
    if (candidates.length === 1 && candidates[0].score >= 82) {
      defaultSelection = candidates[0].servantName;
    } else if (
      candidates.length > 1 &&
      candidates[0].score === 100 &&
      candidates[1].score < 100
    ) {
      defaultSelection = candidates[0].servantName;
    }

    needsReview.push({
      excelName,
      rowCount,
      candidates,
      defaultSelection,
    });
  });

  // Put items with similar candidates first so Admin spots them immediately
  needsReview.sort((a, b) => {
    const aScore = a.candidates[0]?.score || 0;
    const bScore = b.candidates[0]?.score || 0;
    return bScore - aScore || b.rowCount - a.rowCount;
  });

  return { autoResolvedMap, autoMappedList, needsReview };
}

export interface DuplicateServantPairSuggestion {
  id: string;
  sourceName: string; // Likely old/uncontacted Excel name (e.g. روماني عادل, راني, فيكتور)
  sourceCount: number;
  targetName: string; // Likely updated active servant name (e.g. روماني جمال, راني ميلاد, فيكتور مجدي)
  targetCount: number;
  reason: string;
}

export interface ServantSummaryLite {
  name: string;
  total: number;
  visitedCount: number;
  hasPhone: boolean;
  hasCustomPin: boolean;
}

/**
 * Detects likely duplicate servant entries already in the database
 * (e.g. when a servant renamed themselves and a later Excel import re-created their old name).
 */
export function findLikelyDuplicateServantPairs(
  servants: ServantSummaryLite[]
): DuplicateServantPairSuggestion[] {
  const valid = servants.filter((s) => s.name.trim() && s.name.trim() !== 'غير معين');
  const pairs: DuplicateServantPairSuggestion[] = [];
  const seen = new Set<string>();

  for (let i = 0; i < valid.length; i += 1) {
    for (let j = i + 1; j < valid.length; j += 1) {
      const a = valid[i];
      const b = valid[j];

      const normA = normalizeArabicServantName(a.name);
      const normB = normalizeArabicServantName(b.name);
      if (!normA || !normB || normA === normB) continue;

      const firstA = getServantFirstNameKey(a.name);
      const firstB = getServantFirstNameKey(b.name);
      if (!firstA || firstA !== firstB) continue;

      const tokensA = normA.split(' ').filter(Boolean);
      const tokensB = normB.split(' ').filter(Boolean);
      const isOneWordPrefix = tokensA.length === 1 || tokensB.length === 1;

      const aSignals = (a.visitedCount > 0 ? 2 : 0) + (a.hasPhone ? 2 : 0) + (a.hasCustomPin ? 1 : 0);
      const bSignals = (b.visitedCount > 0 ? 2 : 0) + (b.hasPhone ? 2 : 0) + (b.hasCustomPin ? 1 : 0);
      const oneActiveOneUncontacted =
        (a.visitedCount > 0 && b.visitedCount === 0) ||
        (b.visitedCount > 0 && a.visitedCount === 0);

      // Only suggest pairs with strong duplicate evidence so distinct servants (e.g. مينا محسن & مينا نبيل)
      // who both have active accounts aren't flagged unnecessarily.
      if (!isOneWordPrefix && !oneActiveOneUncontacted) continue;

      // Decide which side is the canonical active target vs the old Excel duplicate source
      let source = a;
      let target = b;
      const aRank = aSignals * 10 + tokensA.length;
      const bRank = bSignals * 10 + tokensB.length;
      if (aRank > bRank) {
        target = a;
        source = b;
      }

      const pairKey = [source.name, target.name].sort().join('||');
      if (seen.has(pairKey)) continue;
      seen.add(pairKey);

      pairs.push({
        id: pairKey,
        sourceName: source.name,
        sourceCount: source.total,
        targetName: target.name,
        targetCount: target.total,
        reason: isOneWordPrefix
          ? 'اسم مختصر مطابق للاسم الأول'
          : 'نفس الاسم الأول (أحدهما بدون متابعة)',
      });
    }
  }

  return pairs;
}

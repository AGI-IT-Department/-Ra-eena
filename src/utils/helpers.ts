import type {
  CallHistoryEntry,
  CustomWhatsAppTemplate,
  YouthRecord,
} from '../types/visitation';

/**
 * Converts Arabic-Indic digits (٠١٢٣٤٥٦٧٨٩) to Western ASCII digits
 */
export function normalizeDigits(input: string | number | null | undefined): string {
  if (input === null || input === undefined) return '';
  return String(input).replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660));
}

/**
 * Normalizes UAE phone numbers:
 * - If 9 digits starting with 5 -> +9715XXXXXXXX
 * - If 10 digits starting with 05 -> +9715XXXXXXXX
 * - If 12 digits starting with 9715 -> +9715XXXXXXXX
 * - If 14 digits starting with 009715 -> +9715XXXXXXXX
 */
export function normalizeUAEPhone(raw: string | number | null | undefined): string {
  if (raw === null || raw === undefined) return '';
  const cleaned = normalizeDigits(raw).trim();
  if (!cleaned) return '';

  const hasPlus = cleaned.startsWith('+');
  const digits = cleaned.replace(/\D/g, '');
  if (!digits) return '';

  if (digits.length === 9 && digits.startsWith('5')) {
    return `+971${digits}`;
  }
  if (digits.length === 10 && digits.startsWith('05')) {
    return `+971${digits.slice(1)}`;
  }
  if (digits.length === 12 && digits.startsWith('9715')) {
    return `+${digits}`;
  }
  if (digits.length === 14 && digits.startsWith('009715')) {
    return `+${digits.slice(2)}`;
  }
  if (digits.startsWith('00')) {
    return `+${digits.slice(2)}`;
  }
  return hasPlus ? `+${digits}` : digits;
}

export function getWhatsAppNumber(phone: string): string {
  const normalized = normalizeUAEPhone(phone);
  return normalized.replace(/\D/g, '');
}

export function formatPhoneDisplay(phone: string): string {
  const norm = normalizeUAEPhone(phone);
  if (norm.startsWith('+971') && norm.length === 13) {
    return `${norm.slice(0, 4)} ${norm.slice(4, 6)} ${norm.slice(6, 9)} ${norm.slice(9)}`;
  }
  return norm || 'غير مسجل';
}

export function getFirstName(fullName: string): string {
  const trimmed = (fullName || '').trim();
  if (!trimmed) return 'أخونا الغالي';
  return trimmed.split(/\s+/)[0];
}

export const DEFAULT_WHATSAPP_TEMPLATES: CustomWhatsAppTemplate[] = [
  {
    id: 'long_absence',
    title: 'افتقاد غياب طويل وتحديث البيانات',
    subtitle: 'رسالة محبة للاطمئنان وتحديث الإمارة وسبب الغياب',
    body: [
      'سلام ونعمة يا {الاسم} 🤍',
      'مفتقدينك جدًا في اجتماع الشباب وبنصلي تكون بخير دايمًا.',
      'حبّينا نطمن عليك ونحدّث بياناتك معانا في الخدمة:',
      '• هل ما زلت متواجد داخل الإمارات وفي أي إمارة/منطقة حاليًا؟',
      '• هل في ظروف شغل أو سفر بتمنعك من الحضور، أو تحب نرتّب زيارة ليك؟',
      'مستنيين نسمع أخبارك الحلوة وتشرفنا قريب 🙏',
    ].join('\n'),
  },
  {
    id: 'two_weeks',
    title: 'افتقاد غياب أسبوعين',
    subtitle: 'رسالة سريعة ودافئة للاطمئنان والدعوة للقاء القادم',
    body: [
      'سلام ونعمة يا {الاسم} 🤍',
      'وحشتنا جدًا بقالك أسبوعين مش بنشوفك في الاجتماع!',
      'طمنّا عليك يا رب تكون في أحسن حال، ومستنيينك تنوّرنا اللقاء الجاي بإذن ربنا 🙏',
    ].join('\n'),
  },
  {
    id: 'meeting_invite',
    title: 'دعوة للاجتماع',
    subtitle: 'تذكير ودعوة دافئة لحضور اجتماع الشباب القادم',
    body: [
      'سلام ونعمة يا {الاسم} 🤍',
      'بنفكّرك باجتماع الشباب القادم، وحشنا وجودك معانا جدًا!',
      'وجودك بيفرق وبيفرحنا، مستنيينك تنوّرنا ونقضي وقت روحي جميل مع بعض 🙏',
    ].join('\n'),
  },
  {
    id: 'feast_greeting',
    title: 'تهنئة عيد / مناسبة',
    subtitle: 'معايدة محبة في الأعياد والمناسبات الكنسية',
    body: [
      'كل سنة وأنت طيب وبألف خير يا {الاسم} 🤍✨',
      'بنصليلك دايمًا بفرح وبركة وسلام في حياتك، ويا رب تكون أيامك كلها سعادة ونعمة.',
      'مفتقدينك ونفسنا نشوفك وتفرحنا بوجودك قريب 🙏',
    ].join('\n'),
  },
  {
    id: 'trip_invite',
    title: 'دعوة لرحلة / يوم روحي',
    subtitle: 'دعوة للمشاركة في رحلة أو يوم روحي للشباب',
    body: [
      'سلام ونعمة يا {الاسم} 🤍',
      'جهّزنا رحلة / يوم روحي جميل جدًا للشباب، وحابّين جدًا تكون معانا فيه!',
      'لو تحب تشاركنا أو تعرف التفاصيل والمواعيد، ابعتلي هنا وهنسّق معاك على طول ✨',
    ].join('\n'),
  },
  {
    id: 'liturgy_invite',
    title: 'دعوة للقداس الإلهي',
    subtitle: 'تشجيع ودعوة لحضور القداس والتناول معًا',
    body: [
      'سلام ونعمة يا {الاسم} 🤍',
      'حبّينا نفكّرك بالقداس الإلهي ونتقابل سوا في الكنيسة ونصلي مع بعض 🙏',
      'وجودك بيفرحنا جدًا، لو محتاج أي مساعدة في المواعيد أو المواصلات قولّي فورًا.',
    ].join('\n'),
  },
];

export function renderWhatsAppTemplate(template: CustomWhatsAppTemplate, record: YouthRecord): string {
  const firstName = getFirstName(record.youth_name);
  return template.body.replace(/\{الاسم\}/g, firstName);
}

/**
 * Builds a URL that explicitly targets Personal / Standard WhatsApp (com.whatsapp on Android,
 * whatsapp:// scheme on iOS) instead of letting WhatsApp Business hijack wa.me links.
 * Falls back smoothly to api.whatsapp.com on desktop or if Personal WhatsApp isn't installed.
 */
export function buildPersonalWhatsAppUrl(phone: string | null | undefined, message: string): string {
  const waNum = phone ? getWhatsAppNumber(phone) : '';
  const encodedText = encodeURIComponent(message);
  const webFallback = waNum
    ? `https://api.whatsapp.com/send?phone=${waNum}&text=${encodedText}`
    : `https://api.whatsapp.com/send?text=${encodedText}`;

  if (typeof navigator === 'undefined') {
    return webFallback;
  }

  const ua = navigator.userAgent.toLowerCase();
  const isAndroid = /android/.test(ua);
  const isIOS = /iphone|ipad|ipod/.test(ua);

  if (isAndroid) {
    const query = waNum ? `phone=${waNum}&text=${encodedText}` : `text=${encodedText}`;
    return `intent://send/?${query}#Intent;scheme=whatsapp;package=com.whatsapp;S.browser_fallback_url=${encodeURIComponent(webFallback)};end`;
  }

  if (isIOS) {
    const query = waNum ? `phone=${waNum}&text=${encodedText}` : `text=${encodedText}`;
    return `whatsapp://send?${query}`;
  }

  return webFallback;
}

export function buildWebWhatsAppUrl(phone: string | null | undefined, message: string): string {
  const waNum = phone ? getWhatsAppNumber(phone) : '';
  const encodedText = encodeURIComponent(message);
  return waNum
    ? `https://api.whatsapp.com/send?phone=${waNum}&text=${encodedText}`
    : `https://api.whatsapp.com/send?text=${encodedText}`;
}

export function buildServantListWhatsAppMessage(
  servantName: string,
  records: YouthRecord[]
): string {
  const header = `سلام ونعمة يا خادمنا الغالي ${servantName} 🤍\nإليك قائمة الافتقاد الخاصة بك في نظام راعِينا (${records.length} شاب):\n`;
  const lines = records.map((r, idx) => {
    const phone = normalizeUAEPhone(r.phone) || 'بدون رقم';
    const absenceInfo =
      r.consecutive_absent > 0 ? `انقطاع: ${r.consecutive_absent} أسابيع` : 'منتظم';
    const visitFlag = r.visit_required === 'نعم' ? ' | ⚠️ مطلوب زيارة' : '';
    const followupFlag = r.next_followup_date ? ` | 📅 متابعة: ${r.next_followup_date}` : '';
    return `${idx + 1}. ${r.youth_name} (كود ${r.youth_code})\n   📱 ${phone} | ${absenceInfo}${visitFlag}${followupFlag}`;
  });
  const footer = `\nربنا يعوض تعب محبتك وخدمتك 🙏`;
  return `${header}\n${lines.join('\n\n')}\n${footer}`;
}

export function buildPrayerListWhatsAppMessage(records: YouthRecord[]): string {
  const withPrayer = records.filter((r) => Boolean(r.prayer_request?.trim()));
  const header = `🙏 قائمة طلبات الصلاة — خدمة راعِينا (${withPrayer.length} طلبة):\n`;
  const lines = withPrayer.map(
    (r, idx) => `${idx + 1}. ${r.youth_name} (${r.servant_name}): ${r.prayer_request}`
  );
  const footer = `\n«صَلُّوا بَعْضُكُمْ لأَجْلِ بَعْضٍ» 🤍`;
  return `${header}\n${lines.join('\n')}\n${footer}`;
}

export function buildWeeklySummaryWhatsAppMessage(
  records: YouthRecord[],
  options?: { scopeLabel?: string; isHistoricalWeek?: boolean }
): string {
  const activeRecords = records.filter((r) => r.archive_status !== 'archived');
  const now = new Date();
  const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const dateLabel = new Intl.DateTimeFormat('ar-AE', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(now);

  const useAllHistory = Boolean(options?.isHistoricalWeek);
  const scopeLabel = options?.scopeLabel?.trim() || '';

  let trackedFollowUps = 0;
  let trackedAttendance = 0;
  const contactedYouthCodes = new Set<string>();

  activeRecords.forEach((r) => {
    (r.call_history || []).forEach((entry) => {
      if (useAllHistory) {
        trackedFollowUps += 1;
        contactedYouthCodes.add(r.youth_code);
        if (entry.type === 'attendance') {
          trackedAttendance += 1;
        }
        return;
      }
      const entryDate = new Date(entry.eventDate || entry.date);
      if (!Number.isNaN(entryDate.getTime()) && entryDate >= sevenDaysAgo) {
        trackedFollowUps += 1;
        contactedYouthCodes.add(r.youth_code);
        if (entry.type === 'attendance') {
          trackedAttendance += 1;
        }
      }
    });
  });

  const total = activeRecords.length;
  const coveragePct = total > 0 ? Math.round((contactedYouthCodes.size / total) * 100) : 0;
  const completedCount = activeRecords.filter((r) => !isMissingInfo(r)).length;
  const completionPct = total > 0 ? Math.round((completedCount / total) * 100) : 0;
  const visitsList = activeRecords.filter((r) => r.visit_required === 'نعم');
  const prayersList = activeRecords.filter((r) => Boolean(r.prayer_request?.trim()));
  const dueFollowUps = activeRecords.filter(isFollowUpDue).length;

  const lines: string[] = [
    `📋 *الملخص الأسبوعي لخدمة الافتقاد — راعِينا*`,
    `🗓️ التاريخ: ${dateLabel}`,
    ...(scopeLabel ? [`📌 النطاق: *${scopeLabel}*`] : []),
    ``,
    `• إجمالي الشباب النشطين: *${total}*`,
    useAllHistory
      ? `• نسبة افتقاد شباب الدفعة: *${coveragePct}%* (${contactedYouthCodes.size} من ${total})`
      : `• نسبة الافتقاد الأسبوعي (آخر 7 أيام): *${coveragePct}%* (${contactedYouthCodes.size} من ${total})`,
    useAllHistory
      ? `• إجمالي المتابعات المسجلة: *${trackedFollowUps}* متابعة`
      : `• إجمالي المتابعات المسجلة هذا الأسبوع: *${trackedFollowUps}* متابعة`,
    useAllHistory
      ? `• حالات حضور مسجلة: *${trackedAttendance}*`
      : `• حالات حضور مسجلة هذا الأسبوع: *${trackedAttendance}*`,
    `• نسبة اكتمال البيانات: *${completionPct}%*`,
    `• متابعات مستحقة اليوم / متأخرة: *${dueFollowUps}*`,
    `• زيارات منزلية مطلوبة حالياً: *${visitsList.length}*`,
  ];

  if (visitsList.length > 0) {
    lines.push('', `🏠 *حالات تحتاج زيارة قريبة:*`);
    visitsList.slice(0, 6).forEach((v, i) => {
      const sched = v.visit_date ? ` (${v.visit_date})` : '';
      const area = v.emirate_area ? ` - ${v.emirate_area}` : '';
      lines.push(`${i + 1}. ${v.youth_name}${area}${sched} — خادم: ${v.servant_name}`);
    });
    if (visitsList.length > 6) {
      lines.push(`... وعدد ${visitsList.length - 6} حالات أخرى داخل التطبيق.`);
    }
  }

  if (prayersList.length > 0) {
    lines.push('', `🙏 *طلبات صلاة (${prayersList.length}):*`);
    prayersList.slice(0, 5).forEach((p, i) => {
      lines.push(`${i + 1}. ${p.youth_name}: ${p.prayer_request}`);
    });
  }

  lines.push('', `ربنا يبارك الخدمة ويعوّض تعب محبتكم 🤍`);
  return lines.join('\n');
}

export function buildBirthdayWhatsAppMessage(record: YouthRecord): string {
  const firstName = getFirstName(record.youth_name);
  return [
    `كل سنة وأنت طيب وبألف خير يا ${firstName} 🎂🤍✨`,
    `بنعيد عليك في يوم ميلادك وبنصلي ربنا يبارك عمرك وحياتك ويفرح قلبك دايمًا.`,
    `عقبال سنين كتير سعيدة ومثمرة في نعمة ربنا، ومستنيين نفرح بيك في الاجتماع قريب 🙏`,
  ].join('\n');
}

export function buildServantReminderWhatsAppMessage(
  servantName: string,
  unvisitedYouth: YouthRecord[],
  totalYouth: number
): string {
  const remainingCount = unvisitedYouth.length;
  const header = [
    `سلام ونعمة يا خادمنا الغالي ${servantName} 🤍`,
    `تذكير محبة من خدمة راعِينا بمتابعة الشباب المتبقيين في قائمتك خلال هذا الأسبوع (${remainingCount} من أصل ${totalYouth}):`,
  ];

  const namesList = unvisitedYouth.map((rec, idx) => `${idx + 1}. ${rec.youth_name}`);

  const footer = [
    `ادخل على التطبيق وسجل متابعاتك السريعة عشان نطمن عليهم كلهم، ربنا يعوّض تعب محبتك 🙏`,
    `https://raeena.vercel.app/`,
  ];

  return [...header, '', ...namesList, '', ...footer].join('\n');
}

export interface ServantFollowUpLine {
  typeLabel: string;
  text: string;
  date: string;
  isUpdate: boolean;
}

export interface ServantWeeklyActivityItem {
  record: YouthRecord;
  entries: CallHistoryEntry[];
  latestDate: string;
  contactChannelLabel: string;
  humanNote: string;
  followUpLines: ServantFollowUpLine[];
}

function isPureAutoWhatsAppTemplateNote(note: string): boolean {
  return note.trim().startsWith('تم إرسال رسالة واتساب');
}

function isSystemGeneratedNote(note: string): boolean {
  const n = note.trim();
  if (!n) return true;
  return (
    isPureAutoWhatsAppTemplateNote(n) ||
    n.startsWith('تحديث بيانات:') ||
    n.startsWith('تحديث بيانات —') ||
    n === 'تم تحديث بيانات الشاب' ||
    n.startsWith('تمت الموافقة على نقل الشاب للأرشيف') ||
    n.startsWith('تم إلغاء طلب نقل الشاب للأرشيف') ||
    n.startsWith('تم رفض طلب الأرشفة') ||
    n.startsWith('تمت استعادة الشاب من الأرشيف') ||
    n.startsWith('تم تقديم طلب نقل الشاب للأرشيف')
  );
}

function resolveNormalizedEntryKind(
  entry: CallHistoryEntry
): 'attendance' | 'visit' | 'update' | 'whatsapp' | 'call' | 'note' {
  const note = (entry.note || '').trim();
  if (entry.type === 'attendance') return 'attendance';
  if (entry.type === 'visit') return 'visit';
  if (entry.type === 'update' || note.startsWith('تحديث بيانات')) return 'update';
  if (entry.type === 'whatsapp' || note.includes('واتساب')) return 'whatsapp';
  if (entry.type === 'call') return 'call';
  return 'note';
}

function getSingleEntryTypeLabel(entry: CallHistoryEntry): string {
  switch (resolveNormalizedEntryKind(entry)) {
    case 'call':
      return 'مكالمة';
    case 'whatsapp':
      return 'واتساب';
    case 'visit':
      return 'زيارة';
    case 'attendance':
      return 'حضور';
    case 'update':
      return 'تحديث بيانات';
    case 'note':
    default:
      return 'ملاحظة';
  }
}

function cleanEntryTextForShare(entry: CallHistoryEntry): string {
  const raw = (entry.note || '').trim();
  if (!raw) return '';
  if (isPureAutoWhatsAppTemplateNote(raw)) {
    return 'تم إرسال رسالة واتساب';
  }
  if (raw.startsWith('تحديث بيانات:')) {
    return raw.replace(/^تحديث بيانات:\s*/, '').trim();
  }
  if (raw.startsWith('تحديث بيانات —')) {
    return raw.replace(/^تحديث بيانات\s*—\s*/, '').trim();
  }
  return raw;
}

function resolveWeeklyChannelLabel(entries: CallHistoryEntry[]): string {
  const kinds = entries.map(resolveNormalizedEntryKind);
  const hasVisit = kinds.includes('visit');
  const hasAttendance = kinds.includes('attendance');
  const hasCall = kinds.includes('call');
  const hasWhatsapp = kinds.includes('whatsapp');

  const channels: string[] = [];
  if (hasAttendance) channels.push('حضور');
  if (hasVisit) channels.push('زيارة');
  if (hasCall) channels.push('مكالمة');
  if (hasWhatsapp) channels.push('واتساب');

  if (channels.length === 0) return 'تحديث بيانات';
  return channels.slice(0, 2).join(' و');
}

const SHORT_EN_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

export function formatShortEnglishDate(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) return isoDate.trim();
  const monthIdx = Number(match[2]) - 1;
  const day = Number(match[3]);
  const monthLabel = SHORT_EN_MONTHS[monthIdx];
  if (!monthLabel || !day) return isoDate.trim();
  // Wrap with LRM so WhatsApp RTL renders "9 Dec" instead of flipping it to "Dec 9"
  return `\u200E${day} ${monthLabel}\u200E`;
}

export interface WeeklyActivityFilterOptions {
  days?: number;
  startDate?: string; // YYYY-MM-DD inclusive
  endDate?: string; // YYYY-MM-DD inclusive
  allTime?: boolean;
}

/**
 * Collects all active youth that the servant contacted, visited, or updated within the chosen day/week/date range,
 * preserving ALL follow-up rows (including profile updates and notes) in chronological order (oldest first -> latest last).
 */
export function getServantWeeklyActivity(
  records: YouthRecord[],
  daysOrOptions: number | WeeklyActivityFilterOptions = 7
): {
  items: ServantWeeklyActivityItem[];
  totalActive: number;
  completionPct: number;
} {
  const opts: WeeklyActivityFilterOptions =
    typeof daysOrOptions === 'number' ? { days: daysOrOptions } : daysOrOptions;

  const activeRecords = records.filter((r) => r.archive_status !== 'archived');
  const startIso = opts.allTime
    ? ''
    : opts.startDate?.trim() || addDaysToToday(-(opts.days ?? 7));
  const endIso = opts.allTime ? '' : opts.endDate?.trim() || '';
  const items: ServantWeeklyActivityItem[] = [];

  for (const rec of activeRecords) {
    const allHistory = rec.call_history || [];
    const latestUpdateEntryOverall = allHistory.find(
      (e) =>
        resolveNormalizedEntryKind(e) === 'update' &&
        !(e.note || '').includes('الأرشيف') &&
        !(e.note || '').includes('الأرشفة')
    );

    const matchedIndexed = allHistory
      .map((entry, origIdx) => ({ entry, origIdx }))
      .filter(({ entry }) => {
        const entryDate = (entry.eventDate || (entry.date ? entry.date.slice(0, 10) : '')).trim();
        if (!entryDate) return false;
        if (opts.allTime) return true;
        if (startIso && entryDate < startIso) return false;
        if (endIso && entryDate > endIso) return false;
        return true;
      });

    if (matchedIndexed.length === 0) continue;

    // Newest-first order for metadata (latestDate, humanNote fallback)
    const newestFirstIndexed = [...matchedIndexed].sort((a, b) => {
      const aDay = (a.entry.eventDate || (a.entry.date ? a.entry.date.slice(0, 10) : '')).trim();
      const bDay = (b.entry.eventDate || (b.entry.date ? b.entry.date.slice(0, 10) : '')).trim();
      if (aDay !== bDay) return bDay.localeCompare(aDay);
      const aTs = (a.entry.date || '').trim();
      const bTs = (b.entry.date || '').trim();
      if (aTs !== bTs) return bTs.localeCompare(aTs);
      return a.origIdx - b.origIdx;
    });

    // Chronological order (oldest first -> latest last) for the WhatsApp share message
    const chronologicalIndexed = [...matchedIndexed].sort((a, b) => {
      const aDay = (a.entry.eventDate || (a.entry.date ? a.entry.date.slice(0, 10) : '')).trim();
      const bDay = (b.entry.eventDate || (b.entry.date ? b.entry.date.slice(0, 10) : '')).trim();
      if (aDay !== bDay) return aDay.localeCompare(bDay);
      const aTs = (a.entry.date || '').trim();
      const bTs = (b.entry.date || '').trim();
      if (aTs !== bTs) return aTs.localeCompare(bTs);
      // call_history prepends new entries at index 0, so higher origIdx = earlier action
      return b.origIdx - a.origIdx;
    });

    const recentEntries = newestFirstIndexed.map((x) => x.entry);
    const latest = recentEntries[0];
    const latestDate =
      latest.eventDate?.trim() || (latest.date ? latest.date.slice(0, 10) : getTodayIsoDate());
    const contactChannelLabel = resolveWeeklyChannelLabel(recentEntries);

    // Pick the latest genuine human reply/note (fallback for compact displays)
    let humanNote = '';
    for (const entry of recentEntries) {
      const cleaned = (entry.note || '').trim();
      if (cleaned && !isSystemGeneratedNote(cleaned)) {
        humanNote = cleaned;
        break;
      }
    }

    const savedProfileNote = (rec.notes || '').trim();
    if (!humanNote && savedProfileNote && !isSystemGeneratedNote(savedProfileNote)) {
      humanNote = savedProfileNote;
    }

    // Collect ALL follow-up rows chronologically (earliest action first -> latest action last)
    const hasNonAutoEntry = chronologicalIndexed.some(
      ({ entry }) => Boolean(entry.note?.trim()) && !isPureAutoWhatsAppTemplateNote(entry.note || '')
    );

    const seenLineKeys = new Set<string>();
    const followUpLines: ServantFollowUpLine[] = [];

    for (const { entry } of chronologicalIndexed) {
      const rawNote = (entry.note || '').trim();
      // Skip redundant auto-WhatsApp click log when other detailed follow-ups/updates exist
      if (hasNonAutoEntry && isPureAutoWhatsAppTemplateNote(rawNote)) {
        continue;
      }
      let cleanedText = cleanEntryTextForShare(entry);
      if (!cleanedText) continue;

      const kind = resolveNormalizedEntryKind(entry);
      const isUpdate = kind === 'update';

      // For previously saved profile update rows that didn't embed the update note yet,
      // attach record.notes so the servant's update note always appears in the share message.
      if (
        isUpdate &&
        entry === latestUpdateEntryOverall &&
        savedProfileNote &&
        !isSystemGeneratedNote(savedProfileNote) &&
        !cleanedText.includes(savedProfileNote) &&
        !cleanedText.includes('ملاحظة:')
      ) {
        cleanedText = `${cleanedText} — ملاحظة: ${savedProfileNote}`;
      }

      const typeLabel = getSingleEntryTypeLabel(entry);
      const entryDate =
        entry.eventDate?.trim() || (entry.date ? entry.date.slice(0, 10) : latestDate);
      const dedupeKey = `${typeLabel}|${cleanedText}`;
      if (seenLineKeys.has(dedupeKey)) continue;
      seenLineKeys.add(dedupeKey);

      followUpLines.push({
        typeLabel,
        text: cleanedText,
        date: entryDate,
        isUpdate,
      });
    }

    items.push({
      record: rec,
      entries: recentEntries,
      latestDate,
      contactChannelLabel,
      humanNote,
      followUpLines,
    });
  }

  items.sort((a, b) => b.latestDate.localeCompare(a.latestDate));

  const totalActive = activeRecords.length;
  const completionPct = totalActive > 0 ? Math.round((items.length / totalActive) * 100) : 0;

  return { items, totalActive, completionPct };
}

export function buildServantWeeklyShareMessage(
  servantName: string,
  records: YouthRecord[],
  options?: {
    includeReplies?: boolean;
    includeStatusDetails?: boolean;
    includePrayers?: boolean;
    days?: number;
    startDate?: string;
    endDate?: string;
    allTime?: boolean;
    periodLabel?: string;
  }
): string {
  const days = options?.days ?? 7;
  const includeReplies = options?.includeReplies ?? true;
  const includeStatusDetails = options?.includeStatusDetails ?? true;
  const includePrayers = options?.includePrayers ?? false;

  const { items, totalActive, completionPct } = getServantWeeklyActivity(records, {
    days,
    startDate: options?.startDate,
    endDate: options?.endDate,
    allTime: options?.allTime,
  });
  const divider = '──────────────';

  const isSingleDay = Boolean(
    !options?.allTime &&
      options?.startDate &&
      options?.endDate &&
      options.startDate === options.endDate
  );

  let resolvedPeriodLine = '';
  if (options?.periodLabel?.trim()) {
    resolvedPeriodLine = `📅 ${options.periodLabel.trim()}`;
  } else if (isSingleDay && options?.startDate) {
    resolvedPeriodLine = `📅 اليوم: ${formatShortEnglishDate(options.startDate)}`;
  } else if (!options?.allTime && options?.startDate && options?.endDate) {
    resolvedPeriodLine = `📅 ${formatShortEnglishDate(options.startDate)} – ${formatShortEnglishDate(options.endDate)}`;
  }

  const titleLine = isSingleDay ? `*ملخص افتقاد اليوم* ✨` : `*ملخص افتقاد الأسبوع* ✨`;

  const lines: string[] = [
    titleLine,
    ...(resolvedPeriodLine ? [resolvedPeriodLine] : []),
    `الخادم: *${servantName}* · الإنجاز: *${items.length}/${totalActive}* (${completionPct}%)`,
    divider,
  ];

  if (items.length > 0) {
    items.forEach((item, idx) => {
      const rec = item.record;
      const shortDate = formatShortEnglishDate(item.latestDate);

      if (idx > 0) {
        lines.push('', divider);
      }

      lines.push('');
      lines.push(`*${idx + 1}. ${rec.youth_name}*`);

      const combinedFollowUpText = item.followUpLines.map((l) => l.text).join(' ');

      if (includeReplies && item.followUpLines.length > 0) {
        if (item.followUpLines.length === 1) {
          const single = item.followUpLines[0];
          const singleDate = formatShortEnglishDate(single.date);
          const cleanBold = single.text.replace(/\s*\n+\s*/g, ' — ').replace(/\*/g, '');
          lines.push(`_${single.typeLabel} · ${singleDate}_`);
          lines.push(`> *${cleanBold}*`);
        } else {
          lines.push(`_${item.contactChannelLabel} · ${shortDate}_`);
          item.followUpLines.forEach((entryLine) => {
            const cleanBold = entryLine.text.replace(/\s*\n+\s*/g, ' — ').replace(/\*/g, '');
            const dateSuffix =
              !isSingleDay && entryLine.date !== item.latestDate
                ? ` (${formatShortEnglishDate(entryLine.date)})`
                : '';
            lines.push(`• _${entryLine.typeLabel}${dateSuffix}:_ *${cleanBold}*`);
          });
        }
      } else {
        lines.push(`_${item.contactChannelLabel} · ${shortDate}_`);
        if (includeReplies && item.humanNote) {
          const cleanBoldNote = item.humanNote.replace(/\s*\n+\s*/g, ' — ').replace(/\*/g, '');
          lines.push(`> *${cleanBoldNote}*`);
        }
      }

      if (includeStatusDetails) {
        const metaParts: string[] = [];
        const location = rec.emirate_area?.trim() || rec.in_or_out_uae?.trim();
        const reason = rec.absence_reason?.trim();
        const alreadyMentionedText = `${combinedFollowUpText} ${item.humanNote}`;

        if (location && !alreadyMentionedText.includes(location)) {
          metaParts.push(location);
        }
        if (reason && !alreadyMentionedText.includes(reason)) {
          metaParts.push(reason);
        }
        if (rec.visit_required === 'نعم' && !alreadyMentionedText.includes('مطلوب زيارة')) {
          metaParts.push('مطلوب زيارة 🏠');
        }

        if (metaParts.length > 0) {
          lines.push(`📍 ${metaParts.join(' · ')}`);
        }

        const nextFollowUp = rec.next_followup_date?.trim();
        if (nextFollowUp && !alreadyMentionedText.includes(nextFollowUp)) {
          lines.push(`📅 المتابعة: ${formatShortEnglishDate(nextFollowUp)}`);
        }
      }

      if (includePrayers && rec.prayer_request?.trim()) {
        lines.push(`🙏 ${rec.prayer_request.trim()}`);
      }
    });
  } else {
    lines.push(
      '',
      isSingleDay
        ? 'لم يتم تسجيل متابعات اليوم بعد.'
        : options?.startDate || options?.endDate || options?.periodLabel
        ? 'لم يتم تسجيل متابعات في الفترة المحددة بعد.'
        : 'لم يتم تسجيل متابعات خلال آخر 7 أيام بعد.'
    );
  }

  lines.push('', divider, `*راعِينا | Raeena*`, `_نفتقد بمحبة، ونتابع بأمانة_ 🙏`);

  return lines.join('\n');
}

function escapeVCardValue(val: string): string {
  return val
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

export function downloadYouthVCard(record: YouthRecord): void {
  const formattedName = `${record.youth_name} - راعِينا`;
  const phone = normalizeUAEPhone(record.phone);
  const noteParts = [
    `كود الشاب: ${record.youth_code}`,
    record.servant_name ? `الخادم: ${record.servant_name}` : '',
    record.emirate_area ? `المنطقة: ${record.emirate_area}` : '',
    record.notes ? `ملاحظات: ${record.notes}` : '',
  ].filter(Boolean);

  const safeName = escapeVCardValue(formattedName);
  const safeOrg = escapeVCardValue('راعِينا - خدمة افتقاد الشباب');
  const safeNotes = escapeVCardValue(noteParts.join(' | '));

  // Strict RFC 2426 vCard 3.0 encoded as pure UTF-8 bytes WITHOUT BOM
  // and without legacy vCard 2.1 CHARSET parameters, so Android Contacts,
  // iOS Safari Contacts, macOS, and Windows all import it cleanly.
  const vcardLines = [
    'BEGIN:VCARD',
    'VERSION:3.0',
    `N:;${safeName};;;`,
    `FN:${safeName}`,
    phone ? `TEL;TYPE=CELL:${phone}` : '',
    `ORG:${safeOrg}`,
    noteParts.length > 0 ? `NOTE:${safeNotes}` : '',
    'END:VCARD',
  ].filter(Boolean);

  const vcardContent = `${vcardLines.join('\r\n')}\r\n`;
  const utf8Bytes = new TextEncoder().encode(vcardContent);
  const blob = new Blob([utf8Bytes], {
    type: 'text/vcard',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  const safeCode = normalizeDigits(record.youth_code).replace(/[^\w-]/g, '') || 'contact';
  link.download = `raeena_${safeCode}.vcf`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysToToday(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function isFollowUpDue(record: YouthRecord): boolean {
  const dt = record.next_followup_date?.trim();
  if (!dt) return false;
  return dt <= getTodayIsoDate();
}

export function isMissingInfo(record: YouthRecord): boolean {
  return !record.in_or_out_uae?.trim() || !record.absence_reason?.trim();
}

export function isAbsentTwoToThreeWeeks(record: YouthRecord): boolean {
  return record.consecutive_absent >= 2 && record.consecutive_absent <= 3;
}

export function isArchivedRecord(record: YouthRecord): boolean {
  return record.archive_status === 'archived';
}

export function getPriorityRank(record: YouthRecord): number {
  if (record.priority === 'urgent') return 2;
  if (record.priority === 'attention') return 1;
  return 0;
}

export function getLastContactTimestamp(record: YouthRecord): number | null {
  let latest: number | null = null;
  for (const entry of record.call_history || []) {
    const t = new Date(entry.eventDate || entry.date).getTime();
    if (!Number.isNaN(t) && (latest === null || t > latest)) {
      latest = t;
    }
  }
  return latest;
}

export function isContactedWithinDays(record: YouthRecord, days: number): boolean {
  const latest = getLastContactTimestamp(record);
  if (latest === null) return false;
  const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
  return latest >= cutoff;
}

export function isNeglectedYouth(record: YouthRecord, days = 14): boolean {
  if (isArchivedRecord(record)) return false;
  const latest = getLastContactTimestamp(record);
  if (latest === null) return true;
  const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
  return latest < cutoff;
}

export interface BirthdayInfo {
  isToday: boolean;
  isThisWeek: boolean;
  daysUntil: number;
  displayLabel: string;
}

export function getBirthdayInfo(birthDate?: string): BirthdayInfo | null {
  const raw = birthDate?.trim();
  if (!raw) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
  if (!match) return null;

  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  if (month < 0 || month > 11 || day < 1 || day > 31) return null;

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let nextBday = new Date(today.getFullYear(), month, day);
  if (nextBday.getTime() < today.getTime()) {
    nextBday = new Date(today.getFullYear() + 1, month, day);
  }

  const diffDays = Math.round((nextBday.getTime() - today.getTime()) / (24 * 60 * 60 * 1000));
  const displayLabel = new Intl.DateTimeFormat('ar-AE', {
    day: 'numeric',
    month: 'short',
  }).format(nextBday);

  return {
    isToday: diffDays === 0,
    isThisWeek: diffDays >= 0 && diffDays <= 7,
    daysUntil: diffDays,
    displayLabel,
  };
}

export function formatArabicDateTime(iso: string): string {
  if (!iso) return '';
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return new Intl.DateTimeFormat('ar-AE', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(d);
  } catch {
    return iso;
  }
}

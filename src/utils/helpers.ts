import type { YouthRecord } from '../types/visitation';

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
 * - Preserves international numbers with + prefix cleanly
 */
export function normalizeUAEPhone(raw: string | number | null | undefined): string {
  if (raw === null || raw === undefined) return '';
  const cleaned = normalizeDigits(raw).trim();
  if (!cleaned) return '';

  const hasPlus = cleaned.startsWith('+');
  const digits = cleaned.replace(/\D/g, '');
  if (!digits) return '';

  // 9 digits starting with 5 (e.g. 501234567)
  if (digits.length === 9 && digits.startsWith('5')) {
    return `+971${digits}`;
  }
  // 10 digits starting with 05 (e.g. 0501234567)
  if (digits.length === 10 && digits.startsWith('05')) {
    return `+971${digits.slice(1)}`;
  }
  // 12 digits starting with 9715
  if (digits.length === 12 && digits.startsWith('9715')) {
    return `+${digits}`;
  }
  // 14 digits starting with 009715
  if (digits.length === 14 && digits.startsWith('009715')) {
    return `+${digits.slice(2)}`;
  }
  if (digits.startsWith('00')) {
    return `+${digits.slice(2)}`;
  }
  return hasPlus ? `+${digits}` : digits;
}

/**
 * Returns clean numeric digits without '+' for wa.me links
 */
export function getWhatsAppNumber(phone: string): string {
  const normalized = normalizeUAEPhone(phone);
  return normalized.replace(/\D/g, '');
}

/**
 * Formats display phone number nicely in LTR
 */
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

export interface WhatsAppTemplate {
  id: 'long_absence' | 'two_weeks';
  title: string;
  subtitle: string;
  buildMessage: (record: YouthRecord) => string;
}

export const WHATSAPP_TEMPLATES: WhatsAppTemplate[] = [
  {
    id: 'long_absence',
    title: 'افتقاد غياب طويل وتحديث البيانات',
    subtitle: 'رسالة محبة للاطمئنان وتحديث الإمارة وسبب الغياب',
    buildMessage: (record) => {
      const firstName = getFirstName(record.youth_name);
      return [
        `سلام ونعمة يا ${firstName} 🤍`,
        `مفتقدينك جدًا في اجتماع الشباب وبنصلي تكون بخير دايمًا.`,
        `حبّينا نطمن عليك ونحدّث بياناتك معانا في الخدمة:`,
        `• هل ما زلت متواجد داخل الإمارات وفي أي إمارة/منطقة حاليًا؟`,
        `• هل في ظروف شغل أو سفر بتمنعك من الحضور، أو تحب نرتّب زيارة ليك؟`,
        `مستنيين نسمع أخبارك الحلوة وتشرفنا قريب 🙏`,
      ].join('\n');
    },
  },
  {
    id: 'two_weeks',
    title: 'افتقاد غياب أسبوعين',
    subtitle: 'رسالة سريعة ودافئة للاطمئنان والدعوة للقاء القادم',
    buildMessage: (record) => {
      const firstName = getFirstName(record.youth_name);
      return [
        `سلام ونعمة يا ${firstName} 🤍`,
        `وحشتنا جدًا بقالك أسبوعين مش بنشوفك في الاجتماع!`,
        `طمنّا عليك يا رب تكون في أحسن حال، ومستنيينك تنوّرنا اللقاء الجاي بإذن ربنا 🙏`,
      ].join('\n');
    },
  },
];

export function buildWhatsAppUrl(phone: string, message: string): string {
  const waNum = getWhatsAppNumber(phone);
  if (!waNum) return '';
  return `https://wa.me/${waNum}?text=${encodeURIComponent(message)}`;
}

/**
 * Builds a clean WhatsApp message containing a servant's assigned youth list
 */
export function buildServantListWhatsAppMessage(
  servantName: string,
  records: YouthRecord[]
): string {
  const header = `سلام ونعمة يا خادمنا الغالي ${servantName} 🤍\nإليك قائمة الافتقاد الخاصة بك في نظام راعِينا (${records.length} شاب):\n`;
  const lines = records.map((r, idx) => {
    const phone = normalizeUAEPhone(r.phone) || 'بدون رقم';
    const absenceInfo =
      r.consecutive_absent > 0 ? `انقطاع: ${r.consecutive_absent} أسابيع` : 'حاضر مؤخراً';
    const visitFlag = r.visit_required === 'نعم' ? ' | ⚠️ مطلوب زيارة' : '';
    return `${idx + 1}. ${r.youth_name} (كود ${r.youth_code})\n   📱 ${phone} | ${absenceInfo}${visitFlag}`;
  });
  const footer = `\nربنا يعوض تعب محبتك وخدمتك 🙏`;
  return `${header}\n${lines.join('\n\n')}\n${footer}`;
}

/**
 * Generates and triggers download of a UTF-8 vCard (.vcf) for saving to phone contacts
 */
export function downloadYouthVCard(record: YouthRecord): void {
  const formattedName = `${record.youth_name} - راعِينا (${record.youth_code})`;
  const phone = normalizeUAEPhone(record.phone);
  const noteParts = [
    `كود الشاب: ${record.youth_code}`,
    record.servant_name ? `الخادم: ${record.servant_name}` : '',
    record.emirate_area ? `المنطقة: ${record.emirate_area}` : '',
    record.notes ? `ملاحظات: ${record.notes}` : '',
  ].filter(Boolean);

  const vcardLines = [
    'BEGIN:VCARD',
    'VERSION:3.0',
    `FN;CHARSET=UTF-8:${formattedName}`,
    `N;CHARSET=UTF-8:${formattedName};;;;`,
    phone ? `TEL;TYPE=CELL,VOICE:${phone}` : '',
    `ORG;CHARSET=UTF-8:راعِينا - خدمة افتقاد الشباب`,
    noteParts.length > 0 ? `NOTE;CHARSET=UTF-8:${noteParts.join(' | ')}` : '',
    'END:VCARD',
  ].filter(Boolean);

  const blob = new Blob(['\uFEFF' + vcardLines.join('\r\n')], {
    type: 'text/vcard;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${record.youth_name.replace(/[\\/:*?"<>|]/g, '')}_${record.youth_code}.vcf`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function isMissingInfo(record: YouthRecord): boolean {
  return !record.in_or_out_uae?.trim() || !record.absence_reason?.trim();
}

export function isAbsentTwoToThreeWeeks(record: YouthRecord): boolean {
  return record.consecutive_absent >= 2 && record.consecutive_absent <= 3;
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

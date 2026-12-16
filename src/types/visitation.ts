export type FollowUpType = 'call' | 'whatsapp' | 'visit' | 'attendance' | 'update' | 'note';

export interface CallHistoryEntry {
  date: string;
  servant: string;
  note: string;
  type?: FollowUpType;
  eventDate?: string;
}

export interface CustomWhatsAppTemplate {
  id: string;
  title: string;
  subtitle: string;
  body: string; // Supports {الاسم} placeholder for youth's first name
}

export type YouthPriority = 'normal' | 'attention' | 'urgent';
export type ArchiveStatus = 'active' | 'pending_archive' | 'archived';

export interface YouthRecord {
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
  is_latest_batch: boolean;
  call_history: CallHistoryEntry[];
  updated_at: string;
  // Extended pastoral fields (synced transparently inside call_history JSONB metadata)
  next_followup_date?: string;
  prayer_request?: string;
  visit_date?: string;
  visit_companion?: string;
  visit_map_url?: string;
  priority?: YouthPriority;
  birth_date?: string; // YYYY-MM-DD
  job?: string;
  time_in_country?: string;
  confession_father?: string;
  archive_status?: ArchiveStatus;
  archive_reason?: string;
  archive_requested_by?: string;
  archive_requested_at?: string;
  archived_at?: string;
  added_at?: string; // YYYY-MM-DD date added to the program
}

export interface AppSettings {
  admin_pin: string;
  admin_accounts: Record<string, string>;
  servant_pins: Record<string, string>;
  servant_phones: Record<string, string>;
  servant_aliases: Record<string, string>;
  dismissed_duplicate_pairs: string[];
  whatsapp_templates: CustomWhatsAppTemplate[];
  servant_weekly_only: boolean;
  servant_visible_week?: string;
  active_week_label: string;
}

export type UserRole = 'admin' | 'servant';

export interface AuthSession {
  role: UserRole;
  adminName?: string;
  servantName?: string;
}

export type FilterKey =
  | 'all'
  | 'due_followup'
  | 'neglected_14d'
  | 'birthday_week'
  | 'latest_batch'
  | 'absent_2_3'
  | 'missing_info'
  | 'visit_required'
  | 'has_prayer'
  | 'archived';

export type AdminTab = 'followup' | 'servants' | 'import_export' | 'analytics' | 'settings';

export const ARCHIVE_REASON_CHIPS = [
  'سفر نهائي خارج الدولة',
  'انتقل لكنيسة أخرى بانتظام',
  'الرقم مغلق / خاطئ ولا يوجد تواصل',
  'طلب عدم المتابعة',
  'أخرى',
] as const;

export interface DuplicateImportItem {
  youth_code: string;
  youth_name: string;
  reason: string;
}

export interface ImportSummary {
  added: number;
  updated: number;
  skipped: number;
  duplicates: DuplicateImportItem[];
  total: number;
  markedAsLatest: boolean;
  fileName: string;
  addedDate: string;
}

export const EXCEL_COLUMNS: Array<{ key: keyof YouthRecord; header: string }> = [
  { key: 'week_label', header: 'الأسبوع الأول' },
  { key: 'servant_name', header: 'الخادم' },
  { key: 'youth_code', header: 'كود الشاب' },
  { key: 'youth_name', header: 'اسم الشاب' },
  { key: 'phone', header: 'التليفون' },
  { key: 'last_attendance', header: 'آخر حضور سابق' },
  { key: 'reference_date', header: 'تاريخ مرجع الحصر' },
  { key: 'total_weeks_2026', header: 'عدد الأسابيع خلال السنة 2026' },
  { key: 'attended_count', header: 'عدد اللقاءات التي حضرها' },
  { key: 'consecutive_absent', header: 'أسابيع الانقطاع المتتالي' },
  { key: 'total_absent_2026', header: 'أسابيع الغياب من أول شهر يناير 2026' },
  { key: 'in_or_out_uae', header: 'داخل أو خارج الإمارات' },
  { key: 'emirate_area', header: 'الإمارة والمنطقة الحالية' },
  { key: 'absence_reason', header: 'سبب الغياب' },
  { key: 'another_church', header: 'كنيسة أخرى' },
  { key: 'residency_status', header: 'اقامة او زيارة' },
  { key: 'visit_required', header: 'زيارة مطلوبة للشاب' },
  { key: 'notes', header: 'ملاحظات' },
  { key: 'job', header: 'الوظيفة' },
  { key: 'birth_date', header: 'تاريخ الميلاد' },
  { key: 'time_in_country', header: 'مدة التواجد في البلد' },
  { key: 'confession_father', header: 'أب الاعتراف' },
];

export const EMIRATE_CHIPS = [
  'دبي',
  'الشارقة',
  'عجمان',
  'أبوظبي',
  'رأس الخيمة',
  'الفجيرة',
  'أم القيوين',
] as const;

export const ABSENCE_REASON_CHIPS = [
  'عمل / شفتات',
  'سفر',
  'دراسة',
  'ظروف صحية',
  'كنيسة أخرى',
  'أخرى',
] as const;

export const TIME_IN_COUNTRY_CHIPS = [
  'أقل من 6 شهور',
  '6 شهور - سنة',
  '1 - 3 سنوات',
  '3 - 5 سنوات',
  'أكثر من 5 سنوات',
] as const;

export const IN_OUT_UAE_OPTIONS = ['داخل الإمارات', 'خارج الإمارات'] as const;
export const RESIDENCY_OPTIONS = ['إقامة', 'زيارة'] as const;
export const YES_NO_OPTIONS = ['نعم', 'لا'] as const;

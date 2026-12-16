import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type {
  AppSettings,
  CallHistoryEntry,
  CustomWhatsAppTemplate,
  YouthRecord,
} from '../types/visitation';
import { SAMPLE_YOUTH_RECORDS } from '../data/seedData';
import { DEFAULT_WHATSAPP_TEMPLATES, normalizeUAEPhone } from '../utils/helpers';

const RAW_SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL as string | undefined)
  ?.trim()
  .replace(/^["']|["']$/g, '');
const RAW_SUPABASE_ANON_KEY = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)
  ?.trim()
  .replace(/^["']|["']$/g, '');

const LOCAL_RECORDS_KEY = 'raeena_youth_visitation_v1';
const LOCAL_SETTINGS_KEY = 'raeena_settings_v1';

// Reserved keys used inside existing JSONB columns so new pastoral features sync immediately
// with existing Supabase tables without requiring schema migrations.
const META_ENTRY_MARKER = '__raeena_meta__';
const TEMPLATES_SETTINGS_KEY = '__whatsapp_templates__';
const PHONES_SETTINGS_KEY = '__servant_phones__';
const ADMINS_SETTINGS_KEY = '__admin_accounts__';
const WEEKLY_CONFIG_SETTINGS_KEY = '__weekly_batch_config__';
const SERVANT_ALIASES_SETTINGS_KEY = '__servant_aliases__';
const DISMISSED_PAIRS_SETTINGS_KEY = '__dismissed_duplicate_pairs__';
const DEFAULT_ADMIN_NAME = 'أمين الخدمة';

interface EmbeddedYouthMeta {
  __raeena_meta__: true;
  next_followup_date?: string;
  prayer_request?: string;
  visit_date?: string;
  visit_companion?: string;
  visit_map_url?: string;
  priority?: 'normal' | 'attention' | 'urgent';
  birth_date?: string;
  job?: string;
  time_in_country?: string;
  confession_father?: string;
  archive_status?: 'active' | 'pending_archive' | 'archived';
  archive_reason?: string;
  archive_requested_by?: string;
  archive_requested_at?: string;
  archived_at?: string;
  added_at?: string;
}

function isValidHttpUrl(value: string | undefined): value is string {
  if (!value) return false;
  if (value.includes('YOUR_PROJECT_ID') || value.includes('MY_SUPABASE')) return false;
  try {
    const parsed = new URL(value);
    return (parsed.protocol === 'https:' || parsed.protocol === 'http:') && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

function createSafeSupabaseClient(): SupabaseClient | null {
  if (
    !isValidHttpUrl(RAW_SUPABASE_URL) ||
    !RAW_SUPABASE_ANON_KEY ||
    RAW_SUPABASE_ANON_KEY.includes('YOUR_SUPABASE_ANON_KEY') ||
    RAW_SUPABASE_ANON_KEY.includes('MY_SUPABASE')
  ) {
    return null;
  }
  try {
    return createClient(RAW_SUPABASE_URL, RAW_SUPABASE_ANON_KEY);
  } catch {
    return null;
  }
}

const supabaseClient: SupabaseClient | null = createSafeSupabaseClient();

export const isSupabaseConfigured = Boolean(supabaseClient);

const DEFAULT_SETTINGS: AppSettings = {
  admin_pin: '1234',
  admin_accounts: { [DEFAULT_ADMIN_NAME]: '1234' },
  servant_pins: {},
  servant_phones: {},
  servant_aliases: {},
  dismissed_duplicate_pairs: [],
  whatsapp_templates: DEFAULT_WHATSAPP_TEMPLATES,
  servant_weekly_only: true,
  servant_visible_week: 'latest_batch',
  active_week_label: '',
};

function isMetaEntry(item: unknown): item is EmbeddedYouthMeta {
  return Boolean(item && typeof item === 'object' && META_ENTRY_MARKER in item);
}

function sanitizeRecord(raw: Partial<YouthRecord>): YouthRecord {
  const rawHistory = Array.isArray(raw.call_history) ? raw.call_history : [];
  let embeddedMeta: Partial<EmbeddedYouthMeta> = {};
  const cleanHistory: CallHistoryEntry[] = [];

  for (const item of rawHistory) {
    if (isMetaEntry(item)) {
      embeddedMeta = item;
    } else if (item && typeof item === 'object') {
      cleanHistory.push(item as CallHistoryEntry);
    }
  }

  return {
    week_label: String(raw.week_label ?? ''),
    servant_name: String(raw.servant_name ?? ''),
    youth_code: String(raw.youth_code ?? ''),
    youth_name: String(raw.youth_name ?? ''),
    phone: normalizeUAEPhone(raw.phone ?? ''),
    last_attendance: String(raw.last_attendance ?? ''),
    reference_date: String(raw.reference_date ?? ''),
    total_weeks_2026: Number(raw.total_weeks_2026 ?? 0) || 0,
    attended_count: Number(raw.attended_count ?? 0) || 0,
    consecutive_absent: Number(raw.consecutive_absent ?? 0) || 0,
    total_absent_2026: Number(raw.total_absent_2026 ?? 0) || 0,
    in_or_out_uae: String(raw.in_or_out_uae ?? ''),
    emirate_area: String(raw.emirate_area ?? ''),
    absence_reason: String(raw.absence_reason ?? ''),
    another_church: String(raw.another_church ?? ''),
    residency_status: String(raw.residency_status ?? ''),
    visit_required: String(raw.visit_required ?? ''),
    notes: String(raw.notes ?? ''),
    is_latest_batch: Boolean(raw.is_latest_batch ?? true),
    call_history: cleanHistory,
    updated_at: String(raw.updated_at ?? new Date().toISOString()),
    next_followup_date: String(raw.next_followup_date ?? embeddedMeta.next_followup_date ?? ''),
    prayer_request: String(raw.prayer_request ?? embeddedMeta.prayer_request ?? ''),
    visit_date: String(raw.visit_date ?? embeddedMeta.visit_date ?? ''),
    visit_companion: String(raw.visit_companion ?? embeddedMeta.visit_companion ?? ''),
    visit_map_url: String(raw.visit_map_url ?? embeddedMeta.visit_map_url ?? ''),
    priority:
      raw.priority === 'urgent' || raw.priority === 'attention' || raw.priority === 'normal'
        ? raw.priority
        : embeddedMeta.priority === 'urgent' || embeddedMeta.priority === 'attention'
        ? embeddedMeta.priority
        : 'normal',
    birth_date: String(raw.birth_date ?? embeddedMeta.birth_date ?? ''),
    job: String(raw.job ?? embeddedMeta.job ?? ''),
    time_in_country: String(raw.time_in_country ?? embeddedMeta.time_in_country ?? ''),
    confession_father: String(raw.confession_father ?? embeddedMeta.confession_father ?? ''),
    archive_status:
      raw.archive_status === 'archived' ||
      raw.archive_status === 'pending_archive' ||
      raw.archive_status === 'active'
        ? raw.archive_status
        : embeddedMeta.archive_status === 'archived' ||
          embeddedMeta.archive_status === 'pending_archive'
        ? embeddedMeta.archive_status
        : 'active',
    archive_reason: String(raw.archive_reason ?? embeddedMeta.archive_reason ?? ''),
    archive_requested_by: String(
      raw.archive_requested_by ?? embeddedMeta.archive_requested_by ?? ''
    ),
    archive_requested_at: String(
      raw.archive_requested_at ?? embeddedMeta.archive_requested_at ?? ''
    ),
    archived_at: String(raw.archived_at ?? embeddedMeta.archived_at ?? ''),
    added_at: String(raw.added_at ?? embeddedMeta.added_at ?? ''),
  };
}

/**
 * Serializes a YouthRecord strictly to the 21 existing Supabase columns,
 * packing extended pastoral metadata cleanly inside call_history JSONB.
 */
function serializeForSupabase(record: YouthRecord): Record<string, unknown> {
  const clean = sanitizeRecord(record);
  const historyWithMeta: Array<CallHistoryEntry | EmbeddedYouthMeta> = [...clean.call_history];
  const hasMeta = Boolean(
    clean.next_followup_date ||
      clean.prayer_request ||
      clean.visit_date ||
      clean.visit_companion ||
      clean.visit_map_url ||
      (clean.priority && clean.priority !== 'normal') ||
      clean.birth_date ||
      clean.job ||
      clean.time_in_country ||
      clean.confession_father ||
      (clean.archive_status && clean.archive_status !== 'active') ||
      clean.archive_reason ||
      clean.archive_requested_by ||
      clean.archive_requested_at ||
      clean.archived_at ||
      clean.added_at
  );

  if (hasMeta) {
    historyWithMeta.push({
      __raeena_meta__: true,
      next_followup_date: clean.next_followup_date || '',
      prayer_request: clean.prayer_request || '',
      visit_date: clean.visit_date || '',
      visit_companion: clean.visit_companion || '',
      visit_map_url: clean.visit_map_url || '',
      priority: clean.priority || 'normal',
      birth_date: clean.birth_date || '',
      job: clean.job || '',
      time_in_country: clean.time_in_country || '',
      confession_father: clean.confession_father || '',
      archive_status: clean.archive_status || 'active',
      archive_reason: clean.archive_reason || '',
      archive_requested_by: clean.archive_requested_by || '',
      archive_requested_at: clean.archive_requested_at || '',
      archived_at: clean.archived_at || '',
      added_at: clean.added_at || '',
    });
  }

  return {
    week_label: clean.week_label,
    servant_name: clean.servant_name,
    youth_code: clean.youth_code,
    youth_name: clean.youth_name,
    phone: clean.phone,
    last_attendance: clean.last_attendance,
    reference_date: clean.reference_date,
    total_weeks_2026: clean.total_weeks_2026,
    attended_count: clean.attended_count,
    consecutive_absent: clean.consecutive_absent,
    total_absent_2026: clean.total_absent_2026,
    in_or_out_uae: clean.in_or_out_uae,
    emirate_area: clean.emirate_area,
    absence_reason: clean.absence_reason,
    another_church: clean.another_church,
    residency_status: clean.residency_status,
    visit_required: clean.visit_required,
    notes: clean.notes,
    is_latest_batch: clean.is_latest_batch,
    call_history: historyWithMeta,
    updated_at: clean.updated_at,
  };
}

function unpackSettings(raw: {
  admin_pin?: unknown;
  admin_accounts?: unknown;
  servant_pins?: unknown;
  servant_phones?: unknown;
  servant_aliases?: unknown;
  dismissed_duplicate_pairs?: unknown;
  whatsapp_templates?: unknown;
  servant_weekly_only?: unknown;
  servant_visible_week?: unknown;
  active_week_label?: unknown;
}): AppSettings {
  const adminPin =
    typeof raw.admin_pin === 'string' && raw.admin_pin.trim() ? raw.admin_pin.trim() : '1234';

  const rawPinsObj =
    raw.servant_pins && typeof raw.servant_pins === 'object'
      ? (raw.servant_pins as Record<string, unknown>)
      : {};

  const cleanPins: Record<string, string> = {};
  const cleanPhones: Record<string, string> = {};
  const cleanAdmins: Record<string, string> = {};
  const cleanAliases: Record<string, string> = {};
  const dismissedPairsSet = new Set<string>();
  let templates: CustomWhatsAppTemplate[] = DEFAULT_WHATSAPP_TEMPLATES;
  let servantWeeklyOnly = true;
  let servantVisibleWeek = '';
  let activeWeekLabel = '';

  const mergeDismissedPairs = (source: unknown) => {
    if (!Array.isArray(source)) return;
    source.forEach((item) => {
      if (typeof item === 'string' && item.trim()) {
        dismissedPairsSet.add(item.trim());
      }
    });
  };

  const mergeAliasesObject = (source: unknown) => {
    if (!source || typeof source !== 'object') return;
    Object.entries(source as Record<string, unknown>).forEach(([oldName, targetVal]) => {
      const cleanOld = oldName.trim();
      const cleanTarget = typeof targetVal === 'string' ? targetVal.trim() : String(targetVal ?? '').trim();
      if (cleanOld && cleanTarget && cleanOld !== cleanTarget) {
        cleanAliases[cleanOld] = cleanTarget;
      }
    });
  };

  const mergeWeeklyConfig = (source: unknown) => {
    if (!source || typeof source !== 'object') return;
    const obj = source as Record<string, unknown>;
    if (typeof obj.servant_weekly_only === 'boolean') {
      servantWeeklyOnly = obj.servant_weekly_only;
    }
    if (typeof obj.servant_visible_week === 'string') {
      servantVisibleWeek = obj.servant_visible_week.trim();
    }
    if (typeof obj.active_week_label === 'string') {
      activeWeekLabel = obj.active_week_label.trim();
    }
  };

  const mergePhonesObject = (source: unknown) => {
    if (!source || typeof source !== 'object') return;
    Object.entries(source as Record<string, unknown>).forEach(([name, phoneVal]) => {
      const cleanName = name.trim();
      const cleanPhone = normalizeUAEPhone(typeof phoneVal === 'string' ? phoneVal : String(phoneVal ?? ''));
      if (cleanName && cleanPhone) {
        cleanPhones[cleanName] = cleanPhone;
      }
    });
  };

  const mergeAdminsObject = (source: unknown) => {
    if (!source || typeof source !== 'object') return;
    Object.entries(source as Record<string, unknown>).forEach(([name, pinVal]) => {
      const cleanName = name.trim();
      const cleanPin = typeof pinVal === 'string' ? pinVal.trim() : String(pinVal ?? '').trim();
      if (cleanName && cleanPin) {
        cleanAdmins[cleanName] = cleanPin;
      }
    });
  };

  Object.entries(rawPinsObj).forEach(([key, val]) => {
    if (key === TEMPLATES_SETTINGS_KEY) {
      if (Array.isArray(val) && val.length > 0) {
        templates = val as CustomWhatsAppTemplate[];
      } else if (typeof val === 'string') {
        try {
          const parsed = JSON.parse(val);
          if (Array.isArray(parsed) && parsed.length > 0) {
            templates = parsed as CustomWhatsAppTemplate[];
          }
        } catch {
          // Keep defaults
        }
      }
    } else if (key === PHONES_SETTINGS_KEY) {
      if (val && typeof val === 'object') {
        mergePhonesObject(val);
      } else if (typeof val === 'string') {
        try {
          mergePhonesObject(JSON.parse(val));
        } catch {
          // Ignore invalid JSON
        }
      }
    } else if (key === ADMINS_SETTINGS_KEY) {
      if (val && typeof val === 'object') {
        mergeAdminsObject(val);
      } else if (typeof val === 'string') {
        try {
          mergeAdminsObject(JSON.parse(val));
        } catch {
          // Ignore invalid JSON
        }
      }
    } else if (key === WEEKLY_CONFIG_SETTINGS_KEY) {
      if (val && typeof val === 'object') {
        mergeWeeklyConfig(val);
      } else if (typeof val === 'string') {
        try {
          mergeWeeklyConfig(JSON.parse(val));
        } catch {
          // Ignore invalid JSON
        }
      }
    } else if (key === SERVANT_ALIASES_SETTINGS_KEY) {
      if (val && typeof val === 'object') {
        mergeAliasesObject(val);
      } else if (typeof val === 'string') {
        try {
          mergeAliasesObject(JSON.parse(val));
        } catch {
          // Ignore invalid JSON
        }
      }
    } else if (key === DISMISSED_PAIRS_SETTINGS_KEY) {
      if (Array.isArray(val)) {
        mergeDismissedPairs(val);
      } else if (typeof val === 'string') {
        try {
          mergeDismissedPairs(JSON.parse(val));
        } catch {
          // Ignore invalid JSON
        }
      }
    } else if (typeof val === 'string') {
      cleanPins[key] = val;
    }
  });

  if (raw.servant_phones && typeof raw.servant_phones === 'object') {
    mergePhonesObject(raw.servant_phones);
  }

  if (raw.admin_accounts && typeof raw.admin_accounts === 'object') {
    mergeAdminsObject(raw.admin_accounts);
  }

  if (raw.servant_aliases && typeof raw.servant_aliases === 'object') {
    mergeAliasesObject(raw.servant_aliases);
  }

  if (Array.isArray(raw.dismissed_duplicate_pairs)) {
    mergeDismissedPairs(raw.dismissed_duplicate_pairs);
  }

  if (typeof raw.servant_weekly_only === 'boolean') {
    servantWeeklyOnly = raw.servant_weekly_only;
  }

  if (typeof raw.servant_visible_week === 'string') {
    servantVisibleWeek = raw.servant_visible_week.trim();
  }

  if (typeof raw.active_week_label === 'string') {
    activeWeekLabel = raw.active_week_label.trim();
  }

  // Backward compatibility: ensure at least one admin account always exists
  if (Object.keys(cleanAdmins).length === 0) {
    cleanAdmins[DEFAULT_ADMIN_NAME] = adminPin;
  }

  if (Array.isArray(raw.whatsapp_templates) && raw.whatsapp_templates.length > 0) {
    templates = raw.whatsapp_templates as CustomWhatsAppTemplate[];
  }

  // Upgrade legacy default 2-template list automatically so the 4 new ready templates appear immediately
  if (
    templates.length === 2 &&
    templates.some((t) => t.id === 'long_absence') &&
    templates.some((t) => t.id === 'two_weeks')
  ) {
    const existingIds = new Set(templates.map((t) => t.id));
    const additions = DEFAULT_WHATSAPP_TEMPLATES.filter((t) => !existingIds.has(t.id));
    templates = [...templates, ...additions];
  }

  return {
    admin_pin: adminPin,
    admin_accounts: cleanAdmins,
    servant_pins: cleanPins,
    servant_phones: cleanPhones,
    servant_aliases: cleanAliases,
    dismissed_duplicate_pairs: Array.from(dismissedPairsSet),
    whatsapp_templates: templates,
    servant_weekly_only: servantWeeklyOnly,
    servant_visible_week: servantVisibleWeek || (servantWeeklyOnly ? 'latest_batch' : 'all'),
    active_week_label: activeWeekLabel,
  };
}

function readLocalRecords(): YouthRecord[] {
  try {
    const raw = localStorage.getItem(LOCAL_RECORDS_KEY);
    if (!raw) {
      localStorage.setItem(LOCAL_RECORDS_KEY, JSON.stringify(SAMPLE_YOUTH_RECORDS));
      return SAMPLE_YOUTH_RECORDS.map(sanitizeRecord);
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map(sanitizeRecord);
  } catch {
    return SAMPLE_YOUTH_RECORDS.map(sanitizeRecord);
  }
}

function writeLocalRecords(records: YouthRecord[]): void {
  try {
    localStorage.setItem(LOCAL_RECORDS_KEY, JSON.stringify(records));
  } catch {
    // Ignore quota errors gracefully
  }
}

function readLocalSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(LOCAL_SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    return unpackSettings(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

function writeLocalSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(LOCAL_SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage errors
  }
}

export const dataService = {
  isOnlineDatabase(): boolean {
    return Boolean(supabaseClient);
  },

  async fetchRecords(): Promise<YouthRecord[]> {
    if (supabaseClient) {
      const { data, error } = await supabaseClient
        .from('youth_visitation')
        .select('*')
        .order('consecutive_absent', { ascending: false });

      if (error) {
        throw new Error(`تعذر الاتصال بقاعدة بيانات Supabase: ${error.message}`);
      }
      return (data || []).map((row) => sanitizeRecord(row as Partial<YouthRecord>));
    }

    return readLocalRecords();
  },

  async updateRecord(updated: YouthRecord): Promise<YouthRecord> {
    const clean = sanitizeRecord({
      ...updated,
      updated_at: new Date().toISOString(),
    });

    if (supabaseClient) {
      const { error } = await supabaseClient
        .from('youth_visitation')
        .upsert(serializeForSupabase(clean), { onConflict: 'youth_code' });

      if (error) {
        throw new Error(`فشل حفظ التحديث في Supabase: ${error.message}`);
      }
      return clean;
    }

    const current = readLocalRecords();
    const exists = current.some((r) => r.youth_code === clean.youth_code);
    const next = exists
      ? current.map((r) => (r.youth_code === clean.youth_code ? clean : r))
      : [clean, ...current];
    writeLocalRecords(next);
    return clean;
  },

  async applyRollingImport(
    mergedAll: YouthRecord[],
    upsertedRows: YouthRecord[],
    markAsLatest: boolean
  ): Promise<YouthRecord[]> {
    // Never touch existing DB records when there are zero new records to add
    if (upsertedRows.length === 0) {
      return supabaseClient ? this.fetchRecords() : readLocalRecords();
    }

    if (supabaseClient) {
      if (markAsLatest) {
        const { error: resetErr } = await supabaseClient
          .from('youth_visitation')
          .update({ is_latest_batch: false })
          .neq('youth_code', '__never_matches__');
        if (resetErr) {
          throw new Error(`تعذر تحديث حالة الدفعة السابقة: ${resetErr.message}`);
        }
      }

      const chunkSize = 200;
      for (let i = 0; i < upsertedRows.length; i += chunkSize) {
        const chunk = upsertedRows.slice(i, i + chunkSize).map(serializeForSupabase);
        const { error } = await supabaseClient
          .from('youth_visitation')
          .upsert(chunk, { onConflict: 'youth_code' });
        if (error) {
          throw new Error(`فشل رفع الدفعة إلى Supabase: ${error.message}`);
        }
      }

      return this.fetchRecords();
    }

    const sanitized = mergedAll.map(sanitizeRecord);
    writeLocalRecords(sanitized);
    return sanitized;
  },

  async publishWeeklyBatch(
    selectedYouthCodes: string[],
    weekLabel?: string
  ): Promise<YouthRecord[]> {
    const cleanCodes = Array.from(
      new Set(selectedYouthCodes.map((c) => c.trim()).filter(Boolean))
    );
    const cleanLabel = (weekLabel || '').trim();
    const now = new Date().toISOString();

    if (supabaseClient) {
      const { error: resetErr } = await supabaseClient
        .from('youth_visitation')
        .update({ is_latest_batch: false })
        .neq('youth_code', '__never_matches__');
      if (resetErr) {
        throw new Error(`تعذر تحديث الدفعة السابقة في Supabase: ${resetErr.message}`);
      }

      const chunkSize = 200;
      for (let i = 0; i < cleanCodes.length; i += chunkSize) {
        const chunk = cleanCodes.slice(i, i + chunkSize);
        const updatePayload: Record<string, unknown> = {
          is_latest_batch: true,
          updated_at: now,
        };
        if (cleanLabel) {
          updatePayload.week_label = cleanLabel;
        }
        const { error } = await supabaseClient
          .from('youth_visitation')
          .update(updatePayload)
          .in('youth_code', chunk);
        if (error) {
          throw new Error(`تعذر تفعيل دفعة الأسبوع الجديد في Supabase: ${error.message}`);
        }
      }

      return this.fetchRecords();
    }

    const codeSet = new Set(cleanCodes);
    const current = readLocalRecords();
    const updated = current.map((rec) => {
      const inBatch = codeSet.has(rec.youth_code);
      return {
        ...rec,
        is_latest_batch: inBatch,
        week_label: inBatch && cleanLabel ? cleanLabel : rec.week_label,
        updated_at: inBatch ? now : rec.updated_at,
      };
    });
    writeLocalRecords(updated);
    return updated;
  },

  async batchUpdateWeekLabels(
    updates: Array<{ youth_code: string; week_label: string }>
  ): Promise<void> {
    if (updates.length === 0) return;

    if (supabaseClient) {
      // Group youth_codes by target week_label so we do at most 1 lightweight update query per distinct week
      const byLabel = new Map<string, string[]>();
      updates.forEach(({ youth_code, week_label }) => {
        const list = byLabel.get(week_label) || [];
        list.push(youth_code);
        byLabel.set(week_label, list);
      });

      for (const [label, codes] of byLabel.entries()) {
        const chunkSize = 200;
        for (let i = 0; i < codes.length; i += chunkSize) {
          const chunk = codes.slice(i, i + chunkSize);
          await supabaseClient
            .from('youth_visitation')
            .update({ week_label: label })
            .in('youth_code', chunk);
        }
      }
      return;
    }

    const map = new Map(updates.map((u) => [u.youth_code, u.week_label]));
    const current = readLocalRecords();
    const updated = current.map((rec) => {
      const nextLabel = map.get(rec.youth_code);
      return nextLabel !== undefined ? { ...rec, week_label: nextLabel } : rec;
    });
    writeLocalRecords(updated);
  },

  async fetchSettings(): Promise<AppSettings> {
    if (supabaseClient) {
      try {
        const { data, error } = await supabaseClient
          .from('raeena_settings')
          .select('admin_pin, servant_pins')
          .eq('id', 'default')
          .maybeSingle();

        if (!error && data) {
          return unpackSettings(data);
        }
      } catch {
        // Fallback gracefully
      }
    }
    return readLocalSettings();
  },

  async saveSettings(settings: AppSettings): Promise<AppSettings> {
    const cleanPhones: Record<string, string> = {};
    Object.entries(settings.servant_phones || {}).forEach(([name, phone]) => {
      const cleanName = name.trim();
      const normalized = normalizeUAEPhone(phone);
      if (cleanName && normalized) {
        cleanPhones[cleanName] = normalized;
      }
    });

    const cleanAdmins: Record<string, string> = {};
    Object.entries(settings.admin_accounts || {}).forEach(([name, pin]) => {
      const cleanName = name.trim();
      const cleanPin = String(pin ?? '').trim();
      if (cleanName && cleanPin) {
        cleanAdmins[cleanName] = cleanPin;
      }
    });
    if (Object.keys(cleanAdmins).length === 0) {
      cleanAdmins[DEFAULT_ADMIN_NAME] = settings.admin_pin || '1234';
    }

    const cleanAliases: Record<string, string> = {};
    Object.entries(settings.servant_aliases || {}).forEach(([oldName, targetName]) => {
      const cleanOld = oldName.trim();
      const cleanTarget = String(targetName ?? '').trim();
      if (cleanOld && cleanTarget && cleanOld !== cleanTarget) {
        cleanAliases[cleanOld] = cleanTarget;
      }
    });

    const cleanDismissedPairs = Array.from(
      new Set(
        (settings.dismissed_duplicate_pairs || [])
          .map((item) => String(item ?? '').trim())
          .filter(Boolean)
      )
    );

    const cleanServantPins: Record<string, string> = {};
    Object.entries(settings.servant_pins || {}).forEach(([key, val]) => {
      if (
        key !== TEMPLATES_SETTINGS_KEY &&
        key !== PHONES_SETTINGS_KEY &&
        key !== ADMINS_SETTINGS_KEY &&
        key !== WEEKLY_CONFIG_SETTINGS_KEY &&
        key !== SERVANT_ALIASES_SETTINGS_KEY &&
        key !== DISMISSED_PAIRS_SETTINGS_KEY &&
        typeof val === 'string'
      ) {
        cleanServantPins[key] = val;
      }
    });

    const primaryAdminPin = Object.values(cleanAdmins)[0] || settings.admin_pin || '1234';

    const cleanSettings: AppSettings = {
      admin_pin: primaryAdminPin,
      admin_accounts: cleanAdmins,
      servant_pins: cleanServantPins,
      servant_phones: cleanPhones,
      servant_aliases: cleanAliases,
      dismissed_duplicate_pairs: cleanDismissedPairs,
      whatsapp_templates:
        settings.whatsapp_templates && settings.whatsapp_templates.length > 0
          ? settings.whatsapp_templates
          : DEFAULT_WHATSAPP_TEMPLATES,
      servant_weekly_only:
        typeof settings.servant_weekly_only === 'boolean' ? settings.servant_weekly_only : true,
      servant_visible_week:
        (settings.servant_visible_week || '').trim() ||
        (settings.servant_weekly_only === false ? 'all' : 'latest_batch'),
      active_week_label: (settings.active_week_label || '').trim(),
    };

    writeLocalSettings(cleanSettings);

    if (supabaseClient) {
      try {
        const packedPins: Record<string, unknown> = {
          ...cleanSettings.servant_pins,
          [TEMPLATES_SETTINGS_KEY]: cleanSettings.whatsapp_templates,
          [PHONES_SETTINGS_KEY]: cleanSettings.servant_phones,
          [ADMINS_SETTINGS_KEY]: cleanSettings.admin_accounts,
          [SERVANT_ALIASES_SETTINGS_KEY]: cleanSettings.servant_aliases,
          [DISMISSED_PAIRS_SETTINGS_KEY]: cleanSettings.dismissed_duplicate_pairs,
          [WEEKLY_CONFIG_SETTINGS_KEY]: {
            servant_weekly_only: cleanSettings.servant_weekly_only,
            servant_visible_week: cleanSettings.servant_visible_week,
            active_week_label: cleanSettings.active_week_label,
          },
        };
        await supabaseClient.from('raeena_settings').upsert(
          {
            id: 'default',
            admin_pin: cleanSettings.admin_pin,
            servant_pins: packedPins,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'id' }
        );
      } catch {
        // Silently keep local copy if optional settings table doesn't exist
      }
    }
    return cleanSettings;
  },

  async renameServant(oldName: string, newName: string): Promise<void> {
    const cleanOld = oldName.trim();
    const cleanNew = newName.trim();
    if (!cleanOld || !cleanNew || cleanOld === cleanNew) return;

    const now = new Date().toISOString();
    if (supabaseClient) {
      const { error } = await supabaseClient
        .from('youth_visitation')
        .update({ servant_name: cleanNew, updated_at: now })
        .eq('servant_name', cleanOld);

      if (error) {
        throw new Error(`تعذر تحديث اسم الخادم في Supabase: ${error.message}`);
      }
      return;
    }

    const current = readLocalRecords();
    const updated = current.map((r) =>
      r.servant_name.trim() === cleanOld ? { ...r, servant_name: cleanNew, updated_at: now } : r
    );
    writeLocalRecords(updated);
  },

  async transferYouthToServant(youthCodes: string[], toServant: string): Promise<void> {
    const cleanTarget = toServant.trim();
    const cleanCodes = Array.from(new Set(youthCodes.map((c) => c.trim()).filter(Boolean)));
    if (!cleanTarget || cleanCodes.length === 0) return;

    const now = new Date().toISOString();
    if (supabaseClient) {
      const chunkSize = 200;
      for (let i = 0; i < cleanCodes.length; i += chunkSize) {
        const chunk = cleanCodes.slice(i, i + chunkSize);
        const { error } = await supabaseClient
          .from('youth_visitation')
          .update({ servant_name: cleanTarget, updated_at: now })
          .in('youth_code', chunk);
        if (error) {
          throw new Error(`تعذر نقل الشباب المحددين في Supabase: ${error.message}`);
        }
      }
      return;
    }

    const codeSet = new Set(cleanCodes);
    const current = readLocalRecords();
    const updated = current.map((r) =>
      codeSet.has(r.youth_code) ? { ...r, servant_name: cleanTarget, updated_at: now } : r
    );
    writeLocalRecords(updated);
  },

  async resetLocalSampleData(): Promise<YouthRecord[]> {
    const fresh = SAMPLE_YOUTH_RECORDS.map(sanitizeRecord);
    writeLocalRecords(fresh);
    return fresh;
  },
};

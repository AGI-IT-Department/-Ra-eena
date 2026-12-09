import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { AppSettings, CallHistoryEntry, YouthRecord } from '../types/visitation';
import { SAMPLE_YOUTH_RECORDS } from '../data/seedData';
import { normalizeUAEPhone } from '../utils/helpers';

const RAW_SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL as string | undefined)
  ?.trim()
  .replace(/^["']|["']$/g, '');
const RAW_SUPABASE_ANON_KEY = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)
  ?.trim()
  .replace(/^["']|["']$/g, '');

const LOCAL_RECORDS_KEY = 'raeena_youth_visitation_v1';
const LOCAL_SETTINGS_KEY = 'raeena_settings_v1';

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
  servant_pins: {},
};

function sanitizeRecord(raw: Partial<YouthRecord>): YouthRecord {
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
    call_history: Array.isArray(raw.call_history) ? (raw.call_history as CallHistoryEntry[]) : [],
    updated_at: String(raw.updated_at ?? new Date().toISOString()),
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
    const parsed = JSON.parse(raw);
    return {
      admin_pin: typeof parsed.admin_pin === 'string' && parsed.admin_pin ? parsed.admin_pin : '1234',
      servant_pins:
        parsed.servant_pins && typeof parsed.servant_pins === 'object' ? parsed.servant_pins : {},
    };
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
        .upsert(clean, { onConflict: 'youth_code' });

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

      // Upsert in chunks of 200 to stay well within payload limits
      const chunkSize = 200;
      for (let i = 0; i < upsertedRows.length; i += chunkSize) {
        const chunk = upsertedRows.slice(i, i + chunkSize).map(sanitizeRecord);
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

  async fetchSettings(): Promise<AppSettings> {
    if (supabaseClient) {
      try {
        const { data, error } = await supabaseClient
          .from('raeena_settings')
          .select('admin_pin, servant_pins')
          .eq('id', 'default')
          .maybeSingle();

        if (!error && data) {
          return {
            admin_pin: data.admin_pin || '1234',
            servant_pins: (data.servant_pins as Record<string, string>) || {},
          };
        }
      } catch {
        // Fallback gracefully if raeena_settings table isn't created yet
      }
    }
    return readLocalSettings();
  },

  async saveSettings(settings: AppSettings): Promise<AppSettings> {
    writeLocalSettings(settings);
    if (supabaseClient) {
      try {
        await supabaseClient.from('raeena_settings').upsert(
          {
            id: 'default',
            admin_pin: settings.admin_pin,
            servant_pins: settings.servant_pins,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'id' }
        );
      } catch {
        // Silently keep local copy if optional settings table doesn't exist
      }
    }
    return settings;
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

  async resetLocalSampleData(): Promise<YouthRecord[]> {
    const fresh = SAMPLE_YOUTH_RECORDS.map(sanitizeRecord);
    writeLocalRecords(fresh);
    return fresh;
  },
};

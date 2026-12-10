import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Archive,
  BarChart3,
  Check,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  Download,
  FileSpreadsheet,
  KeyRound,
  LogOut,
  MessageCircle,
  Phone,
  Search,
  Settings,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type {
  AdminTab,
  AppSettings,
  AuthSession,
  CustomWhatsAppTemplate,
  FilterKey,
  YouthRecord,
} from './types/visitation';
import { dataService } from './services/dataService';
import {
  buildPersonalWhatsAppUrl,
  buildPrayerListWhatsAppMessage,
  DEFAULT_WHATSAPP_TEMPLATES,
  getBirthdayInfo,
  getPriorityRank,
  isAbsentTwoToThreeWeeks,
  isArchivedRecord,
  isFollowUpDue,
  isMissingInfo,
  isNeglectedYouth,
  normalizeDigits,
  normalizeUAEPhone,
} from './utils/helpers';
import { exportVisitationExcel } from './utils/excel';
import { RaeenaLogo } from './components/RaeenaLogo';
import { LoginScreen } from './components/LoginScreen';
import { YouthCard } from './components/YouthCard';
import { WhatsAppModal } from './components/WhatsAppModal';
import { QuickUpdateModal, type YouthModalTab } from './components/QuickUpdateModal';
import { ServantsTab } from './components/ServantsTab';
import { ImportExportTab } from './components/ImportExportTab';
import { AnalyticsTab } from './components/AnalyticsTab';
import { SettingsTab } from './components/SettingsTab';
import { SupabaseSqlModal } from './components/SupabaseSqlModal';
import { ServantPinModal } from './components/ServantPinModal';
import { AddYouthModal } from './components/AddYouthModal';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';

const SESSION_STORAGE_KEY = 'raeena_auth_session_v1';

const FILTER_OPTIONS: Array<{ key: FilterKey; label: string; adminOnly?: boolean }> = [
  { key: 'all', label: 'الكل' },
  { key: 'due_followup', label: 'متابعات اليوم' },
  { key: 'neglected_14d', label: 'بدون تواصل +14 يوم' },
  { key: 'birthday_week', label: 'أعياد ميلاد الأسبوع' },
  { key: 'latest_batch', label: 'أحدث استيراد' },
  { key: 'absent_2_3', label: 'غياب 2-3 أسابيع' },
  { key: 'missing_info', label: 'بيانات ناقصة' },
  { key: 'visit_required', label: 'مطلوب زيارة' },
  { key: 'has_prayer', label: 'طلبات صلاة' },
  { key: 'archived', label: 'الأرشيف', adminOnly: true },
];

const ADMIN_NAV_ITEMS: Array<{ key: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { key: 'followup', label: 'المتابعة', icon: ClipboardList },
  { key: 'servants', label: 'الخدام', icon: Users },
  { key: 'import_export', label: 'إكسل', icon: FileSpreadsheet },
  { key: 'analytics', label: 'التحليلات', icon: BarChart3 },
  { key: 'settings', label: 'الإعدادات', icon: Settings },
];

function readStoredSession(): AuthSession | null {
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthSession;
    if (parsed.role === 'admin' || (parsed.role === 'servant' && parsed.servantName)) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export default function App() {
  const [records, setRecords] = useState<YouthRecord[]>([]);
  const [settings, setSettings] = useState<AppSettings>({
    admin_pin: '1234',
    servant_pins: {},
    servant_phones: {},
    whatsapp_templates: DEFAULT_WHATSAPP_TEMPLATES,
  });
  const [session, setSession] = useState<AuthSession | null>(() => readStoredSession());
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  // Navigation & Filters
  const [adminTab, setAdminTab] = useState<AdminTab>('followup');
  const [activeFilter, setActiveFilter] = useState<FilterKey>('all');
  const [neglectedDays, setNeglectedDays] = useState<number>(14);
  const [servantFilter, setServantFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Modals
  const [whatsappRecord, setWhatsappRecord] = useState<YouthRecord | null>(null);
  const [editingRecord, setEditingRecord] = useState<YouthRecord | null>(null);
  const [editingTab, setEditingTab] = useState<YouthModalTab>('details');
  const [savingRecord, setSavingRecord] = useState(false);
  const [sqlModalOpen, setSqlModalOpen] = useState(false);
  const [servantPinModalOpen, setServantPinModalOpen] = useState(false);
  const [addYouthModalOpen, setAddYouthModalOpen] = useState(false);
  const [addYouthDefaultServant, setAddYouthDefaultServant] = useState<string | undefined>(undefined);
  const [busyArchiveCode, setBusyArchiveCode] = useState<string | null>(null);

  // Toast feedback
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const isOnlineDb = dataService.isOnlineDatabase();

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const t = setTimeout(() => setToastMessage(null), 3200);
    return () => clearTimeout(t);
  }, [toastMessage]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const [fetchedRecords, fetchedSettings] = await Promise.all([
        dataService.fetchRecords(),
        dataService.fetchSettings(),
      ]);
      setRecords(fetchedRecords);
      setSettings(fetchedSettings);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'تعذر تحميل البيانات.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const distinctServants = useMemo(() => {
    const set = new Set<string>();
    Object.keys(settings.servant_pins || {}).forEach((name) => {
      const clean = name.trim();
      if (clean) set.add(clean);
    });
    Object.keys(settings.servant_phones || {}).forEach((name) => {
      const clean = name.trim();
      if (clean) set.add(clean);
    });
    records.forEach((r) => {
      const name = r.servant_name?.trim();
      if (name) set.add(name);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'ar'));
  }, [records, settings.servant_pins, settings.servant_phones]);

  const existingYouthCodes = useMemo(() => {
    return new Set(records.map((r) => r.youth_code));
  }, [records]);

  const handleLogin = (newSession: AuthSession) => {
    setSession(newSession);
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(newSession));
    setAdminTab('followup');
    setActiveFilter('all');
    setServantFilter('all');
    setSearchQuery('');
  };

  const handleLogout = () => {
    setSession(null);
    localStorage.removeItem(SESSION_STORAGE_KEY);
  };

  // Scope records by role (Servant ONLY sees their own active assigned youth — archived are hidden)
  const scopedRecords = useMemo(() => {
    if (!session) return [];
    if (session.role === 'servant' && session.servantName) {
      return records.filter(
        (r) => r.servant_name?.trim() === session.servantName && !isArchivedRecord(r)
      );
    }
    return records;
  }, [records, session]);

  // Base records respecting Admin servant dropdown if selected
  const metricBaseRecords = useMemo(() => {
    if (session?.role === 'admin' && servantFilter !== 'all') {
      return scopedRecords.filter((r) => r.servant_name?.trim() === servantFilter);
    }
    return scopedRecords;
  }, [scopedRecords, session, servantFilter]);

  const activeMetricBaseRecords = useMemo(
    () => metricBaseRecords.filter((r) => !isArchivedRecord(r)),
    [metricBaseRecords]
  );

  const archivedMetricBaseRecords = useMemo(
    () => metricBaseRecords.filter(isArchivedRecord),
    [metricBaseRecords]
  );

  const pendingArchiveRecords = useMemo(
    () => records.filter((r) => r.archive_status === 'pending_archive'),
    [records]
  );

  const topStats = useMemo(() => {
    return {
      total: activeMetricBaseRecords.length,
      missing: activeMetricBaseRecords.filter(isMissingInfo).length,
      absent2to3: activeMetricBaseRecords.filter(isAbsentTwoToThreeWeeks).length,
      visitRequired: activeMetricBaseRecords.filter((r) => r.visit_required === 'نعم').length,
      dueFollowUps: activeMetricBaseRecords.filter(isFollowUpDue).length,
      neglected14d: activeMetricBaseRecords.filter((r) => isNeglectedYouth(r, neglectedDays)).length,
      birthdayWeek: activeMetricBaseRecords.filter((r) =>
        Boolean(getBirthdayInfo(r.birth_date)?.isThisWeek)
      ).length,
      prayerRequests: activeMetricBaseRecords.filter((r) => Boolean(r.prayer_request?.trim())).length,
      archivedCount: archivedMetricBaseRecords.length,
    };
  }, [activeMetricBaseRecords, archivedMetricBaseRecords, neglectedDays]);

  // Apply filter pills, servant dropdown, search, and priority sorting
  const filteredRecords = useMemo(() => {
    const q = normalizeDigits(searchQuery).trim().toLowerCase();
    const isViewingArchive = activeFilter === 'archived' && session?.role === 'admin';
    const sourceRecords = isViewingArchive ? archivedMetricBaseRecords : activeMetricBaseRecords;

    return sourceRecords
      .filter((r) => {
        if (!isViewingArchive) {
          if (activeFilter === 'latest_batch' && !r.is_latest_batch) return false;
          if (activeFilter === 'due_followup' && !isFollowUpDue(r)) return false;
          if (activeFilter === 'neglected_14d' && !isNeglectedYouth(r, neglectedDays)) return false;
          if (activeFilter === 'birthday_week' && !getBirthdayInfo(r.birth_date)?.isThisWeek) {
            return false;
          }
          if (activeFilter === 'absent_2_3' && !isAbsentTwoToThreeWeeks(r)) return false;
          if (activeFilter === 'missing_info' && !isMissingInfo(r)) return false;
          if (activeFilter === 'visit_required' && r.visit_required !== 'نعم') return false;
          if (activeFilter === 'has_prayer' && !r.prayer_request?.trim()) return false;
        }

        if (q) {
          const hayName = (r.youth_name || '').toLowerCase();
          const hayCode = normalizeDigits(r.youth_code).toLowerCase();
          const hayPhone = normalizeDigits(r.phone).replace(/\D/g, '');
          const hayReason = (r.archive_reason || '').toLowerCase();
          const qDigits = q.replace(/\D/g, '');
          const matchName = hayName.includes(q);
          const matchCode = hayCode.includes(q);
          const matchPhone = qDigits.length >= 3 && hayPhone.includes(qDigits);
          const matchReason = isViewingArchive && hayReason.includes(q);
          if (!matchName && !matchCode && !matchPhone && !matchReason) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (isViewingArchive) {
          return (b.archived_at || b.updated_at || '').localeCompare(
            a.archived_at || a.updated_at || ''
          );
        }
        return (
          getPriorityRank(b) - getPriorityRank(a) || b.consecutive_absent - a.consecutive_absent
        );
      });
  }, [
    activeMetricBaseRecords,
    archivedMetricBaseRecords,
    activeFilter,
    neglectedDays,
    searchQuery,
    session,
  ]);

  const handleSaveRecord = async (
    updated: YouthRecord,
    options?: { keepOpen?: boolean; toastMessage?: string }
  ) => {
    setSavingRecord(true);
    try {
      const saved = await dataService.updateRecord(updated);
      setRecords((prev) => prev.map((r) => (r.youth_code === saved.youth_code ? saved : r)));
      if (options?.keepOpen) {
        setEditingRecord(saved);
      } else {
        setEditingRecord(null);
      }
      showToast(options?.toastMessage || `تم حفظ تحديث بيانات ${saved.youth_name} بنجاح.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر حفظ التحديث.');
    } finally {
      setSavingRecord(false);
    }
  };

  const handleApproveArchive = async (record: YouthRecord) => {
    setBusyArchiveCode(record.youth_code);
    try {
      const nowIso = new Date().toISOString();
      const today = nowIso.slice(0, 10);
      const updated: YouthRecord = {
        ...record,
        archive_status: 'archived',
        archived_at: today,
        call_history: [
          {
            date: nowIso,
            eventDate: today,
            servant: 'أمين الخدمة',
            type: 'note',
            note: `تمت الموافقة على نقل الشاب للأرشيف${record.archive_reason ? ` — السبب: ${record.archive_reason}` : ''}`,
          },
          ...(record.call_history || []),
        ],
        updated_at: nowIso,
      };
      const saved = await dataService.updateRecord(updated);
      setRecords((prev) => prev.map((r) => (r.youth_code === saved.youth_code ? saved : r)));
      showToast(`تمت الموافقة ونقل ${saved.youth_name} إلى الأرشيف.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر أرشفة الشاب.');
    } finally {
      setBusyArchiveCode(null);
    }
  };

  const handleRejectArchive = async (record: YouthRecord) => {
    setBusyArchiveCode(record.youth_code);
    try {
      const nowIso = new Date().toISOString();
      const today = nowIso.slice(0, 10);
      const updated: YouthRecord = {
        ...record,
        archive_status: 'active',
        archive_reason: '',
        archive_requested_by: '',
        archive_requested_at: '',
        archived_at: '',
        call_history: [
          {
            date: nowIso,
            eventDate: today,
            servant: 'أمين الخدمة',
            type: 'note',
            note: 'تم رفض طلب الأرشفة وإبقاء الشاب في قائمة المتابعة النشطة',
          },
          ...(record.call_history || []),
        ],
        updated_at: nowIso,
      };
      const saved = await dataService.updateRecord(updated);
      setRecords((prev) => prev.map((r) => (r.youth_code === saved.youth_code ? saved : r)));
      showToast(`تم رفض طلب أرشفة ${saved.youth_name} وإبقائه في القائمة.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر تحديث الطلب.');
    } finally {
      setBusyArchiveCode(null);
    }
  };

  const handleRestoreArchived = async (record: YouthRecord) => {
    setBusyArchiveCode(record.youth_code);
    try {
      const nowIso = new Date().toISOString();
      const today = nowIso.slice(0, 10);
      const updated: YouthRecord = {
        ...record,
        archive_status: 'active',
        archive_reason: '',
        archive_requested_by: '',
        archive_requested_at: '',
        archived_at: '',
        call_history: [
          {
            date: nowIso,
            eventDate: today,
            servant: 'أمين الخدمة',
            type: 'note',
            note: 'تمت استعادة الشاب من الأرشيف إلى قائمة المتابعة النشطة',
          },
          ...(record.call_history || []),
        ],
        updated_at: nowIso,
      };
      const saved = await dataService.updateRecord(updated);
      setRecords((prev) => prev.map((r) => (r.youth_code === saved.youth_code ? saved : r)));
      showToast(`تمت استعادة ${saved.youth_name} إلى قائمة المتابعة بنجاح.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر استعادة الشاب من الأرشيف.');
    } finally {
      setBusyArchiveCode(null);
    }
  };

  const handleLogWhatsAppSent = async (record: YouthRecord, templateTitle: string) => {
    const actor =
      session?.role === 'servant' && session.servantName ? session.servantName : 'أمين الخدمة';
    const updated: YouthRecord = {
      ...record,
      call_history: [
        {
          date: new Date().toISOString(),
          eventDate: new Date().toISOString().slice(0, 10),
          servant: actor,
          type: 'whatsapp',
          note: `تم إرسال رسالة واتساب (${templateTitle})`,
        },
        ...(record.call_history || []),
      ],
      updated_at: new Date().toISOString(),
    };
    try {
      const saved = await dataService.updateRecord(updated);
      setRecords((prev) => prev.map((r) => (r.youth_code === saved.youth_code ? saved : r)));
      if (editingRecord?.youth_code === saved.youth_code) {
        setEditingRecord(saved);
      }
      showToast(`تم تسجيل تواصل واتساب مع ${saved.youth_name}.`);
    } catch {
      // Non-blocking
    }
  };

  const handleApplyImport = async (
    mergedAll: YouthRecord[],
    upsertedRows: YouthRecord[],
    markAsLatest: boolean
  ) => {
    const updatedList = await dataService.applyRollingImport(mergedAll, upsertedRows, markAsLatest);
    setRecords(updatedList);
  };

  const handleUpdateServantPin = async (servantName: string, newPin: string) => {
    const nextSettings: AppSettings = {
      ...settings,
      servant_pins: { ...settings.servant_pins, [servantName]: newPin },
    };
    const saved = await dataService.saveSettings(nextSettings);
    setSettings(saved);
    showToast(`تم تحديث الرقم السري للخادم ${servantName}.`);
  };

  const handleUpdateServantPhone = async (servantName: string, newPhone: string) => {
    const normalized = normalizeUAEPhone(newPhone);
    const nextPhones = { ...(settings.servant_phones || {}) };
    if (normalized) {
      nextPhones[servantName] = normalized;
    } else {
      delete nextPhones[servantName];
    }
    const saved = await dataService.saveSettings({
      ...settings,
      servant_phones: nextPhones,
    });
    setSettings(saved);
    showToast(
      normalized
        ? `تم حفظ رقم تليفون الخادم ${servantName} بنجاح.`
        : `تم مسح رقم تليفون الخادم ${servantName}.`
    );
  };

  const handleUpdateServantAccount = async (
    oldName: string,
    updates: { newName: string; newPhone: string; newPin?: string }
  ) => {
    const cleanNewName = updates.newName.trim();
    const renamed = cleanNewName && cleanNewName !== oldName;
    const normalizedPhone = normalizeUAEPhone(updates.newPhone);
    const oldPhone = normalizeUAEPhone(settings.servant_phones?.[oldName] || '');
    const phoneChanged = normalizedPhone !== oldPhone;

    if (renamed) {
      await dataService.renameServant(oldName, cleanNewName);
      setRecords((prev) =>
        prev.map((r) =>
          r.servant_name.trim() === oldName ? { ...r, servant_name: cleanNewName } : r
        )
      );
    }

    const nextPins = { ...settings.servant_pins };
    const existingPin = nextPins[oldName] || '0000';
    if (renamed) {
      delete nextPins[oldName];
    }
    nextPins[cleanNewName] = updates.newPin || existingPin;

    const nextPhones = { ...(settings.servant_phones || {}) };
    if (renamed) {
      delete nextPhones[oldName];
    }
    if (normalizedPhone) {
      nextPhones[cleanNewName] = normalizedPhone;
    } else {
      delete nextPhones[cleanNewName];
    }

    const savedSettings = await dataService.saveSettings({
      ...settings,
      servant_pins: nextPins,
      servant_phones: nextPhones,
    });
    setSettings(savedSettings);

    if (renamed && session?.role === 'servant') {
      const nextSession: AuthSession = { role: 'servant', servantName: cleanNewName };
      setSession(nextSession);
      localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(nextSession));
    }

    const changedParts: string[] = [];
    if (phoneChanged) changedParts.push('رقم التليفون');
    if (renamed) changedParts.push(`الاسم إلى «${cleanNewName}»`);
    if (updates.newPin) changedParts.push('الرقم السري');

    showToast(
      changedParts.length > 0
        ? `تم تحديث ${changedParts.join(' و')} بنجاح.`
        : 'تم حفظ بيانات حسابك بنجاح.'
    );
  };

  const handleAddServant = async (servantName: string, pin: string, phone?: string) => {
    const cleanName = servantName.trim();
    const normalizedPhone = normalizeUAEPhone(phone || '');
    const nextPhones = { ...(settings.servant_phones || {}) };
    if (normalizedPhone) {
      nextPhones[cleanName] = normalizedPhone;
    }
    const nextSettings: AppSettings = {
      ...settings,
      servant_pins: { ...settings.servant_pins, [cleanName]: pin || '0000' },
      servant_phones: nextPhones,
    };
    const saved = await dataService.saveSettings(nextSettings);
    setSettings(saved);
    showToast(`تمت إضافة الخادم ${cleanName} بنجاح.`);
  };

  const handleRemoveServant = async (servantName: string) => {
    const nextPins = { ...settings.servant_pins };
    delete nextPins[servantName];
    const nextPhones = { ...(settings.servant_phones || {}) };
    delete nextPhones[servantName];
    const saved = await dataService.saveSettings({
      ...settings,
      servant_pins: nextPins,
      servant_phones: nextPhones,
    });
    setSettings(saved);
    showToast(`تم حذف الخادم ${servantName}.`);
  };

  const handleAddYouth = async (newRecord: YouthRecord) => {
    setSavingRecord(true);
    try {
      const saved = await dataService.updateRecord(newRecord);
      setRecords((prev) => [saved, ...prev]);

      // Ensure brand-new servant name is also registered in servant_pins
      const sName = saved.servant_name?.trim();
      if (sName && !settings.servant_pins[sName]) {
        const nextSettings = await dataService.saveSettings({
          ...settings,
          servant_pins: { ...settings.servant_pins, [sName]: '0000' },
        });
        setSettings(nextSettings);
      }

      setAddYouthModalOpen(false);
      setAddYouthDefaultServant(undefined);
      showToast(`تمت إضافة الشاب ${saved.youth_name} لقائمة الافتقاد بنجاح.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر إضافة الشاب.');
    } finally {
      setSavingRecord(false);
    }
  };

  const handleTransferServantYouth = async (
    fromServant: string,
    toServant: string,
    youthCodes: string[]
  ) => {
    const fromClean = fromServant.trim();
    const toClean = toServant.trim();
    const cleanCodes = Array.from(new Set(youthCodes.map((c) => c.trim()).filter(Boolean)));
    if (!fromClean || !toClean || fromClean === toClean || cleanCodes.length === 0) return;

    const codeSet = new Set(cleanCodes);
    const movingRecords = records.filter((r) => codeSet.has(r.youth_code));
    await dataService.transferYouthToServant(cleanCodes, toClean);
    setRecords((prev) =>
      prev.map((r) => (codeSet.has(r.youth_code) ? { ...r, servant_name: toClean } : r))
    );

    if (movingRecords.length === 1) {
      showToast(`تم نقل «${movingRecords[0].youth_name}» من «${fromClean}» إلى «${toClean}» بنجاح.`);
    } else {
      showToast(`تم نقل ${movingRecords.length} شاب من «${fromClean}» إلى «${toClean}» بنجاح.`);
    }
  };

  const handleUpdateTemplates = async (templates: CustomWhatsAppTemplate[]) => {
    const nextSettings: AppSettings = {
      ...settings,
      whatsapp_templates: templates,
    };
    const saved = await dataService.saveSettings(nextSettings);
    setSettings(saved);
    showToast('تم حفظ قوالب رسائل واتساب بنجاح.');
  };

  const handleUpdateAdminPin = async (newPin: string) => {
    const nextSettings: AppSettings = { ...settings, admin_pin: newPin };
    const saved = await dataService.saveSettings(nextSettings);
    setSettings(saved);
    showToast('تم تحديث الرقم السري لأمين الخدمة بنجاح.');
  };

  const handleResetSampleData = async () => {
    const fresh = await dataService.resetLocalSampleData();
    setRecords(fresh);
    showToast('تمت استعادة البيانات التجريبية بنجاح.');
  };

  // Loading Screen
  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6 text-center">
        <RaeenaLogo size={64} className="mb-4 animate-pulse" />
        <p className="text-base font-bold text-blue-950">جاري تحميل نظام راعِينا...</p>
      </div>
    );
  }

  // Unauthenticated View
  if (!session) {
    return (
      <>
        <LoginScreen
          servants={distinctServants}
          settings={settings}
          isLocalPreview={!isOnlineDb}
          onLogin={handleLogin}
        />
        <OfflineIndicator />
      </>
    );
  }

  const isAdmin = session.role === 'admin';
  const actorDisplayName = isAdmin ? 'أمين الخدمة' : session.servantName || 'خادم';

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Local Preview Subtle Top Banner (non-sticky so mobile sticky chrome stays < 15%) */}
      {!isOnlineDb && (
        <div className="bg-amber-50 border-b border-amber-200/80 px-4 py-1.5 text-center text-xs font-medium text-amber-900 flex items-center justify-center gap-3 flex-wrap">
          <span>وضع المعاينة المحلي - اربط Supabase للمزامنة الأونلاين</span>
          {isAdmin && (
            <button
              type="button"
              onClick={() => setSqlModalOpen(true)}
              className="underline font-bold text-blue-900 hover:text-blue-700 cursor-pointer"
            >
              إعداد SQL
            </button>
          )}
        </div>
      )}

      {/* Main Responsive Shell: Desktop RTL Sidebar + Fluid Content Canvas */}
      <div className="flex-1 flex flex-col lg:flex-row">
        {/* Desktop Sidebar (Admin & Servant) */}
        <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-white border-l border-slate-200/90 sticky top-0 h-screen">
          <div className="p-5 border-b border-slate-100 flex items-center gap-3">
            <RaeenaLogo size={42} className="rounded-xl shrink-0" />
            <div className="min-w-0">
              <p className="text-base font-extrabold text-blue-950 leading-tight truncate">
                راعِينا <span className="text-amber-600 font-bold text-sm">Ra&apos;eena</span>
              </p>
              <p className="text-[11px] text-slate-500 truncate mt-0.5">
                {isAdmin ? 'لوحة أمين الخدمة' : `الخادم: ${actorDisplayName}`}
              </p>
            </div>
          </div>

          <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
            {isAdmin ? (
              ADMIN_NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = adminTab === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setAdminTab(item.key)}
                    className={`w-full min-h-[44px] flex items-center gap-3 px-3.5 rounded-xl text-sm font-bold transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-blue-900 text-white'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })
            ) : (
              <div className="px-3.5 py-2.5 rounded-xl bg-blue-900 text-white text-sm font-bold flex items-center gap-3">
                <ClipboardList className="w-4 h-4 shrink-0" />
                <span>قائمة افتقاد شبابي</span>
              </div>
            )}
          </nav>

          <div className="p-4 border-t border-slate-100 space-y-2.5">
            {!isAdmin && (
              <button
                type="button"
                onClick={() => setServantPinModalOpen(true)}
                className="w-full min-h-[44px] flex items-center justify-center gap-2 rounded-xl border border-blue-900/20 bg-blue-900/5 text-xs font-bold text-blue-900 hover:bg-blue-900/10 transition-colors cursor-pointer"
              >
                <KeyRound className="w-4 h-4 shrink-0" />
                <span>تعديل بياناتي ورقمي السري</span>
              </button>
            )}
            <PWAInstallButton variant="full" />
            <button
              type="button"
              onClick={handleLogout}
              className="w-full min-h-[44px] flex items-center justify-center gap-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4 shrink-0" />
              <span>تسجيل الخروج</span>
            </button>
          </div>
        </aside>

        {/* Mobile Sticky Top Header (Compact 52px) */}
        <header className="lg:hidden sticky top-0 z-30 h-[52px] bg-white/95 backdrop-blur-md border-b border-slate-200/90 px-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <RaeenaLogo size={32} className="rounded-lg shrink-0" />
            <div className="min-w-0">
              <p className="text-sm font-extrabold text-blue-950 truncate leading-tight">
                راعِينا <span className="text-amber-600 font-semibold text-xs">· {actorDisplayName}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {!isAdmin && (
              <button
                type="button"
                onClick={() => setServantPinModalOpen(true)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-blue-900 hover:bg-blue-900/5 cursor-pointer"
                aria-label="تغيير الرقم السري"
                title="تغيير الرقم السري"
              >
                <KeyRound className="w-4 h-4" />
              </button>
            )}
            <PWAInstallButton variant="compact" />
            <button
              type="button"
              onClick={handleLogout}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100 cursor-pointer"
              aria-label="تسجيل الخروج"
              title="تسجيل الخروج"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Main Content Viewport */}
        <main className={`flex-1 min-w-0 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-7 ${isAdmin ? 'pb-24 lg:pb-10' : 'pb-10'}`}>
          {loadError && (
            <div className="mb-5 rounded-2xl bg-rose-50 border border-rose-200 p-4 flex items-center justify-between gap-3 text-sm text-rose-800">
              <span>{loadError}</span>
              <button
                type="button"
                onClick={() => void loadData()}
                className="px-3 py-1.5 rounded-lg bg-rose-700 text-white text-xs font-bold shrink-0 cursor-pointer"
              >
                إعادة المحاولة
              </button>
            </div>
          )}

          {/* FOLLOW-UP VIEW (Servant default + Admin 'followup' tab) */}
          {(!isAdmin || adminTab === 'followup') && (
            <div className="space-y-5">
              {/* Header row */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">
                    {isAdmin ? 'متابعة افتقاد الشباب' : `شبابي للمتابعة — ${actorDisplayName}`}
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                    اضغط على أي بطاقة للتواصل السريع عبر واتساب أو الاتصال أو تحديث بيانات الشاب
                  </p>
                </div>

                {isAdmin ? (
                  <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
                    <button
                      type="button"
                      onClick={() => {
                        setAddYouthDefaultServant(servantFilter !== 'all' ? servantFilter : undefined);
                        setAddYouthModalOpen(true);
                      }}
                      className="min-h-[44px] flex items-center gap-2 rounded-xl bg-blue-900 px-4 text-xs sm:text-sm font-bold text-white hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <UserPlus className="w-4 h-4 shrink-0" />
                      <span>إضافة شاب</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        exportVisitationExcel(filteredRecords, 'راعينا_تصدير_سريع');
                        showToast(`تم تصدير ${filteredRecords.length} سجل إلى ملف Excel.`);
                      }}
                      disabled={filteredRecords.length === 0}
                      className="min-h-[44px] flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-xs sm:text-sm font-bold text-blue-900 hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Download className="w-4 h-4 shrink-0" />
                      <span>تصدير ({filteredRecords.length})</span>
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setServantPinModalOpen(true)}
                    className="min-h-[44px] self-start sm:self-auto flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-xs sm:text-sm font-bold text-blue-900 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <KeyRound className="w-4 h-4 shrink-0" />
                    <span>تعديل بياناتي ورقمي السري</span>
                  </button>
                )}
              </div>

              {/* Subtle Phone Registration Nudge for Servants who haven't saved their phone yet */}
              {!isAdmin && session.servantName && !settings.servant_phones?.[session.servantName] && (
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50/75 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2.5 text-emerald-950">
                    <Phone className="w-4 h-4 text-emerald-700 shrink-0" />
                    <p className="text-xs sm:text-sm font-semibold">
                      رقم تليفونك غير مسجل بعد — سجّله الآن ليتمكن أمين الخدمة من التواصل معك على واتساب بسهولة
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setServantPinModalOpen(true)}
                    className="min-h-[38px] px-3.5 rounded-xl bg-emerald-700 text-white text-xs font-bold hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto cursor-pointer"
                  >
                    تسجيل رقمي الآن
                  </button>
                </div>
              )}

              {/* Pending Archive Requests Approval Banner (Admin only) */}
              {isAdmin && pendingArchiveRecords.length > 0 && (
                <section
                  aria-label="طلبات أرشفة بانتظار الموافقة"
                  className="rounded-2xl border border-amber-300 bg-amber-50/90 p-4 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-amber-950">
                      <Archive className="w-4 h-4 text-amber-700 shrink-0" />
                      <h2 className="text-sm font-extrabold">
                        طلبات نقل للأرشيف بانتظار موافقتك ({pendingArchiveRecords.length})
                      </h2>
                    </div>
                    <span className="text-[11px] font-semibold text-amber-800">
                      الموافقة تخفي الشاب من قائمة الخادم وتحتفظ به في الأرشيف
                    </span>
                  </div>

                  <div className="space-y-2">
                    {pendingArchiveRecords.map((req) => {
                      const isBusy = busyArchiveCode === req.youth_code;
                      return (
                        <div
                          key={req.youth_code}
                          className="rounded-xl bg-white border border-amber-200/90 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingTab('details');
                                  setEditingRecord(req);
                                }}
                                className="text-sm font-bold text-blue-950 hover:underline cursor-pointer"
                              >
                                {req.youth_name}
                              </button>
                              <span className="text-xs text-slate-500">
                                · الخادم: <strong className="text-slate-700">{req.archive_requested_by || req.servant_name}</strong>
                              </span>
                            </div>
                            <p className="text-xs text-amber-900">
                              <span className="font-bold">السبب:</span> {req.archive_reason || 'غير محدد'}
                            </p>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleApproveArchive(req)}
                              className="min-h-[40px] px-3.5 rounded-xl bg-rose-700 text-white text-xs font-bold hover:bg-rose-800 disabled:opacity-60 transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5 shrink-0" />
                              <span>{isBusy ? 'جاري...' : 'موافقة وأرشفة'}</span>
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleRejectArchive(req)}
                              className="min-h-[40px] px-3.5 rounded-xl border border-slate-300 bg-white text-slate-700 text-xs font-bold hover:bg-slate-50 disabled:opacity-60 transition-colors whitespace-nowrap cursor-pointer"
                            >
                              رفض
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* Top 4 Stats Cards */}
              <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4" aria-label="إحصائيات الافتقاد">
                <button
                  type="button"
                  onClick={() => setActiveFilter('all')}
                  className={`text-right rounded-2xl border p-4 transition-all cursor-pointer ${
                    activeFilter === 'all'
                      ? 'bg-blue-900 text-white border-blue-900 shadow-xs'
                      : 'bg-white text-slate-900 border-slate-200/90 hover:border-slate-300'
                  }`}
                >
                  <p className={`text-xs font-medium ${activeFilter === 'all' ? 'text-blue-100' : 'text-slate-500'}`}>
                    إجمالي الشباب
                  </p>
                  <p className="text-2xl sm:text-3xl font-extrabold tabular-nums mt-1">
                    {topStats.total}
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveFilter('missing_info')}
                  className={`text-right rounded-2xl border p-4 transition-all cursor-pointer ${
                    activeFilter === 'missing_info'
                      ? 'bg-amber-600 text-white border-amber-600 shadow-xs'
                      : 'bg-white text-slate-900 border-slate-200/90 hover:border-slate-300'
                  }`}
                >
                  <p className={`text-xs font-medium ${activeFilter === 'missing_info' ? 'text-amber-50' : 'text-slate-500'}`}>
                    بيانات ناقصة
                  </p>
                  <p
                    className={`text-2xl sm:text-3xl font-extrabold tabular-nums mt-1 ${
                      activeFilter === 'missing_info' ? 'text-white' : 'text-amber-700'
                    }`}
                  >
                    {topStats.missing}
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveFilter('absent_2_3')}
                  className={`text-right rounded-2xl border p-4 transition-all cursor-pointer ${
                    activeFilter === 'absent_2_3'
                      ? 'bg-blue-900 text-white border-blue-900 shadow-xs'
                      : 'bg-white text-slate-900 border-slate-200/90 hover:border-slate-300'
                  }`}
                >
                  <p className={`text-xs font-medium ${activeFilter === 'absent_2_3' ? 'text-blue-100' : 'text-slate-500'}`}>
                    غياب 2–3 أسابيع
                  </p>
                  <p
                    className={`text-2xl sm:text-3xl font-extrabold tabular-nums mt-1 ${
                      activeFilter === 'absent_2_3' ? 'text-white' : 'text-blue-950'
                    }`}
                  >
                    {topStats.absent2to3}
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveFilter('visit_required')}
                  className={`text-right rounded-2xl border p-4 transition-all cursor-pointer ${
                    activeFilter === 'visit_required'
                      ? 'bg-rose-700 text-white border-rose-700 shadow-xs'
                      : 'bg-white text-slate-900 border-slate-200/90 hover:border-slate-300'
                  }`}
                >
                  <p className={`text-xs font-medium ${activeFilter === 'visit_required' ? 'text-rose-100' : 'text-slate-500'}`}>
                    زيارات منزلية مطلوبة
                  </p>
                  <p
                    className={`text-2xl sm:text-3xl font-extrabold tabular-nums mt-1 ${
                      activeFilter === 'visit_required' ? 'text-white' : 'text-rose-700'
                    }`}
                  >
                    {topStats.visitRequired}
                  </p>
                </button>
              </section>

              {/* Search, Admin Servant Dropdown & Smart Filter Controls */}
              <section className="space-y-3">
                <div className="flex flex-col sm:flex-row gap-3">
                  <div className="relative flex-1">
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="ابحث باسم الشاب، كود الشاب، أو رقم التليفون..."
                      className="w-full min-h-[46px] rounded-xl border border-slate-200 bg-white pr-11 pl-10 text-sm text-slate-900 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/15"
                    />
                    <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        className="absolute left-2.5 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                        aria-label="مسح البحث"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  {isAdmin && (
                    <div className="relative sm:w-56 shrink-0">
                      <select
                        value={servantFilter}
                        onChange={(e) => setServantFilter(e.target.value)}
                        aria-label="تصفية حسب الخادم"
                        className="w-full min-h-[46px] appearance-none rounded-xl border border-slate-200 bg-white pr-4 pl-10 text-sm font-semibold text-slate-800 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/15"
                      >
                        <option value="all">كل الخدام ({distinctServants.length})</option>
                        {distinctServants.map((name) => (
                          <option key={name} value={name}>
                            {name}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="w-4 h-4 text-slate-500 pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2" />
                    </div>
                  )}
                </div>

                {/* Interactive Filter Wrapped Bar (All options cleanly visible on desktop & mobile) */}
                <div
                  role="group"
                  aria-label="فلاتر الافتقاد السريعة"
                  className="flex flex-wrap items-center gap-2"
                >
                  {FILTER_OPTIONS.filter((f) => !f.adminOnly || isAdmin).map((f) => {
                    const active = activeFilter === f.key;
                    const displayLabel =
                      f.key === 'neglected_14d' ? `بدون تواصل (+${neglectedDays} يوم)` : f.label;
                    const countBadge =
                      f.key === 'due_followup' && topStats.dueFollowUps > 0
                        ? topStats.dueFollowUps
                        : f.key === 'neglected_14d' && topStats.neglected14d > 0
                        ? topStats.neglected14d
                        : f.key === 'birthday_week' && topStats.birthdayWeek > 0
                        ? topStats.birthdayWeek
                        : f.key === 'has_prayer' && topStats.prayerRequests > 0
                        ? topStats.prayerRequests
                        : f.key === 'archived' && topStats.archivedCount > 0
                        ? topStats.archivedCount
                        : null;

                    const badgeStyle = active
                      ? 'bg-white/20 text-white'
                      : f.key === 'due_followup'
                      ? 'bg-amber-100 text-amber-800'
                      : f.key === 'neglected_14d'
                      ? 'bg-rose-100 text-rose-800'
                      : f.key === 'birthday_week'
                      ? 'bg-emerald-100 text-emerald-800'
                      : f.key === 'archived'
                      ? 'bg-slate-200 text-slate-700'
                      : 'bg-indigo-100 text-indigo-800';

                    return (
                      <button
                        key={f.key}
                        type="button"
                        onClick={() => setActiveFilter(f.key)}
                        className={`min-h-[38px] px-3.5 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-colors flex items-center gap-1.5 cursor-pointer ${
                          active
                            ? f.key === 'archived'
                              ? 'bg-slate-800 text-white'
                              : 'bg-blue-900 text-white'
                            : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        <span>{displayLabel}</span>
                        {countBadge !== null && (
                          <span
                            className={`text-[11px] font-extrabold tabular-nums px-1.5 py-0.5 rounded-md ${badgeStyle}`}
                          >
                            {countBadge}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Customizable Days Picker when "No Contact" filter is active */}
                {activeFilter === 'neglected_14d' && (
                  <div className="rounded-2xl border border-rose-200/90 bg-rose-50/70 p-3.5 sm:p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    <div>
                      <p className="text-xs sm:text-sm font-extrabold text-rose-950">
                        عرض الشباب الذين لم يتم التواصل معهم منذ {neglectedDays} يوم أو أكثر
                      </p>
                      <p className="text-[11px] sm:text-xs text-rose-800/85 mt-0.5">
                        اختر عدد الأيام من الأزرار الجاهزة أو اكتب أي عدد أيام تريده للتصفية الفورية
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {[3, 7, 14, 21, 30, 60].map((days) => {
                        const isSelected = neglectedDays === days;
                        return (
                          <button
                            key={days}
                            type="button"
                            onClick={() => setNeglectedDays(days)}
                            className={`min-h-[36px] px-3 rounded-xl text-xs font-bold tabular-nums transition-colors cursor-pointer ${
                              isSelected
                                ? 'bg-rose-700 text-white'
                                : 'bg-white border border-rose-200 text-rose-900 hover:bg-rose-100/70'
                            }`}
                          >
                            {days} {days <= 10 ? 'أيام' : 'يوم'}
                          </button>
                        );
                      })}

                      <div className="flex items-center gap-1.5 bg-white border border-rose-200 rounded-xl px-2.5 min-h-[36px]">
                        <label
                          htmlFor="custom-neglected-days"
                          className="text-[11px] font-bold text-slate-600 whitespace-nowrap"
                        >
                          مدة مخصصة:
                        </label>
                        <input
                          id="custom-neglected-days"
                          type="number"
                          min={1}
                          max={365}
                          dir="ltr"
                          value={neglectedDays}
                          onChange={(e) => {
                            const parsed = parseInt(normalizeDigits(e.target.value), 10);
                            if (Number.isFinite(parsed) && parsed >= 1) {
                              setNeglectedDays(Math.min(365, parsed));
                            }
                          }}
                          className="w-14 text-center font-code text-xs font-bold text-rose-900 focus:outline-none"
                        />
                        <span className="text-[11px] font-semibold text-slate-500">يوم</span>
                      </div>
                    </div>
                  </div>
                )}
              </section>

              {/* Share Prayer List Action Bar when Prayer Filter is Active */}
              {activeFilter === 'has_prayer' && filteredRecords.length > 0 && (() => {
                const prayerWaUrl = buildPersonalWhatsAppUrl(
                  null,
                  buildPrayerListWhatsAppMessage(filteredRecords)
                );
                return (
                  <div className="rounded-2xl border border-indigo-200 bg-indigo-50/70 p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-bold text-indigo-950">
                        قائمة طلبات الصلاة ({filteredRecords.length} طلبة)
                      </p>
                      <p className="text-xs text-indigo-800/80 mt-0.5">
                        يمكنك مشاركة قائمة طلبات الصلاة كاملة مع جروب الخدام أو أبونا عبر الواتساب الشخصي
                      </p>
                    </div>
                    <a
                      href={prayerWaUrl}
                      target={prayerWaUrl.startsWith('http') ? '_blank' : undefined}
                      rel={prayerWaUrl.startsWith('http') ? 'noopener noreferrer' : undefined}
                      className="min-h-[42px] px-4 rounded-xl bg-emerald-600 text-white text-xs sm:text-sm font-bold hover:bg-emerald-700 transition-colors flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
                    >
                      <MessageCircle className="w-4 h-4 shrink-0" />
                      <span>إرسال قائمة الصلاة واتساب</span>
                    </a>
                  </div>
                );
              })()}

              {/* Results Count & Youth Cards Grid */}
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span className="tabular-nums">
                  {activeFilter === 'archived' ? (
                    <>
                      عرض <strong className="text-slate-800">{filteredRecords.length}</strong> من أصل{' '}
                      <strong className="text-slate-800">{archivedMetricBaseRecords.length}</strong> شاب في الأرشيف
                    </>
                  ) : (
                    <>
                      عرض <strong className="text-slate-800">{filteredRecords.length}</strong> من أصل{' '}
                      <strong className="text-slate-800">{activeMetricBaseRecords.length}</strong> شاب نشط
                    </>
                  )}
                </span>
                {(activeFilter !== 'all' || searchQuery || servantFilter !== 'all') && (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveFilter('all');
                      setSearchQuery('');
                      setServantFilter('all');
                    }}
                    className="text-blue-900 font-semibold hover:underline cursor-pointer"
                  >
                    إعادة ضبط الفلاتر
                  </button>
                )}
              </div>

              {filteredRecords.length === 0 ? (
                <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
                  <ClipboardList className="w-10 h-10 text-slate-300 mx-auto mb-3" />
                  <p className="text-base font-bold text-slate-800">
                    {activeFilter === 'archived'
                      ? 'الأرشيف فارغ حالياً'
                      : 'لا توجد سجلات مطابقة للفلتر الحالي'}
                  </p>
                  <p className="text-xs sm:text-sm text-slate-500 mt-1">
                    {activeFilter === 'archived'
                      ? 'أي شاب تتم الموافقة على أرشفته سيظهر هنا ويمكنك استعادته في أي وقت.'
                      : 'جرّب مسح كلمة البحث أو اختيار فلتر «الكل» لعرض جميع الشباب.'}
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {filteredRecords.map((record) => (
                    <YouthCard
                      key={record.youth_code}
                      record={record}
                      isAdmin={isAdmin}
                      onOpenWhatsApp={(rec) => setWhatsappRecord(rec)}
                      onOpenQuickUpdate={(rec) => {
                        setEditingTab('details');
                        setEditingRecord(rec);
                      }}
                      onOpenFollowUpLog={(rec) => {
                        setEditingTab('timeline');
                        setEditingRecord(rec);
                      }}
                      onRestoreArchived={isAdmin ? handleRestoreArchived : undefined}
                      onContactSaved={(name) =>
                        showToast(`تم تنزيل جهة اتصال ${name} — اضغط «فتح» لحفظها في جهات الاتصال.`)
                      }
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ADMIN SERVANTS TAB */}
          {isAdmin && adminTab === 'servants' && (
            <ServantsTab
              records={records}
              settings={settings}
              allServants={distinctServants}
              onUpdateServantPin={handleUpdateServantPin}
              onUpdateServantPhone={handleUpdateServantPhone}
              onAddServant={handleAddServant}
              onRemoveServant={handleRemoveServant}
              onTransferServantYouth={handleTransferServantYouth}
              onOpenAddYouthForServant={(servantName) => {
                setAddYouthDefaultServant(servantName);
                setAddYouthModalOpen(true);
              }}
              onSelectServantFilter={(servantName) => {
                setServantFilter(servantName);
                setActiveFilter('all');
                setAdminTab('followup');
              }}
            />
          )}

          {/* ADMIN IMPORT/EXPORT TAB */}
          {isAdmin && adminTab === 'import_export' && (
            <ImportExportTab
              allRecords={records}
              allServants={distinctServants}
              settings={settings}
              onApplyImport={handleApplyImport}
              onToast={showToast}
            />
          )}

          {/* ADMIN ANALYTICS TAB */}
          {isAdmin && adminTab === 'analytics' && (
            <AnalyticsTab records={records} servantPhones={settings.servant_phones} />
          )}

          {/* ADMIN SETTINGS TAB */}
          {isAdmin && adminTab === 'settings' && (
            <SettingsTab
              settings={settings}
              isOnlineDatabase={isOnlineDb}
              onUpdateAdminPin={handleUpdateAdminPin}
              onOpenSqlModal={() => setSqlModalOpen(true)}
              onResetSampleData={handleResetSampleData}
            />
          )}
        </main>
      </div>

      {/* Mobile Fixed Bottom Navigation Bar for Admin (56px, total sticky height = 108px) */}
      {isAdmin && (
        <nav
          aria-label="التنقل الرئيسي"
          className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-safe"
        >
          <div className="grid grid-cols-5 h-14">
            {ADMIN_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = adminTab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setAdminTab(item.key)}
                  className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold transition-colors cursor-pointer ${
                    active ? 'text-blue-900' : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      )}

      {/* Modals */}
      <WhatsAppModal
        record={whatsappRecord}
        templates={settings.whatsapp_templates}
        onClose={() => setWhatsappRecord(null)}
        onLogWhatsAppSent={handleLogWhatsAppSent}
        onSaveTemplates={handleUpdateTemplates}
      />

      <QuickUpdateModal
        record={editingRecord}
        initialTab={editingTab}
        actorName={actorDisplayName}
        isAdmin={isAdmin}
        allServants={distinctServants}
        saving={savingRecord}
        onClose={() => setEditingRecord(null)}
        onSave={handleSaveRecord}
      />

      <SupabaseSqlModal open={sqlModalOpen} onClose={() => setSqlModalOpen(false)} />

      {isAdmin && (
        <AddYouthModal
          open={addYouthModalOpen}
          servants={distinctServants}
          existingCodes={existingYouthCodes}
          defaultServantName={addYouthDefaultServant}
          saving={savingRecord}
          onClose={() => {
            setAddYouthModalOpen(false);
            setAddYouthDefaultServant(undefined);
          }}
          onAdd={handleAddYouth}
        />
      )}

      {!isAdmin && session.servantName && (
        <ServantPinModal
          open={servantPinModalOpen}
          servantName={session.servantName}
          currentPhone={settings.servant_phones?.[session.servantName] || ''}
          allServantNames={distinctServants}
          currentExpectedPin={settings.servant_pins[session.servantName] || '0000'}
          onClose={() => setServantPinModalOpen(false)}
          onSaveAccount={(updates) => handleUpdateServantAccount(session.servantName!, updates)}
        />
      )}

      {/* Toast Notification */}
      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-20 lg:bottom-6 right-4 left-4 sm:left-auto sm:max-w-md z-50 flex items-center gap-2.5 rounded-xl bg-slate-900 text-white px-4 py-3 text-xs sm:text-sm font-semibold shadow-xl"
        >
          <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      <OfflineIndicator />
    </div>
  );
}

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Bell,
  BellRing,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  Download,
  KeyRound,
  LogOut,
  MessageCircle,
  Phone,
  Search,
  Settings,
  Share2,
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
  getServantWeeklyActivity,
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
import { AnalyticsTab } from './components/AnalyticsTab';
import { SettingsTab } from './components/SettingsTab';
import { SupabaseSqlModal } from './components/SupabaseSqlModal';
import { ServantPinModal } from './components/ServantPinModal';
import { AddYouthModal } from './components/AddYouthModal';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';
import { NotificationsBanner } from './components/NotificationsBanner';
import { ServantWeeklySummaryModal } from './components/ServantWeeklySummaryModal';
import { WeekFilterBar } from './components/WeekFilterBar';
import {
  buildWeekFilterOptions,
  computeWeekLabelBackfill,
  filterRecordsByWeekKey,
  normalizeWeekLabel,
} from './utils/weekBatches';
import {
  collectTodayAlerts,
  dispatchDailyNotifications,
  getNotificationPermission,
  requestAppNotificationPermission,
  type AppNotificationPermission,
} from './utils/notifications';

const SESSION_STORAGE_KEY = 'raeena_auth_session_v1';

const FILTER_OPTIONS: Array<{ key: FilterKey; label: string; adminOnly?: boolean }> = [
  { key: 'all', label: 'الكل' },
  { key: 'neglected_14d', label: 'بدون تواصل' },
  { key: 'archived', label: 'الأرشيف', adminOnly: true },
];

const ADMIN_NAV_ITEMS: Array<{ key: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { key: 'analytics', label: 'التحليلات', icon: BarChart3 },
  { key: 'followup', label: 'المتابعة', icon: ClipboardList },
  { key: 'servants', label: 'الخدام', icon: Users },
  { key: 'settings', label: 'البيانات والإعدادات', icon: Settings },
];

function readStoredSession(): AuthSession | null {
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthSession;
    if (parsed.role === 'admin') {
      return {
        role: 'admin',
        adminName: parsed.adminName?.trim() || 'أمين الخدمة',
      };
    }
    if (parsed.role === 'servant' && parsed.servantName) {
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
    admin_accounts: { 'أمين الخدمة': '1234' },
    servant_pins: {},
    servant_phones: {},
    servant_aliases: {},
    dismissed_duplicate_pairs: [],
    whatsapp_templates: DEFAULT_WHATSAPP_TEMPLATES,
    servant_weekly_only: true,
    servant_visible_week: 'latest_batch',
    active_week_label: '',
  });
  const [session, setSession] = useState<AuthSession | null>(() => readStoredSession());
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  // Navigation & Filters
  const [adminTab, setAdminTab] = useState<AdminTab>('analytics');
  const [activeFilter, setActiveFilter] = useState<FilterKey>('all');
  const [weekFilter, setWeekFilter] = useState<string>('all');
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
  const [weeklyShareOpen, setWeeklyShareOpen] = useState(false);
  const [adminWeeklyShareOpen, setAdminWeeklyShareOpen] = useState(false);
  const [adminWeeklyShareServant, setAdminWeeklyShareServant] = useState<string>('');
  const [togglingServantScope, setTogglingServantScope] = useState(false);

  // Notifications state
  const [notificationPermission, setNotificationPermission] = useState<AppNotificationPermission>(
    () => getNotificationPermission()
  );
  const [enablingNotifications, setEnablingNotifications] = useState(false);
  const [alertsDismissed, setAlertsDismissed] = useState(false);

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

      // Normalize week labels ("1" / "الأسبوع الأول" -> "W1", unlabeled latest batch -> "W2", ...)
      const { normalizedRecords, changedRows, latestWeekLabel } =
        computeWeekLabelBackfill(fetchedRecords);

      let resolvedSettings = fetchedSettings;
      const normalizedActiveWeek = fetchedSettings.active_week_label?.trim()
        ? normalizeWeekLabel(fetchedSettings.active_week_label)
        : latestWeekLabel || '';

      let normalizedServantWeek = (fetchedSettings.servant_visible_week || '').trim();
      if (normalizedServantWeek.startsWith('week:')) {
        const innerLabel = normalizeWeekLabel(normalizedServantWeek.slice(5));
        normalizedServantWeek = innerLabel ? `week:${innerLabel}` : 'latest_batch';
      } else if (!normalizedServantWeek) {
        normalizedServantWeek = fetchedSettings.servant_weekly_only ? 'latest_batch' : 'all';
      }

      if (
        normalizedActiveWeek !== (fetchedSettings.active_week_label || '').trim() ||
        normalizedServantWeek !== (fetchedSettings.servant_visible_week || '').trim()
      ) {
        resolvedSettings = {
          ...fetchedSettings,
          active_week_label: normalizedActiveWeek,
          servant_visible_week: normalizedServantWeek,
        };
      }

      setRecords(normalizedRecords);
      setSettings(resolvedSettings);

      // Persist week label normalization silently in the background (runs only once when needed)
      if (changedRows.length > 0) {
        void dataService.batchUpdateWeekLabels(changedRows).catch(() => {});
      }
      if (resolvedSettings !== fetchedSettings) {
        void dataService.saveSettings(resolvedSettings).catch(() => {});
      }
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
    setAdminTab('analytics');
    setActiveFilter('all');
    setWeekFilter('all');
    setServantFilter('all');
    setSearchQuery('');
  };

  const handleLogout = () => {
    setSession(null);
    localStorage.removeItem(SESSION_STORAGE_KEY);
  };

  const adminWeekFilterOptions = useMemo(
    () => buildWeekFilterOptions(records, settings.active_week_label),
    [records, settings.active_week_label]
  );

  // Resolve the active week scope shown on Servants' pages ('all' | 'week:W1' | 'week:W2' | 'latest_batch' ...)
  const effectiveServantVisibleWeek = useMemo(() => {
    const raw = (settings.servant_visible_week || '').trim();
    const currentBatchOpt = adminWeekFilterOptions.find(
      (opt) => opt.isCurrentBatch && opt.kind !== 'all'
    );

    if (raw === 'all' || (!raw && !settings.servant_weekly_only)) {
      return 'all';
    }
    if (!raw || raw === 'latest_batch') {
      return currentBatchOpt ? currentBatchOpt.key : 'latest_batch';
    }
    if (adminWeekFilterOptions.some((opt) => opt.key === raw)) {
      return raw;
    }
    if (raw.startsWith('week:')) {
      const normalizedKey = `week:${normalizeWeekLabel(raw.slice(5))}`;
      if (adminWeekFilterOptions.some((opt) => opt.key === normalizedKey)) {
        return normalizedKey;
      }
    }
    return currentBatchOpt ? currentBatchOpt.key : 'all';
  }, [adminWeekFilterOptions, settings.servant_visible_week, settings.servant_weekly_only]);

  const selectedServantVisibleOption = useMemo(
    () => adminWeekFilterOptions.find((opt) => opt.key === effectiveServantVisibleWeek),
    [adminWeekFilterOptions, effectiveServantVisibleWeek]
  );

  // Scope records by role:
  // - Admin ALWAYS sees ALL youth across all weeks in Follow-up & Analytics.
  // - Servant ONLY sees their own active youth matching the Admin's chosen visible week (or all if 'all').
  const scopedRecords = useMemo(() => {
    if (!session) return [];
    if (session.role === 'servant' && session.servantName) {
      const myActive = records.filter(
        (r) => r.servant_name?.trim() === session.servantName && !isArchivedRecord(r)
      );
      if (effectiveServantVisibleWeek === 'all') {
        return myActive;
      }
      return filterRecordsByWeekKey(myActive, effectiveServantVisibleWeek, records);
    }
    return records;
  }, [records, session, effectiveServantVisibleWeek]);

  useEffect(() => {
    if (!adminWeekFilterOptions.some((opt) => opt.key === weekFilter)) {
      setWeekFilter('all');
    }
  }, [adminWeekFilterOptions, weekFilter]);

  // Base records respecting Admin week filter and servant dropdown if selected
  const metricBaseRecords = useMemo(() => {
    let base = scopedRecords;
    if (session?.role === 'admin') {
      if (weekFilter !== 'all') {
        base = filterRecordsByWeekKey(base, weekFilter, records);
      }
      if (servantFilter !== 'all') {
        base = base.filter((r) => r.servant_name?.trim() === servantFilter);
      }
    }
    return base;
  }, [scopedRecords, records, session, weekFilter, servantFilter]);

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

  const globalActiveSummary = useMemo(() => {
    let totalActive = 0;
    let latestBatchActive = 0;
    for (const r of records) {
      if (isArchivedRecord(r)) continue;
      totalActive += 1;
      if (r.is_latest_batch) latestBatchActive += 1;
    }
    return { totalActive, latestBatchActive };
  }, [records]);

  const topStats = useMemo(() => {
    return {
      total: activeMetricBaseRecords.length,
      latestBatchCount: activeMetricBaseRecords.filter((r) => r.is_latest_batch).length,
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

  const scopedActiveRecords = useMemo(
    () => scopedRecords.filter((r) => !isArchivedRecord(r)),
    [scopedRecords]
  );

  const servantWeeklyActivity = useMemo(
    () => getServantWeeklyActivity(scopedActiveRecords, 7),
    [scopedActiveRecords]
  );

  const isAdminSession = session?.role === 'admin';

  const todayAlerts = useMemo(
    () =>
      collectTodayAlerts(scopedActiveRecords, {
        includePendingArchives: isAdminSession,
      }),
    [scopedActiveRecords, isAdminSession]
  );

  const totalTodayAlerts =
    todayAlerts.pendingArchiveRequests.length +
    todayAlerts.birthdaysToday.length +
    todayAlerts.followUpsToday.length +
    todayAlerts.overdueFollowUps.length;

  const hasPriorityArchiveAlerts =
    isAdminSession && todayAlerts.pendingArchiveRequests.length > 0;

  const activeAdminName =
    session?.role === 'admin' ? session.adminName?.trim() || 'أمين الخدمة' : 'أمين الخدمة';

  const notificationScopeKey = session
    ? session.role === 'admin'
      ? `admin:${activeAdminName}`
      : session.servantName || 'servant'
    : '';

  const handleEnableNotifications = useCallback(async () => {
    if (notificationPermission === 'unsupported') {
      showToast('المتصفح الحالي لا يدعم إشعارات التطبيق — ستظهر التذكيرات داخل التطبيق مباشرة.');
      return;
    }
    setEnablingNotifications(true);
    try {
      const nextPerm = await requestAppNotificationPermission();
      setNotificationPermission(nextPerm);
      if (nextPerm === 'granted') {
        const sent = await dispatchDailyNotifications(
          scopedActiveRecords,
          notificationScopeKey || 'user',
          { includePendingArchives: isAdminSession }
        );
        setAlertsDismissed(false);
        showToast(
          sent > 0
            ? `تم تفعيل الإشعارات بنجاح وإرسال ${sent} تنبيه لليوم.`
            : 'تم تفعيل إشعارات التطبيق بنجاح.'
        );
      } else if (nextPerm === 'denied') {
        showToast('الإشعارات محظورة من إعدادات المتصفح — يمكنك تفعيلها من إعدادات الموقع.');
      }
    } finally {
      setEnablingNotifications(false);
    }
  }, [
    isAdminSession,
    notificationPermission,
    notificationScopeKey,
    scopedActiveRecords,
    showToast,
  ]);

  const handleBellClick = useCallback(() => {
    if (notificationPermission === 'default') {
      void handleEnableNotifications();
      return;
    }
    if (notificationPermission === 'denied') {
      if (totalTodayAlerts > 0) setAlertsDismissed(false);
      showToast('الإشعارات محظورة من إعدادات المتصفح — فعّلها من إعدادات الجهاز لتصلك تنبيهات اليوم.');
      return;
    }
    if (totalTodayAlerts > 0) {
      setAlertsDismissed((prev) => !prev);
      if (notificationPermission === 'granted') {
        void dispatchDailyNotifications(
          scopedActiveRecords,
          notificationScopeKey || 'user',
          { includePendingArchives: isAdminSession }
        );
      }
    } else {
      showToast(
        notificationPermission === 'granted'
          ? 'الإشعارات مفعّلة — لا توجد طلبات أرشفة أو أعياد ميلاد أو مواعيد متابعة اليوم.'
          : 'لا توجد إشعارات أو تذكيرات لليوم.'
      );
    }
  }, [
    handleEnableNotifications,
    isAdminSession,
    notificationPermission,
    notificationScopeKey,
    scopedActiveRecords,
    showToast,
    totalTodayAlerts,
  ]);

  useEffect(() => {
    if (!session || loading || notificationPermission !== 'granted') return;
    if (scopedActiveRecords.length === 0) return;

    const runDispatch = () => {
      void dispatchDailyNotifications(
        scopedActiveRecords,
        notificationScopeKey || 'user',
        { includePendingArchives: isAdminSession }
      );
    };

    runDispatch();

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        runDispatch();
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    const intervalId = window.setInterval(runDispatch, 30 * 60 * 1000);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.clearInterval(intervalId);
    };
  }, [
    isAdminSession,
    loading,
    notificationPermission,
    notificationScopeKey,
    scopedActiveRecords,
    session,
  ]);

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
            servant: activeAdminName,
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
            servant: activeAdminName,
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
            servant: activeAdminName,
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
      session?.role === 'servant' && session.servantName ? session.servantName : activeAdminName;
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
    markAsLatest: boolean,
    weekLabel?: string,
    newAliases?: Record<string, string>
  ) => {
    if (upsertedRows.length > 0) {
      const updatedList = await dataService.applyRollingImport(mergedAll, upsertedRows, markAsLatest);
      setRecords(updatedList);
    }

    const hasNewAliases = Boolean(newAliases && Object.keys(newAliases).length > 0);
    if (markAsLatest || hasNewAliases) {
      const nextAliases: Record<string, string> = {
        ...(settings.servant_aliases || {}),
        ...(newAliases || {}),
      };
      const normalizedImportedWeek = weekLabel?.trim() ? normalizeWeekLabel(weekLabel) : '';
      const savedSettings = await dataService.saveSettings({
        ...settings,
        servant_aliases: nextAliases,
        servant_weekly_only: markAsLatest ? true : settings.servant_weekly_only,
        servant_visible_week: markAsLatest
          ? normalizedImportedWeek
            ? `week:${normalizedImportedWeek}`
            : 'latest_batch'
          : settings.servant_visible_week,
        active_week_label:
          markAsLatest && normalizedImportedWeek
            ? normalizedImportedWeek
            : settings.active_week_label,
      });
      setSettings(savedSettings);
    }
  };

  const handlePublishWeeklyBatch = async (youthCodes: string[], weekLabel: string) => {
    try {
      const normalizedLabel = normalizeWeekLabel(weekLabel);
      const updatedList = await dataService.publishWeeklyBatch(youthCodes, normalizedLabel);
      setRecords(updatedList);
      const savedSettings = await dataService.saveSettings({
        ...settings,
        servant_weekly_only: true,
        servant_visible_week: normalizedLabel ? `week:${normalizedLabel}` : 'latest_batch',
        active_week_label: normalizedLabel,
      });
      setSettings(savedSettings);
      showToast(
        `تم اعتماد دفعة ${normalizedLabel || 'الأسبوع الجديد'} (${youthCodes.length} شاب) وإظهارها للخدام مع بقاء كل الشباب في لوحة الأدمن.`
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر اعتماد دفعة الأسبوع الجديد.');
    }
  };

  const handleSelectServantVisibleWeek = async (nextWeekKey: string) => {
    const cleanKey = nextWeekKey || 'all';
    if (cleanKey === effectiveServantVisibleWeek && settings.servant_visible_week === cleanKey) {
      return;
    }
    setTogglingServantScope(true);
    try {
      const isAll = cleanKey === 'all';
      const saved = await dataService.saveSettings({
        ...settings,
        servant_weekly_only: !isAll,
        servant_visible_week: cleanKey,
      });
      setSettings(saved);
      const chosenOption = adminWeekFilterOptions.find((opt) => opt.key === cleanKey);
      showToast(
        isAll
          ? 'تم التبديل: يرى الخدام الآن جميع الشباب المسندين لهم.'
          : `تم التحديد: يظهر في صفحات الخدام الآن ${chosenOption?.label || 'دفعة الأسبوع المحدد'} فقط.`
      );
    } finally {
      setTogglingServantScope(false);
    }
  };

  const handleToggleServantWeeklyOnly = async (weeklyOnly: boolean) => {
    const currentBatchOpt = adminWeekFilterOptions.find(
      (opt) => opt.isCurrentBatch && opt.kind !== 'all'
    );
    await handleSelectServantVisibleWeek(
      weeklyOnly ? currentBatchOpt?.key || 'latest_batch' : 'all'
    );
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

    const nextAliases: Record<string, string> = { ...(settings.servant_aliases || {}) };
    if (renamed) {
      // Remember old name -> new name so future Excel imports using the old name map automatically
      Object.entries(nextAliases).forEach(([aliasKey, aliasTarget]) => {
        if (aliasTarget.trim() === oldName) {
          nextAliases[aliasKey] = cleanNewName;
        }
      });
      nextAliases[oldName] = cleanNewName;
      delete nextAliases[cleanNewName];
    }

    const savedSettings = await dataService.saveSettings({
      ...settings,
      servant_pins: nextPins,
      servant_phones: nextPhones,
      servant_aliases: nextAliases,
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

  const handleMergeServants = async (fromServant: string, toServant: string) => {
    const fromClean = fromServant.trim();
    const toClean = toServant.trim();
    if (!fromClean || !toClean || fromClean === toClean) return;

    try {
      await dataService.renameServant(fromClean, toClean);
      setRecords((prev) =>
        prev.map((r) =>
          r.servant_name.trim() === fromClean ? { ...r, servant_name: toClean } : r
        )
      );

      const nextPins = { ...settings.servant_pins };
      const targetPin = nextPins[toClean] || nextPins[fromClean] || '0000';
      delete nextPins[fromClean];
      nextPins[toClean] = targetPin;

      const nextPhones = { ...(settings.servant_phones || {}) };
      if (!nextPhones[toClean] && nextPhones[fromClean]) {
        nextPhones[toClean] = nextPhones[fromClean];
      }
      delete nextPhones[fromClean];

      const nextAliases: Record<string, string> = { ...(settings.servant_aliases || {}) };
      Object.entries(nextAliases).forEach(([aliasKey, aliasTarget]) => {
        if (aliasTarget.trim() === fromClean) {
          nextAliases[aliasKey] = toClean;
        }
      });
      nextAliases[fromClean] = toClean;
      delete nextAliases[toClean];

      const savedSettings = await dataService.saveSettings({
        ...settings,
        servant_pins: nextPins,
        servant_phones: nextPhones,
        servant_aliases: nextAliases,
      });
      setSettings(savedSettings);

      showToast(
        `تم دمج «${fromClean}» داخل «${toClean}» ونقل كل شبابه وحفظ الربط تلقائياً للمرات القادمة.`
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر دمج الخادمين.');
    }
  };

  const handleDismissDuplicatePairs = async (pairIds: string[]) => {
    const cleanIds = pairIds.map((id) => id.trim()).filter(Boolean);
    if (cleanIds.length === 0) return;
    const merged = Array.from(
      new Set([...(settings.dismissed_duplicate_pairs || []), ...cleanIds])
    );
    const savedSettings = await dataService.saveSettings({
      ...settings,
      dismissed_duplicate_pairs: merged,
    });
    setSettings(savedSettings);
    showToast(
      cleanIds.length === 1
        ? 'تم الحفظ: لن يظهر هذا التنبيه مرة أخرى.'
        : 'تم الحفظ: تم تأكيد الجميع كأشخاص مختلفين ولن تظهر مرة أخرى.'
    );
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

  const handleUpdateAdminAccounts = async (
    nextAccounts: Record<string, string>,
    options?: { renamedFromTo?: { oldName: string; newName: string }; toastMessage?: string }
  ) => {
    const entries = Object.entries(nextAccounts);
    const primaryPin = entries[0]?.[1] || settings.admin_pin || '1234';
    const nextSettings: AppSettings = {
      ...settings,
      admin_pin: primaryPin,
      admin_accounts: nextAccounts,
    };
    const saved = await dataService.saveSettings(nextSettings);
    setSettings(saved);

    if (
      options?.renamedFromTo &&
      session?.role === 'admin' &&
      activeAdminName === options.renamedFromTo.oldName
    ) {
      const nextSession: AuthSession = {
        role: 'admin',
        adminName: options.renamedFromTo.newName,
      };
      setSession(nextSession);
      localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(nextSession));
    }

    showToast(options?.toastMessage || 'تم تحديث حسابات أمناء الخدمة بنجاح.');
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
  const actorDisplayName = isAdmin ? activeAdminName : session.servantName || 'خادم';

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
                {isAdmin ? `أمين الخدمة: ${actorDisplayName}` : `الخادم: ${actorDisplayName}`}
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

          {/* Unified Priority Notifications Banner (Priority #1: Admin pending archive requests, then Birthdays & Follow-ups) */}
          {!alertsDismissed && totalTodayAlerts > 0 && (
            <div className="mb-4">
              <NotificationsBanner
                pendingArchiveRequests={isAdmin ? todayAlerts.pendingArchiveRequests : []}
                birthdaysToday={todayAlerts.birthdaysToday}
                followUpsToday={todayAlerts.followUpsToday}
                overdueFollowUps={todayAlerts.overdueFollowUps}
                permission={notificationPermission}
                enabling={enablingNotifications}
                busyArchiveCode={busyArchiveCode}
                onEnableNotifications={handleEnableNotifications}
                onOpenFollowUp={(rec) => {
                  setEditingTab('timeline');
                  setEditingRecord(rec);
                }}
                onOpenYouthDetails={(rec) => {
                  setEditingTab('details');
                  setEditingRecord(rec);
                }}
                onApproveArchive={isAdmin ? handleApproveArchive : undefined}
                onRejectArchive={isAdmin ? handleRejectArchive : undefined}
                onDismiss={() => setAlertsDismissed(true)}
              />
            </div>
          )}

          {/* FOLLOW-UP VIEW (Servant default + Admin 'followup' tab) */}
          {(!isAdmin || adminTab === 'followup') && (
            <div className="space-y-5">
              {/* Compact Single-Line Header Row */}
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <h1 className="text-base sm:text-2xl font-extrabold text-slate-900 truncate min-w-0">
                    {isAdmin ? 'متابعة افتقاد الشباب' : `شبابي — ${actorDisplayName}`}
                  </h1>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {/* App Notifications Bell (for Servants in Follow-up; Admin bell lives in Analytics) */}
                    {!isAdmin && (
                      <button
                        type="button"
                        onClick={handleBellClick}
                        disabled={enablingNotifications}
                        title={
                          notificationPermission === 'granted'
                            ? 'إشعارات التطبيق مفعّلة'
                            : 'تفعيل إشعارات التطبيق'
                        }
                        aria-label="إشعارات وتذكيرات اليوم"
                        className={`relative min-h-[34px] min-w-[34px] sm:min-h-[38px] sm:px-2.5 px-2 flex items-center justify-center gap-1 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                          totalTodayAlerts > 0
                            ? 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100'
                            : notificationPermission === 'granted'
                            ? 'border-emerald-200 bg-emerald-50/70 text-emerald-700 hover:bg-emerald-100/70'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        {totalTodayAlerts > 0 ? (
                          <BellRing className="w-4 h-4 shrink-0" />
                        ) : (
                          <Bell className="w-4 h-4 shrink-0" />
                        )}
                        {totalTodayAlerts > 0 ? (
                          <span className="font-code text-[11px] font-extrabold tabular-nums">
                            {totalTodayAlerts}
                          </span>
                        ) : (
                          notificationPermission === 'default' && (
                            <span className="w-2 h-2 rounded-full bg-amber-500 absolute -top-0.5 -left-0.5 ring-2 ring-white" />
                          )
                        )}
                      </button>
                    )}

                    {isAdmin ? (
                      <>
                        {distinctServants.length > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              setAdminWeeklyShareServant(
                                servantFilter !== 'all' ? servantFilter : distinctServants[0] || ''
                              );
                              setAdminWeeklyShareOpen(true);
                            }}
                            title="مشاركة ملخص الافتقاد الأسبوعي لأي خادم على واتساب"
                            className="min-h-[34px] sm:min-h-[38px] flex items-center gap-1.5 rounded-xl bg-emerald-600 px-2.5 sm:px-3 text-xs font-bold text-white hover:bg-emerald-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <Share2 className="w-3.5 h-3.5 shrink-0" />
                            <span className="hidden sm:inline">مشاركة افتقاد</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setAddYouthDefaultServant(
                              servantFilter !== 'all' ? servantFilter : undefined
                            );
                            setAddYouthModalOpen(true);
                          }}
                          className="min-h-[34px] sm:min-h-[38px] flex items-center gap-1.5 rounded-xl bg-blue-900 px-2.5 sm:px-3.5 text-xs font-bold text-white hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <UserPlus className="w-3.5 h-3.5 shrink-0" />
                          <span>إضافة شاب</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            exportVisitationExcel(filteredRecords, 'راعينا_تصدير_سريع');
                            showToast(`تم تصدير ${filteredRecords.length} سجل إلى ملف Excel.`);
                          }}
                          disabled={filteredRecords.length === 0}
                          className="min-h-[34px] sm:min-h-[38px] flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 sm:px-3 text-xs font-bold text-blue-900 hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5 shrink-0" />
                          <span className="hidden sm:inline">تصدير ({filteredRecords.length})</span>
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setServantPinModalOpen(true)}
                        title="تعديل بياناتي ورقمي السري"
                        className="min-h-[34px] sm:min-h-[38px] flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 sm:px-3 text-[11px] sm:text-xs font-bold text-blue-900 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <KeyRound className="w-3.5 h-3.5 shrink-0" />
                        <span>تعديل بياناتي</span>
                      </button>
                    )}
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0 flex flex-wrap items-center gap-1.5">
                    {!isAdmin && effectiveServantVisibleWeek !== 'all' && (
                      <span className="inline-flex items-center gap-1 rounded-lg bg-amber-50 border border-amber-200/80 px-2 py-0.5 text-[11px] font-extrabold text-amber-900 whitespace-nowrap">
                        <CalendarDays className="w-3 h-3 text-amber-700 shrink-0" />
                        <span>قائمة الأسبوع:</span>
                        <span
                          dir={
                            /^W\d+$/i.test(
                              selectedServantVisibleOption?.label || settings.active_week_label || ''
                            )
                              ? 'ltr'
                              : undefined
                          }
                          className={
                            /^W\d+$/i.test(
                              selectedServantVisibleOption?.label || settings.active_week_label || ''
                            )
                              ? 'font-code font-extrabold'
                              : undefined
                          }
                        >
                          {selectedServantVisibleOption?.label ||
                            normalizeWeekLabel(settings.active_week_label) ||
                            'الأحدث'}
                        </span>
                      </span>
                    )}
                    <p className="text-[11px] sm:text-xs text-slate-500 leading-snug min-w-0">
                      اضغط على أي بطاقة للتواصل السريع عبر واتساب أو الاتصال أو المتابعة والتحديث
                    </p>
                  </div>
                  {!isAdmin && session.servantName && (
                    <button
                      type="button"
                      onClick={() => setWeeklyShareOpen(true)}
                      title="مشاركة ملخص افتقاد آخر 7 أيام على جروب الخدام"
                      className="min-h-[32px] px-2.5 rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 text-[11px] font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                    >
                      <Share2 className="w-3.5 h-3.5 shrink-0" />
                      <span>مشاركة الافتقاد</span>
                      <span className="font-code text-[10px] bg-white/20 px-1.5 py-0.5 rounded-md tabular-nums">
                        {servantWeeklyActivity.items.length}/{servantWeeklyActivity.totalActive}
                      </span>
                    </button>
                  )}
                </div>
              </div>

              {/* Admin-Only Live Control: Choose which Week (All / W1 / W2 / ...) appears on Servants' pages */}
              {isAdmin && (
                <div className="rounded-2xl border border-amber-200/80 bg-amber-50/55 px-3.5 py-3 space-y-2.5">
                  <div className="flex items-start sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <CalendarDays className="w-4 h-4 text-amber-700 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold text-slate-900 leading-snug">
                          ما يظهر في صفحات الخدام الآن:{' '}
                          <span
                            dir={
                              effectiveServantVisibleWeek !== 'all' &&
                              /^W\d+$/i.test(selectedServantVisibleOption?.label || '')
                                ? 'ltr'
                                : undefined
                            }
                            className={`inline-block ${
                              effectiveServantVisibleWeek === 'all'
                                ? 'text-blue-900'
                                : 'text-amber-800'
                            } ${
                              /^W\d+$/i.test(selectedServantVisibleOption?.label || '')
                                ? 'font-code font-extrabold'
                                : ''
                            }`}
                          >
                            {effectiveServantVisibleWeek === 'all'
                              ? 'كل الشباب'
                              : selectedServantVisibleOption?.label || 'الأحدث'}
                          </span>
                        </p>
                        <p className="text-[11px] text-slate-500 leading-snug">
                          اختر الأسبوع المعروض للخدام — وفي صفحتك كأمين خدمة تظل كل البيانات متاحة دائماً
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {adminWeekFilterOptions.length > 0 ? (
                      adminWeekFilterOptions.map((opt) => {
                        const isSelected = effectiveServantVisibleWeek === opt.key;
                        const isShortWeekCode = /^W\d+$/i.test(opt.label);
                        return (
                          <button
                            key={opt.key}
                            type="button"
                            disabled={togglingServantScope}
                            aria-pressed={isSelected}
                            onClick={() => void handleSelectServantVisibleWeek(opt.key)}
                            className={`min-h-[34px] px-3 py-1.5 rounded-xl border text-xs font-bold transition-all inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-60 ${
                              isSelected
                                ? opt.key === 'all'
                                  ? 'bg-blue-900 border-blue-900 text-white shadow-2xs'
                                  : 'bg-amber-600 border-amber-600 text-white shadow-2xs'
                                : 'bg-white border-amber-200/90 text-slate-700 hover:border-amber-400 hover:bg-amber-50/60'
                            }`}
                          >
                            <span
                              dir={isShortWeekCode ? 'ltr' : undefined}
                              className={isShortWeekCode ? 'font-code font-extrabold tracking-wide' : undefined}
                            >
                              {opt.label}
                            </span>
                            {opt.isCurrentBatch && opt.kind !== 'all' && (
                              <span
                                className={`text-[10px] font-extrabold px-1.5 py-0.25 rounded-md ${
                                  isSelected
                                    ? 'bg-white/25 text-white'
                                    : 'bg-amber-100 text-amber-900'
                                }`}
                              >
                                الأحدث
                              </span>
                            )}
                            <span
                              className={`font-code text-[11px] font-extrabold tabular-nums px-1.5 py-0.5 rounded-md ${
                                isSelected
                                  ? 'bg-white/20 text-white'
                                  : 'bg-slate-100 text-slate-700'
                              }`}
                            >
                              {opt.count}
                            </span>
                          </button>
                        );
                      })
                    ) : (
                      <span className="text-[11px] text-slate-500">
                        الكل ({globalActiveSummary.totalActive})
                      </span>
                    )}
                  </div>
                </div>
              )}

              {/* Admin-Only Weekly Filter Bar (All / Week 1 / Week 2 / ...) */}
              {isAdmin && records.length > 0 && (
                <WeekFilterBar
                  options={adminWeekFilterOptions}
                  selectedKey={weekFilter}
                  onSelect={(nextKey) => {
                    setWeekFilter(nextKey);
                    if (activeFilter === 'latest_batch' && nextKey !== 'all') {
                      setActiveFilter('all');
                    }
                  }}
                  title="تصفية المتابعة حسب الأسبوع"
                />
              )}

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

              {/* Compact 6 Single-Line Interactive Stat Cards */}
              <section
                className="grid grid-cols-2 lg:grid-cols-3 gap-2 sm:gap-2.5"
                aria-label="إحصائيات الافتقاد"
              >
                {[
                  {
                    key: 'all' as FilterKey,
                    label: 'إجمالي الشباب',
                    count: topStats.total,
                    activeCard: 'bg-blue-900 text-white border-blue-900 shadow-xs',
                    idleCount: 'text-blue-900 bg-blue-50 border-blue-200/80',
                    activeCount: 'bg-white/20 text-white border-white/20',
                  },
                  {
                    key: 'missing_info' as FilterKey,
                    label: 'بيانات ناقصة',
                    count: topStats.missing,
                    activeCard: 'bg-amber-600 text-white border-amber-600 shadow-xs',
                    idleCount: 'text-amber-700 bg-amber-50 border-amber-200/80',
                    activeCount: 'bg-white/20 text-white border-white/20',
                  },
                  {
                    key: 'birthday_week' as FilterKey,
                    label: 'أعياد ميلاد',
                    count: topStats.birthdayWeek,
                    activeCard: 'bg-emerald-600 text-white border-emerald-600 shadow-xs',
                    idleCount: 'text-emerald-700 bg-emerald-50 border-emerald-200/80',
                    activeCount: 'bg-white/20 text-white border-white/20',
                  },
                  {
                    key: 'absent_2_3' as FilterKey,
                    label: 'غياب 2–3 أسابيع',
                    count: topStats.absent2to3,
                    activeCard: 'bg-indigo-700 text-white border-indigo-700 shadow-xs',
                    idleCount: 'text-indigo-700 bg-indigo-50 border-indigo-200/80',
                    activeCount: 'bg-white/20 text-white border-white/20',
                  },
                  {
                    key: 'visit_required' as FilterKey,
                    label: 'مطلوب زيارة',
                    count: topStats.visitRequired,
                    activeCard: 'bg-rose-700 text-white border-rose-700 shadow-xs',
                    idleCount: 'text-rose-700 bg-rose-50 border-rose-200/80',
                    activeCount: 'bg-white/20 text-white border-white/20',
                  },
                  {
                    key: 'has_prayer' as FilterKey,
                    label: 'طلبات صلاة',
                    count: topStats.prayerRequests,
                    activeCard: 'bg-violet-700 text-white border-violet-700 shadow-xs',
                    idleCount: 'text-violet-700 bg-violet-50 border-violet-200/80',
                    activeCount: 'bg-white/20 text-white border-white/20',
                  },
                ].map((card) => {
                  const isActive = activeFilter === card.key;
                  return (
                    <button
                      key={card.key}
                      type="button"
                      onClick={() => setActiveFilter(card.key)}
                      className={`min-h-[46px] flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-right transition-all cursor-pointer ${
                        isActive
                          ? card.activeCard
                          : 'bg-white text-slate-800 border-slate-200/90 hover:border-slate-300 hover:bg-slate-50/70'
                      }`}
                    >
                      <span
                        className={`text-xs sm:text-sm font-bold truncate ${
                          isActive ? 'text-white' : 'text-slate-700'
                        }`}
                      >
                        {card.label}
                      </span>
                      <span
                        className={`font-code text-sm sm:text-base font-extrabold tabular-nums min-w-[30px] text-center px-2 py-0.5 rounded-lg border shrink-0 ${
                          isActive ? card.activeCount : card.idleCount
                        }`}
                      >
                        {card.count}
                      </span>
                    </button>
                  );
                })}
              </section>

              {/* Prominent Search Bar, Admin Servant Dropdown & Simplified Filter Controls */}
              <section className="space-y-2.5">
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <div className="relative flex-1">
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="ابحث باسم الشاب، كود الشاب، أو رقم التليفون..."
                      className="w-full min-h-[52px] rounded-2xl border-2 border-blue-900/20 bg-white pr-12 pl-10 text-sm sm:text-base font-medium text-slate-900 placeholder:text-slate-400 shadow-xs focus:border-blue-900 focus:outline-none focus:ring-4 focus:ring-blue-900/12 transition-all"
                    />
                    <Search className="w-5 h-5 text-blue-900/70 absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        className="absolute left-3 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-slate-700 cursor-pointer"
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
                        className="w-full min-h-[52px] appearance-none rounded-2xl border-2 border-slate-200 bg-white pr-4 pl-10 text-sm font-semibold text-slate-800 shadow-2xs focus:border-blue-900 focus:outline-none focus:ring-4 focus:ring-blue-900/10"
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

                {/* Simplified Filter Row (الكل + بدون تواصل + Admin-only الأرشيف) */}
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
                      f.key === 'neglected_14d' && topStats.neglected14d > 0
                        ? topStats.neglected14d
                        : f.key === 'archived' && topStats.archivedCount > 0
                        ? topStats.archivedCount
                        : null;

                    const badgeStyle = active
                      ? 'bg-white/20 text-white'
                      : f.key === 'latest_batch'
                      ? 'bg-amber-100 text-amber-900'
                      : f.key === 'neglected_14d'
                      ? 'bg-rose-100 text-rose-800'
                      : 'bg-slate-200 text-slate-700';

                    return (
                      <button
                        key={f.key}
                        type="button"
                        onClick={() => setActiveFilter(f.key)}
                        className={`min-h-[38px] px-4 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-colors flex items-center gap-1.5 cursor-pointer ${
                          active
                            ? f.key === 'archived'
                              ? 'bg-slate-800 text-white'
                              : f.key === 'latest_batch'
                              ? 'bg-amber-600 text-white'
                              : 'bg-blue-900 text-white'
                            : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        <span>{displayLabel}</span>
                        {countBadge !== null && (
                          <span
                            className={`font-code text-[11px] font-extrabold tabular-nums px-1.5 py-0.5 rounded-md ${badgeStyle}`}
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
                      : !isAdmin &&
                        effectiveServantVisibleWeek !== 'all' &&
                        activeMetricBaseRecords.length === 0
                      ? `لا توجد أسماء مسندة لك في ${selectedServantVisibleOption?.label || 'الأسبوع المحدد'}`
                      : 'لا توجد سجلات مطابقة للفلتر الحالي'}
                  </p>
                  <p className="text-xs sm:text-sm text-slate-500 mt-1">
                    {activeFilter === 'archived'
                      ? 'أي شاب تتم الموافقة على أرشفته سيظهر هنا ويمكنك استعادته في أي وقت.'
                      : !isAdmin &&
                        effectiveServantVisibleWeek !== 'all' &&
                        activeMetricBaseRecords.length === 0
                      ? 'سيظهر لك هنا شباب الأسبوع المعروض فور اعتمادهم من أمين الخدمة.'
                      : 'جرّب مسح كلمة البحث أو اختيار فلتر «الكل» لعرض جميع الشباب.'}
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {filteredRecords.map((record) => (
                    <YouthCard
                      key={record.youth_code}
                      record={record}
                      isAdmin={isAdmin}
                      autoExpand={Boolean(searchQuery.trim())}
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
              onMergeServants={handleMergeServants}
              onDismissDuplicatePairs={handleDismissDuplicatePairs}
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
              onOpenWeeklyShare={(servantName) => {
                setAdminWeeklyShareServant(servantName || distinctServants[0] || '');
                setAdminWeeklyShareOpen(true);
              }}
            />
          )}

          {/* ADMIN ANALYTICS TAB (First & default tab for Admin — includes Notification Bell) */}
          {isAdmin && adminTab === 'analytics' && (
            <AnalyticsTab
              records={records}
              allServants={distinctServants}
              servantPhones={settings.servant_phones}
              activeWeekLabel={settings.active_week_label}
              headerAction={
                <button
                  type="button"
                  onClick={handleBellClick}
                  disabled={enablingNotifications}
                  aria-label="إشعارات وتذكيرات اليوم"
                  title={
                    hasPriorityArchiveAlerts
                      ? `طلبات أرشفة بانتظار موافقتك (${todayAlerts.pendingArchiveRequests.length})`
                      : notificationPermission === 'granted'
                      ? 'إشعارات التطبيق مفعّلة'
                      : 'تفعيل إشعارات التطبيق'
                  }
                  className={`relative min-h-[38px] min-w-[38px] px-2.5 flex items-center justify-center gap-1.5 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                    hasPriorityArchiveAlerts
                      ? 'border-rose-300 bg-rose-50 text-rose-700 hover:bg-rose-100'
                      : totalTodayAlerts > 0
                      ? 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100'
                      : notificationPermission === 'granted'
                      ? 'border-emerald-200 bg-emerald-50/70 text-emerald-700 hover:bg-emerald-100/70'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {totalTodayAlerts > 0 ? (
                    <BellRing className="w-4 h-4 shrink-0" />
                  ) : (
                    <Bell className="w-4 h-4 shrink-0" />
                  )}
                  {totalTodayAlerts > 0 ? (
                    <span className="font-code text-xs font-extrabold tabular-nums">
                      {totalTodayAlerts}
                    </span>
                  ) : (
                    notificationPermission === 'default' && (
                      <span className="w-2 h-2 rounded-full bg-amber-500 absolute -top-0.5 -left-0.5 ring-2 ring-white" />
                    )
                  )}
                </button>
              }
              onJumpToFilter={(filter) => {
                setServantFilter('all');
                setActiveFilter(filter);
                setAdminTab('followup');
              }}
              onJumpToServants={() => setAdminTab('servants')}
            />
          )}

          {/* ADMIN SETTINGS TAB (Includes Smart Excel Import/Export & Archive cards) */}
          {isAdmin && adminTab === 'settings' && (
            <SettingsTab
              settings={settings}
              currentAdminName={activeAdminName}
              isOnlineDatabase={isOnlineDb}
              allRecords={records}
              allServants={distinctServants}
              busyArchiveCode={busyArchiveCode}
              onUpdateAdminAccounts={handleUpdateAdminAccounts}
              onPublishWeeklyBatch={handlePublishWeeklyBatch}
              onToggleServantWeeklyOnly={handleToggleServantWeeklyOnly}
              onApplyImport={handleApplyImport}
              onRestoreArchived={handleRestoreArchived}
              onToast={showToast}
              onResetSampleData={handleResetSampleData}
            />
          )}
        </main>
      </div>

      {/* Mobile Fixed Bottom Navigation Bar for Admin (4 clean tabs, Analytics first) */}
      {isAdmin && (
        <nav
          aria-label="التنقل الرئيسي"
          className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-safe"
        >
          <div className="grid grid-cols-4 h-14">
            {ADMIN_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = adminTab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setAdminTab(item.key)}
                  className={`flex flex-col items-center justify-center gap-0.5 px-1 text-[10.5px] font-bold leading-tight text-center transition-colors cursor-pointer ${
                    active ? 'text-blue-900' : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <Icon className="w-5 h-5 shrink-0" />
                  <span className="whitespace-nowrap">{item.label}</span>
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
        <>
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

          <ServantWeeklySummaryModal
            open={adminWeeklyShareOpen}
            isAdminMode
            servantName={adminWeeklyShareServant || distinctServants[0] || ''}
            records={records}
            allRecords={records}
            allServants={distinctServants}
            servantPhones={settings.servant_phones}
            onClose={() => setAdminWeeklyShareOpen(false)}
            onToast={showToast}
          />
        </>
      )}

      {!isAdmin && session.servantName && (
        <>
          <ServantPinModal
            open={servantPinModalOpen}
            servantName={session.servantName}
            currentPhone={settings.servant_phones?.[session.servantName] || ''}
            allServantNames={distinctServants}
            currentExpectedPin={settings.servant_pins[session.servantName] || '0000'}
            onClose={() => setServantPinModalOpen(false)}
            onSaveAccount={(updates) => handleUpdateServantAccount(session.servantName!, updates)}
          />

          <ServantWeeklySummaryModal
            open={weeklyShareOpen}
            servantName={session.servantName}
            records={scopedActiveRecords}
            onClose={() => setWeeklyShareOpen(false)}
            onToast={showToast}
          />
        </>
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

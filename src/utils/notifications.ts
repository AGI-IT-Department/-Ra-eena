import type { YouthRecord } from '../types/visitation';
import { getBirthdayInfo, getTodayIsoDate } from './helpers';

const SENT_LOG_STORAGE_KEY = 'raeena_notifications_sent_v1';

export type AppNotificationPermission = NotificationPermission | 'unsupported';

export function getNotificationPermission(): AppNotificationPermission {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function requestAppNotificationPermission(): Promise<AppNotificationPermission> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  try {
    const result = await Notification.requestPermission();
    return result;
  } catch {
    return Notification.permission;
  }
}

function readSentTodaySet(todayIso: string): Set<string> {
  try {
    const raw = localStorage.getItem(SENT_LOG_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw) as { date?: string; keys?: string[] };
    if (parsed.date !== todayIso || !Array.isArray(parsed.keys)) {
      return new Set();
    }
    return new Set(parsed.keys);
  } catch {
    return new Set();
  }
}

function writeSentTodaySet(todayIso: string, set: Set<string>): void {
  try {
    localStorage.setItem(
      SENT_LOG_STORAGE_KEY,
      JSON.stringify({ date: todayIso, keys: Array.from(set) })
    );
  } catch {
    // Ignore storage quota errors
  }
}

async function showSystemNotification(title: string, body: string, tag: string): Promise<boolean> {
  if (getNotificationPermission() !== 'granted') return false;

  const options: NotificationOptions = {
    body,
    tag,
    icon: '/pwa-192x192.png',
    badge: '/favicon.png',
    dir: 'rtl',
    lang: 'ar',
  };

  try {
    if ('serviceWorker' in navigator) {
      const registration = await navigator.serviceWorker.ready;
      if (registration && typeof registration.showNotification === 'function') {
        await registration.showNotification(title, options);
        return true;
      }
    }
  } catch {
    // Fallback to window Notification constructor below
  }

  try {
    new Notification(title, options);
    return true;
  } catch {
    return false;
  }
}

export interface TodayAlertsSummary {
  todayIso: string;
  pendingArchiveRequests: YouthRecord[];
  birthdaysToday: YouthRecord[];
  followUpsToday: YouthRecord[];
  overdueFollowUps: YouthRecord[];
}

export function collectTodayAlerts(
  activeRecords: YouthRecord[],
  options?: { includePendingArchives?: boolean }
): TodayAlertsSummary {
  const todayIso = getTodayIsoDate();
  const pendingArchiveRequests: YouthRecord[] = [];
  const birthdaysToday: YouthRecord[] = [];
  const followUpsToday: YouthRecord[] = [];
  const overdueFollowUps: YouthRecord[] = [];

  for (const rec of activeRecords) {
    if (options?.includePendingArchives && rec.archive_status === 'pending_archive') {
      pendingArchiveRequests.push(rec);
    }
    if (getBirthdayInfo(rec.birth_date)?.isToday) {
      birthdaysToday.push(rec);
    }
    const nextDate = rec.next_followup_date?.trim();
    if (nextDate) {
      if (nextDate === todayIso) {
        followUpsToday.push(rec);
      } else if (nextDate < todayIso) {
        overdueFollowUps.push(rec);
      }
    }
  }

  return { todayIso, pendingArchiveRequests, birthdaysToday, followUpsToday, overdueFollowUps };
}

/**
 * Fires native PWA/Browser notifications ONCE per day/request for:
 * 1) Priority (Admin): Any pending archive approval requests.
 * 2) Any assigned active youth whose birthday is TODAY.
 * 3) Any assigned active youth whose scheduled follow-up date is TODAY.
 */
export async function dispatchDailyNotifications(
  activeRecords: YouthRecord[],
  scopeKey: string,
  options?: { includePendingArchives?: boolean }
): Promise<number> {
  if (getNotificationPermission() !== 'granted') return 0;

  const { todayIso, pendingArchiveRequests, birthdaysToday, followUpsToday } = collectTodayAlerts(
    activeRecords,
    options
  );
  const sentSet = readSentTodaySet(todayIso);
  let sentCount = 0;

  // Priority #1 (Admin): Pending archive requests
  for (const rec of pendingArchiveRequests) {
    const key = `${scopeKey}:archive:${rec.youth_code}:${rec.archive_requested_at || todayIso}`;
    if (sentSet.has(key)) continue;

    const servantLabel = rec.archive_requested_by || rec.servant_name || 'خادم';
    const reasonLabel = rec.archive_reason || 'غير محدد';
    const ok = await showSystemNotification(
      `📦 طلب نقل للأرشيف (أولوية) — ${rec.youth_name}`,
      `مُرسل من ${servantLabel} · السبب: ${reasonLabel} — بانتظار موافقتك في راعِينا.`,
      key
    );
    if (ok) {
      sentSet.add(key);
      sentCount += 1;
    }
  }

  for (const rec of birthdaysToday) {
    const key = `${scopeKey}:bday:${rec.youth_code}`;
    if (sentSet.has(key)) continue;

    const ok = await showSystemNotification(
      `🎂 عيد ميلاد ${rec.youth_name} اليوم!`,
      'لا تنسَ إرسال تهنئة محبة ومعايدة له اليوم عبر تطبيق راعِينا.',
      key
    );
    if (ok) {
      sentSet.add(key);
      sentCount += 1;
    }
  }

  for (const rec of followUpsToday) {
    const key = `${scopeKey}:followup:${rec.youth_code}:${todayIso}`;
    if (sentSet.has(key)) continue;

    const ok = await showSystemNotification(
      `📅 تذكير متابعة اليوم — ${rec.youth_name}`,
      'موعد المتابعة المحدد له اليوم في تطبيق راعِينا. اضغط للتواصل أو تسجيل المتابعة.',
      key
    );
    if (ok) {
      sentSet.add(key);
      sentCount += 1;
    }
  }

  if (sentCount > 0) {
    writeSentTodaySet(todayIso, sentSet);
  }

  return sentCount;
}

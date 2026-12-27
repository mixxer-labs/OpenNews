export const DEFAULT_DAILY_NOTIFICATION_LIMIT = 3;
export const MIN_BREAKING_PUBLISHERS = 3;

export type NotificationBudgetReason =
  | 'allowed'
  | 'disabled'
  | 'quiet_hours'
  | 'daily_limit'
  | 'story_already_notified'
  | 'not_breaking'
  | 'insufficient_publishers';

export interface NotificationBudgetInput {
  enabled: boolean;
  breakingOnly: boolean;
  isBreaking: boolean;
  distinctPublisherCount: number;
  storyId: string;
  notifiedStoryIds: ReadonlySet<string>;
  sentToday: number;
  maxPerDay?: number;
  from?: string;
  until?: string;
  nowHHmm: string;
}

export interface NotificationBudgetDecision {
  allow: boolean;
  reason: NotificationBudgetReason;
}

export function isWithinActiveWindowHHmm(nowHHmm: string, from = '00:00', until = '23:59'): boolean {
  const safeFrom = from || '00:00';
  const safeUntil = until || '23:59';
  const safeNow = nowHHmm || '12:00';
  return safeFrom <= safeUntil
    ? safeNow >= safeFrom && safeNow <= safeUntil
    : safeNow >= safeFrom || safeNow <= safeUntil;
}

export function resetDailyCountIfNewDay(
  storedDate: string | undefined,
  storedCount: number,
  todayDate: string,
): number {
  return storedDate === todayDate ? Math.max(0, storedCount) : 0;
}

/**
 * Pure, cross-platform notification budget policy mirrored in Android (`NewsPushMonitorService`)
 * and Service Worker (`public/sw-breaking.js`).
 */
export function evaluateNotificationBudget(
  input: NotificationBudgetInput,
): NotificationBudgetDecision {
  if (!input.enabled) {
    return { allow: false, reason: 'disabled' };
  }
  if (!isWithinActiveWindowHHmm(input.nowHHmm, input.from, input.until)) {
    return { allow: false, reason: 'quiet_hours' };
  }
  const limit = input.maxPerDay ?? DEFAULT_DAILY_NOTIFICATION_LIMIT;
  if (input.sentToday >= limit) {
    return { allow: false, reason: 'daily_limit' };
  }
  if (input.storyId && input.notifiedStoryIds.has(input.storyId)) {
    return { allow: false, reason: 'story_already_notified' };
  }
  if (input.breakingOnly) {
    if (!input.isBreaking) {
      return { allow: false, reason: 'not_breaking' };
    }
    if (input.distinctPublisherCount < MIN_BREAKING_PUBLISHERS) {
      return { allow: false, reason: 'insufficient_publishers' };
    }
  }
  return { allow: true, reason: 'allowed' };
}

/**
 * Feature flag for optional shared FCM topic push.
 * Default is strictly OFF until Firebase project configuration is supplied.
 */
export function isFcmTopicPushEnabled(env: Record<string, string | boolean | undefined> = {}): boolean {
  const raw = env.VITE_FCM_TOPIC_PUSH;
  return raw === true || raw === 'true';
}

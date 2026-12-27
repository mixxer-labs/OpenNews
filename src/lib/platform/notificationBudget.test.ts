import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  DEFAULT_DAILY_NOTIFICATION_LIMIT,
  evaluateNotificationBudget,
  isFcmTopicPushEnabled,
  MIN_BREAKING_PUBLISHERS,
  resetDailyCountIfNewDay,
} from './notificationBudget';

interface FixtureCase {
  name: string;
  enabled: boolean;
  breakingOnly: boolean;
  isBreaking: boolean;
  distinctPublisherCount: number;
  storyId: string;
  notifiedStoryIds: string[];
  sentToday: number;
  maxPerDay: number;
  from: string;
  until: string;
  nowHHmm: string;
  expectedAllow: boolean;
  expectedReason: string;
}

const cases = JSON.parse(
  readFileSync(new URL('./__fixtures__/notification-budget-cases.json', import.meta.url), 'utf8'),
) as FixtureCase[];

test('notification budget defaults are max 3/day and >= 3 distinct publishers for breaking', () => {
  assert.equal(DEFAULT_DAILY_NOTIFICATION_LIMIT, 3);
  assert.equal(MIN_BREAKING_PUBLISHERS, 3);
  assert.equal(isFcmTopicPushEnabled({}), false);
  assert.equal(isFcmTopicPushEnabled({ VITE_FCM_TOPIC_PUSH: 'false' }), false);
  assert.equal(isFcmTopicPushEnabled({ VITE_FCM_TOPIC_PUSH: 'true' }), true);
});

test('evaluateNotificationBudget matches every shared fixture case', () => {
  assert.ok(cases.length >= 12);
  for (const tc of cases) {
    const result = evaluateNotificationBudget({
      enabled: tc.enabled,
      breakingOnly: tc.breakingOnly,
      isBreaking: tc.isBreaking,
      distinctPublisherCount: tc.distinctPublisherCount,
      storyId: tc.storyId,
      notifiedStoryIds: new Set(tc.notifiedStoryIds),
      sentToday: tc.sentToday,
      maxPerDay: tc.maxPerDay,
      from: tc.from,
      until: tc.until,
      nowHHmm: tc.nowHHmm,
    });
    assert.equal(result.allow, tc.expectedAllow, `${tc.name}: allow mismatch`);
    assert.equal(result.reason, tc.expectedReason, `${tc.name}: reason mismatch`);
  }
});

test('resetDailyCountIfNewDay resets counter only when calendar date changes', () => {
  assert.equal(resetDailyCountIfNewDay('2026-12-27', 3, '2026-12-27'), 3);
  assert.equal(resetDailyCountIfNewDay('2026-12-26', 3, '2026-12-27'), 0);
});

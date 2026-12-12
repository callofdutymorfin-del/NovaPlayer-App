import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_USER_PROFILE,
  accumulateWatchSeconds,
  formatWatchTimeLabel,
  getProfileInitials,
  markMediaCompletedInProfile,
  normalizeUserProfile,
} from './profileService';

test('formatWatchTimeLabel renders minimal human-friendly watch counters', () => {
  assert.equal(formatWatchTimeLabel(0), '0h 0m watched');
  assert.equal(formatWatchTimeLabel(45), '0h 0m watched');
  assert.equal(formatWatchTimeLabel(1800), '0h 30m watched');
  assert.equal(formatWatchTimeLabel(3600), '1.0 hrs watched');
  assert.equal(formatWatchTimeLabel(44640), '12.4 hrs watched');
  assert.equal(formatWatchTimeLabel(-50), '0h 0m watched');
});

test('accumulateWatchSeconds and markMediaCompletedInProfile update profile immutably', () => {
  const base = { ...DEFAULT_USER_PROFILE };
  const afterWatch = accumulateWatchSeconds(base, 125);
  assert.equal(afterWatch.totalWatchSeconds, 125);
  assert.equal(base.totalWatchSeconds, 0);

  // Ignores non-positive or absurd single-tick deltas
  assert.equal(accumulateWatchSeconds(afterWatch, 0), afterWatch);
  assert.equal(accumulateWatchSeconds(afterWatch, -10), afterWatch);

  const completedOnce = markMediaCompletedInProfile(afterWatch, 'mov-1');
  assert.deepEqual(completedOnce.completedMediaIds, ['mov-1']);

  // Deduplicates already-completed media IDs
  const completedTwice = markMediaCompletedInProfile(completedOnce, 'mov-1');
  assert.equal(completedTwice, completedOnce);
});

test('getProfileInitials and normalizeUserProfile sanitize inputs reliably', () => {
  assert.equal(getProfileInitials('Alex Mercer'), 'AM');
  assert.equal(getProfileInitials('Guest'), 'GU');
  assert.equal(getProfileInitials('   '), 'G');

  const normalized = normalizeUserProfile({
    displayName: '   ',
    totalWatchSeconds: -99,
    avatarPresetId: 'non-existent',
    completedMediaIds: ['a', 'a', 'b'],
  });
  assert.equal(normalized.displayName, 'Guest');
  assert.equal(normalized.totalWatchSeconds, 0);
  assert.equal(normalized.avatarPresetId, DEFAULT_USER_PROFILE.avatarPresetId);
  assert.deepEqual(normalized.completedMediaIds, ['a', 'b']);
});

import type { Leaderboard, LeaderboardEntry, LeaderboardStanding } from '@/api/types';
import { translate } from '@/i18n/translate';

import { avatarColors, avatarInitials, boardNote, parseFilters, podiumOrder, primaryValue, standingHint, tierKey } from '../leaderboard';

const t = (key: string, params?: Record<string, string | number>) => translate('en', key, params);
const format = (value: number) => new Intl.NumberFormat('en').format(value);

const entry = (overrides: Partial<LeaderboardEntry> = {}): LeaderboardEntry => ({
    rank: 1,
    displayName: 'Gia Ngọc',
    points: 3210,
    attempts: 403,
    correct: 305,
    accuracy: 76,
    streak: 0,
    movement: 0,
    isNew: false,
    languages: ['fr-FR'],
    isMe: false,
    ...overrides,
});

const standing = (overrides: Partial<LeaderboardStanding> = {}): LeaderboardStanding => ({
    displayName: 'Hana Learner',
    visible: true,
    excluded: false,
    rank: 4,
    points: 120,
    attempts: 20,
    correct: 15,
    accuracy: 75,
    streak: 0,
    attemptsToQualify: 30,
    next: { displayName: 'Gia Ngọc', points: 31 },
    pointsToTop: null,
    ...overrides,
});

const board = (me: LeaderboardStanding | null): Leaderboard => ({
    board: 'points',
    period: 'week',
    language: null,
    periodStart: null,
    resetsAt: null,
    generatedAt: '2026-11-30T23:07:42+01:00',
    refreshSeconds: 60,
    rules: { accuracyMinAttempts: 50, streakDailyAttempts: 10, correct: 10, oneSkill: 4, effort: 1, fastBonus: 5, quickBonus: 2 },
    languages: ['fr-FR'],
    movementAvailable: true,
    entries: [],
    hallOfFame: [],
    me,
});

describe('leaderboard helpers', () => {
    it('reads the filters from the link and falls back to the defaults', () => {
        expect(parseFilters({})).toEqual({ board: 'points', period: 'week', language: '' });
        expect(parseFilters({ board: 'streak', period: 'all', language: 'fr-FR' })).toEqual({
            board: 'streak',
            period: 'all',
            language: 'fr-FR',
        });
        expect(parseFilters({ board: 'cheaters', period: ['month'], language: 'French' })).toEqual({
            board: 'points',
            period: 'month',
            language: '',
        });
    });

    it('gives tiers, initials and a stable podium colour', () => {
        expect([tierKey(10), tierKey(11), tierKey(51)]).toEqual(['leaderboardTop10', 'leaderboardTop50', 'leaderboardTop100']);
        expect(avatarInitials('Gia Ngọc')).toBe('GN');
        expect(avatarInitials('  émile  ')).toBe('É');
        expect(avatarInitials('Anh Thư Lê')).toBe('AL');
        expect(avatarColors('Gia Ngọc')).toEqual(avatarColors('Gia Ngọc'));
        expect(avatarColors('Gia Ngọc').background).toMatch(/^#[0-9a-f]{6}$/);
    });

    it('shows the value each board ranks by', () => {
        expect(primaryValue(t, 'points', entry(), format)).toBe('3,210 pts');
        expect(primaryValue(t, 'accuracy', entry(), format)).toBe('76% correct');
        expect(primaryValue(t, 'streak', entry({ streak: 4 }), format)).toBe('4-day streak');
    });

    it('puts the winner in the middle of the podium', () => {
        const ranks = podiumOrder([entry({ rank: 1 }), entry({ rank: 2 }), entry({ rank: 3 }), entry({ rank: 4 })]).map(
            (item) => item.rank,
        );
        expect(ranks).toEqual([2, 1, 3]);
        expect(podiumOrder([entry({ rank: 1 })]).map((item) => item.rank)).toEqual([1]);
    });

    it('tells the learner what it takes to climb', () => {
        expect(standingHint(t, 'points', board(standing()), format)).toBe(t('leaderboardToNext', { points: '31', name: 'Gia Ngọc' }));
        expect(standingHint(t, 'points', board(standing({ rank: 1, next: null })), format)).toBe(t('leaderboardFirst'));
        expect(standingHint(t, 'points', board(standing({ rank: null, next: null, pointsToTop: 1200 })), format)).toBe(
            t('leaderboardToTop', { points: '1,200' }),
        );
        expect(standingHint(t, 'accuracy', board(standing()), format)).toBe(t('leaderboardQualify', { count: 30 }));
        expect(standingHint(t, 'streak', board(standing({ streak: 3 })), format)).toBe(t('leaderboardKeepStreak', { count: 10 }));
        expect(standingHint(t, 'points', board(standing({ visible: false })), format)).toBe('');
        expect(standingHint(t, 'points', board(null), format)).toBe('');
        expect(boardNote(t, 'accuracy', board(null))).toBe(t('leaderboardAccuracyNote', { count: 50 }));
        expect(boardNote(t, 'points', undefined)).toBe('');
    });
});

import type { AppNotification } from '@/api/types';
import { translate } from '@/i18n/translate';

import {
    badgeLabel,
    notificationDetail,
    notificationSince,
    notificationTarget,
    notificationTitle,
    notificationWhen,
    parsePushUrl,
    takenDecks,
} from '../notifications';

const t = (key: string, params?: Record<string, string | number>) => translate('en', key, params);
const now = new Date('2026-12-06T15:00:00');

const reminder = (overrides: Partial<AppNotification> = {}, data: Partial<AppNotification['data']> = {}): AppNotification => ({
    id: 9,
    type: 'reminder',
    day: '2026-12-06',
    data: { dueCount: 3, streakDays: 4, since: null, decks: [{ deckId: 4, title: 'Les fruits', dueCount: 3 }], ...data },
    createdAt: '2026-12-06T18:00:00+01:00',
    read: false,
    done: false,
    ...overrides,
});

describe('reminder notifications', () => {
    it('reads like the web bell', () => {
        expect(notificationTitle(t, reminder())).toBe('3 cards to review today');
        expect(notificationTitle(t, reminder({}, { dueCount: 1 }))).toBe('1 card to review today');
        expect(notificationTitle(t, reminder({}, { dueCount: 0, decks: [] }))).toBe('Keep your 4-day streak alive');
        expect(notificationTitle(t, reminder({ done: true }))).toBe('Practice done for today');
        expect(badgeLabel(4)).toBe('4');
        expect(badgeLabel(12)).toBe('9+');
    });

    it('dates them, and says since when cards wait', () => {
        expect(notificationWhen(t, reminder(), 'en', now)).toBe('Today');
        expect(notificationWhen(t, reminder({ day: '2026-12-05' }), 'en', now)).toBe('Yesterday');
        expect(notificationSince(t, reminder({}, { since: '2026-12-05' }), 'en', now)).toBe('Since yesterday');
        expect(notificationSince(t, reminder({}, { since: '2026-12-01' }), 'en', now)).toBe('Since Dec 1');
    });

    it('opens the due cards of a single deck, otherwise My decks', () => {
        expect(notificationTarget(reminder(), 'en', now)).toEqual({ deckId: 4, mode: 'due' });
        expect(
            notificationTarget(
                reminder(
                    {},
                    {
                        decks: [
                            { deckId: 4, title: 'A', dueCount: 1 },
                            { deckId: 5, title: 'B', dueCount: 2 },
                        ],
                    },
                ),
                'en',
                now,
            ),
        ).toBe('decks');
        expect(notificationTarget(reminder({ day: '2026-12-05' }), 'en', now)).toBe('decks');
    });

    it('turns a push url into an app path and the notification to mark read', () => {
        expect(parsePushUrl('/decks/4/practice?mode=due&notification=9')).toEqual({
            path: '/decks/4/practice?mode=due',
            notificationId: 9,
        });
        expect(parsePushUrl('/decks?from=push')).toEqual({ path: '/decks', notificationId: null });
        expect(parsePushUrl('https://evil.example/x')).toBeNull();
        expect(parsePushUrl(undefined)).toBeNull();
    });
});

const overtaken = (decks: AppNotification['data']['decks']): AppNotification => ({
    id: 12,
    type: 'overtaken',
    day: null,
    data: { decks },
    createdAt: '2026-12-06T10:00:00+01:00',
    read: false,
    done: false,
});
const recap = (data: Partial<AppNotification['data']>): AppNotification => ({ ...overtaken([]), id: 13, type: 'weekly_recap', data });

describe('leaderboard news', () => {
    const verbs = { deckId: 5, title: 'Verbes 1', rival: 'Léa', rivalCount: 1, rivalScore: 120, userScore: 105 };

    it('names who took the place and what takes it back', () => {
        const item = overtaken([verbs]);
        expect(notificationTitle(t, item)).toBe('Léa took your place on Verbes 1');
        expect(notificationDetail(t, item)).toBe('16 more points than your last score takes it back.');
        expect(takenDecks(item)).toEqual([]);
        expect(notificationTitle(t, overtaken([{ ...verbs, rivalCount: 2 }]))).toBe('Léa and 1 other learner took your place on Verbes 1');
        expect(notificationTitle(t, overtaken([{ ...verbs, rivalCount: 4 }]))).toBe('Léa and 3 other learners took your place on Verbes 1');
    });

    it('lists the decks when several places were taken, and opens a full run of the first', () => {
        const item = overtaken([verbs, { ...verbs, deckId: 6, title: 'Couleurs' }]);
        expect(notificationTitle(t, item)).toBe('Your place was taken on 2 decks');
        expect(notificationDetail(t, item)).toBe('');
        expect(takenDecks(item).map((deck) => deck.title)).toEqual(['Verbes 1', 'Couleurs']);
        expect(notificationTarget(item, 'en', now)).toEqual({ deckId: 5, mode: 'all' });
    });

    it('sums up last week and opens the leaderboard', () => {
        const item = recap({ rank: 12, decks: [], winner: { displayName: 'Léa', points: 840 } });
        expect(notificationTitle(t, item)).toBe(t('notificationRecapRank', { rank: 12 }));
        expect(notificationDetail(t, item)).toBe(t('notificationRecapWinner', { winner: 'Léa', points: 840 }));
        expect(notificationTitle(t, recap({ rank: null, winner: null }))).toBe(t('notificationRecapNew'));
        expect(notificationDetail(t, recap({ rank: null, winner: null }))).toBe(t('notificationRecapNoWinner'));
        expect(notificationTarget(item, 'en', now)).toBe('leaderboard');
    });

    it('follows the links of its pushes', () => {
        expect(parsePushUrl('/decks/5/practice?mode=all&from=push&notification=12')).toEqual({
            path: '/decks/5/practice?mode=all',
            notificationId: 12,
        });
        expect(parsePushUrl('/leaderboard?from=push&notification=13')).toEqual({ path: '/leaderboard', notificationId: 13 });
    });
});

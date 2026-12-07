import type { DeckRanking } from '@/api/types';
import { translate } from '@/i18n/translate';

import { rankingCards, rankingHint, showOwnPlace } from '../deckRanking';

const t = (key: string, params?: Record<string, string | number>) => translate('en', key, params);
const entry = (rank: number, displayName: string, score: number, isMe = false) => ({
    rank,
    displayName,
    score,
    cardCount: 30,
    achievedAt: '2026-12-07T10:00:00+00:00',
    isMe,
});
const me = { score: 80, cardCount: 30, ranked: true, rank: 2, total: 2, ahead: { displayName: 'Léa', score: 120 } };

describe('deck ranking', () => {
    it('invites a first run when nobody or not the learner has a score', () => {
        expect(rankingHint(t, { entries: [], me: null })).toBe(t('deckRankingEmpty'));
        expect(rankingHint(t, { entries: [entry(1, 'Léa', 120)], me: null })).toBe(t('deckRankingNoScore'));
    });

    it('says what takes the next place, or that the learner leads', () => {
        const ranking: DeckRanking = { entries: [entry(1, 'Léa', 120), entry(2, 'Sam', 80, true)], me };
        expect(rankingHint(t, ranking)).toBe('41 more points than your last score takes Léa’s place.');
        expect(rankingHint(t, { ...ranking, me: { ...me, rank: 1, ahead: null } })).toBe('You are first on this deck.');
        expect(rankingHint(t, { entries: [entry(1, 'Sam', 80, true)], me: { ...me, rank: 1, total: 1, ahead: null } })).toBe('');
        expect(rankingHint(t, { ...ranking, me: { ...me, ranked: false } })).toBe(t('deckRankingHidden', { rank: 2, total: 2 }));
    });

    it('adds the learner’s own place below a list that leaves them out', () => {
        expect(showOwnPlace({ entries: [entry(1, 'Léa', 120)], me: { ...me, rank: 11 } })).toBe(true);
        expect(showOwnPlace({ entries: [entry(1, 'Sam', 80, true)], me })).toBe(false);
        expect(showOwnPlace({ entries: [], me: null })).toBe(false);
        expect(rankingCards(t, 1)).toBe('on 1 card');
        expect(rankingCards(t, 30)).toBe('on 30 cards');
    });
});

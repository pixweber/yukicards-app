import type { DeckRanking } from '@/api/types';

type Translate = (key: string, params?: Record<string, string | number>) => string;

/** "on 12 cards" / "on 1 card". */
export const rankingCards = (t: Translate, count: number) => (count === 1 ? t('deckRankingCardsOne') : t('deckRankingCards', { count }));

/**
 * DeckRanking.vue hint: how to get a score, what takes the next place up (one point more than the gap),
 * that the learner leads, or where they would be if they were on the leaderboard.
 */
export function rankingHint(t: Translate, ranking: DeckRanking): string {
    const { me } = ranking;
    if (!me) return ranking.entries.length ? t('deckRankingNoScore') : t('deckRankingEmpty');
    if (!me.ranked) return t('deckRankingHidden', { rank: me.rank, total: me.total });
    if (me.ahead) return t('deckRankingBehind', { gap: me.ahead.score - me.score + 1, name: me.ahead.displayName });
    return me.total > 1 ? t('deckRankingFirst') : '';
}

/** The learner's own row goes under the list when the top entries do not include it. */
export const showOwnPlace = (ranking: DeckRanking) => ranking.me !== null && !ranking.entries.some((entry) => entry.isMe);

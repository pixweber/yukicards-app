import { useQuery } from '@tanstack/react-query';
import { StyleSheet, Text, View } from 'react-native';

import { fetchDeckRanking } from '@/api/practice';
import { AppText } from '@/components/AppText';
import { LeaderboardAvatar } from '@/features/leaderboard/LeaderboardParts';
import { useI18n } from '@/i18n/I18nProvider';
import { colors, fonts, fontSize, maxFontScale, radius } from '@/theme/tokens';

import { rankingCards, rankingHint, showOwnPlace } from './deckRanking';

export const deckRankingKey = (deckId: number) => ['deckRanking', deckId] as const;

// DeckRanking.vue: each learner's latest full run through the deck, best first, and where the learner stands.
// Signed-in only, and optional: the deck page works without it.
export function DeckRanking({ deckId }: { deckId: number }) {
    const { t } = useI18n();
    const ranking = useQuery({ queryKey: deckRankingKey(deckId), queryFn: () => fetchDeckRanking(deckId) });
    if (!ranking.data) return null;
    const { entries, me } = ranking.data;
    const hint = rankingHint(t, ranking.data);

    return (
        <View style={styles.section} testID="deck-ranking">
            <AppText style={styles.title} accessibilityRole="header">
                {t('deckRankingTitle')}
            </AppText>
            <AppText variant="small">{t('deckRankingLead')}</AppText>
            {entries.length ? (
                <View style={styles.list}>
                    {entries.map((entry) => (
                        <Row
                            key={`${entry.rank}-${entry.displayName}`}
                            rank={entry.rank}
                            name={entry.displayName}
                            mine={entry.isMe}
                            score={entry.score}
                            cardCount={entry.cardCount}
                            testID="deck-ranking-row"
                        />
                    ))}
                </View>
            ) : null}
            {me && showOwnPlace(ranking.data) ? (
                <Row rank={me.rank} name={null} mine score={me.score} cardCount={me.cardCount} testID="deck-ranking-me" />
            ) : null}
            {hint ? (
                <AppText variant="small" style={styles.hint} testID="deck-ranking-hint">
                    {hint}
                </AppText>
            ) : null}
        </View>
    );
}

/** A leaderboard-style row; name null is the learner's own place below the list ("Your place", no avatar). */
function Row({
    rank,
    name,
    mine,
    score,
    cardCount,
    testID,
}: {
    rank: number;
    name: string | null;
    mine: boolean;
    score: number;
    cardCount: number;
    testID: string;
}) {
    const { t } = useI18n();
    const points = t('deckRankingPoints', { score });
    const cards = rankingCards(t, cardCount);
    return (
        <View
            style={[styles.row, mine && styles.rowMine]}
            testID={testID}
            accessible
            accessibilityLabel={[
                t('deckRankingRank', { rank }),
                name ?? t('deckRankingYourPlace'),
                mine && name ? t('deckRankingYou') : '',
                points,
                cards,
            ]
                .filter(Boolean)
                .join(', ')}>
            <Text maxFontSizeMultiplier={maxFontScale} style={[styles.rank, rank <= 3 && styles.rankTop]}>
                {rank}
            </Text>
            {name ? <LeaderboardAvatar name={name} size={30} /> : null}
            <View style={styles.person}>
                <AppText style={styles.name} numberOfLines={1}>
                    {name ?? t('deckRankingYourPlace')}
                </AppText>
                {mine && name ? <AppText style={styles.you}>{t('deckRankingYou')}</AppText> : null}
            </View>
            <View style={styles.score}>
                <AppText style={styles.points}>{points}</AppText>
                <AppText variant="small">{cards}</AppText>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    section: { gap: 8 },
    title: { fontFamily: fonts.heading, fontSize: fontSize.lead, color: colors.ink },
    list: { gap: 6 },
    // The learner's own row: a tinted background and a full border (never a side accent bar).
    row: {
        minHeight: 56,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingVertical: 8,
        paddingHorizontal: 10,
        borderWidth: 1,
        borderColor: colors.line,
        borderRadius: radius.md,
        backgroundColor: colors.surface,
    },
    rowMine: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
    rank: {
        width: 26,
        fontFamily: fonts.semibold,
        fontSize: fontSize.sm,
        color: colors.muted,
        textAlign: 'center',
        fontVariant: ['tabular-nums'],
    },
    rankTop: { color: colors.ink },
    person: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 6 },
    name: { flexShrink: 1, fontFamily: fonts.semibold },
    you: {
        paddingHorizontal: 8,
        paddingVertical: 1,
        borderRadius: 999,
        overflow: 'hidden',
        backgroundColor: colors.surface,
        color: colors.primaryDark,
        fontFamily: fonts.semibold,
        fontSize: fontSize.xs,
    },
    score: { alignItems: 'flex-end', gap: 1 },
    points: { fontFamily: fonts.bold, fontSize: fontSize.sm, fontVariant: ['tabular-nums'] },
    hint: { color: colors.ink },
});

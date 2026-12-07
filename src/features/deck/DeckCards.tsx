import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { fetchDeckCards } from '@/api/practice';
import type { CardStatus } from '@/api/types';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { useI18n } from '@/i18n/I18nProvider';
import { colors, fonts, fontSize, radius } from '@/theme/tokens';

const statusKeys: Record<CardStatus, string> = {
    new: 'cardStatusNew',
    due: 'cardStatusDue',
    learning: 'cardStatusLearning',
    mastered: 'cardStatusMastered',
};

const statusColors: Record<CardStatus, { backgroundColor: string; color: string }> = {
    new: { backgroundColor: colors.learningCanvas, color: colors.muted },
    due: { backgroundColor: colors.warningSoft, color: colors.warningDark },
    learning: { backgroundColor: colors.primarySoft, color: colors.primaryDark },
    mastered: { backgroundColor: colors.successSoft, color: colors.success },
};

const firstCards = 12;

// DeckDetail.vue "Cards in this deck": the learner's progress per card. Answers are never sent here
// (practice reveals them). The first 12, then "Show all".
export function DeckCards({ deckId }: { deckId: number }) {
    const { t } = useI18n();
    const cards = useQuery({ queryKey: ['deckCards', deckId], queryFn: () => fetchDeckCards(deckId) });
    const [showAll, setShowAll] = useState(false);
    const list = cards.data ?? [];
    if (!list.length) return null;

    const counts = list.reduce((total, card) => ({ ...total, [card.status]: total[card.status] + 1 }), {
        new: 0,
        due: 0,
        learning: 0,
        mastered: 0,
    });
    const visible = showAll ? list : list.slice(0, firstCards);

    return (
        <View style={styles.section} testID="deck-cards">
            <View style={styles.heading}>
                <AppText style={styles.title} accessibilityRole="header">
                    {t('deckCardsTitle')}
                </AppText>
                <AppText variant="small">{t('cards', { count: list.length })}</AppText>
            </View>
            <AppText variant="muted">{t('deckCardsLead')}</AppText>
            <AppText style={styles.summary} testID="deck-cards-summary">
                {t('cardStatusSummary', counts)}
            </AppText>
            <View style={styles.list}>
                {visible.map((card) => (
                    <View key={card.id} style={styles.row} testID="deck-card-row">
                        <AppText style={styles.prompt} numberOfLines={2}>
                            {card.prompt ?? '—'}
                        </AppText>
                        <AppText style={[styles.status, statusColors[card.status]]}>{t(statusKeys[card.status])}</AppText>
                    </View>
                ))}
            </View>
            {list.length > firstCards ? (
                <Button
                    title={showAll ? t('showFewerCards') : t('showAllCards', { count: list.length })}
                    variant="ghost"
                    size="small"
                    onPress={() => setShowAll((current) => !current)}
                    style={styles.toggle}
                    testID="deck-cards-toggle"
                />
            ) : null}
        </View>
    );
}

const styles = StyleSheet.create({
    section: { gap: 10, marginTop: 22 },
    heading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
    title: { flex: 1, fontFamily: fonts.heading, fontSize: 19, color: colors.ink },
    summary: { fontFamily: fonts.medium, color: colors.ink },
    list: { borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, backgroundColor: colors.surface, overflow: 'hidden' },
    row: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        minHeight: 48,
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderTopWidth: StyleSheet.hairlineWidth,
        borderTopColor: colors.line,
    },
    prompt: { flex: 1, color: colors.ink },
    status: {
        paddingVertical: 3,
        paddingHorizontal: 8,
        overflow: 'hidden',
        borderRadius: radius.pill,
        fontFamily: fonts.bold,
        fontSize: fontSize.xs,
    },
    toggle: { alignSelf: 'flex-start' },
});

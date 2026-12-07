import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { ActivityIndicator, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import { errorMessage } from '@/api/errors';
import { fetchCategories, fetchPublicDeckPage } from '@/api/public';
import type { DeckSummary } from '@/api/types';
import { AppText } from '@/components/AppText';
import { DeckCard } from '@/components/DeckCard';
import { FormAlert } from '@/components/FormAlert';
import { SectionHeader } from '@/components/SectionHeader';
import { useLearning } from '@/features/learning/learning';
import { useI18n } from '@/i18n/I18nProvider';
import { colors } from '@/theme/tokens';

export const HOME_DECK_LIMIT = 6;

const openPractice = (deck: DeckSummary) => router.push({ pathname: '/decks/[id]/practice', params: { id: deck.id } });

// PublicDeckBrowser.vue on the landing page, as a sideways carousel of the most popular decks.
// The full searchable browser is the Decks tab ("See all").
export function HomeDecks() {
    const { t } = useI18n();
    const { width } = useWindowDimensions();
    const categories = useQuery({ queryKey: ['categories'], queryFn: fetchCategories });
    // Like PublicDeckBrowser.vue: the learner's active language pair, and only the first page.
    const { activePair } = useLearning();
    const filters = { sort: 'popular' as const, category: '', q: '', from: activePair?.from ?? '', to: activePair?.to ?? '' };
    const decks = useQuery({
        queryKey: ['publicDecks', 'home', filters],
        queryFn: async () => (await fetchPublicDeckPage(filters, 1, HOME_DECK_LIMIT)).decks,
    });
    // A little of the next card shows, so the row reads as swipeable.
    const cardWidth = Math.min(320, width - 72);

    return (
        <View style={styles.section} testID="home-decks">
            <SectionHeader
                title={t('sortPopular')}
                action={t('seeAll')}
                onAction={() => router.navigate('/explore')}
                actionTestID="home-all-decks"
            />
            {decks.isPending ? <ActivityIndicator color={colors.primary} style={styles.loading} /> : null}
            {decks.isError ? (
                <View style={styles.error}>
                    <FormAlert tone="error" message={errorMessage(t, decks.error)} />
                </View>
            ) : null}
            {decks.data && !decks.data.length ? (
                <AppText variant="muted" style={styles.empty}>
                    {t('noPublicDecksLead')}
                </AppText>
            ) : null}
            {decks.data?.length ? (
                <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    decelerationRate="fast"
                    snapToInterval={cardWidth + 12}
                    contentContainerStyle={styles.list}>
                    {decks.data.slice(0, HOME_DECK_LIMIT).map((deck) => (
                        <View key={deck.id} style={{ width: cardWidth }}>
                            <DeckCard
                                deck={deck}
                                categories={categories.data}
                                onOpen={openPractice}
                                onPractice={openPractice}
                                style={styles.card}
                            />
                        </View>
                    ))}
                </ScrollView>
            ) : null}
        </View>
    );
}

const styles = StyleSheet.create({
    card: { flex: 1 },
    empty: { paddingHorizontal: 20 },
    section: { gap: 4 },
    loading: { marginVertical: 24 },
    error: { paddingHorizontal: 20 },
    list: { gap: 12, paddingHorizontal: 20, paddingVertical: 2, alignItems: 'stretch' },
});

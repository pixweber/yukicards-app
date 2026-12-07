import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, View } from 'react-native';

import { errorMessage } from '@/api/errors';
import { fetchCategories, fetchPublicDeckPage } from '@/api/public';
import type { DeckFilters, DeckSummary } from '@/api/types';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { DeckCard } from '@/components/DeckCard';
import { DeckFilterBar } from '@/components/DeckFilterBar';
import { EmptyState } from '@/components/EmptyState';
import { FormAlert } from '@/components/FormAlert';
import { RichText } from '@/components/RichText';
import { useAuth } from '@/auth/AuthProvider';
import { useLearning } from '@/features/learning/learning';
import { useI18n } from '@/i18n/I18nProvider';
import { colors, fonts } from '@/theme/tokens';
import { categoryOptions, languageOptions, levelOptions, sortOptions } from '@/utils/filterOptions';

// The "Decks" tab = ExplorePage.vue + PublicDeckBrowser.vue: every public deck, searchable and filterable,
// 20 at a time (more load as the list scrolls). Signed-in learners start on the language pair they study and
// open a deck's page first; guests have no deck page and go straight to practice.
export default function ExploreScreen() {
    const { t, locale } = useI18n();
    const { user } = useAuth();
    const { activePair } = useLearning();
    const params = useLocalSearchParams<{ category?: string; q?: string }>();
    const [filters, setFilters] = useState<DeckFilters>({
        sort: 'popular',
        category: params.category ?? '',
        q: params.q ?? '',
        from: activePair?.from ?? '',
        to: activePair?.to ?? '',
        level: '',
    });

    // A new learned language picked in the header filters the catalogue on it ("All languages" is one tap away).
    // (React's "adjust state during render" pattern: no effect, no extra render pass.)
    const pairId = activePair?.id;
    const [followedPair, setFollowedPair] = useState(pairId);
    if (pairId !== followedPair) {
        setFollowedPair(pairId);
        setFilters((current) => ({ ...current, from: activePair?.from ?? '', to: activePair?.to ?? '' }));
    }

    const categories = useQuery({ queryKey: ['categories'], queryFn: fetchCategories });
    const decks = useInfiniteQuery({
        queryKey: ['publicDecks', 'paged', filters],
        queryFn: ({ pageParam }) => fetchPublicDeckPage(filters, pageParam),
        initialPageParam: 1,
        getNextPageParam: (last) => (last.pagination.page < last.pagination.totalPages ? last.pagination.page + 1 : undefined),
        placeholderData: (previous) => previous,
    });
    const list = decks.data?.pages.flatMap((page) => page.decks) ?? [];
    const total = decks.data?.pages[0]?.pagination.total ?? null;

    const change = (field: string, value: string) => setFilters((current) => ({ ...current, [field]: value }));
    const practice = useCallback((deck: DeckSummary) => router.push({ pathname: '/decks/[id]/practice', params: { id: deck.id } }), []);
    const openDeck = useCallback((deck: DeckSummary) => router.push({ pathname: '/decks/[id]', params: { id: deck.id } }), []);

    const header = (
        <View style={styles.header}>
            <RichText source={t('exploreTitle')} style={styles.title} />
            <AppText variant="muted" style={styles.lead}>
                {t('exploreLead')}
            </AppText>
            <DeckFilterBar
                search={filters.q}
                onSearch={(q) => change('q', q)}
                onChange={change}
                fields={[
                    {
                        key: 'category',
                        label: t('category'),
                        value: filters.category,
                        options: categoryOptions(t, locale, categories.data ?? []),
                        testID: 'filter-category',
                    },
                    {
                        key: 'sort',
                        label: t('sortBy'),
                        value: filters.sort,
                        defaultValue: 'popular',
                        options: sortOptions(t, ['popular', 'trending']),
                        testID: 'filter-sort',
                    },
                    {
                        key: 'from',
                        label: t('filterFrom'),
                        value: filters.from,
                        options: languageOptions(t, locale),
                        testID: 'filter-from',
                    },
                    { key: 'to', label: t('filterTo'), value: filters.to, options: languageOptions(t, locale), testID: 'filter-to' },
                    { key: 'level', label: t('deckLevel'), value: filters.level ?? '', options: levelOptions(t), testID: 'filter-level' },
                ]}
            />
            {filters.q || total !== null ? (
                <View style={styles.resultsBar}>
                    {filters.q ? <AppText style={styles.resultsLabel}>{t('searchResultsFor', { query: filters.q })}</AppText> : null}
                    {total !== null ? (
                        <AppText variant="small" accessibilityLiveRegion="polite" testID="explore-results-count">
                            {total === 1 ? t('exploreResultsCountOne') : t('exploreResultsCount', { count: total.toLocaleString(locale) })}
                        </AppText>
                    ) : null}
                </View>
            ) : null}
            {decks.isError ? (
                <View style={styles.error}>
                    <FormAlert tone="error" message={errorMessage(t, decks.error)} />
                    <Button title={t('retry')} variant="ghost" size="small" onPress={() => decks.refetch()} />
                </View>
            ) : null}
            {decks.isPending ? <ActivityIndicator color={colors.primary} style={styles.loading} /> : null}
        </View>
    );

    return (
        <FlatList
            data={list}
            keyExtractor={(deck) => String(deck.id)}
            renderItem={({ item }) => (
                <DeckCard deck={item} categories={categories.data} onOpen={user ? openDeck : practice} onPractice={practice} />
            )}
            onEndReached={() => {
                if (decks.hasNextPage && !decks.isFetchingNextPage) void decks.fetchNextPage();
            }}
            onEndReachedThreshold={0.6}
            ListFooterComponent={decks.isFetchingNextPage ? <ActivityIndicator color={colors.primary} style={styles.loading} /> : undefined}
            ListHeaderComponent={header}
            ListEmptyComponent={
                decks.isSuccess ? (
                    <EmptyState
                        title={filters.q ? t('searchNoResultsTitle', { query: filters.q }) : t('noPublicDecksTitle')}
                        lead={filters.q ? t('searchNoResultsLead') : t('noPublicDecksLead')}
                    />
                ) : undefined
            }
            contentContainerStyle={styles.page}
            ItemSeparatorComponent={() => <View style={styles.separator} />}
            keyboardShouldPersistTaps="handled"
            refreshControl={
                <RefreshControl refreshing={decks.isRefetching} onRefresh={() => void decks.refetch()} tintColor={colors.primary} />
            }
            testID="explore-list"
        />
    );
}

const styles = StyleSheet.create({
    page: { padding: 20, paddingBottom: 48 },
    header: { gap: 10, marginBottom: 18 },
    // .explore-heading h1: clamp(32px, …), letter-spacing -1.5px.
    title: { fontFamily: fonts.heading, fontSize: 26, lineHeight: 31, letterSpacing: -1.5, color: colors.ink, marginTop: 4 },
    lead: { fontSize: 16, lineHeight: 25, marginBottom: 8 },
    resultsBar: { gap: 2 },
    resultsLabel: { fontFamily: fonts.semibold, color: colors.muted },
    error: { gap: 10 },
    loading: { marginVertical: 24 },
    separator: { height: 16 },
});

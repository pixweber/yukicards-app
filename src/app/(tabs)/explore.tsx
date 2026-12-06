import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, View } from 'react-native';

import { errorMessage } from '@/api/errors';
import { fetchCategories, fetchPublicDecks } from '@/api/public';
import type { DeckFilters, DeckSummary } from '@/api/types';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { DeckCard } from '@/components/DeckCard';
import { DeckFilterBar } from '@/components/DeckFilterBar';
import { EmptyState } from '@/components/EmptyState';
import { FormAlert } from '@/components/FormAlert';
import { RichText } from '@/components/RichText';
import { useI18n } from '@/i18n/I18nProvider';
import { colors, fonts } from '@/theme/tokens';
import { categoryOptions, languageOptions, sortOptions } from '@/utils/filterOptions';

// The "Decks" tab = ExplorePage.vue + PublicDeckBrowser.vue: every public deck, searchable and filterable.
// Like the web's guest browser, a deck opens straight into practice.
export default function ExploreScreen() {
    const { t, locale } = useI18n();
    const params = useLocalSearchParams<{ category?: string; q?: string }>();
    const [filters, setFilters] = useState<DeckFilters>({
        sort: 'popular',
        category: params.category ?? '',
        q: params.q ?? '',
        from: '',
        to: '',
    });

    const categories = useQuery({ queryKey: ['categories'], queryFn: fetchCategories });
    const decks = useQuery({
        queryKey: ['publicDecks', filters],
        queryFn: () => fetchPublicDecks(filters),
        placeholderData: (previous) => previous,
    });

    const change = (field: string, value: string) => setFilters((current) => ({ ...current, [field]: value }));
    const practice = useCallback((deck: DeckSummary) => router.push({ pathname: '/decks/[id]/practice', params: { id: deck.id } }), []);

    const header = (
        <View style={styles.header}>
            <AppText variant="eyebrow">{t('exploreEyebrow')}</AppText>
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
                ]}
            />
            {filters.q ? <AppText style={styles.resultsLabel}>{t('searchResultsFor', { query: filters.q })}</AppText> : null}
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
            data={decks.data ?? []}
            keyExtractor={(deck) => String(deck.id)}
            renderItem={({ item }) => <DeckCard deck={item} categories={categories.data} onOpen={practice} onPractice={practice} />}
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
    title: { fontFamily: fonts.bold, fontSize: 32, lineHeight: 38, letterSpacing: -1.5, color: colors.ink, marginTop: 4 },
    lead: { fontSize: 18, lineHeight: 28, marginBottom: 8 },
    resultsLabel: { fontFamily: fonts.semibold, color: colors.muted },
    error: { gap: 10 },
    loading: { marginVertical: 24 },
    separator: { height: 16 },
});

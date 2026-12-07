import { useQuery } from '@tanstack/react-query';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, View } from 'react-native';

import { errorMessage } from '@/api/errors';
import { fetchCategories, fetchPublicDecks } from '@/api/public';
import type { DeckSort, DeckSummary } from '@/api/types';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { CategoryVisual } from '@/components/CategoryVisual';
import { DeckCard } from '@/components/DeckCard';
import { EmptyState } from '@/components/EmptyState';
import { FormAlert } from '@/components/FormAlert';
import { SelectField } from '@/components/SelectField';
import { useI18n } from '@/i18n/I18nProvider';
import { colors, fonts } from '@/theme/tokens';
import { categoryDeckCount, categoryName } from '@/utils/categories';
import { sortOptions } from '@/utils/filterOptions';

// CategoryPage.vue: the category's visual and name, a sort select, and its public decks (opened into practice).
export default function CategoryScreen() {
    const { slug } = useLocalSearchParams<{ slug: string }>();
    const { t, locale } = useI18n();
    const [sort, setSort] = useState<DeckSort>('popular');

    const categories = useQuery({ queryKey: ['categories'], queryFn: fetchCategories });
    const category = categories.data?.find((item) => item.value === slug);
    const label = category ? categoryName(category, locale) : '';
    const decks = useQuery({
        queryKey: ['publicDecks', { category: slug, sort }],
        queryFn: () => fetchPublicDecks({ category: slug, sort, q: '', from: '', to: '' }),
        placeholderData: (previous) => previous,
    });
    const practice = useCallback((deck: DeckSummary) => router.push({ pathname: '/decks/[id]/practice', params: { id: deck.id } }), []);

    if (categories.isSuccess && !category) {
        return (
            <View style={styles.page}>
                <Stack.Screen options={{ title: t('allCategories') }} />
                <EmptyState title={t('noPublicDecksTitle')} lead={t('emptyCategoryLead')} />
            </View>
        );
    }

    const header = (
        <View style={styles.header}>
            <Stack.Screen options={{ title: label }} />
            {category ? (
                <View style={styles.heading}>
                    <CategoryVisual category={category} />
                    <View style={styles.headingText}>
                        <AppText variant="eyebrow">{t('category')}</AppText>
                        <AppText style={styles.title} accessibilityRole="header" testID="category-title">
                            {label}
                        </AppText>
                    </View>
                </View>
            ) : null}
            {label ? (
                <AppText variant="muted">
                    {t('categoryPageLead', { category: label })}
                    {decks.isSuccess ? ` · ${categoryDeckCount(t, decks.data.length)}` : ''}
                </AppText>
            ) : null}
            <SelectField
                label={t('sortBy')}
                value={sort}
                options={sortOptions(t, ['popular', 'trending'])}
                onChange={(value) => setSort(value as DeckSort)}
                testID="category-sort"
            />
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
            ListEmptyComponent={decks.isSuccess ? <EmptyState title={t('noPublicDecksTitle')} lead={t('emptyCategoryLead')} /> : undefined}
            contentContainerStyle={styles.page}
            ItemSeparatorComponent={() => <View style={styles.separator} />}
            refreshControl={
                <RefreshControl refreshing={decks.isRefetching} onRefresh={() => void decks.refetch()} tintColor={colors.primary} />
            }
        />
    );
}

const styles = StyleSheet.create({
    page: { padding: 20, paddingBottom: 48 },
    header: { gap: 14, marginBottom: 20 },
    heading: { flexDirection: 'row', alignItems: 'flex-start', gap: 16 },
    headingText: { flex: 1, gap: 4 },
    // .category-page-header h1: clamp(30px, …), letter-spacing -1.5px.
    title: { fontFamily: fonts.heading, fontSize: 24, lineHeight: 29, letterSpacing: -1.5, color: colors.ink },
    error: { gap: 10 },
    loading: { marginVertical: 24 },
    separator: { height: 16 },
});

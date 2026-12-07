import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { PlusIcon, WrenchScrewdriverIcon } from 'react-native-heroicons/outline';

import { fetchMyDecks } from '@/api/decks';
import { errorMessage } from '@/api/errors';
import { fetchCategories } from '@/api/public';
import type { DeckFilters, DeckSummary } from '@/api/types';
import { useAuth } from '@/auth/AuthProvider';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { DeckCard } from '@/components/DeckCard';
import { DeckFilterBar } from '@/components/DeckFilterBar';
import { EmptyState } from '@/components/EmptyState';
import { FormAlert } from '@/components/FormAlert';
import { PracticeModeSheet } from '@/components/PracticeModeSheet';
import { RichText } from '@/components/RichText';
import { CoveragePanel } from '@/features/dashboard/CoveragePanel';
import { TodayPanel } from '@/features/dashboard/TodayPanel';
import { useLearning } from '@/features/learning/learning';
import { useI18n } from '@/i18n/I18nProvider';
import { colors, fonts, radius } from '@/theme/tokens';
import { categoryOptions, languageOptions, sortOptions } from '@/utils/filterOptions';
import { openPractice } from '@/utils/navigation';

const myDecksDefaults: DeckFilters = { sort: 'last_practiced', category: '', q: '', from: '', to: '' };

// "My decks" = DeckDashboard.vue: the learner's own decks and the public decks they practise, with
// filters (from, to, category, sort by last practiced) and search. Guests are invited to sign in.
export default function MyDecksScreen() {
    const { t } = useI18n();
    const { user } = useAuth();
    if (!user) {
        return (
            <View style={styles.guest}>
                <AppText variant="heading">{t('myDecksGuestTitle')}</AppText>
                <AppText variant="muted">{t('myDecksGuestLead')}</AppText>
                <Button title={t('signIn')} onPress={() => router.push('/auth')} testID="decks-sign-in" />
                <Button
                    title={t('createAccount')}
                    variant="ghost"
                    onPress={() => router.push({ pathname: '/auth', params: { mode: 'register' } })}
                />
            </View>
        );
    }
    return <Dashboard />;
}

function Dashboard() {
    const { t, locale } = useI18n();
    const { activePair } = useLearning();
    const [filters, setFilters] = useState<DeckFilters>({ ...myDecksDefaults, from: activePair?.from ?? '', to: activePair?.to ?? '' });
    // A new learned language picked in the header filters the dashboard on it, like the web's App.vue.
    // (React's "adjust state during render" pattern: no effect, no extra render pass.)
    const pairId = activePair?.id;
    const [followedPair, setFollowedPair] = useState(pairId);
    if (pairId !== followedPair) {
        setFollowedPair(pairId);
        setFilters((current) => ({ ...current, from: activePair?.from ?? '', to: activePair?.to ?? '' }));
    }
    const [modeDeck, setModeDeck] = useState<DeckSummary | null>(null);
    const categories = useQuery({ queryKey: ['categories'], queryFn: fetchCategories });
    const decks = useQuery({
        queryKey: ['myDecks', filters],
        queryFn: () => fetchMyDecks(filters),
        placeholderData: (previous) => previous,
    });
    const hasFilters = Boolean(filters.from || filters.to || filters.category || filters.q);

    const change = (field: string, value: string) => setFilters((current) => ({ ...current, [field]: value }));
    const openDeck = useCallback((deck: DeckSummary) => router.push({ pathname: '/decks/[id]', params: { id: deck.id } }), []);
    const createDeck = () => router.push('/manage/new');
    const queryClient = useQueryClient();
    const refresh = () => {
        void decks.refetch();
        void queryClient.invalidateQueries({ queryKey: ['today'] });
        void queryClient.invalidateQueries({ queryKey: ['coverage'] });
    };

    const header = (
        <View style={styles.header}>
            <View style={styles.hero}>
                {/* One line: long translations shrink to fit (French is ~40% longer). */}
                <RichText source={t('masterToday')} style={styles.title} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} />
                <AppText variant="muted">{t('dashboardLead')}</AppText>
                <View style={styles.heroActions}>
                    <Button
                        title={t('createDeck')}
                        size="compact"
                        icon={<PlusIcon color={colors.surface} size={16} />}
                        onPress={createDeck}
                        style={styles.heroAction}
                        testID="decks-create"
                    />
                    {/* The web's header "Manage" link (AppHeader.vue) to the learner backoffice. */}
                    <Button
                        title={t('manage')}
                        variant="ghost"
                        size="compact"
                        icon={<WrenchScrewdriverIcon color={colors.ink} size={16} />}
                        onPress={() => router.push('/manage')}
                        style={styles.heroAction}
                        testID="decks-manage"
                    />
                </View>
            </View>
            {/* DeckDashboard.vue: today's reviews and streak, then the everyday-speech coverage. */}
            <TodayPanel />
            <CoveragePanel />
            <View style={styles.sectionHeading}>
                <AppText style={styles.sectionTitle} accessibilityRole="header">
                    {t('decks')}
                </AppText>
                {decks.data ? <AppText variant="small">{t('available', { count: decks.data.length })}</AppText> : null}
            </View>
            <DeckFilterBar
                search={filters.q}
                onSearch={(q) => change('q', q)}
                onChange={change}
                fields={[
                    {
                        key: 'from',
                        label: t('filterFrom'),
                        value: filters.from,
                        options: languageOptions(t, locale),
                        testID: 'filter-from',
                    },
                    { key: 'to', label: t('filterTo'), value: filters.to, options: languageOptions(t, locale), testID: 'filter-to' },
                    {
                        key: 'category',
                        label: t('category'),
                        value: filters.category,
                        options: categoryOptions(t, locale, categories.data ?? [], false),
                        testID: 'filter-category',
                    },
                    {
                        key: 'sort',
                        label: t('sortBy'),
                        value: filters.sort,
                        defaultValue: 'last_practiced',
                        options: sortOptions(t, ['last_practiced', 'popular', 'trending']),
                        testID: 'filter-sort',
                    },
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
        <>
            <FlatList
                data={decks.data ?? []}
                keyExtractor={(deck) => String(deck.id)}
                renderItem={({ item }) => (
                    <DeckCard deck={item} categories={categories.data} onOpen={openDeck} onPractice={setModeDeck} practiceMenu />
                )}
                ListHeaderComponent={header}
                ListEmptyComponent={
                    decks.isSuccess ? (
                        <View style={styles.empty}>
                            <EmptyState
                                title={hasFilters ? t('noMatchingDecks') : t('emptyDeckTitle')}
                                lead={hasFilters ? t('noMatchingDecksLead') : t('emptyDeckLead')}
                            />
                            {!hasFilters ? <Button title={t('createDeck')} onPress={createDeck} /> : null}
                        </View>
                    ) : undefined
                }
                contentContainerStyle={styles.page}
                ItemSeparatorComponent={() => <View style={styles.separator} />}
                keyboardShouldPersistTaps="handled"
                refreshControl={<RefreshControl refreshing={decks.isRefetching} onRefresh={refresh} tintColor={colors.primary} />}
            />
            <PracticeModeSheet
                deck={modeDeck}
                onClose={() => setModeDeck(null)}
                onChoose={(deck, mode) => {
                    setModeDeck(null);
                    openPractice(deck, mode);
                }}
            />
        </>
    );
}

const styles = StyleSheet.create({
    guest: {
        margin: 20,
        gap: 10,
        padding: 18,
        borderWidth: 1,
        borderColor: colors.line,
        borderRadius: radius.lg,
        backgroundColor: colors.surface,
    },
    page: { padding: 20, paddingBottom: 48 },
    header: { gap: 14, marginBottom: 18 },
    // .dashboard-hero: a bottom hairline under the heading and the create button.
    hero: { gap: 10, paddingBottom: 24, borderBottomWidth: 1, borderBottomColor: colors.line },
    // .dashboard-hero h1 (36px on the web), one line at 22 on phones; long translations shrink to fit.
    title: { fontFamily: fonts.heading, fontSize: 22, lineHeight: 28, letterSpacing: -0.8, color: colors.ink, marginVertical: 2 },
    heroActions: { flexDirection: 'row', gap: 10, marginTop: 4 },
    heroAction: { flex: 1 },
    // .section-heading: "Your decks" on the left, "N available" on the right.
    sectionHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 6 },
    sectionTitle: { fontFamily: fonts.heading, fontSize: 19, color: colors.ink },
    resultsLabel: { fontFamily: fonts.semibold, color: colors.muted },
    error: { gap: 10 },
    loading: { marginVertical: 24 },
    empty: { gap: 14 },
    separator: { height: 16 },
});

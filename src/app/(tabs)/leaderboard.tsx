import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { CalendarDaysIcon, SparklesIcon } from 'react-native-heroicons/outline';

import { errorMessage } from '@/api/errors';
import { fetchLeaderboard, type LeaderboardFilters, setLeaderboardVisibility } from '@/api/leaderboard';
import { useAuth } from '@/auth/AuthProvider';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { FormAlert } from '@/components/FormAlert';
import { RichText } from '@/components/RichText';
import { SelectField } from '@/components/SelectField';
import { toast, toastError } from '@/features/feedback/toast';
import { BOARDS, boardNote, parseFilters, PERIODS, podiumOrder, standingHint } from '@/features/leaderboard/leaderboard';
import {
    GOLD,
    GuestCard,
    HallOfFame,
    LeaderboardRow,
    MobileBar,
    Podium,
    RulesCard,
    SegmentedBoards,
    StandingCard,
} from '@/features/leaderboard/LeaderboardParts';
import { useI18n } from '@/i18n/I18nProvider';
import { colors, fonts, fontSize, radius } from '@/theme/tokens';
import { languageDisplayName, languageFor } from '@/utils/languages';
import { leaderboardShareUrl, shareLink } from '@/utils/share';

// LeaderboardPage.vue at phone width: hero, board / period / language filters (kept in the link, so
// /leaderboard?board=accuracy opens that board), podium, ranks 4–100, then the learner's standing (or the
// guest invitation), the rules and the hall of fame. The learner's rank stays pinned at the bottom.
export default function LeaderboardScreen() {
    const { t, locale } = useI18n();
    const { user } = useAuth();
    const queryClient = useQueryClient();
    const params = useLocalSearchParams<{ board?: string; period?: string; language?: string }>();
    const filters = parseFilters(params);
    const { board, period, language } = filters;
    const [visibilityError, setVisibilityError] = useState('');

    const leaderboard = useQuery({
        queryKey: ['leaderboard', board, period, language, user?.id ?? 'guest'],
        queryFn: () => fetchLeaderboard(filters),
        placeholderData: (previous) => previous,
    });
    const visibility = useMutation({
        mutationFn: setLeaderboardVisibility,
        onMutate: () => setVisibilityError(''),
        onSuccess: (_data, visible) => {
            toast(t(visible ? 'leaderboardShownToast' : 'leaderboardHiddenToast'));
            return queryClient.invalidateQueries({ queryKey: ['leaderboard'] });
        },
        onError: (error) => {
            setVisibilityError(errorMessage(t, error));
            toastError(errorMessage(t, error));
        },
    });

    const numberFormat = new Intl.NumberFormat(locale);
    const format = (value: number) => numberFormat.format(value);
    const data = leaderboard.data;
    const entries = data?.entries ?? [];
    const rest = entries.slice(3);
    const me = data?.me ?? null;
    const hint = data ? standingHint(t, board, data, format) : '';
    const note = boardNote(t, board, data);
    const showBar = Boolean(me && me.visible && !me.excluded);
    const loadingNewFilters = leaderboard.isFetching && leaderboard.isPlaceholderData;

    // Defaults are left out of the link, like the web's router query.
    function setFilter(name: keyof LeaderboardFilters, value: string) {
        const isDefault = !value || (name === 'board' && value === 'points') || (name === 'period' && value === 'week');
        router.setParams({ [name]: isDefault ? undefined : value });
    }

    const languageCodes = [...(data?.languages ?? [])];
    if (language && !languageCodes.includes(language)) languageCodes.unshift(language);
    const languageOptions = [
        { value: '', label: t('leaderboardAllLanguages'), flag: '🌐' },
        ...languageCodes.map((code) => ({ value: code, label: languageDisplayName(code, locale), flag: languageFor(code).flag })),
    ];

    function shareRank() {
        if (!me?.rank) return;
        const periodLabel = t(PERIODS.find((item) => item.value === period)!.label).toLocaleLowerCase(locale);
        void shareLink({
            title: t('leaderboardNav'),
            message: t('leaderboardShareText', { rank: me.rank, period: periodLabel }),
            url: leaderboardShareUrl(filters),
        });
    }

    return (
        <View style={styles.screen}>
            <ScrollView
                contentContainerStyle={[styles.page, showBar && styles.pageWithBar]}
                refreshControl={
                    <RefreshControl
                        refreshing={leaderboard.isRefetching && !loadingNewFilters}
                        onRefresh={() => void leaderboard.refetch()}
                    />
                }
                testID="leaderboard">
                <View style={styles.hero}>
                    <RichText source={t('leaderboardTitle')} style={styles.title} emphasisStyle={styles.titleAccent} />
                    <AppText variant="muted" style={styles.lead}>
                        {t('leaderboardLead')}
                    </AppText>
                </View>

                <View style={styles.controls}>
                    <SegmentedBoards value={board} onChange={(value) => setFilter('board', value)} items={BOARDS} />
                    <View style={styles.selects}>
                        {board !== 'streak' ? (
                            <SelectField
                                variant="pill"
                                label={t('leaderboardPeriods')}
                                value={period}
                                options={PERIODS.map((item) => ({ value: item.value, label: t(item.label) }))}
                                onChange={(value) => setFilter('period', value)}
                                icon={<CalendarDaysIcon color={colors.muted} size={18} />}
                                testID="leaderboard-period"
                            />
                        ) : null}
                        <SelectField
                            variant="pill"
                            label={t('leaderboardLanguages')}
                            value={language}
                            options={languageOptions}
                            onChange={(value) => setFilter('language', value)}
                            testID="leaderboard-language"
                        />
                    </View>
                    {note ? (
                        <AppText variant="small" style={styles.note}>
                            {note}
                        </AppText>
                    ) : null}
                </View>

                <View accessibilityLabel={t('leaderboardRanking')} accessibilityState={{ busy: leaderboard.isFetching }}>
                    {leaderboard.isError && !data ? (
                        <View style={styles.error}>
                            <FormAlert tone="error" message={t('leaderboardLoadError')} />
                            <Button title={t('leaderboardRetry')} variant="ghost" size="small" onPress={() => void leaderboard.refetch()} />
                        </View>
                    ) : null}
                    {leaderboard.isPending ? (
                        <View style={styles.loading}>
                            <ActivityIndicator color={colors.primary} />
                        </View>
                    ) : data && !entries.length ? (
                        <View style={styles.empty} testID="leaderboard-empty">
                            <SparklesIcon color={GOLD} size={40} />
                            <AppText variant="heading" style={styles.emptyTitle}>
                                {t('leaderboardEmptyTitle')}
                            </AppText>
                            <AppText variant="muted" style={styles.emptyLead}>
                                {t('leaderboardEmptyLead')}
                            </AppText>
                            <Button title={t('leaderboardFindDeck')} onPress={() => router.navigate('/explore')} />
                        </View>
                    ) : data ? (
                        <View style={loadingNewFilters && styles.stale}>
                            <Podium entries={podiumOrder(entries)} board={board} format={format} />
                            <View style={styles.list}>
                                {rest.map((entry) => (
                                    <LeaderboardRow
                                        key={`${entry.rank}-${entry.displayName}`}
                                        entry={entry}
                                        board={board}
                                        movementAvailable={data.movementAvailable}
                                        format={format}
                                    />
                                ))}
                            </View>
                        </View>
                    ) : null}
                </View>

                <View style={styles.aside}>
                    {me ? (
                        <>
                            <StandingCard
                                me={me}
                                hint={hint}
                                format={format}
                                savingVisibility={visibility.isPending}
                                onVisibility={(visible) => visibility.mutate(visible)}
                                onShare={shareRank}
                            />
                            {visibilityError ? <FormAlert tone="error" message={visibilityError} /> : null}
                        </>
                    ) : !user ? (
                        <GuestCard />
                    ) : null}
                    {data ? <RulesCard rules={data.rules} /> : null}
                    {data?.hallOfFame.length ? <HallOfFame weeks={data.hallOfFame} format={format} /> : null}
                </View>
            </ScrollView>
            {showBar && me ? <MobileBar me={me} hint={hint} /> : null}
        </View>
    );
}

const styles = StyleSheet.create({
    // .leaderboard-page: learning canvas with a soft gold glow at the top.
    screen: { flex: 1, backgroundColor: colors.learningCanvas },
    page: {
        gap: 16,
        paddingTop: 28,
        paddingHorizontal: 16,
        paddingBottom: 40,
        backgroundImage: 'radial-gradient(ellipse 140% 360px at 50% -120px, rgba(201, 154, 6, 0.16) 0%, transparent 70%)',
    },
    pageWithBar: { paddingBottom: 110 },
    hero: { alignItems: 'center', gap: 4, marginBottom: 10 },
    title: { fontFamily: fonts.heading, fontSize: 28, lineHeight: 31, letterSpacing: -1.5, color: colors.ink, textAlign: 'center' },
    // base.css em: primary-dark, weight 400; the leaderboard title keeps it upright.
    titleAccent: { fontFamily: fonts.regular, color: colors.primaryDark },
    lead: { fontSize: fontSize.lead, lineHeight: 27, textAlign: 'center' },
    controls: { gap: 8 },
    selects: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    note: { textAlign: 'center' },
    error: { gap: 10, marginBottom: 14, alignItems: 'flex-start' },
    loading: { minHeight: 320, alignItems: 'center', justifyContent: 'center' },
    stale: { opacity: 0.55 },
    list: { gap: 8 },
    // .leaderboard-empty: dashed track border, white, centred.
    empty: {
        alignItems: 'center',
        gap: 8,
        paddingVertical: 56,
        paddingHorizontal: 24,
        borderWidth: 1,
        borderStyle: 'dashed',
        borderColor: colors.track,
        borderRadius: radius.lg,
        backgroundColor: colors.surface,
    },
    emptyTitle: { marginTop: 6, textAlign: 'center' },
    emptyLead: { marginBottom: 10, textAlign: 'center' },
    aside: { gap: 16, marginTop: 12 },
});

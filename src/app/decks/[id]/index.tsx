import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router, Stack, useCanGoBack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import {
    ArrowRightIcon,
    ChevronLeftIcon,
    ChevronRightIcon,
    EllipsisVerticalIcon,
    SpeakerWaveIcon,
    StopIcon,
} from 'react-native-heroicons/outline';

import { fetchDeckReport, fetchMyDecks } from '@/api/decks';
import { errorMessage } from '@/api/errors';
import { apiImageSource } from '@/api/images';
import type { DeckSummary, PracticeReport, ReportAttempt } from '@/api/types';
import { useAuth } from '@/auth/AuthProvider';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { DeckCover } from '@/components/DeckCover';
import { EmptyState } from '@/components/EmptyState';
import { FormAlert } from '@/components/FormAlert';
import { PracticeModeSheet } from '@/components/PracticeModeSheet';
import { ShareButton } from '@/components/ShareButton';
import { useSpeaker } from '@/features/practice/useSpeaker';
import { useI18n } from '@/i18n/I18nProvider';
import { colors, fonts, fontSize, minTouchTarget, radius } from '@/theme/tokens';
import { formatDuration, relativeTime } from '@/utils/format';
import { openPractice } from '@/utils/navigation';

/**
 * GET /api/decks/{id} is owner-only, so like the web (App.vue openDeck) the deck comes from the
 * "My decks" list: first from any cached list, otherwise from a fresh unfiltered one.
 */
function useMyDeck(id: number) {
    const queryClient = useQueryClient();
    return useQuery({
        queryKey: ['myDeck', id],
        queryFn: async (): Promise<DeckSummary | null> => {
            for (const [, decks] of queryClient.getQueriesData<DeckSummary[]>({ queryKey: ['myDecks'] })) {
                const cached = decks?.find((deck) => deck.id === id);
                if (cached) return cached;
            }
            const all = await fetchMyDecks({ sort: 'last_practiced', category: '', q: '', from: '', to: '' });
            return all.find((deck) => deck.id === id) ?? null;
        },
    });
}

// DeckDetail.vue: the deck's cover and details, "Practice this deck" (mode menu) and the learner's report.
export default function DeckDetailScreen() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const deckId = Number(id);
    const { t, locale } = useI18n();
    const canGoBack = useCanGoBack();
    const { user } = useAuth();
    const [page, setPage] = useState(1);
    const [modeDeck, setModeDeck] = useState<DeckSummary | null>(null);
    const deck = useMyDeck(deckId);
    const speaker = useSpeaker();
    const report = useQuery({
        queryKey: ['deckReport', deckId, page],
        queryFn: () => fetchDeckReport(deckId, page),
        enabled: Boolean(user),
        placeholderData: (previous) => previous,
    });
    // Relative times ("3 minutes ago") move on once a minute, like the web.
    const [now, setNow] = useState(() => Date.now());
    useEffect(() => {
        const timer = setInterval(() => setNow(Date.now()), 60_000);
        return () => clearInterval(timer);
    }, []);

    if (deck.isPending) return <ActivityIndicator color={colors.primary} style={styles.loading} />;
    if (deck.isError) {
        return (
            <View style={styles.page}>
                <FormAlert tone="error" message={errorMessage(t, deck.error)} />
            </View>
        );
    }
    if (!deck.data) {
        return (
            <View style={styles.page}>
                <EmptyState title={t('deckUnavailable')} lead={t('noPublicDecksLead')} />
            </View>
        );
    }

    const current = deck.data;
    return (
        <ScrollView
            contentContainerStyle={styles.page}
            refreshControl={
                <RefreshControl
                    refreshing={deck.isRefetching || report.isRefetching}
                    onRefresh={() => void Promise.all([deck.refetch(), report.refetch()])}
                    tintColor={colors.primary}
                />
            }>
            <Stack.Screen options={{ title: t('allDecks') }} />

            <DeckCover deck={current} initialSize={56} style={styles.cover} />
            <AppText style={styles.title} accessibilityRole="header" testID="deck-detail-title">
                {current.title}
            </AppText>
            <AppText variant="muted">{current.description || t('defaultDeckDescription')}</AppText>
            <View style={styles.meta}>
                <AppText style={styles.countBadge}>{t('cards', { count: current.cardCount })}</AppText>
                <AppText variant="small">{current.isOwner ? t('yourDeck') : t('by', { name: current.ownerName })}</AppText>
            </View>
            <Pressable
                style={({ pressed }) => [styles.practice, pressed && styles.practicePressed, !current.cardCount && styles.practiceDisabled]}
                disabled={!current.cardCount}
                accessibilityRole="button"
                accessibilityState={{ disabled: !current.cardCount }}
                onPress={() => setModeDeck(current)}
                testID="deck-detail-practice">
                <AppText style={styles.practiceText}>{t('practiceDeck')}</AppText>
                <EllipsisVerticalIcon color={colors.surface} size={20} strokeWidth={2.5} />
            </Pressable>
            {current.isPublic ? (
                <View style={styles.shareRow}>
                    <ShareButton deck={current} />
                </View>
            ) : null}

            <View style={styles.reportHeading}>
                <AppText style={styles.reportTitle} accessibilityRole="header">
                    {t('deckReport')}
                </AppText>
                <AppText variant="small">{report.isFetching ? t('updating') : t('savedAttempts')}</AppText>
            </View>
            {report.isError ? <FormAlert tone="error" message={errorMessage(t, report.error)} /> : null}
            {report.data ? (
                <Report
                    report={report.data}
                    now={now}
                    locale={locale}
                    page={page}
                    onPage={setPage}
                    busy={report.isFetching}
                    speaker={speaker}
                />
            ) : null}
            {report.isPending ? <ActivityIndicator color={colors.primary} /> : null}

            <PracticeModeSheet
                deck={modeDeck}
                onClose={() => setModeDeck(null)}
                onChoose={(chosen, mode) => {
                    setModeDeck(null);
                    openPractice(chosen, mode);
                }}
            />
            {/* Back to the list is the header's back button; this keeps a visible way back after deep links. */}
            {!canGoBack ? <Button title={t('allDecks')} variant="ghost" onPress={() => router.replace('/decks')} /> : null}
        </ScrollView>
    );
}

type Speaker = ReturnType<typeof useSpeaker>;

type ReportProps = {
    report: PracticeReport;
    now: number;
    locale: string;
    page: number;
    onPage: (page: number) => void;
    busy: boolean;
    speaker: Speaker;
};

function Report({ report, now, locale, page, onPage, busy, speaker }: ReportProps) {
    const { t } = useI18n();
    const { summary, recentAttempts, recentAttemptsPagination: pagination } = report;
    const stats: [string, string][] = [
        [String(summary.total), t('cardsChecked')],
        [String(summary.correct), t('fullyCorrect')],
        [String(summary.incorrect), t('toRevisit')],
        [formatDuration(summary.averageElapsedSeconds), t('averageTime')],
        [formatDuration(summary.totalElapsedSeconds, false), t('totalTime')],
        [`${summary.accuracy}%`, t('accuracy')],
    ];

    return (
        <View style={styles.report}>
            <View style={styles.stats}>
                {stats.map(([value, label]) => (
                    <View key={label} style={styles.stat} accessible accessibilityLabel={`${value} ${label}`}>
                        <AppText style={styles.statValue}>{value}</AppText>
                        <AppText variant="small">{label}</AppText>
                    </View>
                ))}
            </View>

            {recentAttempts.length ? (
                <View>
                    <AppText style={styles.recentTitle}>{t('recentAnswers')}</AppText>
                    {recentAttempts.map((attempt, index) => (
                        <Attempt key={attempt.id} attempt={attempt} now={now} locale={locale} striped={index % 2 === 1} speaker={speaker} />
                    ))}
                </View>
            ) : (
                <AppText variant="small" testID="report-empty">
                    {t('reportEmpty')}
                </AppText>
            )}

            {pagination.totalPages > 1 ? (
                <View style={styles.pagination}>
                    <AppText variant="small">{t('reportTotal', { count: pagination.total })}</AppText>
                    <View style={styles.pager}>
                        <Pressable
                            style={[styles.pageButton, (busy || page === 1) && styles.pageButtonDisabled]}
                            disabled={busy || page === 1}
                            accessibilityRole="button"
                            accessibilityLabel={t('previousPage')}
                            onPress={() => onPage(page - 1)}>
                            <ChevronLeftIcon color={colors.muted} size={17} />
                        </Pressable>
                        <AppText style={styles.pageLabel}>
                            {t('reportPage', { page: pagination.page, pages: pagination.totalPages })}
                        </AppText>
                        <Pressable
                            style={[styles.pageButton, (busy || page >= pagination.totalPages) && styles.pageButtonDisabled]}
                            disabled={busy || page >= pagination.totalPages}
                            accessibilityRole="button"
                            accessibilityLabel={t('nextPage')}
                            onPress={() => onPage(page + 1)}>
                            <ChevronRightIcon color={colors.muted} size={17} />
                        </Pressable>
                    </View>
                </View>
            ) : null}
        </View>
    );
}

type AttemptProps = { attempt: ReportAttempt; now: number; locale: string; striped: boolean; speaker: Speaker };

function Attempt({ attempt, now, locale, striped, speaker }: AttemptProps) {
    const { t } = useI18n();
    const nativeKey = `${attempt.id}:native`;
    const recordedKey = `${attempt.id}:recorded`;
    // A second tap on the playing sound stops it (DeckDetail.vue playAudio).
    const toggle = (key: string, start: () => void) => (speaker.playingKey === key ? speaker.stop() : start());
    return (
        <View style={[styles.attempt, striped && styles.attemptStriped]} testID={`attempt-${attempt.id}`}>
            <View style={styles.attemptTop}>
                <View style={styles.attemptPair}>
                    <AppText style={styles.attemptPrompt} numberOfLines={2}>
                        {attempt.prompt ?? '—'}
                    </AppText>
                    <View style={styles.attemptTarget}>
                        <ArrowRightIcon color={colors.muted} size={13} />
                        <AppText variant="muted" style={styles.attemptTargetText} numberOfLines={2}>
                            {attempt.expectedAnswer}
                        </AppText>
                    </View>
                </View>
                <AppText style={[styles.result, attempt.passed ? styles.resultPassed : styles.resultReview]}>
                    {attempt.passed ? t('resultCorrect') : t('review')}
                </AppText>
            </View>
            <View style={styles.attemptDetails}>
                <Detail label={t('typed')} value={attempt.typedAnswer} />
                <Detail label={t('spoken')} value={attempt.spokenAnswer} />
                <Detail label={t('timeLapsed')} value={`${attempt.elapsedSeconds} s`} />
            </View>
            <View style={styles.attemptAudio}>
                <AudioButton
                    label={t('nativeAudio')}
                    accessibilityLabel={t('listenNativeAudio')}
                    playing={speaker.playingKey === nativeKey}
                    loading={speaker.loadingKey === nativeKey}
                    onPress={() => toggle(nativeKey, () => void speaker.speak(attempt.expectedAnswer, attempt.targetLanguage, nativeKey))}
                    testID={`attempt-native-${attempt.id}`}
                />
                {attempt.audio ? (
                    <AudioButton
                        label={t('recordedAudio')}
                        accessibilityLabel={t('listenRecordedAudio')}
                        playing={speaker.playingKey === recordedKey}
                        loading={false}
                        onPress={() => toggle(recordedKey, () => speaker.play(apiImageSource(attempt.audio!), recordedKey))}
                        testID={`attempt-recorded-${attempt.id}`}
                    />
                ) : (
                    <View style={styles.audioButton}>
                        <AppText variant="small">{t('recordedAudio')}</AppText>
                        <AppText variant="small">—</AppText>
                    </View>
                )}
            </View>
            <AppText variant="small">{relativeTime(attempt.createdAt, now, locale)}</AppText>
        </View>
    );
}

type AudioButtonProps = {
    label: string;
    accessibilityLabel: string;
    playing: boolean;
    loading: boolean;
    onPress: () => void;
    testID: string;
};

/** .audio-control: a round speaker button that turns into a stop button while playing. */
function AudioButton({ label, accessibilityLabel, playing, loading, onPress, testID }: AudioButtonProps) {
    return (
        <Pressable
            style={styles.audioButton}
            accessibilityRole="button"
            accessibilityLabel={accessibilityLabel}
            onPress={onPress}
            testID={testID}>
            <AppText variant="small">{label}</AppText>
            <View style={styles.audioIcon}>
                {loading ? (
                    <ActivityIndicator size="small" color={colors.primaryDark} />
                ) : playing ? (
                    <StopIcon color={colors.primaryDark} size={16} />
                ) : (
                    <SpeakerWaveIcon color={colors.primaryDark} size={16} />
                )}
            </View>
        </Pressable>
    );
}

function Detail({ label, value }: { label: string; value: string }) {
    return (
        <View style={styles.detail}>
            <AppText variant="small">{label}</AppText>
            <AppText numberOfLines={2}>{value || '—'}</AppText>
        </View>
    );
}

const styles = StyleSheet.create({
    loading: { marginTop: 48 },
    page: { padding: 20, paddingBottom: 48, gap: 12 },
    cover: { borderWidth: 1, borderColor: colors.line, borderRadius: radius.lg, marginBottom: 6 },
    // .deck-detail-hero h1: clamp(30px, …), line-height 1.15, letter-spacing -1.5px.
    title: { fontFamily: fonts.bold, fontSize: 30, lineHeight: 35, letterSpacing: -1.5, color: colors.ink },
    meta: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    countBadge: {
        paddingVertical: 3,
        paddingHorizontal: 7,
        overflow: 'hidden',
        borderRadius: 999,
        backgroundColor: colors.primarySoft,
        color: colors.primaryDark,
        fontFamily: fonts.bold,
        fontSize: fontSize.xs,
    },
    // .deck-detail-practice: a full-width primary button with the menu hint.
    practice: {
        minHeight: minTouchTarget + 4,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginTop: 6,
        paddingHorizontal: 18,
        borderRadius: radius.md,
        backgroundColor: colors.primary,
    },
    practicePressed: { backgroundColor: colors.primaryDark },
    // .deck-detail-actions: the share button follows the practice button for public decks.
    shareRow: { flexDirection: 'row', marginTop: 10 },
    practiceDisabled: { opacity: 0.45 },
    practiceText: { fontFamily: fonts.bold, color: colors.surface },
    reportHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginTop: 22 },
    reportTitle: { flex: 1, fontFamily: fonts.bold, fontSize: 22, color: colors.ink },
    report: { gap: 18 },
    // .report-stats: canvas tiles, two per row on phones.
    stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
    stat: {
        width: '48%',
        flexGrow: 1,
        padding: 14,
        borderRadius: radius.md,
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: colors.line,
    },
    statValue: { fontFamily: fonts.bold, fontSize: 27, lineHeight: 32, color: colors.ink },
    recentTitle: { marginBottom: 10, fontFamily: fonts.bold, fontSize: 17, color: colors.ink },
    attempt: { gap: 8, paddingVertical: 13, paddingHorizontal: 10, borderTopWidth: 1, borderTopColor: colors.line },
    attemptStriped: { backgroundColor: colors.surface },
    attemptTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
    attemptPair: { flex: 1, minWidth: 0 },
    attemptPrompt: { fontFamily: fonts.bold },
    attemptTarget: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
    attemptTargetText: { flexShrink: 1 },
    // .attempt-row b: a pill, success when passed, primary-soft to review.
    result: {
        paddingVertical: 5,
        paddingHorizontal: 8,
        overflow: 'hidden',
        borderRadius: 999,
        fontFamily: fonts.bold,
        fontSize: fontSize.xs,
    },
    resultPassed: { backgroundColor: colors.successSoft, color: colors.success },
    resultReview: { backgroundColor: colors.primarySoft, color: colors.primaryDark },
    attemptDetails: { flexDirection: 'row', gap: 12 },
    detail: { flex: 1, minWidth: 0 },
    attemptAudio: { flexDirection: 'row', gap: 16 },
    audioButton: { minHeight: minTouchTarget, flexDirection: 'row', alignItems: 'center', gap: 8 },
    audioIcon: {
        width: 32,
        height: 32,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 16,
        backgroundColor: colors.primarySoft,
    },
    pagination: { alignItems: 'center', gap: 10, paddingTop: 6 },
    pager: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    pageButton: {
        width: minTouchTarget,
        height: minTouchTarget,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderColor: colors.line,
        borderRadius: 7,
        backgroundColor: colors.surface,
    },
    pageButtonDisabled: { opacity: 0.45 },
    pageLabel: { fontFamily: fonts.bold, color: colors.muted, fontSize: fontSize.xs },
});

import { ScrollView, StyleSheet, Text, View } from 'react-native';
import type { ReactNode } from 'react';
import { ArrowPathIcon, CheckIcon, ClockIcon, FireIcon } from 'react-native-heroicons/outline';
import Svg, { Circle, Ellipse, G, Path, Rect, Text as SvgText } from 'react-native-svg';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { useI18n } from '@/i18n/I18nProvider';
import { colors, fonts, fontSize, maxFontScale, shadow } from '@/theme/tokens';
import { formatDuration } from '@/utils/format';

import { deckScoreLines, finishHeadlineKey, scorePercent, type DeckScoreSummary } from './session';
import { SessionSharePanel } from './SessionSharePanel';

type Props = {
    deckTitle: string;
    /** A public deck gets the "Challenge a friend" share panel (SessionSharePanel.vue). */
    shareDeck: { id: number; title: string } | null;
    sourceFlag: string;
    targetFlag: string;
    correct: number;
    incorrect: number;
    total: number;
    seconds: number;
    /** The daily streak after the last answer (signed-in learners). */
    streak?: { current: number } | null;
    guest: boolean;
    /** The run's deck score and place (full runs of signed-in learners), once the server answered. */
    deckScore?: DeckScoreSummary | null;
    /** Under the actions, before the share panel: the reminders offer (PushPrompt.vue). */
    afterActions?: ReactNode;
    onPracticeAgain: () => void;
    onChooseAnother: () => void;
    onCreateAccount: () => void;
};

// The "Session complete" card of PracticeSession.vue (practice.css .complete-card), with the share panel
// below the actions for public decks.
export function SessionComplete({
    deckTitle,
    shareDeck,
    sourceFlag,
    targetFlag,
    correct,
    incorrect,
    total,
    seconds,
    streak,
    guest,
    deckScore,
    afterActions,
    ...actions
}: Props) {
    const { t } = useI18n();
    const percent = scorePercent(correct, total);
    const deckScoreText = deckScore ? deckScoreLines(t, deckScore) : null;

    return (
        <ScrollView contentContainerStyle={styles.page}>
            <View style={styles.card} testID="session-complete">
                <Illustration sourceFlag={sourceFlag} targetFlag={targetFlag} />
                <AppText variant="eyebrow" style={styles.center}>
                    {t('sessionComplete')}
                </AppText>
                <AppText style={styles.headline} accessibilityRole="header" testID="finish-headline">
                    {t(finishHeadlineKey(percent))}
                </AppText>
                <AppText style={styles.deckTitle}>{deckTitle}</AppText>

                <View style={styles.score}>
                    <ScoreRing correct={correct} total={total} percent={percent} label={t('finishScoreLabel', { percent })} />
                    <View style={styles.stats}>
                        <Stat
                            Icon={CheckIcon}
                            tint={colors.successSoft}
                            color={colors.success}
                            text={t('finishCorrect', { count: correct })}
                        />
                        <Stat
                            Icon={ArrowPathIcon}
                            tint={colors.dangerSoft}
                            color={colors.danger}
                            text={t('finishToReview', { count: incorrect })}
                        />
                        <Stat
                            Icon={ClockIcon}
                            tint={colors.primarySoft}
                            color={colors.primaryDark}
                            text={t('finishTime', { time: formatDuration(seconds) })}
                        />
                        {streak && streak.current > 0 ? (
                            <Stat
                                Icon={FireIcon}
                                tint={colors.warningSoft}
                                color={colors.warningDark}
                                text={streak.current === 1 ? t('finishStreakOne') : t('finishStreak', { count: streak.current })}
                                testID="finish-streak"
                            />
                        ) : null}
                    </View>
                </View>

                <AppText variant="muted" style={styles.center}>
                    {t(guest ? 'guestSessionSummary' : 'sessionCompleteSummary', { correct, incorrect, total })}
                </AppText>
                {guest ? <AppText style={[styles.center, styles.guestCta]}>{t('guestSaveProgressCta')}</AppText> : null}
                {deckScoreText ? (
                    <View style={styles.deckScore} testID="session-deck-score">
                        <AppText style={[styles.center, styles.deckScoreMain]}>{deckScoreText.main}</AppText>
                        {deckScoreText.detail ? (
                            <AppText variant="muted" style={styles.center}>
                                {deckScoreText.detail}
                            </AppText>
                        ) : null}
                    </View>
                ) : null}

                <View style={styles.actions}>
                    {guest ? (
                        <Button title={t('createAccount')} fullWidth onPress={actions.onCreateAccount} testID="guest-create-account" />
                    ) : null}
                    <Button
                        title={t('practiceAgain')}
                        variant={guest ? 'ghost' : 'primary'}
                        icon={<ArrowPathIcon color={guest ? colors.ink : colors.surface} size={18} />}
                        fullWidth
                        onPress={actions.onPracticeAgain}
                        testID="practice-again"
                    />
                    {!guest ? <Button title={t('chooseAnotherDeck')} variant="ghost" fullWidth onPress={actions.onChooseAnother} /> : null}
                </View>
                {afterActions}
                {shareDeck ? <SessionSharePanel deck={shareDeck} correct={correct} total={total} /> : null}
            </View>
        </ScrollView>
    );
}

const RING_RADIUS = 52;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;

function ScoreRing({ correct, total, percent, label }: { correct: number; total: number; percent: number; label: string }) {
    return (
        <View style={styles.ring} accessible accessibilityRole="image" accessibilityLabel={label}>
            <Svg width={132} height={132} viewBox="0 0 120 120" style={styles.ringSvg}>
                <Circle cx={60} cy={60} r={RING_RADIUS} fill="none" stroke={colors.primarySoft} strokeWidth={11} />
                <Circle
                    cx={60}
                    cy={60}
                    r={RING_RADIUS}
                    fill="none"
                    stroke={colors.success}
                    strokeWidth={11}
                    strokeLinecap="round"
                    strokeDasharray={RING_LENGTH}
                    strokeDashoffset={RING_LENGTH * (1 - percent / 100)}
                />
            </Svg>
            <View style={styles.ringLabel}>
                <Text maxFontSizeMultiplier={maxFontScale} style={styles.ringScore}>
                    {correct}
                    <Text maxFontSizeMultiplier={maxFontScale} style={styles.ringTotal}>
                        /{total}
                    </Text>
                </Text>
                <Text maxFontSizeMultiplier={maxFontScale} style={styles.ringPercent}>
                    {percent}%
                </Text>
            </View>
        </View>
    );
}

function Stat({ Icon, tint, color, text, testID }: { Icon: typeof CheckIcon; tint: string; color: string; text: string; testID?: string }) {
    return (
        <View style={styles.stat} testID={testID}>
            <View style={[styles.statIcon, { backgroundColor: tint }]}>
                <Icon color={color} size={18} />
            </View>
            <AppText style={styles.statText}>{text}</AppText>
        </View>
    );
}

/** SessionCompleteIllustration.vue: the deck's two languages on fanned cards, with a check on top. */
function Illustration({ sourceFlag, targetFlag }: { sourceFlag: string; targetFlag: string }) {
    return (
        <Svg
            width={208}
            height={136}
            viewBox="0 0 260 170"
            style={styles.illustration}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants">
            <Ellipse cx={130} cy={156} rx={92} ry={9} fill="rgba(16, 44, 70, 0.1)" />
            <G transform="rotate(-14 92 93)">
                <Rect x={46} y={34} width={92} height={118} rx={14} fill={colors.successSoft} stroke={colors.successLine} strokeWidth={2} />
                <SvgText x={68} y={128} textAnchor="middle" fontSize={20}>
                    {sourceFlag}
                </SvgText>
            </G>
            <G transform="rotate(12 168 93)">
                <Rect x={122} y={34} width={92} height={118} rx={14} fill={colors.primarySoft} stroke={colors.track} strokeWidth={2} />
                <SvgText x={192} y={128} textAnchor="middle" fontSize={20}>
                    {targetFlag}
                </SvgText>
            </G>
            <Rect x={84} y={22} width={92} height={124} rx={15} fill={colors.surface} stroke={colors.line} strokeWidth={2} />
            <Rect x={102} y={44} width={56} height={8} rx={4} fill={colors.track} />
            <Rect x={110} y={60} width={40} height={8} rx={4} fill={colors.line} />
            <Circle cx={130} cy={108} r={22} fill={colors.successSoft} />
            <Path d="M119 108l7 7 15-15" fill="none" stroke={colors.success} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
            <Path d="M38 30l3 8 8 3-8 3-3 8-3-8-8-3 8-3z" fill={colors.warning} />
            <Path d="M222 20l2.4 6 6 2.4-6 2.4-2.4 6-2.4-6-6-2.4 6-2.4z" fill={colors.primary} />
            <Path d="M232 118l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill={colors.success} />
            <Circle cx={24} cy={104} r={4} fill={colors.primary} />
            <Circle cx={200} cy={158} r={3} fill={colors.warning} />
        </Svg>
    );
}

const styles = StyleSheet.create({
    page: { padding: 16, paddingBottom: 40 },
    // .complete-card: a white card with a soft primary glow at the top.
    card: {
        alignItems: 'stretch',
        gap: 8,
        paddingVertical: 32,
        paddingHorizontal: 22,
        borderRadius: 22,
        backgroundColor: colors.surface,
        backgroundImage: 'radial-gradient(circle at 50% -10%, #dcecff 0%, rgba(220, 236, 255, 0.4) 220px, transparent 360px)',
        ...shadow,
    },
    illustration: { alignSelf: 'center', marginBottom: 6 },
    center: { textAlign: 'center' },
    deckScore: { marginTop: 12, gap: 2 },
    deckScoreMain: { fontFamily: fonts.semibold, color: colors.ink },
    headline: { fontFamily: fonts.heading, fontSize: 28, lineHeight: 33, letterSpacing: -1.5, color: colors.ink, textAlign: 'center' },
    deckTitle: { marginBottom: 16, fontFamily: fonts.semibold, color: colors.muted, textAlign: 'center' },
    score: { alignItems: 'center', gap: 22, marginBottom: 18 },
    ring: { width: 132, height: 132 },
    ringSvg: { transform: [{ rotate: '-90deg' }] },
    ringLabel: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
    ringScore: { fontFamily: fonts.bold, fontSize: 28, letterSpacing: -1, color: colors.ink },
    ringTotal: { fontFamily: fonts.bold, fontSize: 16, letterSpacing: 0, color: colors.muted },
    ringPercent: { fontFamily: fonts.extrabold, fontSize: fontSize.xs, color: colors.success },
    stats: { alignSelf: 'stretch', gap: 9 },
    // .complete-stats li: pill rows with a tinted round icon.
    stat: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        paddingVertical: 8,
        paddingLeft: 8,
        paddingRight: 14,
        borderWidth: 1,
        borderColor: colors.line,
        borderRadius: 999,
        backgroundColor: colors.surface,
    },
    statIcon: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center', borderRadius: 14 },
    statText: { fontFamily: fonts.bold },
    guestCta: { fontFamily: fonts.semibold, color: colors.ink },
    actions: { gap: 10, marginTop: 18 },
});

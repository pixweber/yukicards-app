import { router } from 'expo-router';
import type { ComponentType } from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import {
    ArrowDownIcon,
    ArrowPathRoundedSquareIcon,
    ArrowUpIcon,
    BoltIcon,
    CheckBadgeIcon,
    CheckIcon,
    FireIcon,
    ForwardIcon,
    HandThumbUpIcon,
    MinusIcon,
    ShareIcon,
    TrophyIcon,
} from 'react-native-heroicons/outline';
import Svg, { Path, Rect } from 'react-native-svg';

import type { Leaderboard, LeaderboardBoard, LeaderboardEntry, LeaderboardStanding } from '@/api/types';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { useI18n } from '@/i18n/I18nProvider';
import { colors, fonts, fontSize, maxFontScale, radius, shadow } from '@/theme/tokens';
import { languageDisplayName, languageFor } from '@/utils/languages';

import { avatarColors, avatarInitials, movementLabel, primaryValue, secondaryValues } from './leaderboard';

// LeaderboardPage.vue and LeaderboardAvatar.vue, styled after leaderboard.css at phone width (≤ 700 px).
// The medal colours are the page's own (.leaderboard-page --gold/--silver/--bronze); the tints are their
// color-mix() results written out.
export const medals = {
    1: { medal: '#c99a06', soft: '#fff6d6', step: '#f3e2a8', ink: '#a48413' },
    2: { medal: '#8795a6', soft: '#eef2f7', step: '#d7dee5', ink: '#6f8093' },
    3: { medal: '#b4652d', soft: '#fbeee4', step: '#ebd0bc', ink: '#935a32' },
} as const;
export const GOLD = medals[1].medal;
const MINE_TINT = '#ecf5ff'; // color-mix(primary-soft 55%, surface)

type Format = (value: number) => string;
type Icon = ComponentType<{ color?: string; size?: number }>;

export function LeaderboardAvatar({ name, size = 34, colorful }: { name: string; size?: number; colorful?: boolean }) {
    const tint = colorful ? avatarColors(name) : { background: colors.canvas, color: colors.muted };
    return (
        <View
            style={[styles.avatar, { width: size, height: size, borderRadius: size / 2, backgroundColor: tint.background }]}
            importantForAccessibility="no-hide-descendants"
            accessibilityElementsHidden>
            <Text
                maxFontSizeMultiplier={maxFontScale}
                style={[styles.avatarText, { color: tint.color, fontSize: Math.round(size * 0.34) }]}>
                {avatarInitials(name)}
            </Text>
        </View>
    );
}

function YouBadge() {
    const { t } = useI18n();
    return <AppText style={styles.you}>{t('leaderboardYou')}</AppText>;
}

function Flags({ codes }: { codes: string[] }) {
    const { locale } = useI18n();
    return codes.map((code) => (
        <Text maxFontSizeMultiplier={maxFontScale} key={code} style={styles.flag} accessibilityLabel={languageDisplayName(code, locale)}>
            {languageFor(code).flag}
        </Text>
    ));
}

function Streak({ days, label }: { days: number; label: string }) {
    return (
        <View style={styles.streak} accessible accessibilityLabel={label}>
            <FireIcon color={colors.muted} size={15} />
            <AppText variant="small">{days}</AppText>
        </View>
    );
}

function Crown() {
    return (
        <Svg width={34} height={26} viewBox="0 0 24 24" fill={GOLD}>
            <Path d="M3 7.5l4.5 3.5L12 4l4.5 7L21 7.5 19 18H5L3 7.5z" />
            <Rect x={5} y={19.2} width={14} height={1.8} rx={0.9} />
        </Svg>
    );
}

/** Ranks 1–3: second, first, third, the winner raised in the middle. */
export function Podium({ entries, board, format }: { entries: LeaderboardEntry[]; board: LeaderboardBoard; format: Format }) {
    const { t } = useI18n();
    return (
        <View style={styles.podium} accessibilityRole="list" accessibilityLabel={t('leaderboardPodium')}>
            {entries.map((entry) => {
                const place = medals[entry.rank as 1 | 2 | 3];
                const first = entry.rank === 1;
                const avatar = first ? 60 : 50;
                return (
                    <View
                        key={`${entry.rank}-${entry.displayName}`}
                        style={[
                            styles.place,
                            { paddingTop: first ? 20 : entry.rank === 3 ? 10 : 16 },
                            first && styles.placeFirst,
                            entry.isMe && styles.placeMine,
                        ]}
                        testID="podium-place">
                        <View style={styles.crown}>{first ? <Crown /> : null}</View>
                        <View
                            style={[
                                styles.ring,
                                { backgroundImage: `linear-gradient(135deg, ${place.medal}, ${place.soft}, ${place.medal})` },
                            ]}>
                            <View style={[styles.ringInner, { borderRadius: avatar / 2 + 3 }]}>
                                <LeaderboardAvatar name={entry.displayName} size={avatar} colorful />
                            </View>
                            <View style={[styles.podiumRank, { backgroundColor: place.medal }]}>
                                <Text
                                    maxFontSizeMultiplier={maxFontScale}
                                    style={styles.podiumRankText}
                                    accessibilityLabel={t('leaderboardRank', { rank: entry.rank })}>
                                    {entry.rank}
                                </Text>
                            </View>
                        </View>
                        <AppText style={styles.podiumName} numberOfLines={1}>
                            {entry.displayName}
                        </AppText>
                        {entry.isMe ? <YouBadge /> : null}
                        <AppText style={styles.podiumValue}>{primaryValue(t, board, entry, format)}</AppText>
                        <View style={styles.podiumDetails}>
                            <Flags codes={entry.languages} />
                            {board !== 'streak' && entry.streak > 0 ? (
                                <Streak days={entry.streak} label={t('leaderboardStreakDays', { count: entry.streak })} />
                            ) : null}
                        </View>
                        <View
                            style={[
                                styles.step,
                                { height: first ? 84 : entry.rank === 2 ? 54 : 26 },
                                { backgroundImage: `linear-gradient(180deg, ${place.soft}, ${place.step})` },
                            ]}>
                            <Text
                                maxFontSizeMultiplier={maxFontScale}
                                style={[styles.stepText, { color: place.ink, fontSize: first ? 30 : entry.rank === 2 ? 22 : 18 }]}>
                                {entry.rank}
                            </Text>
                        </View>
                    </View>
                );
            })}
        </View>
    );
}

/** Ranks 4 to 100. On phones the tier badge and secondary values are hidden, as on the web. */
export function LeaderboardRow({
    entry,
    board,
    movementAvailable,
    format,
}: {
    entry: LeaderboardEntry;
    board: LeaderboardBoard;
    movementAvailable: boolean;
    format: Format;
}) {
    const { t } = useI18n();
    const movement = entry.movement ?? 0;
    const secondary = board === 'streak' ? [] : secondaryValues(t, board, entry, format);
    return (
        <View
            style={[styles.row, entry.isMe && styles.rowMine]}
            testID="leaderboard-row"
            accessible
            accessibilityLabel={[
                t('leaderboardRank', { rank: entry.rank }),
                entry.displayName,
                primaryValue(t, board, entry, format),
                ...secondary,
                movementAvailable ? movementLabel(t, entry) : '',
            ]
                .filter(Boolean)
                .join(', ')}>
            <Text maxFontSizeMultiplier={maxFontScale} style={[styles.rank, entry.rank <= 10 && styles.rankTop]}>
                {entry.rank}
            </Text>
            {movementAvailable ? (
                <View style={styles.move}>
                    {entry.isNew ? (
                        <AppText variant="small">{t('leaderboardNewEntry')}</AppText>
                    ) : movement > 0 ? (
                        <>
                            <ArrowUpIcon color={colors.success} size={14} strokeWidth={2} />
                            <AppText variant="small" style={{ color: colors.success }}>
                                {movement}
                            </AppText>
                        </>
                    ) : movement < 0 ? (
                        <>
                            <ArrowDownIcon color={colors.danger} size={14} strokeWidth={2} />
                            <AppText variant="small" style={{ color: colors.danger }}>
                                {-movement}
                            </AppText>
                        </>
                    ) : (
                        <MinusIcon color={colors.muted} size={14} strokeWidth={2} />
                    )}
                </View>
            ) : null}
            <LeaderboardAvatar name={entry.displayName} />
            <View style={styles.person}>
                <AppText style={styles.personName} numberOfLines={1}>
                    {entry.displayName}
                </AppText>
                <View style={styles.badges}>
                    {entry.isMe ? <YouBadge /> : null}
                    <Flags codes={entry.languages} />
                </View>
            </View>
            <View style={styles.score}>
                <AppText style={styles.scoreValue}>{primaryValue(t, board, entry, format)}</AppText>
                {board !== 'streak' && entry.streak > 0 ? (
                    <View style={styles.streak}>
                        <FireIcon color={colors.muted} size={15} />
                        <AppText variant="small">{t('leaderboardDays', { count: entry.streak })}</AppText>
                    </View>
                ) : null}
            </View>
        </View>
    );
}

type StandingProps = {
    me: LeaderboardStanding;
    hint: string;
    format: Format;
    savingVisibility: boolean;
    onVisibility: (visible: boolean) => void;
    onShare: () => void;
};

/** "Your standing": rank, points / accuracy / streak, a hint to climb, share, and the visibility switch. */
export function StandingCard({ me, hint, format, savingVisibility, onVisibility, onShare }: StandingProps) {
    const { t } = useI18n();
    return (
        <View style={styles.card} testID="leaderboard-me">
            <AppText style={styles.cardTitle} accessibilityRole="header">
                {t('leaderboardYourStanding')}
            </AppText>
            <View style={styles.standingHead}>
                <LeaderboardAvatar name={me.displayName} size={50} />
                <View style={styles.standingName}>
                    <AppText style={styles.standingRank} testID="leaderboard-my-rank">
                        {me.rank ? t('leaderboardYourRank', { rank: me.rank }) : t('leaderboardUnranked')}
                    </AppText>
                    <AppText variant="muted" numberOfLines={1}>
                        {me.displayName}
                    </AppText>
                </View>
            </View>
            <View style={styles.stats}>
                <Stat label={t('leaderboardBoardPoints')} value={format(me.points)} testID="leaderboard-my-points" />
                <Stat label={t('leaderboardBoardAccuracy')} value={me.accuracy === null ? '—' : `${me.accuracy}%`} />
                <Stat label={t('leaderboardBoardStreak')} value={String(me.streak)} Icon={FireIcon} />
            </View>
            {hint ? (
                <View style={styles.hint} testID="leaderboard-hint">
                    <BoltIcon color={colors.ink} size={18} />
                    <AppText style={styles.hintText}>{hint}</AppText>
                </View>
            ) : null}
            {me.excluded ? (
                <AppText variant="muted" style={styles.hidden}>
                    {t('leaderboardAdminNote')}
                </AppText>
            ) : !me.visible ? (
                <View style={styles.hidden} testID="leaderboard-hidden">
                    <AppText style={styles.hiddenTitle}>{t('leaderboardHiddenTitle')}</AppText>
                    <AppText variant="muted" style={styles.hiddenLead}>
                        {t('leaderboardHiddenLead')}
                    </AppText>
                </View>
            ) : null}
            <View style={styles.actions}>
                <Button title={t('leaderboardPracticeNow')} size="small" onPress={() => router.navigate('/decks')} />
                {me.rank ? (
                    <Button
                        title={t('leaderboardShareRank')}
                        variant="ghost"
                        size="small"
                        icon={<ShareIcon color={colors.ink} size={17} />}
                        onPress={onShare}
                        testID="leaderboard-share"
                    />
                ) : null}
            </View>
            {!me.excluded ? (
                <View style={styles.switchRow}>
                    <AppText style={styles.switchLabel} nativeID="leaderboard-show-me">
                        {t('leaderboardShowMe')}
                    </AppText>
                    <Switch
                        value={me.visible}
                        disabled={savingVisibility}
                        onValueChange={onVisibility}
                        trackColor={{ false: colors.disabled, true: colors.success }}
                        thumbColor={colors.surface}
                        accessibilityLabelledBy="leaderboard-show-me"
                        accessibilityLabel={t('leaderboardShowMe')}
                        testID="leaderboard-visibility"
                    />
                </View>
            ) : null}
        </View>
    );
}

function Stat({ label, value, Icon, testID }: { label: string; value: string; Icon?: Icon; testID?: string }) {
    return (
        <View style={styles.stat} accessible accessibilityLabel={`${label}: ${value}`}>
            <AppText variant="small" style={styles.statLabel} numberOfLines={1}>
                {label}
            </AppText>
            <View style={styles.statValueRow}>
                {Icon ? <Icon color={colors.muted} size={17} /> : null}
                <AppText style={styles.statValue} testID={testID}>
                    {value}
                </AppText>
            </View>
        </View>
    );
}

/** Guests: what the leaderboard is for, and the sign-up button. */
export function GuestCard() {
    const { t } = useI18n();
    return (
        <View style={[styles.card, styles.guest]} testID="leaderboard-guest">
            <TrophyIcon color={GOLD} size={34} />
            <AppText style={[styles.cardTitle, styles.guestTitle]} accessibilityRole="header">
                {t('leaderboardGuestTitle')}
            </AppText>
            <AppText variant="muted" style={styles.guestLead}>
                {t('leaderboardGuestLead')}
            </AppText>
            <Button title={t('leaderboardSignUp')} onPress={() => router.push({ pathname: '/auth', params: { mode: 'register' } })} />
        </View>
    );
}

/** "How points work": points first, then a few words. */
export function RulesCard({ rules }: { rules: Leaderboard['rules'] }) {
    const { t } = useI18n();
    const items: { Icon: Icon; points: string | number; label: string }[] = [
        { Icon: CheckBadgeIcon, points: rules.correct, label: 'leaderboardRuleCorrect' },
        { Icon: CheckIcon, points: rules.oneSkill, label: 'leaderboardRuleOneSkill' },
        { Icon: HandThumbUpIcon, points: rules.effort, label: 'leaderboardRuleEffort' },
        { Icon: BoltIcon, points: `+${rules.fastBonus}`, label: 'leaderboardRuleLightning' },
        { Icon: ForwardIcon, points: `+${rules.quickBonus}`, label: 'leaderboardRuleSpeedy' },
        { Icon: ArrowPathRoundedSquareIcon, points: 0, label: 'leaderboardRuleDaily' },
    ];
    return (
        <View style={styles.card}>
            <AppText style={styles.cardTitle} accessibilityRole="header">
                {t('leaderboardHowTitle')}
            </AppText>
            <View style={styles.rules}>
                {items.map(({ Icon, points, label }) => (
                    <View key={label} style={styles.rule}>
                        <Icon color={colors.muted} size={20} />
                        <AppText style={styles.rulePoints}>{points}</AppText>
                        <AppText variant="muted" style={styles.ruleText}>
                            {t(label)}
                        </AppText>
                    </View>
                ))}
            </View>
        </View>
    );
}

/** The winners of the last weeks. */
export function HallOfFame({ weeks, format }: { weeks: Leaderboard['hallOfFame']; format: Format }) {
    const { t, locale } = useI18n();
    const dateFormat = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long' });
    return (
        <View style={styles.card} testID="leaderboard-fame">
            <AppText style={styles.cardTitle} accessibilityRole="header">
                {t('leaderboardHallOfFame')}
            </AppText>
            <AppText variant="muted" style={styles.fameLead}>
                {t('leaderboardHallOfFameLead')}
            </AppText>
            {weeks.map((week, index) => (
                <View key={week.weekStart} style={[styles.fameWeek, index > 0 && styles.fameWeekNext]}>
                    <AppText variant="small" style={styles.fameWeekTitle}>
                        {t('leaderboardWeekOf', { date: dateFormat.format(new Date(`${week.weekStart}T12:00:00`)) })}
                    </AppText>
                    {week.winners.map((winner) => (
                        <View key={winner.rank} style={styles.fameWinner}>
                            <View style={[styles.fameMedal, winner.rank === 1 && styles.fameMedalFirst]}>
                                <Text
                                    maxFontSizeMultiplier={maxFontScale}
                                    style={[styles.fameMedalText, winner.rank === 1 && styles.fameMedalTextFirst]}>
                                    {winner.rank}
                                </Text>
                            </View>
                            <AppText style={styles.fameName} numberOfLines={1}>
                                {winner.displayName}
                            </AppText>
                            <AppText variant="muted" style={styles.famePoints}>
                                {t('leaderboardPoints', { count: format(winner.points) })}
                            </AppText>
                        </View>
                    ))}
                </View>
            ))}
        </View>
    );
}

/** .leaderboard-mobile-bar: the learner's rank stays in view at the bottom of the list. */
export function MobileBar({ me, hint }: { me: LeaderboardStanding; hint: string }) {
    const { t } = useI18n();
    return (
        <View style={styles.mobileBar} testID="leaderboard-mobile-bar">
            <LeaderboardAvatar name={me.displayName} />
            <View style={styles.mobileBarText}>
                <AppText style={styles.mobileBarRank}>
                    {me.rank ? t('leaderboardYourRank', { rank: me.rank }) : t('leaderboardUnranked')}
                </AppText>
                {hint ? (
                    <AppText variant="small" numberOfLines={1}>
                        {hint}
                    </AppText>
                ) : null}
            </View>
            <Button title={t('leaderboardPracticeNow')} size="small" onPress={() => router.navigate('/decks')} />
        </View>
    );
}

export function SegmentedBoards({
    value,
    onChange,
    items,
}: {
    value: LeaderboardBoard;
    onChange: (value: LeaderboardBoard) => void;
    items: { value: LeaderboardBoard; label: string }[];
}) {
    const { t } = useI18n();
    const icons: Record<LeaderboardBoard, Icon> = { points: TrophyIcon, accuracy: CheckBadgeIcon, streak: FireIcon };
    return (
        <View style={styles.segmented} accessibilityRole="radiogroup" accessibilityLabel={t('leaderboardBoards')}>
            {items.map((item) => {
                const selected = item.value === value;
                const Icon = icons[item.value];
                return (
                    <Pressable
                        key={item.value}
                        style={[styles.segment, selected && styles.segmentSelected]}
                        accessibilityRole="radio"
                        accessibilityState={{ selected }}
                        onPress={() => onChange(item.value)}
                        testID={`board-${item.value}`}>
                        <Icon color={selected ? colors.surface : colors.muted} size={17} />
                        <Text
                            maxFontSizeMultiplier={maxFontScale}
                            style={[styles.segmentText, selected && styles.segmentTextSelected]}
                            numberOfLines={1}>
                            {t(item.label)}
                        </Text>
                    </Pressable>
                );
            })}
        </View>
    );
}

const styles = StyleSheet.create({
    avatar: { alignItems: 'center', justifyContent: 'center' },
    avatarText: { fontFamily: fonts.semibold, letterSpacing: 0.3 },
    you: {
        alignSelf: 'center',
        paddingHorizontal: 8,
        paddingVertical: 1,
        borderRadius: 999,
        overflow: 'hidden',
        backgroundColor: colors.primarySoft,
        color: colors.primaryDark,
        fontFamily: fonts.semibold,
        fontSize: fontSize.xs,
    },
    flag: { fontSize: 14, lineHeight: 17 },
    streak: { flexDirection: 'row', alignItems: 'center', gap: 3 },

    podium: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, marginBottom: 22 },
    place: {
        flex: 1,
        minWidth: 0,
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 6,
        borderWidth: 1,
        borderBottomWidth: 0,
        borderColor: colors.line,
        borderTopLeftRadius: radius.lg,
        borderTopRightRadius: radius.lg,
        backgroundColor: colors.surface,
        overflow: 'hidden',
        ...shadow,
    },
    placeFirst: { borderColor: '#d0c288' },
    placeMine: { backgroundColor: MINE_TINT, borderColor: colors.primary },
    crown: { height: 26, justifyContent: 'flex-end' },
    ring: { padding: 4, borderRadius: 999 },
    ringInner: { borderWidth: 3, borderColor: colors.surface },
    podiumRank: {
        position: 'absolute',
        right: -2,
        bottom: -2,
        width: 28,
        height: 28,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 2,
        borderColor: colors.surface,
        borderRadius: 14,
    },
    podiumRankText: { fontFamily: fonts.extrabold, fontSize: fontSize.xs, color: colors.surface },
    podiumName: { maxWidth: '100%', marginTop: 4, fontFamily: fonts.semibold, fontSize: fontSize.sm },
    podiumValue: { fontFamily: fonts.extrabold, fontSize: 15, letterSpacing: -0.5, textAlign: 'center' },
    podiumDetails: { minHeight: 22, flexDirection: 'row', alignItems: 'center', gap: 8 },
    step: { alignSelf: 'stretch', marginHorizontal: -6, marginTop: 10, alignItems: 'center', justifyContent: 'center' },
    stepText: { fontFamily: fonts.extrabold },

    row: {
        minHeight: 64,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        padding: 10,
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
    move: { width: 30, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 2 },
    person: { flex: 1, minWidth: 0, gap: 3 },
    personName: { fontFamily: fonts.semibold },
    badges: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
    score: { alignItems: 'flex-end', gap: 2 },
    scoreValue: { fontFamily: fonts.bold, fontSize: fontSize.sm, fontVariant: ['tabular-nums'] },

    card: { padding: 20, borderWidth: 1, borderColor: colors.line, borderRadius: radius.lg, backgroundColor: colors.surface },
    cardTitle: { marginBottom: 12, fontFamily: fonts.heading, fontSize: fontSize.lead, color: colors.ink },
    standingHead: { flexDirection: 'row', alignItems: 'center', gap: 14 },
    standingName: { flex: 1, minWidth: 0, gap: 2 },
    standingRank: { fontFamily: fonts.bold, fontSize: 20, lineHeight: 25, letterSpacing: -0.5 },
    stats: { flexDirection: 'row', gap: 8, marginTop: 16 },
    stat: {
        flex: 1,
        paddingVertical: 10,
        paddingHorizontal: 8,
        borderRadius: radius.sm,
        backgroundColor: colors.learningCanvas,
        alignItems: 'center',
    },
    statLabel: { textAlign: 'center' },
    statValueRow: { flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 2 },
    statValue: { fontFamily: fonts.semibold, fontSize: fontSize.lead },
    hint: {
        flexDirection: 'row',
        gap: 8,
        marginTop: 14,
        paddingVertical: 10,
        paddingHorizontal: 12,
        borderRadius: radius.sm,
        backgroundColor: colors.learningCanvas,
    },
    hintText: { flex: 1, fontFamily: fonts.medium },
    hidden: { marginTop: 14, paddingVertical: 10, paddingHorizontal: 12, borderRadius: radius.sm, backgroundColor: colors.canvas },
    hiddenTitle: { fontFamily: fonts.heading },
    hiddenLead: { marginTop: 4 },
    actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 16 },
    switchRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 10,
        marginTop: 14,
        paddingTop: 12,
        borderTopWidth: 1,
        borderTopColor: colors.line,
    },
    switchLabel: { flex: 1, fontFamily: fonts.medium },

    // .leaderboard-guest: a gold-soft wash fading to white.
    guest: { gap: 4, backgroundImage: 'linear-gradient(160deg, #fff6d6 0%, #ffffff 70%)' },
    guestTitle: { marginTop: 6, marginBottom: 0 },
    guestLead: { marginBottom: 12 },

    rules: { gap: 10 },
    rule: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    rulePoints: { minWidth: 28, fontFamily: fonts.semibold, fontVariant: ['tabular-nums'] },
    ruleText: { flex: 1 },

    fameLead: { marginTop: -6, marginBottom: 12 },
    fameWeek: { gap: 6 },
    fameWeekNext: { marginTop: 14, paddingTop: 14, borderTopWidth: 1, borderTopColor: colors.line },
    fameWeekTitle: { fontFamily: fonts.medium, marginBottom: 2 },
    fameWinner: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    fameMedal: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.canvas },
    fameMedalFirst: { backgroundColor: '#fff6d6' },
    fameMedalText: { fontFamily: fonts.semibold, fontSize: fontSize.xs, color: colors.muted },
    fameMedalTextFirst: { color: '#7a5b00' },
    fameName: { flex: 1, minWidth: 0, fontFamily: fonts.medium },
    famePoints: {},

    mobileBar: {
        position: 'absolute',
        left: 12,
        right: 12,
        bottom: 12,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        paddingVertical: 10,
        paddingHorizontal: 12,
        borderWidth: 1,
        borderColor: colors.line,
        borderRadius: radius.lg,
        backgroundColor: colors.surface,
        ...shadow,
    },
    mobileBarText: { flex: 1, minWidth: 0 },
    mobileBarRank: { fontFamily: fonts.bold, fontSize: fontSize.sm },

    segmented: {
        flexDirection: 'row',
        padding: 4,
        borderWidth: 1,
        borderColor: colors.line,
        borderRadius: 999,
        backgroundColor: colors.surface,
    },
    segment: {
        flex: 1,
        minHeight: 40,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
        paddingHorizontal: 8,
        borderRadius: 999,
    },
    segmentSelected: { backgroundColor: colors.ink },
    segmentText: { fontFamily: fonts.bold, fontSize: 14, color: colors.muted },
    segmentTextSelected: { color: colors.surface },
});

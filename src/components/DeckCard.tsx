import { memo } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { EllipsisVerticalIcon } from 'react-native-heroicons/outline';

import type { Category, DeckSummary } from '@/api/types';
import { AppText } from '@/components/AppText';
import { BetaBadge, DueBadge, LevelBadge } from '@/components/DeckBadges';
import { DeckCover } from '@/components/DeckCover';
import { ShareButton } from '@/components/ShareButton';
import { useI18n } from '@/i18n/I18nProvider';
import { colors, fonts, fontSize, maxFontScale, minTouchTarget, radius } from '@/theme/tokens';
import { categoryName } from '@/utils/categories';
import { formatElapsedTime } from '@/utils/decks';

type Props = {
    deck: DeckSummary;
    categories?: Category[];
    /** Opens the deck: practice for public browsing (guest mode on the web), deck detail for "My decks". */
    onOpen: (deck: DeckSummary) => void;
    onPractice: (deck: DeckSummary) => void;
    /** Signed-in decks: Practice opens the mode menu (PracticeMenu.vue), so the button shows its ⋮ hint. */
    practiceMenu?: boolean;
    /** Carousels pass `flex: 1` so every card in the row is as tall as the tallest one. */
    style?: StyleProp<ViewStyle>;
};

// DeckCard.vue + components/deck-card.css: public decks get the share icon on the cover's top-right corner
// (share.css .deck-card-share), and signed-in decks open the practice-mode menu.
export const DeckCard = memo(function DeckCard({ deck, categories, onOpen, onPractice, practiceMenu, style }: Props) {
    const { t, locale } = useI18n();
    const practitioners = new Intl.NumberFormat(locale).format(deck.practitionerCount ?? 0);
    const category = deck.category ? categories?.find((item) => item.value === deck.category) : undefined;

    return (
        <View style={[styles.card, style]} testID={`deck-card-${deck.id}`}>
            <Pressable onPress={() => onOpen(deck)} accessibilityRole="link" accessibilityLabel={deck.title}>
                <DeckCover deck={deck} style={styles.cover} compact>
                    {/* .deck-cover-bottom: card count on the left, category and level on the right. */}
                    <View style={styles.coverBottom} pointerEvents="none">
                        <View style={styles.coverBadge}>
                            <AppText style={[styles.coverPill, styles.coverCount]}>{t('cards', { count: deck.cardCount })}</AppText>
                        </View>
                        {category || deck.level ? (
                            <View style={styles.coverTags}>
                                {category ? (
                                    <View style={styles.coverBadge}>
                                        <AppText
                                            style={[styles.coverPill, styles.coverCategory]}
                                            accessibilityLabel={`${t('category')}: ${categoryName(category, locale)}`}>
                                            {categoryName(category, locale)}
                                        </AppText>
                                    </View>
                                ) : null}
                                {deck.level ? (
                                    <View style={styles.coverBadge}>
                                        <LevelBadge deck={deck} testID={`deck-level-${deck.id}`} compact />
                                    </View>
                                ) : null}
                            </View>
                        ) : null}
                    </View>
                </DeckCover>
                <View style={styles.body}>
                    <AppText style={styles.title} numberOfLines={2}>
                        {deck.title}
                    </AppText>
                    <AppText variant="muted" style={styles.description} numberOfLines={2}>
                        {deck.description || t('defaultDeckDescription')}
                    </AppText>
                </View>
            </Pressable>
            {deck.isPublic ? (
                <View style={styles.share}>
                    <ShareButton deck={deck} variant="icon" testID={`share-deck-${deck.id}`} />
                </View>
            ) : null}

            {/* Mobile-only: one footer row, owner and learners on the left, Practice on the right. */}
            <View style={styles.footer}>
                <View style={styles.footerInfo}>
                    <View style={styles.attribution}>
                        {deck.isBeta ? <BetaBadge testID={`deck-beta-${deck.id}`} /> : null}
                        <AppText style={styles.meta} numberOfLines={1}>
                            {t('by', { name: deck.ownerName })}
                        </AppText>
                        {deck.attemptCount ? (
                            <>
                                <DueBadge count={deck.practiceModeCounts?.due ?? 0} testID={`deck-due-${deck.id}`} />
                                {deck.accuracy !== null ? (
                                    <AppText
                                        style={[styles.badge, styles.accuracyBadge]}
                                        accessibilityLabel={t('accuracyRate', { count: deck.accuracy })}>
                                        {deck.accuracy}%
                                    </AppText>
                                ) : null}
                                {deck.averageElapsedSeconds > 0 ? (
                                    <AppText
                                        style={[styles.badge, styles.countBadge]}
                                        accessibilityLabel={`${t('averageTime')}: ${formatElapsedTime(deck.averageElapsedSeconds)}`}>
                                        {formatElapsedTime(deck.averageElapsedSeconds)}
                                    </AppText>
                                ) : null}
                            </>
                        ) : null}
                    </View>
                    <View
                        style={styles.learners}
                        accessible
                        accessibilityLabel={t(deck.practitionerCount === 1 ? 'oneLearnerPracticed' : 'learnersPracticed', {
                            count: practitioners,
                        })}>
                        {deck.practitionerInitials?.length ? (
                            <View style={styles.avatars}>
                                {deck.practitionerInitials.map((initials, index) => (
                                    <View key={index} style={[styles.avatar, index > 0 && styles.avatarOverlap]}>
                                        <Text maxFontSizeMultiplier={maxFontScale} style={styles.avatarText}>
                                            {initials}
                                        </Text>
                                    </View>
                                ))}
                            </View>
                        ) : null}
                        <AppText style={styles.meta} numberOfLines={1}>
                            {t('practicedCount', { count: practitioners })}
                        </AppText>
                    </View>
                </View>
                {/* 36 pt visible, 44 pt to the finger through hitSlop. */}
                <Pressable
                    style={({ pressed }) => [
                        styles.practice,
                        pressed && styles.practicePressed,
                        !deck.cardCount && styles.practiceDisabled,
                    ]}
                    hitSlop={practiceHitSlop}
                    disabled={!deck.cardCount}
                    accessibilityRole="button"
                    accessibilityState={{ disabled: !deck.cardCount }}
                    onPress={() => onPractice(deck)}
                    testID={`deck-practice-${deck.id}`}>
                    <Text maxFontSizeMultiplier={maxFontScale} style={styles.practiceText}>
                        {t('practice')}
                    </Text>
                    {practiceMenu ? <EllipsisVerticalIcon color={colors.surface} size={16} strokeWidth={2.5} /> : null}
                </Pressable>
            </View>
        </View>
    );
});

const practiceHeight = 36;
const practiceHitSlop = { top: (minTouchTarget - practiceHeight) / 2, bottom: (minTouchTarget - practiceHeight) / 2 };

const badgeBase = { paddingVertical: 3, paddingHorizontal: 7, borderRadius: 999, overflow: 'hidden' as const };

const styles = StyleSheet.create({
    // The card has no padding and clips its corners, so the cover fills it edge to edge without negative
    // margins (those made the cover wider than the card in the Home carousel).
    card: {
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: colors.line,
        borderRadius: radius.lg,
        backgroundColor: colors.surface,
    },
    // .deck-cover: a fixed 2:1 slot bleeding to the card edges.
    cover: { borderBottomWidth: 1, borderBottomColor: colors.line },
    body: { paddingTop: 10, paddingHorizontal: 16 },
    // The count, category and level float on the cover's bottom edge in frosted pills.
    coverBottom: {
        position: 'absolute',
        right: 12,
        bottom: 12,
        left: 12,
        flexDirection: 'row',
        alignItems: 'flex-end',
        justifyContent: 'space-between',
        gap: 6,
    },
    coverTags: { flexShrink: 1, flexDirection: 'row', flexWrap: 'wrap-reverse', justifyContent: 'flex-end', gap: 6 },
    coverBadge: { borderRadius: radius.pill, boxShadow: '0 2px 8px rgba(16, 44, 70, 0.12)' },
    coverPill: { ...badgeBase, paddingVertical: 2, fontSize: 12, lineHeight: 16, backgroundColor: 'rgba(255, 255, 255, 0.9)' },
    coverCount: { fontFamily: fonts.bold, color: colors.primaryDark },
    coverCategory: { fontFamily: fonts.regular, color: colors.ink },
    share: { position: 'absolute', top: 12, right: 12, zIndex: 1 },
    title: { fontFamily: fonts.heading, fontSize: 17, lineHeight: 22, color: colors.ink, marginBottom: 3 },
    description: { fontSize: 14, lineHeight: 20, marginBottom: 8 },
    // marginTop auto keeps the footer at the bottom when a carousel stretches the card.
    footer: {
        marginTop: 'auto',
        marginHorizontal: 16,
        marginBottom: 16,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        paddingTop: 8,
        borderTopWidth: 1,
        borderTopColor: colors.line,
    },
    footerInfo: { flex: 1, minWidth: 0, gap: 6 },
    attribution: { minWidth: 0, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
    badge: { ...badgeBase, fontFamily: fonts.bold, fontSize: fontSize.xs },
    countBadge: { backgroundColor: colors.primarySoft, color: colors.primaryDark },
    accuracyBadge: { backgroundColor: colors.successSoft, color: colors.success },
    meta: { flexShrink: 1, fontSize: 13, lineHeight: 18, color: colors.muted },
    learners: { minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 6 },
    avatars: { flexDirection: 'row' },
    avatar: {
        width: 36,
        height: 36,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 2,
        borderColor: colors.surface,
        borderRadius: 18,
        backgroundColor: colors.primarySoft,
    },
    avatarOverlap: { marginLeft: -8 },
    avatarText: { fontFamily: fonts.bold, fontSize: fontSize.xs, color: colors.primaryDark },
    // .deck-practice, denser on mobile: 36 pt tall (hitSlop restores the 44 pt target), radius 8, weight 600.
    practice: {
        height: practiceHeight,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 4,
        paddingHorizontal: 14,
        borderRadius: radius.sm,
        backgroundColor: colors.primary,
    },
    practicePressed: { backgroundColor: colors.primaryDark },
    practiceDisabled: { opacity: 0.35 },
    practiceText: { fontFamily: fonts.semibold, fontSize: 15, lineHeight: 20, color: colors.surface },
});

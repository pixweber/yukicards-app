import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { EllipsisVerticalIcon } from 'react-native-heroicons/outline';

import type { Category, DeckSummary } from '@/api/types';
import { AppText } from '@/components/AppText';
import { DeckCover } from '@/components/DeckCover';
import { ShareButton } from '@/components/ShareButton';
import { useI18n } from '@/i18n/I18nProvider';
import { colors, fonts, fontSize, minTouchTarget, radius } from '@/theme/tokens';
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
};

// DeckCard.vue + components/deck-card.css: public decks get the share icon on the cover's top-right corner
// (share.css .deck-card-share), and signed-in decks open the practice-mode menu.
export const DeckCard = memo(function DeckCard({ deck, categories, onOpen, onPractice, practiceMenu }: Props) {
    const { t, locale } = useI18n();
    const practitioners = new Intl.NumberFormat(locale).format(deck.practitionerCount ?? 0);
    const category = deck.category ? categories?.find((item) => item.value === deck.category) : undefined;

    return (
        <View style={styles.card} testID={`deck-card-${deck.id}`}>
            <Pressable onPress={() => onOpen(deck)} accessibilityRole="link" accessibilityLabel={deck.title}>
                <DeckCover deck={deck} style={styles.cover} />
                <AppText style={styles.title} numberOfLines={2}>
                    {deck.title}
                </AppText>
                <AppText variant="muted" style={styles.description} numberOfLines={2}>
                    {deck.description || t('defaultDeckDescription')}
                </AppText>
            </Pressable>
            {deck.isPublic ? (
                <View style={styles.share}>
                    <ShareButton deck={deck} variant="icon" testID={`share-deck-${deck.id}`} />
                </View>
            ) : null}

            <View style={styles.footer}>
                <View style={styles.row}>
                    <View style={styles.attribution}>
                        <AppText style={[styles.badge, styles.countBadge]}>{t('cards', { count: deck.cardCount })}</AppText>
                        {category ? <AppText style={styles.categoryBadge}>{categoryName(category, locale)}</AppText> : null}
                        <AppText style={styles.meta} numberOfLines={1}>
                            {t('by', { name: deck.ownerName })}
                        </AppText>
                    </View>
                    {deck.attemptCount ? (
                        <View style={styles.stats}>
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
                        </View>
                    ) : null}
                </View>

                <View style={styles.row}>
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
                                        <Text style={styles.avatarText}>{initials}</Text>
                                    </View>
                                ))}
                            </View>
                        ) : null}
                        <AppText style={styles.meta}>{t('practicedCount', { count: practitioners })}</AppText>
                    </View>
                    <Pressable
                        style={({ pressed }) => [
                            styles.practice,
                            pressed && styles.practicePressed,
                            !deck.cardCount && styles.practiceDisabled,
                        ]}
                        disabled={!deck.cardCount}
                        accessibilityRole="button"
                        accessibilityState={{ disabled: !deck.cardCount }}
                        onPress={() => onPractice(deck)}
                        testID={`deck-practice-${deck.id}`}>
                        <Text style={styles.practiceText}>{t('practice')}</Text>
                        {practiceMenu ? <EllipsisVerticalIcon color={colors.surface} size={18} strokeWidth={2.5} /> : null}
                    </Pressable>
                </View>
            </View>
        </View>
    );
});

const badgeBase = { paddingVertical: 3, paddingHorizontal: 7, borderRadius: 999, overflow: 'hidden' as const };

const styles = StyleSheet.create({
    card: { padding: 16, borderWidth: 1, borderColor: colors.line, borderRadius: radius.lg, backgroundColor: colors.surface },
    // .deck-cover: a fixed 2:1 slot bleeding to the card edges.
    cover: {
        marginTop: -16,
        marginHorizontal: -16,
        marginBottom: 14,
        borderBottomWidth: 1,
        borderBottomColor: colors.line,
        borderTopLeftRadius: radius.lg - 1,
        borderTopRightRadius: radius.lg - 1,
    },
    share: { position: 'absolute', top: 12, right: 12, zIndex: 1 },
    title: { fontFamily: fonts.bold, fontSize: 21, lineHeight: 27, color: colors.ink, marginBottom: 5 },
    description: { lineHeight: 23, marginBottom: 10 },
    footer: { gap: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: colors.line },
    row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
    attribution: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 6 },
    stats: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    badge: { ...badgeBase, fontFamily: fonts.bold, fontSize: fontSize.xs },
    countBadge: { backgroundColor: colors.primarySoft, color: colors.primaryDark },
    accuracyBadge: { backgroundColor: colors.successSoft, color: colors.success },
    categoryBadge: { ...badgeBase, borderWidth: 1, borderColor: colors.line, fontSize: fontSize.xs, color: colors.muted },
    meta: { flexShrink: 1, fontSize: fontSize.xs, color: colors.muted },
    learners: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 6 },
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
    // .deck-practice: compact primary button, radius 8, weight 600, min 44px tall.
    practice: {
        minHeight: minTouchTarget,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
        paddingVertical: 8,
        paddingHorizontal: 16,
        borderRadius: radius.sm,
        backgroundColor: colors.primary,
    },
    practicePressed: { backgroundColor: colors.primaryDark },
    practiceDisabled: { opacity: 0.35 },
    practiceText: { fontFamily: fonts.semibold, fontSize: 16, color: colors.surface },
});

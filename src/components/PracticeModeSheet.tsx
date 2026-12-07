import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ArrowPathIcon, CalendarDaysIcon, ClockIcon, RectangleStackIcon } from 'react-native-heroicons/outline';

import type { DeckSummary, PracticeMode } from '@/api/types';
import { AppText } from '@/components/AppText';
import { useI18n } from '@/i18n/I18nProvider';
import { colors, fonts, fontSize, minTouchTarget, radius } from '@/theme/tokens';

const modes: { mode: PracticeMode; label: string; Icon: typeof ClockIcon }[] = [
    { mode: 'due', label: 'practiceDueCards', Icon: CalendarDaysIcon },
    { mode: 'all', label: 'practiceAllCards', Icon: RectangleStackIcon },
    { mode: 'review', label: 'practiceReviewCards', Icon: ArrowPathIcon },
    { mode: 'slow', label: 'practiceSlowCards', Icon: ClockIcon },
];

type Props = { deck: DeckSummary | null; onClose: () => void; onChoose: (deck: DeckSummary, mode: PracticeMode) => void };

/**
 * PracticeMenu.vue as a bottom sheet: cards due today (only when there are some), all cards, cards to review
 * and slow cards, each with its icon and count. Like the web, an empty review or slow mode can still be chosen;
 * the practice screen then explains why it is empty.
 */
export function PracticeModeSheet({ deck, onClose, onChoose }: Props) {
    const { t } = useI18n();
    return (
        <Modal visible={deck !== null} transparent animationType="fade" onRequestClose={onClose}>
            <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel={t('close')} />
            <SafeAreaView edges={['bottom']} style={styles.sheet}>
                {deck ? (
                    <View style={styles.content} testID="practice-mode-sheet">
                        <AppText variant="heading" numberOfLines={2} style={styles.title}>
                            {deck.title}
                        </AppText>
                        {modes.map(({ mode, label, Icon }) => {
                            if (mode === 'due' && !deck.practiceModeCounts?.due) return null;
                            const count =
                                mode === 'all' ? (deck.practiceModeCounts?.all ?? deck.cardCount) : (deck.practiceModeCounts?.[mode] ?? 0);
                            return (
                                <Pressable
                                    key={mode}
                                    style={({ pressed }) => [styles.option, pressed && styles.optionPressed]}
                                    accessibilityRole="menuitem"
                                    onPress={() => onChoose(deck, mode)}
                                    testID={`practice-mode-${mode}`}>
                                    <View style={styles.optionLabel}>
                                        <Icon color={colors.muted} size={20} />
                                        <AppText style={styles.optionText}>{t(label)}</AppText>
                                    </View>
                                    <View style={styles.count}>
                                        <AppText style={styles.countText}>{count}</AppText>
                                    </View>
                                </Pressable>
                            );
                        })}
                    </View>
                ) : null}
            </SafeAreaView>
        </Modal>
    );
}

const styles = StyleSheet.create({
    backdrop: { flex: 1, backgroundColor: 'rgba(16, 44, 70, 0.45)' },
    sheet: { borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, backgroundColor: colors.surface },
    content: { padding: 16, paddingTop: 20, gap: 4 },
    title: { marginBottom: 8, paddingHorizontal: 4 },
    optionLabel: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
    // .deck-practice-menu button + small.practice-card-count.
    option: {
        minHeight: minTouchTarget + 4,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 10,
        paddingHorizontal: 12,
        borderRadius: 8,
    },
    optionPressed: { backgroundColor: colors.canvas },
    optionText: { flex: 1, fontFamily: fonts.medium },
    count: {
        minWidth: 26,
        height: 26,
        paddingHorizontal: 7,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 999,
        backgroundColor: colors.primarySoft,
    },
    countText: { fontFamily: fonts.extrabold, fontSize: fontSize.xs, lineHeight: 15, color: colors.primaryDark },
});

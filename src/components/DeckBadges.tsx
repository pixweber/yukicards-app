import { StyleSheet } from 'react-native';

import type { DeckLevel } from '@/api/types';
import { useI18n } from '@/i18n/I18nProvider';
import { colors, fonts, fontSize, radius } from '@/theme/tokens';
import { deckLevelLabel } from '@/utils/filterOptions';

import { AppText } from './AppText';

// The deck badges added with deck levels and families (learning.css .deck-level-badge, .due-badge;
// deck-families.css .beta-badge). Dense, so their text scaling is capped.

const levelColors: Record<DeckLevel, { backgroundColor: string; color: string }> = {
    beginner: { backgroundColor: colors.successSoft, color: colors.success },
    intermediate: { backgroundColor: colors.primarySoft, color: colors.primaryDark },
    advanced: { backgroundColor: colors.dangerSoft, color: colors.danger },
};

export function LevelBadge({
    deck,
    testID,
    compact = false,
}: {
    deck: { level?: DeckLevel | null; cefrLevel?: string | null };
    testID?: string;
    /** Deck cards: smaller text, capped font scaling (mobile-only density). */
    compact?: boolean;
}) {
    const { t } = useI18n();
    if (!deck.level) return null;
    return (
        <AppText
            style={[styles.badge, compact && styles.compact, levelColors[deck.level]]}
            accessibilityLabel={`${t('deckLevel')}: ${deckLevelLabel(t, deck)}`}
            testID={testID}>
            {deckLevelLabel(t, deck)}
        </AppText>
    );
}

/** Machine-translated cards still waiting for the owner's review. */
export function BetaBadge({ testID }: { testID?: string }) {
    const { t } = useI18n();
    return (
        <AppText style={[styles.badge, styles.beta]} accessibilityLabel={`${t('betaBadge')}: ${t('betaDeckNote')}`} testID={testID}>
            {t('betaBadge')}
        </AppText>
    );
}

export function DueBadge({ count, testID }: { count: number; testID?: string }) {
    const { t } = useI18n();
    if (!count) return null;
    return (
        <AppText style={[styles.badge, styles.due]} testID={testID}>
            {count === 1 ? t('dueBadgeOne') : t('dueBadge', { count })}
        </AppText>
    );
}

const styles = StyleSheet.create({
    badge: {
        paddingVertical: 3,
        paddingHorizontal: 8,
        overflow: 'hidden',
        borderRadius: radius.pill,
        fontFamily: fonts.bold,
        fontSize: fontSize.xs,
    },
    compact: { paddingVertical: 2, paddingHorizontal: 7, fontSize: 12, lineHeight: 16 },
    beta: { borderWidth: 1, borderColor: colors.warningLine, backgroundColor: colors.warningSoft, color: colors.warningDark },
    due: { backgroundColor: colors.warningSoft, color: colors.warningDark },
});

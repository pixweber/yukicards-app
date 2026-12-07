import { StyleSheet, View, type ViewStyle } from 'react-native';
import { ArrowRightIcon } from 'react-native-heroicons/outline';

import { AppText } from '@/components/AppText';
import { useI18n } from '@/i18n/I18nProvider';
import { colors, fonts, fontSize } from '@/theme/tokens';
import { languageLabel } from '@/utils/languages';

// LanguagePair.vue in its deck-card form: one primary-soft pill, "🇻🇳 Vietnamese → 🇫🇷 French".
export function LanguagePair({
    sourceLanguage,
    targetLanguage,
    style,
    compact = false,
}: {
    sourceLanguage: string;
    targetLanguage: string;
    style?: ViewStyle;
    /** Deck cards: smaller text and padding, capped font scaling (mobile-only density). */
    compact?: boolean;
}) {
    const { locale } = useI18n();
    return (
        <View style={[styles.pill, compact && styles.compactPill, style]}>
            <AppText style={[styles.text, compact && styles.compactText]} numberOfLines={1}>
                {languageLabel(sourceLanguage, locale)}
            </AppText>
            <ArrowRightIcon color={colors.primaryDark} size={compact ? 12 : 14} />
            <AppText style={[styles.text, compact && styles.compactText]} numberOfLines={1}>
                {languageLabel(targetLanguage, locale)}
            </AppText>
        </View>
    );
}

const styles = StyleSheet.create({
    pill: {
        flexDirection: 'row',
        alignItems: 'center',
        alignSelf: 'flex-start',
        gap: 6,
        paddingVertical: 4,
        paddingHorizontal: 9,
        borderRadius: 999,
        backgroundColor: colors.primarySoft,
    },
    compactPill: { gap: 5, paddingVertical: 3, paddingHorizontal: 8 },
    compactText: { fontSize: 12, lineHeight: 16 },
    text: { flexShrink: 1, fontFamily: fonts.semibold, fontSize: fontSize.xs, color: colors.primaryDark },
});

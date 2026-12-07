import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { fetchDeckSiblings } from '@/api/decks';
import { AppText } from '@/components/AppText';
import { useI18n } from '@/i18n/I18nProvider';
import { colors, fonts, minTouchTarget, radius } from '@/theme/tokens';
import { languageDisplayName, languageFor } from '@/utils/languages';

// DeckSiblings.vue, "Also available in": the same topic in the other language pairs of the deck's family.
// A hint only: the deck page works without it.
export function DeckSiblings({ deckId }: { deckId: number }) {
    const { t, locale } = useI18n();
    const siblings = useQuery({ queryKey: ['deckSiblings', deckId], queryFn: () => fetchDeckSiblings(deckId) });
    if (!siblings.data?.length) return null;
    const name = (code: string) => languageDisplayName(code, locale);

    return (
        <View style={styles.siblings} testID="deck-siblings">
            <AppText variant="small" style={styles.label}>
                {t('alsoAvailableIn')}
            </AppText>
            <View style={styles.list}>
                {siblings.data.map((deck) => (
                    <Pressable
                        key={deck.id}
                        style={({ pressed }) => [styles.sibling, pressed && styles.pressed]}
                        accessibilityRole="link"
                        accessibilityLabel={`${t('siblingPair', { source: name(deck.sourceLanguage), target: name(deck.targetLanguage) })}: ${deck.title}`}
                        onPress={() => router.push({ pathname: '/decks/[id]', params: { id: deck.id } })}
                        testID={`deck-sibling-${deck.id}`}>
                        <AppText style={styles.siblingText}>
                            {languageFor(deck.sourceLanguage).flag} {name(deck.sourceLanguage)} → {languageFor(deck.targetLanguage).flag}{' '}
                            {name(deck.targetLanguage)}
                        </AppText>
                    </Pressable>
                ))}
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    siblings: { gap: 6 },
    label: { fontFamily: fonts.semibold },
    list: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    sibling: {
        minHeight: minTouchTarget,
        justifyContent: 'center',
        paddingHorizontal: 12,
        borderWidth: 1,
        borderColor: colors.line,
        borderRadius: radius.pill,
        backgroundColor: colors.surface,
    },
    pressed: { backgroundColor: colors.primarySoft },
    siblingText: { fontFamily: fonts.medium, color: colors.ink },
});

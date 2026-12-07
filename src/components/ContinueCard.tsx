import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { ArrowRightIcon, PlayIcon } from 'react-native-heroicons/outline';

import { fetchMyDecks } from '@/api/decks';
import type { DeckFilters } from '@/api/types';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { DeckCover } from '@/components/DeckCover';
import { useI18n } from '@/i18n/I18nProvider';
import { colors, fonts, fontSize, radius } from '@/theme/tokens';
import { relativeTime } from '@/utils/format';
import { languageFor, languageLabel } from '@/utils/languages';
import { openPractice } from '@/utils/navigation';

// Same query as the My decks tab's default view, so the two share one cache entry.
const lastPracticedFilters: DeckFilters = { sort: 'last_practiced', category: '', q: '', from: '', to: '' };

/** Signed-in Home: the deck the learner practised last, one tap from practising it again. Hidden until there is one. */
export function ContinueCard() {
    const { t, locale } = useI18n();
    // Read once per mount (like the deck page), so render stays pure.
    const [now] = useState(() => Date.now());
    const decks = useQuery({ queryKey: ['myDecks', lastPracticedFilters], queryFn: () => fetchMyDecks(lastPracticedFilters) });
    const deck = decks.data?.find((item) => item.lastPracticeAt !== null);
    if (!deck?.lastPracticeAt) return null;

    const pair = `${languageLabel(deck.sourceLanguage, locale)} → ${languageLabel(deck.targetLanguage, locale)}`;

    return (
        <Pressable
            style={({ pressed }) => [styles.card, pressed && styles.pressed]}
            onPress={() => router.push({ pathname: '/decks/[id]', params: { id: deck.id } })}
            accessibilityRole="link"
            testID="home-continue">
            <View style={styles.row}>
                <DeckCover deck={deck} style={styles.cover} initialSize={28} showLanguages={false} />
                <View style={styles.text}>
                    <AppText variant="eyebrow">{t('continuePractising')}</AppText>
                    <AppText style={styles.title} numberOfLines={3} testID="home-continue-title">
                        {deck.title}
                    </AppText>
                    <View style={styles.meta}>
                        <View style={styles.flags} accessible accessibilityLabel={pair}>
                            <AppText style={styles.flag}>{languageFor(deck.sourceLanguage).flag}</AppText>
                            <ArrowRightIcon color={colors.muted} size={12} />
                            <AppText style={styles.flag}>{languageFor(deck.targetLanguage).flag}</AppText>
                        </View>
                        <AppText variant="muted" style={styles.metaText} numberOfLines={1}>
                            · {relativeTime(deck.lastPracticeAt, now, locale)}
                        </AppText>
                    </View>
                </View>
            </View>
            <Button
                title={t('practice')}
                fullWidth
                icon={<PlayIcon color={colors.surface} size={18} />}
                onPress={() => openPractice(deck)}
                accessibilityLabel={`${t('practice')}: ${deck.title}`}
                testID="home-continue-practice"
            />
        </Pressable>
    );
}

const styles = StyleSheet.create({
    // The deck on top (picture + text, the full card width), the Practice button underneath.
    card: {
        marginHorizontal: 20,
        gap: 14,
        padding: 14,
        borderWidth: 1,
        borderColor: colors.line,
        borderRadius: radius.lg,
        backgroundColor: colors.surface,
    },
    pressed: { borderColor: colors.primary },
    row: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
    cover: { width: 64, aspectRatio: 1, borderRadius: radius.md },
    text: { flex: 1, minWidth: 0, gap: 2 },
    title: { fontFamily: fonts.heading, fontSize: 16, lineHeight: 21, color: colors.ink },
    meta: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
    flags: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    flag: { fontSize: fontSize.xs },
    metaText: { flexShrink: 1, fontSize: fontSize.xs },
});

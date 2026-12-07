import { Image } from 'expo-image';
import { useState, type ReactNode } from 'react';
import { StyleSheet, Text, View, type ViewStyle } from 'react-native';

import { apiImageSource } from '@/api/images';
import type { DeckSummary } from '@/api/types';
import { LanguagePair } from '@/components/LanguagePair';
import { colors, fonts, maxFontScale } from '@/theme/tokens';
import { deckCoverHue, deckCoverPlaceholder, deckInitial, deckInitialColor } from '@/utils/decks';

type Props = {
    deck: Pick<DeckSummary, 'title' | 'coverUrl' | 'sourceLanguage' | 'targetLanguage'>;
    style?: ViewStyle;
    /** .deck-cover-initial is 72px on cards and 56px on the deck detail page. */
    initialSize?: number;
    /** The frosted language-pair pill; small thumbnails leave it out (it cannot fit). */
    showLanguages?: boolean;
    /** Deck cards: the compact language pill. */
    compact?: boolean;
    /** Overlays drawn on top of the cover, such as the deck card's badges (.deck-cover-bottom). */
    children?: ReactNode;
};

// .deck-cover / .deck-detail-cover: a 2:1 slot with the feature image, or the language-pair tint and the
// title's first letter; the language pair sits on it in a frosted pill.
export function DeckCover({ deck, style, initialSize = 72, showLanguages = true, compact = false, children }: Props) {
    const [failed, setFailed] = useState(false);
    const [failedUrl, setFailedUrl] = useState(deck.coverUrl);
    // A new cover URL deserves a new try (DeckCard.vue resets coverFailed on change).
    if (failedUrl !== deck.coverUrl) {
        setFailedUrl(deck.coverUrl);
        setFailed(false);
    }
    const hue = deckCoverHue(deck.sourceLanguage, deck.targetLanguage);
    const showImage = Boolean(deck.coverUrl) && !failed;

    return (
        <View style={[styles.cover, !showImage && { backgroundImage: deckCoverPlaceholder(hue) }, style]} testID="deck-cover">
            {showImage ? (
                <Image
                    source={apiImageSource(deck.coverUrl!)}
                    style={StyleSheet.absoluteFill}
                    contentFit="cover"
                    transition={150}
                    onError={() => setFailed(true)}
                />
            ) : (
                <Text
                    maxFontSizeMultiplier={maxFontScale}
                    style={[styles.initial, { color: deckInitialColor(hue), fontSize: initialSize, lineHeight: initialSize * 1.1 }]}
                    importantForAccessibility="no">
                    {deckInitial(deck.title)}
                </Text>
            )}
            {showLanguages ? (
                <LanguagePair
                    sourceLanguage={deck.sourceLanguage}
                    targetLanguage={deck.targetLanguage}
                    style={styles.pair}
                    compact={compact}
                />
            ) : null}
            {children}
        </View>
    );
}

const styles = StyleSheet.create({
    cover: { aspectRatio: 2, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', backgroundColor: colors.canvas },
    initial: { fontFamily: fonts.bold },
    // The frosted pill: surface at 90% with a soft shadow.
    pair: {
        position: 'absolute',
        top: 12,
        left: 12,
        maxWidth: '80%',
        backgroundColor: 'rgba(255, 255, 255, 0.9)',
        shadowColor: colors.ink,
        shadowOpacity: 0.12,
        shadowRadius: 4,
        shadowOffset: { width: 0, height: 2 },
        elevation: 2,
    },
});

// Ported from ../yuki-cards/assets/vue/components/DeckCard.vue and components/deck-card.css.

/** Decks without a cover get a soft tint from their language pair, so decks in the same pair look related. */
export function deckCoverHue(sourceLanguage: string, targetLanguage: string): number {
    return [...`${sourceLanguage}>${targetLanguage}`].reduce((hash, character) => (hash * 31 + character.charCodeAt(0)) % 360, 7);
}

/**
 * .deck-cover.is-placeholder: a light dot in the top-right corner over a 135° pastel gradient.
 * Color stops are written out in full (no double-position stops) for React Native's parser.
 */
export function deckCoverPlaceholder(hue: number): string {
    return [
        `radial-gradient(circle at 85% 15%, hsl(${hue}, 80%, 97%) 0%, hsl(${hue}, 80%, 97%) 18%, transparent 19%)`,
        `linear-gradient(135deg, hsl(${hue}, 70%, 94%), hsl(${(hue + 40) % 360}, 60%, 85%))`,
    ].join(', ');
}

/** .deck-cover-initial colour: hsl(hue 45% 35% / .3). */
export const deckInitialColor = (hue: number): string => `hsla(${hue}, 45%, 35%, 0.3)`;

export function deckInitial(title: string): string {
    return [...title.trim()][0]?.toUpperCase() ?? '';
}

/** 75 → "1m 15s", 9 → "9s" (DeckCard.vue formatElapsedTime). */
export function formatElapsedTime(seconds: number): string {
    const duration = Math.max(0, Math.round(seconds));
    const minutes = Math.floor(duration / 60);
    const remaining = duration % 60;
    return minutes ? `${minutes}m ${remaining}s` : `${remaining}s`;
}

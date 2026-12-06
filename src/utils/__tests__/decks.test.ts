import { deckCoverHue, deckCoverPlaceholder, deckInitial, formatElapsedTime } from '../decks';

describe('deck helpers', () => {
    it('tints a cover from the language pair exactly like DeckCard.vue', () => {
        // Reference values from the web formula, run in Node.
        expect(deckCoverHue('vi-VN', 'fr-FR')).toBe(314);
        expect(deckCoverHue('en-US', 'fr-FR')).toBe(306);
    });

    it('writes gradient stops out in full for React Native', () => {
        expect(deckCoverPlaceholder(340)).toBe(
            'radial-gradient(circle at 85% 15%, hsl(340, 80%, 97%) 0%, hsl(340, 80%, 97%) 18%, transparent 19%), ' +
                'linear-gradient(135deg, hsl(340, 70%, 94%), hsl(20, 60%, 85%))',
        );
    });

    it('takes the first letter of the title, emoji-safe', () => {
        expect(deckInitial('  les numéros')).toBe('L');
        expect(deckInitial('élan')).toBe('É');
        expect(deckInitial('')).toBe('');
    });

    it('formats average answer time like the web badge', () => {
        expect(formatElapsedTime(9)).toBe('9s');
        expect(formatElapsedTime(75)).toBe('1m 15s');
        expect(formatElapsedTime(-3)).toBe('0s');
    });
});

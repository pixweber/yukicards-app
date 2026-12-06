import mobile from '../messages/mobile';
import web, { translationSources } from '../messages/web';
import { displayLanguageName, hasMessage, matchLocale, translate } from '../translate';

describe('translate', () => {
    it('interpolates parameters and leaves unknown ones visible', () => {
        expect(translate('en', 'deckImported', { count: 12 })).toBe('Deck imported with 12 cards.');
        expect(translate('fr', 'deckImported', { count: 3 })).toBe('Deck importé avec 3 cartes.');
        expect(translate('en', 'deckImported')).toBe('Deck imported with {count} cards.');
    });

    it('falls back to the key for unknown messages', () => {
        expect(translate('fr', 'notARealKey')).toBe('notARealKey');
        expect(hasMessage('notARealKey')).toBe(false);
    });

    it('includes the server error codes the API returns, including the mobile ones', () => {
        for (const code of [
            'invalidCredentials',
            'invalidAccessToken',
            'invalidRefreshToken',
            'tooManyLoginAttempts',
            'accountDeletionNotConfirmed',
        ]) {
            expect(hasMessage(code)).toBe(true);
            expect(translate('fr', code)).not.toBe(translate('en', code));
        }
    });

    it('includes mobile-only strings in every locale', () => {
        expect(Object.keys(mobile.fr).sort()).toEqual(Object.keys(mobile.en).sort());
        expect(translate('fr', 'tabHome')).toBe('Accueil');
    });

    it('has a French string for every English web string (same check as the web app)', () => {
        const missing = Object.keys(translationSources.en).filter((key) => !(key in translationSources.fr));
        expect(missing).toEqual([]);
        expect(Object.keys(web.fr).length).toBeGreaterThan(100);
    });

    it('maps device language tags to interface locales', () => {
        expect(matchLocale('fr-CA')).toBe('fr');
        expect(matchLocale('en-US')).toBe('en');
        expect(matchLocale('vi-VN')).toBeNull();
        expect(matchLocale(undefined)).toBeNull();
    });

    it('names languages in the interface language, capitalised, with a fallback', () => {
        expect(displayLanguageName('fr-FR', 'en')).toBe('French');
        expect(displayLanguageName('de-DE', 'fr')).toBe('Allemand');
        expect(displayLanguageName('not a tag!', 'en', 'Fallback')).toBe('Fallback');
    });
});

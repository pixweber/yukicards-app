import { relativeTime } from '../format';

const now = Date.parse('2026-12-01T12:00:00Z');
const ago = (seconds: number) => new Date(now - seconds * 1000).toISOString();

describe('relativeTime without Intl.RelativeTimeFormat (Hermes on Android)', () => {
    const intl = Intl as { RelativeTimeFormat?: typeof Intl.RelativeTimeFormat };
    const original = Intl.RelativeTimeFormat;
    beforeEach(() => {
        delete intl.RelativeTimeFormat;
    });
    afterEach(() => {
        intl.RelativeTimeFormat = original;
    });

    it('formats in English', () => {
        expect(relativeTime(ago(0), now, 'en')).toBe('now');
        expect(relativeTime(ago(1), now, 'en')).toBe('1 second ago');
        expect(relativeTime(ago(180), now, 'en')).toBe('3 minutes ago');
        expect(relativeTime(ago(3_600), now, 'en')).toBe('1 hour ago');
        expect(relativeTime(ago(86_400), now, 'en')).toBe('yesterday');
        expect(relativeTime(ago(5 * 86_400), now, 'en')).toBe('5 days ago');
    });

    it('formats in French', () => {
        expect(relativeTime(ago(0), now, 'fr')).toBe('maintenant');
        expect(relativeTime(ago(180), now, 'fr')).toBe('il y a 3 minutes');
        expect(relativeTime(ago(3_600), now, 'fr')).toBe('il y a 1 heure');
        expect(relativeTime(ago(86_400), now, 'fr')).toBe('hier');
        expect(relativeTime(ago(2 * 86_400), now, 'fr')).toBe('il y a 2 jours');
    });

    it('matches Intl.RelativeTimeFormat where it exists', () => {
        intl.RelativeTimeFormat = original;
        for (const locale of ['en', 'fr']) {
            for (const seconds of [0, 1, 180, 3_600, 86_400, 5 * 86_400]) {
                const native = relativeTime(ago(seconds), now, locale);
                delete intl.RelativeTimeFormat;
                expect(relativeTime(ago(seconds), now, locale)).toBe(native);
                intl.RelativeTimeFormat = original;
            }
        }
    });
});

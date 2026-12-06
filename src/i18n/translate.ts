// Pure translation core, ported from ../yuki-cards/assets/i18n.js (same keys, {param} syntax and English fallback).
import mobile from './messages/mobile';
import web from './messages/web';

export const locales = [
    { code: 'en', name: 'English', flag: '🇬🇧' },
    { code: 'fr', name: 'Français', flag: '🇫🇷' },
] as const;

export type Locale = (typeof locales)[number]['code'];
type Messages = Record<string, string>;

const english: Messages = { ...(web.en as Messages), ...mobile.en };
const catalogue: Record<Locale, Messages> = {
    en: english,
    fr: { ...english, ...(web.fr as Messages), ...mobile.fr },
};

export const isLocale = (code: unknown): code is Locale => locales.some((item) => item.code === code);

/** Maps a device language tag (e.g. "fr-CA") to the closest interface locale. */
export function matchLocale(tag: string | null | undefined): Locale | null {
    const base = String(tag ?? '')
        .toLowerCase()
        .split('-')[0];
    return isLocale(base) ? base : null;
}

export const hasMessage = (key: unknown): key is string => typeof key === 'string' && key in english;

export function translate(locale: Locale, key: string, params: Record<string, string | number> = {}): string {
    const template = catalogue[locale]?.[key] ?? english[key] ?? key;
    return template.replace(/\{(\w+)\}/g, (_, name: string) => String(params[name] ?? `{${name}}`));
}

/** "fr-FR" → "Français" in the interface language; falls back to the code when Intl cannot name it. */
export function displayLanguageName(languageCode: string, locale: Locale, fallback = languageCode): string {
    try {
        const base = new Intl.Locale(languageCode).language;
        const name = new Intl.DisplayNames([locale], { type: 'language' }).of(base);
        if (!name || name === base) return fallback;
        // Some languages (French among them) write language names in lowercase; labels start with a capital.
        return name.charAt(0).toLocaleUpperCase(locale) + name.slice(1);
    } catch {
        return fallback;
    }
}

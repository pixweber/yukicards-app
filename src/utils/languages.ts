// Ported from ../yuki-cards/assets/languages.js — keep the list in sync with the web app.
import { displayLanguageName, type Locale } from '@/i18n/translate';

export const languages = [
    { code: 'ar-SA', name: 'Arabic', flag: '🇸🇦' },
    { code: 'zh-CN', name: 'Chinese (Simplified)', flag: '🇨🇳' },
    { code: 'nl-NL', name: 'Dutch', flag: '🇳🇱' },
    { code: 'en-GB', name: 'English (UK)', flag: '🇬🇧' },
    { code: 'en-US', name: 'English (US)', flag: '🇺🇸' },
    { code: 'fr-FR', name: 'French', flag: '🇫🇷' },
    { code: 'de-DE', name: 'German', flag: '🇩🇪' },
    { code: 'hi-IN', name: 'Hindi', flag: '🇮🇳' },
    { code: 'id-ID', name: 'Indonesian', flag: '🇮🇩' },
    { code: 'it-IT', name: 'Italian', flag: '🇮🇹' },
    { code: 'ja-JP', name: 'Japanese', flag: '🇯🇵' },
    { code: 'ko-KR', name: 'Korean', flag: '🇰🇷' },
    { code: 'pl-PL', name: 'Polish', flag: '🇵🇱' },
    { code: 'pt-BR', name: 'Portuguese (Brazil)', flag: '🇧🇷' },
    { code: 'ru-RU', name: 'Russian', flag: '🇷🇺' },
    { code: 'es-ES', name: 'Spanish', flag: '🇪🇸' },
    { code: 'tr-TR', name: 'Turkish', flag: '🇹🇷' },
    { code: 'vi-VN', name: 'Vietnamese', flag: '🇻🇳' },
] as const;

export type Language = { code: string; name: string; flag: string };

export function languageFor(code: string): Language {
    return languages.find((language) => language.code === code) ?? { code, name: code, flag: '🌐' };
}

export function languageDisplayName(code: string, locale: Locale): string {
    return displayLanguageName(code, locale, languageFor(code).name);
}

export function languageLabel(code: string, locale: Locale): string {
    return `${languageFor(code).flag} ${languageDisplayName(code, locale)}`;
}

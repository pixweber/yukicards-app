// Ported from ../yuki-cards/assets/deckFilterOptions.js: option lists shared by every deck filter bar.
import type { Category, DeckLevel, DeckSort } from '@/api/types';
import type { Locale } from '@/i18n/translate';

import { categoryName } from './categories';
import { languageDisplayName, languages } from './languages';

/** `flag` is shown before the label; `selectedLabel` replaces the label on the closed control. */
export type Option = { value: string; label: string; flag?: string; selectedLabel?: string };
type Translate = (key: string, params?: Record<string, string | number>) => string;

const sortMessageKeys: Record<DeckSort, string> = {
    last_practiced: 'sortLastPracticed',
    popular: 'sortPopular',
    trending: 'sortTrending',
    updated: 'sortRecentlyUpdated',
};

export function languageOptions(t: Translate, locale: Locale): Option[] {
    return [
        { value: '', label: t('allLanguages'), flag: '🌐' },
        ...languages
            .filter((language) => language.code !== 'en-GB')
            .map((language) => ({ value: language.code, label: languageDisplayName(language.code, locale), flag: language.flag })),
    ];
}

/** Every language with its flag (deck settings, learning pairs). */
export function languageChoices(locale: Locale, list: readonly { code: string; flag: string }[] = languages): Option[] {
    return list.map((language) => ({ value: language.code, label: languageDisplayName(language.code, locale), flag: language.flag }));
}

/** Category names; public browsers add the number of public decks in brackets (PublicDeckBrowser.vue), the dashboard does not. */
export function categoryOptions(t: Translate, locale: Locale, categories: Category[], withPublicCounts = true): Option[] {
    return [
        { value: '', label: t('allCategories') },
        ...categories.map((category) => ({
            value: category.value,
            label:
                !withPublicCounts || category.publicDeckCount === undefined
                    ? categoryName(category, locale)
                    : `${categoryName(category, locale)} (${category.publicDeckCount})`,
        })),
    ];
}

export function sortOptions(t: Translate, values: DeckSort[]): Option[] {
    return values.map((value) => ({ value, label: t(sortMessageKeys[value]) }));
}

export const deckLevels: DeckLevel[] = ['beginner', 'intermediate', 'advanced'];
const levelMessageKeys: Record<DeckLevel, string> = {
    beginner: 'levelBeginner',
    intermediate: 'levelIntermediate',
    advanced: 'levelAdvanced',
};

export function levelLabel(t: Translate, level: string | null | undefined): string {
    return level && level in levelMessageKeys ? t(levelMessageKeys[level as DeckLevel]) : '';
}

// CEFR levels and the band each belongs to (A1–A2 beginner, B1–B2 intermediate, C1–C2 advanced).
export const cefrLevels = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const;
export const bandForCefr = (cefr: string | null | undefined): DeckLevel | null =>
    (({ A: 'beginner', B: 'intermediate', C: 'advanced' }) as const)[cefr?.[0] as 'A' | 'B' | 'C'] ?? null;

/** "Beginner · A2" when the deck has a CEFR level, otherwise just the band. */
export function deckLevelLabel(t: Translate, deck: { level?: string | null; cefrLevel?: string | null } | null | undefined): string {
    const band = levelLabel(t, deck?.level);
    return band && deck?.cefrLevel ? `${band} · ${deck.cefrLevel}` : band;
}

/** One choice for both: each band, then its CEFR levels ("A1 · Beginner"). '' stands for "No level". */
export function deckLevelChoices(t: Translate): Option[] {
    return [
        { value: '', label: t('noLevel') },
        ...deckLevels.flatMap((level) => [
            { value: level, label: t('levelBandOnly', { level: levelLabel(t, level) }), selectedLabel: levelLabel(t, level) },
            ...cefrLevels
                .filter((cefr) => bandForCefr(cefr) === level)
                .map((cefr) => ({ value: cefr, label: `${cefr} · ${levelLabel(t, level)}` })),
        ]),
    ];
}

/** The deck's current value for deckLevelChoices(), and the { level, cefrLevel } a chosen value stands for. */
export const deckLevelChoice = (deck: { level?: string | null; cefrLevel?: string | null }): string => deck.cefrLevel || deck.level || '';
export function deckLevelFields(value: string): { level: DeckLevel | null; cefrLevel: string | null } {
    const band = bandForCefr(value);
    return band ? { level: band, cefrLevel: value } : { level: (value as DeckLevel) || null, cefrLevel: null };
}

export function levelOptions(t: Translate): Option[] {
    return [{ value: '', label: t('allLevels') }, ...deckLevels.map((value) => ({ value, label: levelLabel(t, value) }))];
}

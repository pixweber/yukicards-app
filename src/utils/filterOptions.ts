// Ported from ../yuki-cards/assets/deckFilterOptions.js: option lists shared by every deck filter bar.
import type { Category, DeckSort } from '@/api/types';
import type { Locale } from '@/i18n/translate';

import { categoryName } from './categories';
import { languageLabel, languages } from './languages';

export type Option = { value: string; label: string };
type Translate = (key: string, params?: Record<string, string | number>) => string;

const sortMessageKeys: Record<DeckSort, string> = { last_practiced: 'sortLastPracticed', popular: 'sortPopular', trending: 'sortTrending' };

export function languageOptions(t: Translate, locale: Locale): Option[] {
    return [
        { value: '', label: t('allLanguages') },
        ...languages
            .filter((language) => language.code !== 'en-GB')
            .map((language) => ({ value: language.code, label: languageLabel(language.code, locale) })),
    ];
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

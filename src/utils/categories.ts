// Ported from ../yuki-cards/assets/categories.js and CategoryCards.vue.
import type { Category } from '@/api/types';
import type { Locale } from '@/i18n/translate';

/** Pastel hue for a category without an image, from its slug (same formula as the web and CoverPromptBuilder). */
export function categoryTint(value: string): number {
    return [...`category:${value}`].reduce((hash, character) => (hash * 31 + (character.codePointAt(0) ?? 0)) % 360, 7);
}

/** The deck-card placeholder gradient (landing.css): hsl(h 70% 94%) → hsl(h+40 60% 85%) at 135°. */
export function categoryPlaceholderGradient(value: string): string {
    const hue = categoryTint(value);
    return `linear-gradient(135deg, hsl(${hue}, 70%, 94%), hsl(${(hue + 40) % 360}, 60%, 85%))`;
}

export function categoryName(category: Category, locale: Locale): string {
    return category.names[locale] || category.names.en || category.value;
}

export function categoryDeckCount(t: (key: string, params?: Record<string, string | number>) => string, count: number): string {
    return count === 1 ? t('categoryDeckCountOne') : t('categoryDeckCount', { count });
}

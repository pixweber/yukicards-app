import { categoryDeckCount, categoryName, categoryPlaceholderGradient, categoryTint } from '../categories';

describe('category helpers', () => {
    it('computes the same pastel hue as the web app (CategoryCards.vue)', () => {
        // Reference values from the web formula, run in Node.
        expect(categoryTint('travel')).toBe(231);
        expect(categoryTint('food_drink')).toBe(332);
        expect(categoryTint('daily_life')).toBe(199);
        expect(categoryTint('kids')).toBe(154);
    });

    it('builds the placeholder gradient from that hue, wrapping the second stop', () => {
        expect(categoryPlaceholderGradient('food_drink')).toBe('linear-gradient(135deg, hsl(332, 70%, 94%), hsl(12, 60%, 85%))');
    });

    it('names the category in the interface language with fallbacks', () => {
        const category = { value: 'food_drink', names: { en: 'Food & drink', fr: 'Cuisine et boissons' }, imageUrl: null };
        expect(categoryName(category, 'fr')).toBe('Cuisine et boissons');
        expect(categoryName({ ...category, names: { en: 'Food & drink' } }, 'fr')).toBe('Food & drink');
        expect(categoryName({ ...category, names: {} }, 'en')).toBe('food_drink');
    });

    it('uses the singular form for one deck', () => {
        const t = (key: string, params?: Record<string, string | number>) => `${key}${params ? `:${params.count}` : ''}`;
        expect(categoryDeckCount(t, 1)).toBe('categoryDeckCountOne');
        expect(categoryDeckCount(t, 0)).toBe('categoryDeckCount:0');
    });
});

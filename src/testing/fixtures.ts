import type { Category, DeckSummary } from '@/api/types';

export const categoriesFixture: Category[] = [
    { value: 'travel', names: { en: 'Travel', fr: 'Voyage' }, imageUrl: null, publicDeckCount: 2 },
    { value: 'food_drink', names: { en: 'Food & drink', fr: 'Cuisine et boissons' }, imageUrl: null, publicDeckCount: 0 },
];

export function deckFixture(overrides: Partial<DeckSummary> = {}): DeckSummary {
    return {
        id: 4,
        title: 'Les numéros de 0 à 100',
        description: 'Écrivez les nombres en français.',
        sourceLanguage: 'vi-VN',
        targetLanguage: 'fr-FR',
        category: 'travel',
        isPublic: true,
        imageOnlyPractice: false,
        coverUrl: null,
        isOwner: false,
        ownerName: 'Demo Learner',
        cardCount: 101,
        attemptCount: 3,
        practitionerCount: 2,
        practitionerInitials: ['GN', 'TL'],
        accuracy: 67,
        lastPracticeAt: null,
        averageElapsedSeconds: 75,
        updatedAt: '2026-11-29T22:32:46+01:00',
        ...overrides,
    };
}

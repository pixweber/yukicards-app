import { fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import { router } from 'expo-router';
import { Share } from 'react-native';

import ExploreScreen from '@/app/(tabs)/explore';
import { apiUrl } from '@/api/client';
import type { DeckSummary } from '@/api/types';
import { jsonResponse, renderWithProviders } from '@/testing/renderWithProviders';

jest.mock('expo-router', () => ({
    router: { push: jest.fn() },
    useLocalSearchParams: jest.fn(() => ({})),
}));

const deck = (overrides: Partial<DeckSummary>): DeckSummary => ({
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
});

const categories = [{ value: 'travel', names: { en: 'Travel', fr: 'Voyage' }, imageUrl: null, publicDeckCount: 1 }];

describe('Decks tab', () => {
    let fetchMock: jest.Mock;
    let decks: DeckSummary[];
    const deckRequests = () => fetchMock.mock.calls.map(([url]) => String(url)).filter((url) => url.includes('/api/public/decks'));

    beforeEach(() => {
        decks = [deck({}), deck({ id: 6, title: 'French clothes', cardCount: 0, category: null, attemptCount: 0, accuracy: null })];
        // The catalogue is paginated (?page=&perPage=, PublicDeckApiController): 20 decks a page.
        fetchMock = jest.fn(async (url: string) => {
            if (String(url).includes('/api/categories')) return jsonResponse(200, { categories });
            const page = Number(/[?&]page=(\d+)/.exec(String(url))?.[1] ?? 1);
            const perPage = Number(/[?&]perPage=(\d+)/.exec(String(url))?.[1] ?? 20);
            const slice = decks.slice((page - 1) * perPage, page * perPage);
            return jsonResponse(200, {
                decks: slice,
                pagination: { page, perPage, total: decks.length, totalPages: Math.max(1, Math.ceil(decks.length / perPage)) },
            });
        });
        globalThis.fetch = fetchMock;
        (router.push as jest.Mock).mockClear();
    });

    it('lists public decks like the web deck card', async () => {
        await renderWithProviders(<ExploreScreen />);

        const card = await screen.findByTestId('deck-card-4');
        expect(within(card).getByText('Les numéros de 0 à 100')).toBeTruthy();
        expect(within(card).getByText('101 cards')).toBeTruthy();
        expect(within(card).getByText('By Demo Learner')).toBeTruthy();
        expect(within(card).getByText('67%')).toBeTruthy();
        expect(within(card).getByText('1m 15s')).toBeTruthy();
        expect(within(card).getByText('2 practiced')).toBeTruthy();
        expect(await within(card).findByText('Travel')).toBeTruthy();
        expect(deckRequests()[0]).toMatch(/\/api\/public\/decks\?sort=popular&page=1&perPage=20$/);
        expect(screen.getByTestId('explore-results-count')).toHaveTextContent('2 results');
    });

    it('opens practice from a deck, and disables practice for an empty deck', async () => {
        await renderWithProviders(<ExploreScreen />);

        await fireEvent.press(await screen.findByTestId('deck-practice-4'));
        expect(router.push).toHaveBeenCalledWith({ pathname: '/decks/[id]/practice', params: { id: 4 } });

        (router.push as jest.Mock).mockClear();
        await fireEvent.press(screen.getByTestId('deck-practice-6'));
        expect(router.push).not.toHaveBeenCalled();
    });

    it('shares a public deck from its cover, like the web deck card', async () => {
        decks = [deck({}), deck({ id: 6, title: 'Private notes', isPublic: false })];
        const share = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction', activityType: undefined });
        await renderWithProviders(<ExploreScreen />);

        await fireEvent.press(await screen.findByTestId('share-deck-4'));
        expect(screen.getByTestId('share-deck-4')).toHaveProp('accessibilityLabel', 'Share “Les numéros de 0 à 100”');
        const shared = share.mock.calls[0][0] as { message: string; url?: string };
        expect(shared.message).toContain('Practice “Les numéros de 0 à 100” on Yuki Cards — no account needed.');
        expect(`${shared.message} ${shared.url ?? ''}`).toContain(`${apiUrl}/decks/4/practice`);
        // Sharing does not open the deck.
        expect(router.push).not.toHaveBeenCalled();
        expect(screen.queryByTestId('share-deck-6')).toBeNull();
        share.mockRestore();
    });

    it('searches on submit and shows the results label', async () => {
        await renderWithProviders(<ExploreScreen />);
        await screen.findByTestId('deck-card-4');

        await fireEvent.changeText(screen.getByTestId('deck-search'), '  numéros ');
        await fireEvent(screen.getByTestId('deck-search'), 'submitEditing');

        expect(await screen.findByText('Results for “numéros”')).toBeTruthy();
        await waitFor(() => expect(deckRequests().at(-1)).toContain('q=num%C3%A9ros'));
    });

    it('filters by sort order and counts the active filters', async () => {
        await renderWithProviders(<ExploreScreen />);
        await screen.findByTestId('deck-card-4');

        await fireEvent.press(screen.getByTestId('deck-filters-toggle'));
        await fireEvent.press(screen.getByTestId('filter-sort'));
        await fireEvent.press(screen.getByTestId('filter-sort-option-trending'));

        await waitFor(() => expect(deckRequests().at(-1)).toContain('sort=trending'));
        expect(screen.getByLabelText(/Hide filters \(1 active\)/)).toBeTruthy();
    });

    it('shows the empty state for a search without results', async () => {
        decks = [];
        await renderWithProviders(<ExploreScreen />);

        await fireEvent.changeText(screen.getByTestId('deck-search'), 'zzz');
        await fireEvent(screen.getByTestId('deck-search'), 'submitEditing');

        expect(await screen.findByText('No decks match “zzz”.')).toBeTruthy();
    });

    it('loads the next page when the list reaches its end', async () => {
        decks = Array.from({ length: 23 }, (_, index) => deck({ id: 100 + index, title: `Deck ${index + 1}` }));
        await renderWithProviders(<ExploreScreen />);
        await screen.findByTestId('deck-card-100');
        expect(screen.getByTestId('explore-results-count')).toHaveTextContent('23 results');
        expect(deckRequests()).toHaveLength(1);

        await fireEvent(screen.getByTestId('explore-list'), 'endReached');

        await waitFor(() => expect(deckRequests().at(-1)).toContain('page=2'));
        // The last page: no third request.
        await fireEvent(screen.getByTestId('explore-list'), 'endReached');
        expect(deckRequests().filter((url) => url.includes('page=3'))).toEqual([]);
    });
});

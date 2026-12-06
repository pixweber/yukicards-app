import { fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import { router } from 'expo-router';

import CategoryScreen from '@/app/categories/[slug]';
import HomeScreen from '@/app/(tabs)/index';
import type { DeckSummary } from '@/api/types';
import { signIn, signOut } from '@/auth/session';
import { HOME_DECK_LIMIT } from '@/components/HomeDecks';
import { isOnboardingSeen, loadOnboardingSeen, markOnboardingSeen } from '@/features/onboarding/onboarding';
import { categoriesFixture, deckFixture } from '@/testing/fixtures';
import { jsonResponse, renderWithProviders, tokenResponse } from '@/testing/renderWithProviders';

jest.mock('expo-router', () => {
    const { View } = jest.requireActual('react-native');
    return {
        router: { push: jest.fn(), navigate: jest.fn() },
        // Home is the focused screen in these tests.
        useFocusEffect: (effect: () => void) => jest.requireActual('react').useEffect(effect, [effect]),
        useCanGoBack: jest.fn(() => true),
        useLocalSearchParams: jest.fn(() => ({ slug: 'travel' })),
        Stack: { Screen: () => <View /> },
    };
});

const { useLocalSearchParams } = jest.requireMock('expo-router');

let decks: DeckSummary[];
let fetchMock: jest.Mock;
const deckRequests = () => fetchMock.mock.calls.map(([url]) => String(url)).filter((url) => url.includes('/api/public/decks'));

beforeEach(() => {
    decks = [deckFixture(), deckFixture({ id: 5, title: 'Les jours' })];
    fetchMock = jest.fn(async (url: string) =>
        String(url).includes('/api/categories') ? jsonResponse(200, { categories: categoriesFixture }) : jsonResponse(200, { decks }),
    );
    globalThis.fetch = fetchMock;
    jest.clearAllMocks();
});

describe('Category page', () => {
    it('shows the category with its public decks, sorted popular first', async () => {
        await renderWithProviders(<CategoryScreen />);

        expect(await screen.findByTestId('category-title')).toHaveTextContent('Travel');
        expect(await screen.findByText(/Public Travel decks shared by the community.*· 2 decks/)).toBeTruthy();
        expect(screen.getByTestId('deck-card-4')).toBeTruthy();
        expect(deckRequests()[0]).toMatch(/sort=popular&category=travel|category=travel.*sort=popular|sort=popular.*category=travel/);
    });

    it('changes the sort order', async () => {
        await renderWithProviders(<CategoryScreen />);
        await screen.findByTestId('deck-card-4');

        await fireEvent.press(screen.getByTestId('category-sort'));
        await fireEvent.press(screen.getByTestId('category-sort-option-trending'));

        await waitFor(() => expect(deckRequests().at(-1)).toContain('sort=trending'));
    });

    it('explains an empty or unknown category', async () => {
        decks = [];
        useLocalSearchParams.mockReturnValue({ slug: 'food_drink' });
        await renderWithProviders(<CategoryScreen />);
        expect(await screen.findByText('Nobody has shared a public deck in this category yet. Check back soon.')).toBeTruthy();

        useLocalSearchParams.mockReturnValue({ slug: 'not-a-category' });
        await renderWithProviders(<CategoryScreen />);
        expect(await screen.findAllByText('No public decks here yet.')).toBeTruthy();
        useLocalSearchParams.mockReturnValue({ slug: 'travel' });
    });
});

describe('Home', () => {
    beforeEach(() => markOnboardingSeen());

    it('is short for a guest: compact hero, category carousel, popular decks', async () => {
        await renderWithProviders(<HomeScreen />);

        expect(screen.getByTestId('home-hero')).toBeTruthy();
        expect(screen.getByText('Flashcards you type and say out loud.')).toBeTruthy();
        expect(await screen.findByTestId('category-card-travel')).toBeTruthy();
        expect(await screen.findByTestId('deck-card-4')).toBeTruthy();
        // The landing page's long sections live in the onboarding slides now.
        expect(screen.queryByTestId('how-it-works')).toBeNull();
        expect(screen.queryByTestId('story-section')).toBeNull();
        expect(router.push).not.toHaveBeenCalledWith('/onboarding');
    });

    it(`shows at most ${HOME_DECK_LIMIT} popular decks, then links to the Decks tab`, async () => {
        decks = Array.from({ length: HOME_DECK_LIMIT + 3 }, (_, index) => deckFixture({ id: index + 1, title: `Deck ${index + 1}` }));
        await renderWithProviders(<HomeScreen />);

        await screen.findByTestId('deck-card-1');
        expect(within(screen.getByTestId('home-decks')).getAllByTestId(/^deck-card-/)).toHaveLength(HOME_DECK_LIMIT);
        await fireEvent.press(screen.getByTestId('home-all-decks'));
        expect(router.navigate).toHaveBeenCalledWith('/explore');
    });

    it('opens a category page from its card, and sign-in from the hero', async () => {
        await renderWithProviders(<HomeScreen />);

        await fireEvent.press(await screen.findByTestId('category-card-travel'));
        expect(router.push).toHaveBeenCalledWith({ pathname: '/categories/[slug]', params: { slug: 'travel' } });

        // The guest hero has a single Sign in button; account creation is a tab of the sign-in screen.
        expect(screen.queryByTestId('home-register')).toBeNull();
        await fireEvent.press(screen.getByTestId('home-sign-in'));
        expect(router.push).toHaveBeenCalledWith('/auth');
    });

    it('greets a signed-in learner and offers the deck they practised last', async () => {
        const practised = deckFixture({ id: 9, title: 'Les couleurs', lastPracticeAt: new Date().toISOString() });
        fetchMock.mockImplementation(async (url: string) => {
            if (url.includes('/api/mobile/')) return jsonResponse(200, tokenResponse());
            if (url.includes('/api/categories')) return jsonResponse(200, { categories: categoriesFixture });
            if (url.includes('/api/decks?')) return jsonResponse(200, { decks: [deckFixture(), practised] });
            return jsonResponse(200, { decks });
        });
        await signIn('learner@example.test', 'secret-password');
        await renderWithProviders(<HomeScreen />);

        expect(screen.getByTestId('home-greeting')).toHaveTextContent('Hi Hana');
        expect(screen.queryByTestId('home-hero')).toBeNull();
        expect(within(await screen.findByTestId('home-continue')).getByText('Les couleurs')).toBeTruthy();
        // The whole title shows (up to 3 lines), and the cover thumbnail has no language pill.
        expect(screen.getByTestId('home-continue-title')).toHaveProp('numberOfLines', 3);
        const card = within(screen.getByTestId('home-continue'));
        expect(card.queryByText(/Vietnamese/)).toBeNull();
        expect(card.getByLabelText(/Vietnamese.*→.*French/)).toBeTruthy();
        await fireEvent.press(screen.getByTestId('home-continue-practice'));
        expect(router.push).toHaveBeenCalledWith({ pathname: '/decks/[id]/practice', params: { id: 9, mode: 'all' } });
        await signOut();
    });
});

describe('Onboarding on first launch', () => {
    it('opens once for a guest', async () => {
        // Simulate a fresh install: reload the flag from empty storage.
        const AsyncStorage = jest.requireMock('@react-native-async-storage/async-storage');
        await AsyncStorage.clear();
        await loadOnboardingSeen();
        expect(isOnboardingSeen()).toBe(false);

        await renderWithProviders(<HomeScreen />);
        expect(router.push).toHaveBeenCalledWith('/onboarding');
        expect(isOnboardingSeen()).toBe(true);
        expect(await AsyncStorage.getItem('yukicards.onboardingSeen')).toBe('1');

        jest.mocked(router.push).mockClear();
        await renderWithProviders(<HomeScreen />);
        expect(router.push).not.toHaveBeenCalledWith('/onboarding');
    });
});

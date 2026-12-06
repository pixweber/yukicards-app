import { fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import { router } from 'expo-router';

import MyDecksScreen from '@/app/(tabs)/decks';
import DeckDetailScreen from '@/app/decks/[id]/index';
import type { DeckSummary, PracticeReport } from '@/api/types';
import { signIn, signOut } from '@/auth/session';
import { categoriesFixture, deckFixture } from '@/testing/fixtures';
import { jsonResponse, renderWithProviders, tokenResponse } from '@/testing/renderWithProviders';

jest.mock('expo-router', () => {
    const { View } = jest.requireActual('react-native');
    return {
        router: { push: jest.fn(), replace: jest.fn(), canGoBack: jest.fn(() => true) },
        useCanGoBack: jest.fn(() => true),
        useLocalSearchParams: jest.fn(() => ({ id: '4' })),
        Stack: { Screen: () => <View /> },
    };
});

let decks: DeckSummary[];
let report: PracticeReport;
let fetchMock: jest.Mock;
const requested = (part: string) => fetchMock.mock.calls.map(([url]) => String(url)).filter((url) => url.includes(part));

const reportFixture = (overrides: Partial<PracticeReport> = {}): PracticeReport => ({
    summary: {
        total: 3,
        correct: 2,
        incorrect: 1,
        typingPassed: 2,
        speakingPassed: 3,
        averageElapsedSeconds: 75,
        totalElapsedSeconds: 3725,
        accuracy: 67,
    },
    recentAttempts: [
        {
            id: 979,
            deckTitle: 'Les numéros',
            prompt: 'goodbye',
            expectedAnswer: 'au revoir',
            typedAnswer: 'au revoir',
            spokenAnswer: 'au revoir',
            audio: null,
            sourceLanguage: 'en-US',
            targetLanguage: 'fr-FR',
            typingPassed: true,
            speakingPassed: true,
            passed: true,
            elapsedSeconds: 4,
            createdAt: new Date(Date.now() - 3 * 60_000).toISOString(),
        },
        {
            id: 980,
            deckTitle: 'Les numéros',
            prompt: 'thank you',
            expectedAnswer: 'merci',
            typedAnswer: 'mersi',
            spokenAnswer: 'merci',
            audio: null,
            sourceLanguage: 'en-US',
            targetLanguage: 'fr-FR',
            typingPassed: false,
            speakingPassed: true,
            passed: false,
            elapsedSeconds: 9,
            createdAt: new Date().toISOString(),
        },
    ],
    recentAttemptsPagination: { page: 1, perPage: 50, total: 2, totalPages: 1 },
    ...overrides,
});

beforeEach(async () => {
    decks = [
        deckFixture({ isOwner: true, practiceModeCounts: { all: 101, review: 4, slow: 2 } }),
        deckFixture({ id: 5, title: 'Les jours' }),
    ];
    report = reportFixture();
    fetchMock = jest.fn(async (url: string) => {
        if (url.includes('/api/mobile/')) return jsonResponse(200, tokenResponse());
        if (url.includes('/api/categories')) return jsonResponse(200, { categories: categoriesFixture });
        if (url.includes('/report')) return jsonResponse(200, report);
        return jsonResponse(200, { decks });
    });
    globalThis.fetch = fetchMock;
    jest.clearAllMocks();
    await signOut();
});

const signInLearner = () => signIn('learner@example.test', 'secret-password');

describe('My decks tab', () => {
    it('invites guests to sign in', async () => {
        await renderWithProviders(<MyDecksScreen />);

        expect(screen.getByText('Your decks live here')).toBeTruthy();
        await fireEvent.press(screen.getByTestId('decks-sign-in'));
        expect(router.push).toHaveBeenCalledWith('/auth');
    });

    it('lists the learner decks, sorted by last practice, with the dashboard heading', async () => {
        await signInLearner();
        await renderWithProviders(<MyDecksScreen />);

        expect(await screen.findByTestId('deck-card-4')).toBeTruthy();
        expect(screen.getByText('YOUR PRACTICE SPACE')).toBeTruthy();
        expect(screen.getByText('2 available')).toBeTruthy();
        expect(requested('/api/decks?')[0]).toMatch(/\/api\/decks\?sort=last_practiced$/);
        expect(requested('/api/decks?')[0]).not.toContain('public');
    });

    it('opens the deck page from a card, and practice through the mode sheet', async () => {
        await signInLearner();
        await renderWithProviders(<MyDecksScreen />);

        await fireEvent.press(within(await screen.findByTestId('deck-card-4')).getByLabelText('Les numéros de 0 à 100'));
        expect(router.push).toHaveBeenCalledWith({ pathname: '/decks/[id]', params: { id: 4 } });

        await fireEvent.press(screen.getByTestId('deck-practice-4'));
        const sheet = await screen.findByTestId('practice-mode-sheet');
        expect(within(sheet).getByText('4')).toBeTruthy();
        await fireEvent.press(within(sheet).getByTestId('practice-mode-review'));
        expect(router.push).toHaveBeenCalledWith({ pathname: '/decks/[id]/practice', params: { id: 4, mode: 'review' } });
    });

    it('offers to create a first deck when the learner has none', async () => {
        decks = [];
        await signInLearner();
        await renderWithProviders(<MyDecksScreen />);

        expect(await screen.findByText('Your first deck starts with one word.')).toBeTruthy();
        await fireEvent.press(screen.getByTestId('decks-create'));
        expect(router.push).toHaveBeenCalledWith('/manage/new');
    });
});

describe('Deck detail', () => {
    it('shows the deck and the learner report', async () => {
        await signInLearner();
        await renderWithProviders(<DeckDetailScreen />);

        expect(await screen.findByTestId('deck-detail-title')).toHaveTextContent('Les numéros de 0 à 100');
        expect(screen.getByText('Your deck')).toBeTruthy();
        expect(await screen.findByLabelText('3 cards checked')).toBeTruthy();
        expect(screen.getByLabelText('1m 15s Average time')).toBeTruthy();
        expect(screen.getByLabelText('1h 2m Total time')).toBeTruthy();
        expect(screen.getByLabelText('67% accuracy')).toBeTruthy();

        const passed = screen.getByTestId('attempt-979');
        expect(within(passed).getByText('Correct')).toBeTruthy();
        expect(within(passed).getByText('3 minutes ago')).toBeTruthy();
        expect(within(screen.getByTestId('attempt-980')).getByText('Review')).toBeTruthy();
        expect(within(screen.getByTestId('attempt-980')).getByText('mersi')).toBeTruthy();
        expect(requested('/report')[0]).toMatch(/\/api\/practice\/decks\/4\/report\?page=1$/);
    });

    it('pages through the answers with translated controls', async () => {
        report = reportFixture({ recentAttemptsPagination: { page: 1, perPage: 50, total: 120, totalPages: 3 } });
        await signInLearner();
        await renderWithProviders(<DeckDetailScreen />);

        expect(await screen.findByText('Page 1 of 3')).toBeTruthy();
        expect(screen.getByText('120 total')).toBeTruthy();
        await fireEvent.press(screen.getByLabelText('Next page'));
        await waitFor(() => expect(requested('/report').at(-1)).toContain('page=2'));
    });

    it('explains when the deck is no longer in the learner list', async () => {
        decks = [];
        await signInLearner();
        await renderWithProviders(<DeckDetailScreen />);

        expect(await screen.findByText('This deck is no longer available.')).toBeTruthy();
    });
});

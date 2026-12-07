import { fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import { router } from 'expo-router';
import { Alert } from 'react-native';

import MyDecksScreen from '@/app/(tabs)/decks';
import DeckDetailScreen from '@/app/decks/[id]/index';
import type { CardProgress, Coverage, DeckRanking, DeckSummary, PracticeReport, SiblingDeck, TodayWork } from '@/api/types';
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
let today: TodayWork;
let coverage: Coverage;
let siblings: SiblingDeck[];
let cardProgress: CardProgress[];
let ranking: DeckRanking;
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
    today = { dueCount: 0, decks: [], streak: { current: 0, best: 0, practicedToday: false }, reminders: false };
    coverage = { available: false };
    siblings = [];
    cardProgress = [];
    fetchMock = jest.fn(async (url: string, init?: RequestInit) => {
        if (url.includes('/api/mobile/')) return jsonResponse(200, tokenResponse());
        if (url.endsWith('/api/me')) return jsonResponse(200, { user: tokenResponse().user, csrfToken: null });
        if (url.includes('/api/practice/today')) return jsonResponse(200, today);
        if (url.includes('/api/practice/coverage')) return jsonResponse(200, coverage);
        if (url.includes('/api/practice/reminders')) {
            return jsonResponse(200, { reminders: JSON.parse(String(init?.body)).enabled });
        }
        if (url.includes('/api/reminders/settings')) return jsonResponse(500, {});
        if (url.includes('/siblings')) return jsonResponse(200, { decks: siblings });
        if (/\/api\/practice\/decks\/\d+\/cards/.test(url)) return jsonResponse(200, { cards: cardProgress });
        if (url.includes('/api/categories')) return jsonResponse(200, { categories: categoriesFixture });
        if (/\/api\/practice\/decks\/\d+\/ranking/.test(url)) return jsonResponse(200, ranking);
        if (url.includes('/report')) return jsonResponse(200, report);
        return jsonResponse(200, { decks });
    });
    ranking = { entries: [], me: null };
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

        expect(screen.getByLabelText('Correct')).toBeTruthy();
        // Compact relative time, like the web's "When" column ("3m00 ago").
        expect(screen.getByTestId('attempt-when-979')).toHaveTextContent(/^3m0\d ago$/);
        expect(screen.getByTestId('attempt-result-980')).toHaveProp('accessibilityLabel', 'Review');
        expect(screen.getByTestId('attempt-typed-980')).toHaveProp('accessibilityLabel', 'Typed: mersi, incorrect');
        expect(screen.getByTestId('attempt-spoken-980')).toHaveProp('accessibilityLabel', 'Spoken: merci, correct');
        expect(requested('/report')[0]).toMatch(/\/api\/practice\/decks\/4\/report\?page=1$/);
    });

    it('ranks the deck scores, with the learner’s own place and what takes the next one', async () => {
        const entry = (rank: number, displayName: string, score: number) => ({
            rank,
            displayName,
            score,
            cardCount: 30,
            achievedAt: '2026-12-07T10:00:00+00:00',
            isMe: false,
        });
        ranking = {
            entries: [entry(1, 'Léa', 120), entry(2, 'Sam', 90)],
            me: { score: 80, cardCount: 30, ranked: true, rank: 3, total: 3, ahead: { displayName: 'Sam', score: 90 } },
        };
        await signInLearner();
        await renderWithProviders(<DeckDetailScreen />);

        expect(await screen.findAllByTestId('deck-ranking-row')).toHaveLength(2);
        expect(screen.getAllByTestId('deck-ranking-row')[0]).toHaveProp('accessibilityLabel', 'Place 1, Léa, 120 pts, on 30 cards');
        expect(screen.getByTestId('deck-ranking-me')).toHaveProp('accessibilityLabel', 'Place 3, Your place, 80 pts, on 30 cards');
        expect(screen.getByTestId('deck-ranking-hint')).toHaveTextContent('11 more points than your last score takes Sam’s place.');
        expect(requested('/ranking')[0]).toMatch(/\/api\/practice\/decks\/4\/ranking$/);
    });

    it('pages through the answers with translated controls', async () => {
        report = reportFixture({ recentAttemptsPagination: { page: 1, perPage: 50, total: 120, totalPages: 3 } });
        await signInLearner();
        await renderWithProviders(<DeckDetailScreen />);

        expect(await screen.findByText('Page 1 of 3')).toBeTruthy();
        expect(screen.getByText('120 total')).toBeTruthy();
        await fireEvent.press(screen.getByLabelText('Next recent answers'));
        await waitFor(() => expect(requested('/report').at(-1)).toContain('page=2'));
    });

    it('filters the recent answers to those to review', async () => {
        await signInLearner();
        await renderWithProviders(<DeckDetailScreen />);
        await screen.findByTestId('attempt-979');

        await fireEvent.press(screen.getByText('To review (1)'));
        expect(screen.queryByTestId('attempt-979')).toBeNull();
        expect(screen.getByTestId('attempt-980')).toBeTruthy();
        await fireEvent.press(screen.getByTestId('answers-filter-all'));
        expect(screen.getByTestId('attempt-979')).toBeTruthy();
    });

    it('shows the level, the other language pairs and the progress per card', async () => {
        decks = [deckFixture({ isOwner: true, level: 'beginner', cefrLevel: 'A2', isBeta: true })];
        siblings = [{ id: 9, title: 'Numbers in Spanish', sourceLanguage: 'en-US', targetLanguage: 'es-ES' }];
        cardProgress = Array.from({ length: 14 }, (_, index) => ({
            id: index + 1,
            prompt: `word ${index + 1}`,
            status: index < 3 ? 'mastered' : index < 5 ? 'due' : 'new',
            dueOn: null,
        }));
        await signInLearner();
        await renderWithProviders(<DeckDetailScreen />);

        expect(await screen.findByTestId('deck-detail-level')).toHaveTextContent('Beginner · A2');
        expect(screen.getByTestId('deck-detail-beta')).toHaveTextContent('Beta');
        await fireEvent.press(await screen.findByTestId('deck-sibling-9'));
        expect(router.push).toHaveBeenCalledWith({ pathname: '/decks/[id]', params: { id: 9 } });

        expect(await screen.findByTestId('deck-cards-summary')).toHaveTextContent('3 mastered · 0 learning · 2 due · 9 new');
        expect(screen.getAllByTestId('deck-card-row')).toHaveLength(12);
        await fireEvent.press(screen.getByTestId('deck-cards-toggle'));
        expect(screen.getAllByTestId('deck-card-row')).toHaveLength(14);
    });

    it('explains when the deck is no longer in the learner list', async () => {
        decks = [];
        await signInLearner();
        await renderWithProviders(<DeckDetailScreen />);

        expect(await screen.findByText('This deck is no longer available.')).toBeTruthy();
    });

    it('shows the cards due today, the streak, and reviews a deck in due mode', async () => {
        today = {
            dueCount: 5,
            decks: [{ deckId: 4, title: 'Les numéros de 0 à 100', dueCount: 5 }],
            streak: { current: 3, best: 7, practicedToday: false },
            reminders: false,
        };
        await signInLearner();
        await renderWithProviders(<MyDecksScreen />);

        expect(await screen.findByText('5 cards to review today')).toBeTruthy();
        const streak = screen.getByTestId('today-streak');
        expect(within(streak).getByText('3-day streak')).toBeTruthy();
        expect(within(streak).getByText('Best: 7 days')).toBeTruthy();

        await fireEvent.press(screen.getByTestId('today-review-deck'));
        expect(router.push).toHaveBeenCalledWith({ pathname: '/decks/[id]/practice', params: { id: 4, mode: 'due' } });
    });

    it('turns email reminders on at once, and asks before turning them off', async () => {
        today = { dueCount: 0, decks: [], streak: { current: 2, best: 2, practicedToday: true }, reminders: false };
        const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
        await signInLearner();
        await renderWithProviders(<MyDecksScreen />);
        await screen.findByText('Nothing to review today');

        await fireEvent(screen.getByTestId('today-reminders'), 'valueChange', true);
        await waitFor(() => expect(requested('/api/practice/reminders')).toHaveLength(1));
        const body = JSON.parse(String(fetchMock.mock.calls.find(([url]) => String(url).includes('/api/practice/reminders'))![1].body));
        expect(body).toEqual({ enabled: true, timezone: 'Europe/Paris', locale: 'en' });
        expect(await screen.findByText('Daily email reminder turned on.')).toBeTruthy();

        await fireEvent(screen.getByTestId('today-reminders'), 'valueChange', false);
        expect(alert).toHaveBeenCalledWith('Turn off reminders?', expect.stringContaining('2-day streak'), expect.any(Array));
        expect(requested('/api/practice/reminders')).toHaveLength(1);
        const buttons = alert.mock.calls[0][2] as { text: string; onPress?: () => void }[];
        buttons.find((button) => button.text === 'Turn off anyway')!.onPress!();
        await waitFor(() => expect(requested('/api/practice/reminders')).toHaveLength(2));
        alert.mockRestore();
    });

    it('shows how much everyday speech the learner understands', async () => {
        coverage = {
            available: true,
            language: 'fr',
            coverage: 0.042,
            knownWords: 12,
            listedWords: 5000,
            bands: [
                { from: 1, to: 100, known: 10, total: 100 },
                { from: 101, to: 1000, known: 2, total: 900 },
            ],
            nextBand: { from: 1, to: 100, known: 10, total: 100 },
            credit: 'OpenSubtitles',
        };
        await signInLearner();
        await renderWithProviders(<MyDecksScreen />);

        expect(await screen.findByTestId('coverage-panel')).toBeTruthy();
        expect(screen.getByTestId('coverage-percent')).toHaveTextContent('4.2%');
        expect(screen.getByText('Everyday French you understand')).toBeTruthy();
        expect(screen.getByTestId('coverage-next')).toHaveTextContent(/90/);
    });
});

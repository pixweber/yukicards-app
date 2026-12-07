import { fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import { router } from 'expo-router';
import { Share } from 'react-native';

import LeaderboardScreen from '@/app/(tabs)/leaderboard';
import { apiUrl } from '@/api/client';
import type { Leaderboard, LeaderboardEntry } from '@/api/types';
import { signIn, signOut } from '@/auth/session';
import { jsonResponse, renderWithProviders, tokenResponse } from '@/testing/renderWithProviders';

jest.mock('expo-router', () => ({
    router: { push: jest.fn(), navigate: jest.fn(), setParams: jest.fn() },
    useLocalSearchParams: jest.fn(() => ({})),
}));

const { useLocalSearchParams } = jest.requireMock('expo-router');

const entry = (rank: number, displayName: string, overrides: Partial<LeaderboardEntry> = {}): LeaderboardEntry => ({
    rank,
    displayName,
    points: 1000 - rank * 100,
    attempts: 50,
    correct: 40,
    accuracy: 80,
    streak: 0,
    movement: 0,
    isNew: false,
    languages: ['fr-FR'],
    isMe: false,
    ...overrides,
});

const leaderboard = (overrides: Partial<Leaderboard> = {}): Leaderboard => ({
    board: 'points',
    period: 'week',
    language: null,
    periodStart: '2026-11-30T00:00:00+01:00',
    resetsAt: '2026-12-07T00:00:00+01:00',
    generatedAt: '2026-11-30T23:07:42+01:00',
    refreshSeconds: 60,
    rules: { accuracyMinAttempts: 50, streakDailyAttempts: 10, correct: 10, oneSkill: 4, effort: 1, fastBonus: 5, quickBonus: 2 },
    languages: ['fr-FR', 'vi-VN'],
    movementAvailable: true,
    entries: [
        entry(1, 'Gia Ngọc', { points: 3210, streak: 5 }),
        entry(2, 'Tran Lan'),
        entry(3, 'Minh Anh'),
        entry(4, 'Hana Learner', { isMe: true, movement: 2 }),
        entry(5, 'Paul Martin', { isNew: true }),
    ],
    hallOfFame: [{ weekStart: '2026-11-23', winners: [{ rank: 1, displayName: 'Gia Ngọc', points: 900 }] }],
    me: null,
    ...overrides,
});

const me = {
    displayName: 'Hana Learner',
    visible: true,
    excluded: false,
    rank: 4,
    points: 600,
    attempts: 50,
    correct: 40,
    accuracy: 80,
    streak: 2,
    attemptsToQualify: 0,
    next: { displayName: 'Minh Anh', points: 101 },
    pointsToTop: null,
};

let fetchMock: jest.Mock;
let response: () => Response;
const boardCalls = () => fetchMock.mock.calls.filter(([url]) => String(url).includes('/api/leaderboard'));

beforeEach(async () => {
    response = () => jsonResponse(200, leaderboard());
    fetchMock = jest.fn(async (url: string, init?: RequestInit) => {
        if (url.includes('/api/mobile/')) return jsonResponse(200, tokenResponse());
        if (url.includes('/visibility')) return jsonResponse(200, { visible: JSON.parse(String(init?.body)).visible });
        return response();
    });
    globalThis.fetch = fetchMock;
    jest.clearAllMocks();
    useLocalSearchParams.mockReturnValue({});
    await signOut();
});

describe('Leaderboard tab', () => {
    it('shows guests the podium, the ranks and an invitation to join', async () => {
        await renderWithProviders(<LeaderboardScreen />);

        const places = await screen.findAllByTestId('podium-place');
        // Second, first, third.
        expect(places.map((place) => within(place).getByText(/^(Gia Ngọc|Tran Lan|Minh Anh)$/).props.children)).toEqual([
            'Tran Lan',
            'Gia Ngọc',
            'Minh Anh',
        ]);
        expect(within(places[1]).getByText('3,210 pts')).toBeTruthy();
        const rows = screen.getAllByTestId('leaderboard-row');
        expect(rows).toHaveLength(2);
        expect(rows[0]).toHaveProp('accessibilityLabel', expect.stringContaining('Hana Learner'));
        expect(rows[0]).toHaveProp('accessibilityLabel', expect.stringContaining('Up 2'));
        expect(screen.getByTestId('leaderboard-guest')).toBeTruthy();
        expect(screen.getByTestId('leaderboard-fame')).toBeTruthy();
        expect(screen.queryByTestId('leaderboard-me')).toBeNull();
        // Guests send no token and the default filters.
        expect(boardCalls()[0][0]).toMatch(/\/api\/leaderboard\?board=points&period=week$/);
        expect(boardCalls()[0][1].headers.Authorization).toBeUndefined();
    });

    it('reads the filters from the link and writes changes back to it', async () => {
        useLocalSearchParams.mockReturnValue({ board: 'accuracy', period: 'all', language: 'vi-VN' });
        await renderWithProviders(<LeaderboardScreen />);
        await screen.findAllByTestId('podium-place');

        expect(boardCalls()[0][0]).toMatch(/board=accuracy&period=all&language=vi-VN$/);
        expect(screen.getByText(/Learners with at least 50 answers in this period/)).toBeTruthy();
        await fireEvent.press(screen.getByTestId('board-points'));
        expect(router.setParams).toHaveBeenCalledWith({ board: undefined });
        await fireEvent.press(screen.getByTestId('board-streak'));
        expect(router.setParams).toHaveBeenCalledWith({ board: 'streak' });
        await fireEvent.press(screen.getByTestId('leaderboard-language'));
        await fireEvent.press(screen.getByTestId('leaderboard-language-option-all'));
        expect(router.setParams).toHaveBeenCalledWith({ language: undefined });
    });

    it('gives a signed-in learner their standing, sharing and the visibility switch', async () => {
        response = () => jsonResponse(200, leaderboard({ me }));
        await signIn('learner@example.test', 'secret-password');
        await renderWithProviders(<LeaderboardScreen />);

        const card = await screen.findByTestId('leaderboard-me');
        expect(within(card).getByTestId('leaderboard-my-rank')).toHaveTextContent('You’re #4');
        expect(within(card).getByTestId('leaderboard-my-points')).toHaveTextContent('600');
        expect(screen.getByTestId('leaderboard-hint')).toHaveTextContent('101 pts to pass Minh Anh');
        expect(screen.getByTestId('leaderboard-mobile-bar')).toBeTruthy();
        expect(screen.queryByTestId('leaderboard-guest')).toBeNull();
        expect(boardCalls()[0][1].headers.Authorization).toBe('Bearer yca_1');

        const share = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction', activityType: undefined });
        await fireEvent.press(screen.getByTestId('leaderboard-share'));
        const shared = share.mock.calls[0][0] as { message: string; url?: string };
        expect(shared.message).toContain('I’m #4 on the Yuki Cards leaderboard (this week)');
        expect(`${shared.message} ${shared.url ?? ''}`).toContain(`${apiUrl}/leaderboard`);

        response = () => jsonResponse(200, leaderboard({ me: { ...me, visible: false } }));
        await fireEvent(screen.getByTestId('leaderboard-visibility'), 'valueChange', false);
        await waitFor(() => expect(fetchMock.mock.calls.some(([url]) => String(url).includes('/visibility'))).toBe(true));
        const [, init] = fetchMock.mock.calls.find(([url]) => String(url).includes('/visibility'))!;
        expect(init.method).toBe('PUT');
        expect(JSON.parse(init.body)).toEqual({ visible: false });
        expect(await screen.findByText('You are now hidden from the leaderboard.')).toBeTruthy();
        // The board reloads and shows the opt-out.
        expect(await screen.findByTestId('leaderboard-hidden')).toBeTruthy();
        expect(screen.queryByTestId('leaderboard-mobile-bar')).toBeNull();
    });

    it('invites learners to practise when nobody is ranked yet', async () => {
        response = () => jsonResponse(200, leaderboard({ entries: [], hallOfFame: [] }));
        await renderWithProviders(<LeaderboardScreen />);
        expect(await screen.findByTestId('leaderboard-empty')).toBeTruthy();
        await fireEvent.press(screen.getByText('Find a deck'));
        expect(router.navigate).toHaveBeenCalledWith('/explore');
    });

    it('offers to try again after a failed load', async () => {
        response = () => jsonResponse(500, { error: 'boom' });
        await renderWithProviders(<LeaderboardScreen />);
        expect(await screen.findByText('The leaderboard could not be loaded. Please try again.')).toBeTruthy();
        response = () => jsonResponse(200, leaderboard());
        await fireEvent.press(screen.getByText('Try again'));
        expect(await screen.findAllByTestId('podium-place')).toHaveLength(3);
    });
});

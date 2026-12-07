import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';

import LanguagesScreen from '@/app/languages';
import type { LearningState } from '@/api/types';
import { signIn, signOut } from '@/auth/session';
import { GUEST_STORAGE_KEY, learningState, resetLearning, setGuestLearning } from '@/features/learning/learning';
import { LearningSwitcher } from '@/features/learning/LearningSwitcher';
import { jsonResponse, renderWithProviders, tokenResponse } from '@/testing/renderWithProviders';

jest.mock('expo-router', () => ({
    router: { push: jest.fn(), back: jest.fn(), navigate: jest.fn() },
    useLocalSearchParams: jest.fn(() => ({ mode: 'add' })),
    Stack: { Screen: () => null },
}));

const { useLocalSearchParams } = jest.requireMock('expo-router');

let account: LearningState;
let fetchMock: jest.Mock;
const calls = (method: string, part: string) =>
    fetchMock.mock.calls.filter(([url, init]) => String(url).includes(part) && ((init as RequestInit)?.method ?? 'GET') === method);

beforeEach(async () => {
    account = { languages: [], onboardingNeeded: true, suggestion: null };
    fetchMock = jest.fn(async (url: string, init: RequestInit = {}) => {
        const path = String(url).replace(/^https?:\/\/[^/]+/, '');
        const method = init.method ?? 'GET';
        if (path.startsWith('/api/mobile/')) return jsonResponse(200, tokenResponse());
        if (path === '/api/me') return jsonResponse(200, { user: { ...tokenResponse().user, learning: account }, csrfToken: null });
        if (path === '/api/me/languages' && method === 'POST') {
            const pair = JSON.parse(String(init.body));
            account = {
                ...account,
                onboardingNeeded: false,
                languages: [...account.languages.map((other) => ({ ...other, active: false })), { id: 31, ...pair, active: true }],
            };
            return jsonResponse(200, account);
        }
        if (path === '/api/me/languages/skip') return jsonResponse(200, (account = { ...account, onboardingNeeded: false }));
        if (/^\/api\/me\/languages\/\d+\/active$/.test(path)) {
            const id = Number(path.split('/')[4]);
            account = { ...account, languages: account.languages.map((pair) => ({ ...pair, active: pair.id === id })) };
            return jsonResponse(200, account);
        }
        if (/^\/api\/me\/languages\/\d+$/.test(path) && method === 'DELETE') {
            const id = Number(path.split('/')[4]);
            account = { ...account, languages: account.languages.filter((pair) => pair.id !== id) };
            return jsonResponse(200, account);
        }
        return jsonResponse(404, { error: 'notFound' });
    });
    globalThis.fetch = fetchMock;
    jest.clearAllMocks();
    await AsyncStorage.clear();
    await signOut();
    resetLearning();
    useLocalSearchParams.mockReturnValue({ mode: 'add' });
});

async function choose(field: string, value: string) {
    await fireEvent.press(screen.getByTestId(field));
    await fireEvent.press(screen.getByTestId(`${field}-option-${value}`));
}

describe('Learning languages', () => {
    it('keeps a guest’s language on the phone and makes it the active one', async () => {
        await setGuestLearning();
        await renderWithProviders(<LanguagesScreen />);

        await fireEvent.press(screen.getByTestId('language-submit'));
        expect(screen.getAllByText('Choose the language you want to learn.').length).toBeGreaterThan(0);

        await choose('language-source', 'en-US');
        await choose('language-target', 'fr-FR');
        await fireEvent.press(screen.getByTestId('language-level-beginner'));
        await fireEvent.press(screen.getByTestId('language-submit'));

        await waitFor(() => expect(router.back).toHaveBeenCalled());
        expect(learningState().languages).toEqual([
            { id: 'guest:en-US:fr-FR', from: 'en-US', to: 'fr-FR', level: 'beginner', active: true },
        ]);
        expect(JSON.parse((await AsyncStorage.getItem(GUEST_STORAGE_KEY))!)).toEqual([
            { from: 'en-US', to: 'fr-FR', level: 'beginner', active: true },
        ]);
        expect(fetchMock).not.toHaveBeenCalled();
    });

    it('saves a signed-in learner’s language in the account', async () => {
        await signIn('learner@example.test', 'secret-password');
        await renderWithProviders(<LanguagesScreen />);
        await waitFor(() => expect(calls('GET', '/api/me')).toHaveLength(1));

        await choose('language-source', 'en-US');
        await choose('language-target', 'fr-FR');
        await fireEvent.press(screen.getByTestId('language-submit'));

        await waitFor(() => expect(calls('POST', '/api/me/languages')).toHaveLength(1));
        expect(JSON.parse(String(calls('POST', '/api/me/languages')[0][1].body))).toEqual({ from: 'en-US', to: 'fr-FR', level: null });
        await waitFor(() => expect(learningState().languages[0]).toMatchObject({ id: 31, to: 'fr-FR', active: true }));
    });

    it('does not ask again after “Not now” on the first question', async () => {
        useLocalSearchParams.mockReturnValue({ mode: 'onboarding' });
        await signIn('learner@example.test', 'secret-password');
        await renderWithProviders(<LanguagesScreen />);
        await waitFor(() => expect(learningState().onboardingNeeded).toBe(true));

        await fireEvent.press(screen.getByTestId('language-dismiss'));

        await waitFor(() => expect(calls('POST', '/api/me/languages/skip')).toHaveLength(1));
        expect(learningState().onboardingNeeded).toBe(false);
        expect(router.back).toHaveBeenCalled();
    });

    it('switches and removes languages from the header switcher', async () => {
        account = {
            onboardingNeeded: false,
            suggestion: null,
            languages: [
                { id: 1, from: 'en-US', to: 'fr-FR', level: null, active: false },
                { id: 2, from: 'en-US', to: 'es-ES', level: 'intermediate', active: true },
            ],
        };
        await signIn('learner@example.test', 'secret-password');
        await renderWithProviders(<LearningSwitcher />);
        await waitFor(() => expect(learningState().languages).toHaveLength(2));

        await fireEvent.press(screen.getByTestId('learning-switcher'));
        await fireEvent.press(screen.getByTestId('learning-pair-en-US:fr-FR'));
        await waitFor(() => expect(calls('PUT', '/api/me/languages/1/active')).toHaveLength(1));
        await waitFor(() => expect(learningState().languages.find((pair) => pair.active)?.id).toBe(1));

        await fireEvent.press(screen.getByTestId('learning-switcher'));
        await fireEvent.press(screen.getByTestId('learning-remove-en-US:es-ES'));
        await waitFor(() => expect(calls('DELETE', '/api/me/languages/2')).toHaveLength(1));
        await act(async () => {});
        expect(learningState().languages.map((pair) => pair.id)).toEqual([1]);
    });
});

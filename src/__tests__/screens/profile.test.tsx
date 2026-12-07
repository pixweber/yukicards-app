import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';

import ProfileScreen from '@/app/(tabs)/profile';
import DeleteAccountScreen from '@/app/delete-account';
import { currentSession, signIn, signOut } from '@/auth/session';
import { jsonResponse, renderWithProviders, testUser, tokenResponse } from '@/testing/renderWithProviders';

jest.mock('expo-router', () => ({
    router: { push: jest.fn(), back: jest.fn(), dismissAll: jest.fn() },
}));

let fetchMock: jest.Mock;
// Signing in also loads the learner's languages (GET /api/me); these tests look at the other calls.
const isMe = ([url, init]: [string, RequestInit | undefined]) => String(url).endsWith('/api/me') && (init?.method ?? 'GET') === 'GET';
const apiCalls = () => fetchMock.mock.calls.filter((call) => !isMe(call as [string, RequestInit | undefined]));
const meResponse = () =>
    jsonResponse(200, { user: { ...testUser, learning: { languages: [], onboardingNeeded: false, suggestion: null } } });

beforeEach(async () => {
    fetchMock = jest.fn();
    globalThis.fetch = fetchMock;
    await signOut();
    fetchMock.mockReset();
    fetchMock.mockImplementation(async () => meResponse());
});

async function signInAsLearner() {
    fetchMock.mockResolvedValueOnce(jsonResponse(200, tokenResponse()));
    await signIn('learner@example.test', 'secret-password');
    fetchMock.mockClear();
}

describe('Profile tab', () => {
    it('invites guests to sign in or create an account', async () => {
        await renderWithProviders(<ProfileScreen />);

        expect(screen.getByText('Practise with an account')).toBeTruthy();
        await fireEvent.press(screen.getByTestId('profile-sign-in'));
        expect(router.push).toHaveBeenCalledWith('/auth');
        expect(screen.queryByTestId('profile-delete-account')).toBeNull();
    });

    it('replays the introduction from About', async () => {
        await renderWithProviders(<ProfileScreen />);

        await fireEvent.press(screen.getByTestId('profile-about'));
        expect(router.push).toHaveBeenCalledWith({ pathname: '/onboarding', params: { replay: '1' } });
    });

    it('shows the signed-in learner with log out and delete account', async () => {
        await signInAsLearner();
        await renderWithProviders(<ProfileScreen />);

        expect(screen.getByText('Hana Learner')).toBeTruthy();
        expect(screen.getByText('HL')).toBeTruthy();
        expect(screen.getByText('learner@example.test')).toBeTruthy();

        fetchMock.mockResolvedValueOnce(jsonResponse(204, null));
        await fireEvent.press(screen.getByTestId('profile-logout'));

        expect(await screen.findByText('Practise with an account')).toBeTruthy();
        expect(currentSession()).toBeNull();
        expect(apiCalls()[0][0]).toMatch(/\/api\/mobile\/logout$/);
    });

    it('switches the interface language', async () => {
        await renderWithProviders(<ProfileScreen />);

        await fireEvent.press(screen.getByTestId('locale'));
        await fireEvent.press(screen.getByTestId('locale-option-fr'));

        expect(await screen.findByText('Pratiquez avec un compte')).toBeTruthy();
        await fireEvent.press(screen.getByTestId('locale'));
        await fireEvent.press(screen.getByTestId('locale-option-en'));
        expect(await screen.findByText('Practise with an account')).toBeTruthy();
    });
});

describe('Delete account', () => {
    it('deletes the account after password confirmation and ends the session locally', async () => {
        await signInAsLearner();
        await renderWithProviders(<DeleteAccountScreen />);

        fetchMock.mockResolvedValueOnce(jsonResponse(204, null));
        await fireEvent.changeText(screen.getByTestId('delete-password'), 'secret-password');
        await fireEvent.press(screen.getByTestId('delete-submit'));

        await waitFor(() => expect(router.dismissAll).toHaveBeenCalled());
        const [url, init] = apiCalls()[0];
        expect(url).toMatch(/\/api\/me$/);
        expect(init.method).toBe('DELETE');
        expect(init.headers.Authorization).toBe('Bearer yca_1');
        expect(JSON.parse(init.body)).toEqual({ password: 'secret-password' });
        expect(currentSession()).toBeNull();
    });

    it('asks accounts without a password to type their email address', async () => {
        fetchMock.mockResolvedValueOnce(jsonResponse(200, { ...tokenResponse(), user: { ...tokenResponse().user, hasPassword: false } }));
        await signIn('learner@example.test', 'unused');
        fetchMock.mockReset();
        await renderWithProviders(<DeleteAccountScreen />);

        expect(screen.queryByTestId('delete-password')).toBeNull();
        expect(screen.getByText(/You signed up with Google, Facebook or Apple/)).toBeTruthy();
        fetchMock.mockResolvedValueOnce(jsonResponse(204, null));
        await fireEvent.changeText(screen.getByTestId('delete-email'), ' learner@example.test ');
        await fireEvent.press(screen.getByTestId('delete-submit'));

        await waitFor(() => expect(router.dismissAll).toHaveBeenCalled());
        expect(JSON.parse(apiCalls()[0][1].body)).toEqual({ confirmEmail: 'learner@example.test' });
    });

    it('keeps the account and explains when the password is wrong', async () => {
        await signInAsLearner();
        await renderWithProviders(<DeleteAccountScreen />);

        fetchMock.mockResolvedValueOnce(jsonResponse(400, { error: 'accountDeletionNotConfirmed' }));
        await fireEvent.changeText(screen.getByTestId('delete-password'), 'wrong');
        await fireEvent.press(screen.getByTestId('delete-submit'));

        expect(await screen.findByText(/Enter your password \(or, if you signed up with Google/)).toBeTruthy();
        expect(currentSession()?.user.email).toBe('learner@example.test');
    });
});

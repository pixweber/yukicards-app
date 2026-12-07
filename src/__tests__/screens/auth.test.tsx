import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import { Platform } from 'react-native';

import AuthScreen from '@/app/auth';
import { initials } from '@/auth/AuthProvider';
import { currentSession, signOut } from '@/auth/session';
import { socialConfig } from '@/auth/socialConfig';
import { jsonResponse, renderWithProviders, tokenResponse } from '@/testing/renderWithProviders';

jest.mock('expo-router', () => ({
    router: { back: jest.fn(), replace: jest.fn(), canGoBack: jest.fn(() => true) },
    useLocalSearchParams: jest.fn(() => ({})),
}));

const { useLocalSearchParams } = jest.requireMock('expo-router');
const { GoogleSignin } = jest.requireMock('@react-native-google-signin/google-signin');
const { LoginManager } = jest.requireMock('react-native-fbsdk-next');

describe('Auth screen', () => {
    let fetchMock: jest.Mock;

    beforeEach(async () => {
        fetchMock = jest.fn();
        globalThis.fetch = fetchMock;
        (router.back as jest.Mock).mockClear();
        await signOut();
        fetchMock.mockReset();
    });

    it('signs in with the mobile token endpoint and closes', async () => {
        fetchMock.mockResolvedValueOnce(jsonResponse(200, tokenResponse()));
        await renderWithProviders(<AuthScreen />);

        await fireEvent.changeText(screen.getByTestId('auth-email'), '  learner@example.test ');
        await fireEvent.changeText(screen.getByTestId('auth-password'), 'secret-password');
        await fireEvent.press(screen.getByTestId('auth-submit'));

        await waitFor(() => expect(router.back).toHaveBeenCalled());
        const [url, init] = fetchMock.mock.calls[0];
        expect(url).toMatch(/\/api\/mobile\/login$/);
        expect(JSON.parse(init.body)).toMatchObject({ email: 'learner@example.test', password: 'secret-password' });
        expect(currentSession()?.user.displayName).toBe('Hana Learner');
    });

    it('shows the server error in the interface language', async () => {
        fetchMock.mockResolvedValueOnce(jsonResponse(401, { error: 'invalidCredentials' }));
        await renderWithProviders(<AuthScreen />);

        await fireEvent.changeText(screen.getByTestId('auth-email'), 'learner@example.test');
        await fireEvent.changeText(screen.getByTestId('auth-password'), 'wrong');
        await fireEvent.press(screen.getByTestId('auth-submit'));

        expect(await screen.findByText('Invalid email or password.')).toBeTruthy();
        expect(router.back).not.toHaveBeenCalled();
    });

    it('creates the account, then signs in straight away', async () => {
        useLocalSearchParams.mockReturnValueOnce({ mode: 'register' });
        fetchMock
            .mockResolvedValueOnce(jsonResponse(201, { message: 'accountCreated' }))
            .mockResolvedValueOnce(jsonResponse(200, tokenResponse()));
        await renderWithProviders(<AuthScreen />);

        await fireEvent.changeText(screen.getByTestId('auth-name'), 'Hana Learner');
        await fireEvent.changeText(screen.getByTestId('auth-email'), 'learner@example.test');
        await fireEvent.changeText(screen.getByTestId('auth-password'), 'secret-password');
        await fireEvent.press(screen.getByTestId('auth-submit'));

        await waitFor(() => expect(router.back).toHaveBeenCalled());
        expect(fetchMock.mock.calls[0][0]).toMatch(/\/api\/register$/);
        expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
            displayName: 'Hana Learner',
            email: 'learner@example.test',
            password: 'secret-password',
        });
        expect(fetchMock.mock.calls[1][0]).toMatch(/\/api\/mobile\/login$/);
    });

    it('generates a strong password on sign-up and shows it', async () => {
        useLocalSearchParams.mockReturnValueOnce({ mode: 'register' });
        await renderWithProviders(<AuthScreen />);
        expect(screen.getByTestId('auth-password')).toHaveProp('secureTextEntry', true);

        await fireEvent.press(screen.getByTestId('generate-password'));

        const password = screen.getByTestId('auth-password').props.value as string;
        expect(password).toHaveLength(24);
        expect(password).toMatch(/[a-z]/);
        expect(password).toMatch(/[A-Z]/);
        expect(password).toMatch(/[2-9]/);
        expect(password).toMatch(/[!@#$%^&*\-_=+?]/);
        expect(password).not.toMatch(/[lIO01]/);
        expect(screen.getByTestId('auth-password')).toHaveProp('secureTextEntry', false);
        expect(screen.getByTestId('generated-password-note')).toBeTruthy();

        await fireEvent.changeText(screen.getByTestId('auth-password'), 'my-own-password');
        expect(screen.queryByTestId('generated-password-note')).toBeNull();
    });

    it('switches between the sign-in and create-account tabs', async () => {
        await renderWithProviders(<AuthScreen />);
        expect(screen.queryByTestId('auth-name')).toBeNull();

        await fireEvent.press(screen.getByTestId('auth-tab-register'));

        expect(screen.getByTestId('auth-name')).toBeTruthy();
        expect(screen.getByText('Create my account')).toBeTruthy();
    });
});

describe('Social sign-in', () => {
    let fetchMock: jest.Mock;

    beforeEach(async () => {
        fetchMock = jest.fn();
        globalThis.fetch = fetchMock;
        (router.back as jest.Mock).mockClear();
        await signOut();
        fetchMock.mockReset();
        Object.assign(socialConfig, {
            googleWebClientId: 'web-client',
            googleIosClientId: 'ios-client',
            facebookAppId: '42',
            facebookClientToken: 'token',
        });
    });

    afterEach(() => {
        Object.assign(socialConfig, { googleWebClientId: '', googleIosClientId: '', facebookAppId: '', facebookClientToken: '' });
        jest.restoreAllMocks();
    });

    it('hides providers that are not configured', async () => {
        Object.assign(socialConfig, { googleWebClientId: '', facebookAppId: '' });
        await renderWithProviders(<AuthScreen />);

        expect(screen.queryByText('or continue with')).toBeNull();
        expect(screen.queryByTestId('auth-google')).toBeNull();
    });

    it('needs the iOS client ID for Google on iPhone', async () => {
        Object.assign(socialConfig, { googleIosClientId: '' });
        await renderWithProviders(<AuthScreen />);

        expect(screen.queryByTestId('auth-google')).toBeNull();
        expect(screen.getByTestId('auth-facebook')).toBeTruthy();
    });

    it('trades the Google ID token for the app session', async () => {
        fetchMock.mockResolvedValueOnce(jsonResponse(200, { ...tokenResponse(), user: { ...tokenResponse().user, hasPassword: false } }));
        await renderWithProviders(<AuthScreen />);
        expect(screen.getByText('or continue with')).toBeTruthy();

        await fireEvent.press(screen.getByTestId('auth-google'));

        await waitFor(() => expect(router.back).toHaveBeenCalled());
        expect(GoogleSignin.configure).toHaveBeenCalledWith({ webClientId: 'web-client', iosClientId: 'ios-client' });
        expect(GoogleSignin.signOut).toHaveBeenCalled();
        const [url, init] = fetchMock.mock.calls[0];
        expect(url).toMatch(/\/api\/mobile\/oauth\/google$/);
        expect(init.headers.Authorization).toBeUndefined();
        expect(JSON.parse(init.body)).toMatchObject({ idToken: 'google-id-token' });
        expect(currentSession()?.user.hasPassword).toBe(false);
    });

    it('sends the Facebook Limited Login token and its nonce on iOS', async () => {
        fetchMock.mockResolvedValueOnce(jsonResponse(200, tokenResponse()));
        await renderWithProviders(<AuthScreen />);

        await fireEvent.press(screen.getByTestId('auth-facebook'));

        await waitFor(() => expect(router.back).toHaveBeenCalled());
        expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toMatchObject({ idToken: 'fb-limited-token', nonce: 'nonce-1' });
    });

    it('sends the Facebook access token on Android', async () => {
        jest.replaceProperty(Platform, 'OS', 'android');
        fetchMock.mockResolvedValueOnce(jsonResponse(200, tokenResponse()));
        await renderWithProviders(<AuthScreen />);

        await fireEvent.press(screen.getByTestId('auth-facebook'));

        await waitFor(() => expect(router.back).toHaveBeenCalled());
        expect(LoginManager.logInWithPermissions).toHaveBeenCalledWith(['public_profile', 'email'], 'limited', 'nonce-1');
        expect(LoginManager.logOut).toHaveBeenCalled();
        expect(fetchMock.mock.calls[0][0]).toMatch(/\/api\/mobile\/oauth\/facebook$/);
        expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toMatchObject({ accessToken: 'fb-access-token' });
    });

    it('stays on the screen without a message when the learner cancels', async () => {
        GoogleSignin.signIn.mockResolvedValueOnce({ type: 'cancelled', data: null });
        await renderWithProviders(<AuthScreen />);

        await fireEvent.press(screen.getByTestId('auth-google'));

        await waitFor(() => expect(screen.getByText('Google')).toBeTruthy());
        expect(fetchMock).not.toHaveBeenCalled();
        expect(router.back).not.toHaveBeenCalled();
        expect(screen.queryByRole('alert')).toBeNull();
    });

    it('explains a failed provider sign-in and a token the server refused', async () => {
        const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
        GoogleSignin.signIn.mockRejectedValueOnce(Object.assign(new Error('DEVELOPER_ERROR'), { code: '10' }));
        await renderWithProviders(<AuthScreen />);

        await fireEvent.press(screen.getByTestId('auth-google'));
        expect(await screen.findByText('Sign-in did not work. Please try again, or use your email address and password.')).toBeTruthy();

        fetchMock.mockResolvedValueOnce(jsonResponse(401, { error: 'invalidSocialToken' }));
        await fireEvent.press(screen.getByTestId('auth-google'));
        expect(await screen.findByText('We could not confirm your sign-in. Please try again.')).toBeTruthy();
        expect(currentSession()).toBeNull();
        warn.mockRestore();
    });
});

describe('initials', () => {
    it('uses the first and last word, like the web header avatar', () => {
        expect(initials('Hana Learner')).toBe('HL');
        expect(initials('Jean Paul Sartre')).toBe('JS');
        expect(initials('élodie')).toBe('É');
        expect(initials('   ')).toBe('?');
    });
});

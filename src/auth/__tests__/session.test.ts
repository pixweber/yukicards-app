import * as SecureStore from 'expo-secure-store';

import { request } from '@/api/client';
import { currentSession, refreshSession, restoreSession, signIn, signOut } from '@/auth/session';

const user = { id: 1, email: 'learner@example.test', displayName: 'Learner', roles: ['ROLE_USER'], isImpersonating: false };
const tokens = (n: number) => ({
    tokenType: 'Bearer',
    accessToken: `yca_${n}`,
    accessTokenExpiresAt: '',
    refreshToken: `ycr_${n}`,
    refreshTokenExpiresAt: '',
    user,
});
const json = (status: number, body: unknown) =>
    new Response(body === null ? null : JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

describe('session', () => {
    let fetchMock: jest.Mock;

    beforeEach(async () => {
        fetchMock = jest.fn();
        globalThis.fetch = fetchMock;
        fetchMock.mockResolvedValueOnce(json(200, tokens(1)));
        await signIn('learner@example.test', 'secret');
        fetchMock.mockReset();
    });

    it('keeps the tokens in the keychain and restores them at launch', async () => {
        expect(SecureStore.setItemAsync).toHaveBeenCalledWith('yuki-cards.session', expect.stringContaining('ycr_1'));
        await expect(restoreSession()).resolves.toMatchObject({ accessToken: 'yca_1', user });
    });

    it('runs a single refresh for parallel expired requests, since refreshing rotates both tokens', async () => {
        fetchMock.mockImplementation(async (url: string, init: RequestInit) => {
            if (url.endsWith('/api/mobile/refresh')) {
                expect(JSON.parse(init.body as string)).toEqual({ refreshToken: 'ycr_1' });
                return json(200, tokens(2));
            }
            const auth = (init.headers as Record<string, string>).Authorization;
            return auth === 'Bearer yca_2' ? json(200, { ok: true }) : json(401, { error: 'invalidAccessToken' });
        });

        await expect(Promise.all([request('/api/decks'), request('/api/practice/report'), request('/api/me')])).resolves.toHaveLength(3);

        expect(fetchMock.mock.calls.filter(([url]) => String(url).endsWith('/api/mobile/refresh'))).toHaveLength(1);
        expect(currentSession()?.refreshToken).toBe('ycr_2');
    });

    it('signs out locally when the server rejects the refresh token', async () => {
        fetchMock.mockResolvedValueOnce(json(401, { error: 'invalidRefreshToken' }));

        await expect(refreshSession()).resolves.toBe(false);
        expect(currentSession()).toBeNull();
    });

    it('keeps the session when the refresh only failed because the network is down', async () => {
        fetchMock.mockRejectedValueOnce(new TypeError('Network request failed'));

        await expect(refreshSession()).resolves.toBe(false);
        expect(currentSession()?.refreshToken).toBe('ycr_1');
    });

    it('signs out locally even when the server cannot be reached', async () => {
        fetchMock.mockRejectedValueOnce(new TypeError('Network request failed'));

        await signOut();

        expect(currentSession()).toBeNull();
        expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith('yuki-cards.session');
    });
});

import { Platform } from 'react-native';

import { appleSignInAvailable, requestSocialCredential } from '@/auth/social';

const AppleAuthentication = jest.requireMock('expo-apple-authentication');
const Crypto = jest.requireMock('expo-crypto');

describe('Sign in with Apple', () => {
    afterEach(() => jest.restoreAllMocks());

    it('gives Apple the nonce hash and the server the nonce, with the name Apple shares once', async () => {
        const credential = await requestSocialCredential('apple');

        expect(Crypto.digestStringAsync).toHaveBeenCalledWith('SHA-256', 'nonce-1');
        expect(AppleAuthentication.signInAsync).toHaveBeenCalledWith({ requestedScopes: [0, 1], nonce: 'sha256-of-nonce-1' });
        expect(credential).toEqual({ idToken: 'apple-identity-token', nonce: 'nonce-1', name: 'Hana Learner' });
    });

    it('leaves the name out on later sign-ins and treats a cancel as no sign-in', async () => {
        AppleAuthentication.signInAsync.mockResolvedValueOnce({
            identityToken: 'token-2',
            fullName: { givenName: null, familyName: null },
        });
        expect(await requestSocialCredential('apple')).toEqual({ idToken: 'token-2', nonce: 'nonce-1' });

        AppleAuthentication.signInAsync.mockRejectedValueOnce(Object.assign(new Error('canceled'), { code: 'ERR_REQUEST_CANCELED' }));
        expect(await requestSocialCredential('apple')).toBeNull();
    });

    it('is offered on iOS only', async () => {
        AppleAuthentication.isAvailableAsync.mockResolvedValueOnce(true);
        expect(await appleSignInAvailable()).toBe(true);

        jest.replaceProperty(Platform, 'OS', 'android');
        expect(await appleSignInAvailable()).toBe(false);
    });
});

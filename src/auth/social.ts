// Native social sign-in (M8). Each provider's SDK proves who the learner is and hands the app a token,
// which the server checks before issuing the app's own tokens (POST /api/mobile/oauth/{provider}).
// The app keeps no Google or Facebook session of its own, so the next sign-in shows the account choice again.
// The SDKs load on first use: Google Sign-In and expo-crypto throw at import when their native module is missing
// (a dev build older than M8), and that must not take the whole app down with them.
import * as AppleAuthentication from 'expo-apple-authentication';
import { Platform } from 'react-native';

import { ApiError } from '@/api/client';

import { socialConfig } from './socialConfig';

export type SocialProvider = 'google' | 'facebook' | 'apple';

/** The body of POST /api/mobile/oauth/{provider} (SocialTokenVerifier::verify). */
export type SocialCredential = { idToken?: string; accessToken?: string; nonce?: string; name?: string };

/** Google and Facebook, once their IDs are configured for this platform. Apple: see appleSignInAvailable(). */
export function socialProviders(): Exclude<SocialProvider, 'apple'>[] {
    const providers: Exclude<SocialProvider, 'apple'>[] = [];
    if (socialConfig.googleWebClientId && (Platform.OS !== 'ios' || socialConfig.googleIosClientId)) providers.push('google');
    if (socialConfig.facebookAppId && socialConfig.facebookClientToken) providers.push('facebook');
    return providers;
}

/** Sign in with Apple exists on iOS only (App Store guideline 4.8 requires it next to Google and Facebook). */
export async function appleSignInAvailable(): Promise<boolean> {
    if (Platform.OS !== 'ios') return false;
    return AppleAuthentication.isAvailableAsync().catch(() => false);
}

/** Opens the provider's sign-in. Null when the learner cancels; ApiError('socialSignInFailed') when it fails. */
export async function requestSocialCredential(provider: SocialProvider): Promise<SocialCredential | null> {
    try {
        if (provider === 'google') return await google();
        if (provider === 'facebook') return await facebook();
        return await apple();
    } catch (error) {
        if (error instanceof ApiError) throw error;
        if (__DEV__) console.warn(`[auth] ${provider} sign-in failed:`, error);
        throw new ApiError('socialSignInFailed', 0);
    }
}

async function google(): Promise<SocialCredential | null> {
    const { GoogleSignin, isErrorWithCode, isSuccessResponse, statusCodes } = googleSdk();
    GoogleSignin.configure({ webClientId: socialConfig.googleWebClientId, iosClientId: socialConfig.googleIosClientId || undefined });
    let response;
    try {
        await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
        response = await GoogleSignin.signIn();
    } catch (error) {
        if (isErrorWithCode(error) && (error.code === statusCodes.SIGN_IN_CANCELLED || error.code === statusCodes.IN_PROGRESS)) return null;
        throw error;
    }
    if (!isSuccessResponse(response)) return null;
    await GoogleSignin.signOut().catch(() => null);
    if (!response.data.idToken) throw new Error('Google returned no ID token (check the web client ID).');
    return { idToken: response.data.idToken };
}

async function facebook(): Promise<SocialCredential | null> {
    // iOS uses Limited Login (a signed token bound to this nonce); Android returns an access token.
    const [{ AccessToken, AuthenticationToken, LoginManager }, Crypto] = [facebookSdk(), cryptoSdk()];
    const nonce = Crypto.randomUUID();
    const result = await LoginManager.logInWithPermissions(['public_profile', 'email'], 'limited', nonce);
    if (result.isCancelled) return null;
    try {
        if (Platform.OS === 'ios') {
            const token = await AuthenticationToken.getAuthenticationTokenIOS();
            if (!token?.authenticationToken) throw new Error('Facebook returned no authentication token.');
            return { idToken: token.authenticationToken, nonce };
        }
        const token = await AccessToken.getCurrentAccessToken();
        if (!token?.accessToken) throw new Error('Facebook returned no access token.');
        return { accessToken: token.accessToken };
    } finally {
        LoginManager.logOut();
    }
}

async function apple(): Promise<SocialCredential | null> {
    // Apple's convention: the token carries the SHA-256 of the nonce, and the server gets the nonce itself.
    const Crypto = cryptoSdk();
    const nonce = Crypto.randomUUID();
    let credential;
    try {
        credential = await AppleAuthentication.signInAsync({
            requestedScopes: [AppleAuthentication.AppleAuthenticationScope.FULL_NAME, AppleAuthentication.AppleAuthenticationScope.EMAIL],
            nonce: await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, nonce),
        });
    } catch (error) {
        if (error instanceof Error && 'code' in error && error.code === 'ERR_REQUEST_CANCELED') return null;
        throw error;
    }
    if (!credential.identityToken) throw new Error('Apple returned no identity token.');
    // Apple shares the name on the first sign-in only; the server uses it for a new account.
    const name = credential.fullName ? AppleAuthentication.formatFullName(credential.fullName).trim() : '';
    return { idToken: credential.identityToken, nonce, ...(name ? { name } : {}) };
}

/* eslint-disable @typescript-eslint/no-require-imports -- loaded on first use, see the note at the top */
const googleSdk = (): typeof import('@react-native-google-signin/google-signin') => require('@react-native-google-signin/google-signin');
const facebookSdk = (): typeof import('react-native-fbsdk-next') => require('react-native-fbsdk-next');
const cryptoSdk = (): typeof import('expo-crypto') => require('expo-crypto');
/* eslint-enable @typescript-eslint/no-require-imports */

// The signed-in session: tokens live in the device keychain (expo-secure-store), never in AsyncStorage.
// Refreshing rotates BOTH tokens server-side, so only one refresh may run at a time (single flight).
import * as SecureStore from 'expo-secure-store';

import { ApiError, request, setTokenSource } from '@/api/client';
import type { TokenResponse, User } from '@/api/types';

import type { SocialCredential, SocialProvider } from './social';

const storageKey = 'yuki-cards.session';

export type Session = Pick<TokenResponse, 'accessToken' | 'refreshToken' | 'user'>;
type Listener = (session: Session | null) => void;

let current: Session | null = null;
let refreshing: Promise<boolean> | null = null;
const listeners = new Set<Listener>();

function publish(): void {
    listeners.forEach((listener) => listener(current));
}

async function save(session: Session | null): Promise<void> {
    current = session;
    publish();
    if (session) await SecureStore.setItemAsync(storageKey, JSON.stringify(session));
    else await SecureStore.deleteItemAsync(storageKey);
}

export function currentSession(): Session | null {
    return current;
}

export function subscribe(listener: Listener): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
}

/** Restores the saved session at launch. */
export async function restoreSession(): Promise<Session | null> {
    try {
        const saved = await SecureStore.getItemAsync(storageKey);
        const parsed = saved ? (JSON.parse(saved) as Session) : null;
        current = parsed?.accessToken && parsed.refreshToken ? parsed : null;
    } catch {
        current = null;
    }
    publish();
    return current;
}

export async function signIn(email: string, password: string, deviceName?: string): Promise<User> {
    const tokens = await request<TokenResponse>('/api/mobile/login', {
        method: 'POST',
        auth: false,
        body: { email, password, deviceName },
    });
    await save({ accessToken: tokens.accessToken, refreshToken: tokens.refreshToken, user: tokens.user });
    return tokens.user;
}

/** Trades a Google, Facebook or Apple token for the app's tokens (MobileAuthController::oauth). */
export async function signInWithProvider(provider: SocialProvider, credential: SocialCredential, deviceName?: string): Promise<User> {
    const tokens = await request<TokenResponse>(`/api/mobile/oauth/${provider}`, {
        method: 'POST',
        auth: false,
        body: { ...credential, deviceName },
    });
    await save({ accessToken: tokens.accessToken, refreshToken: tokens.refreshToken, user: tokens.user });
    return tokens.user;
}

/** Ends the session locally first, so signing out works offline; the server revocation is best effort. */
export async function signOut(): Promise<void> {
    const refreshToken = current?.refreshToken;
    await save(null);
    if (refreshToken) {
        await request('/api/mobile/logout', { method: 'POST', auth: false, body: { refreshToken } }).catch(() => {});
    }
}

/** Forgets the session without calling the server (e.g. after the account was deleted). */
export async function clearSession(): Promise<void> {
    await save(null);
}

export function updateUser(user: User): void {
    if (current) void save({ ...current, user });
}

export function refreshSession(): Promise<boolean> {
    refreshing ??= doRefresh().finally(() => {
        refreshing = null;
    });
    return refreshing;
}

async function doRefresh(): Promise<boolean> {
    const refreshToken = current?.refreshToken;
    if (!refreshToken) return false;
    try {
        const tokens = await request<TokenResponse>('/api/mobile/refresh', { method: 'POST', auth: false, body: { refreshToken } });
        await save({ accessToken: tokens.accessToken, refreshToken: tokens.refreshToken, user: tokens.user });
        return true;
    } catch (error) {
        // Only a rejected refresh token ends the session; a network failure keeps it for the next try.
        if (error instanceof ApiError && error.status === 401) await save(null);
        return false;
    }
}

setTokenSource({
    accessToken: () => current?.accessToken ?? null,
    refresh: refreshSession,
});

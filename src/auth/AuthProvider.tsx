import { useQueryClient } from '@tanstack/react-query';
import * as Device from 'expo-device';
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { deleteAccount as deleteAccountRequest, register } from '@/api/auth';
import { fetchMe } from '@/api/learning';
import type { User } from '@/api/types';
import { importGuestLearning, setGuestLearning, setLearning } from '@/features/learning/learning';
import { disablePush, forgetPushOnSignOut } from '@/features/notifications/push';

import { requestSocialCredential, type SocialProvider } from './social';
import { clearSession, currentSession, signIn as signInRequest, signInWithProvider, signOut as signOutRequest, subscribe } from './session';

export type AccountDeletionConfirmation = { password: string } | { confirmEmail: string };

type Auth = {
    user: User | null;
    signIn: (email: string, password: string) => Promise<void>;
    signUp: (displayName: string, email: string, password: string) => Promise<void>;
    /** Google, Facebook or Apple. False when the learner closed the provider's sign-in. */
    signInWith: (provider: SocialProvider) => Promise<boolean>;
    signOut: () => Promise<void>;
    deleteAccount: (confirmation: AccountDeletionConfirmation) => Promise<void>;
};

const AuthContext = createContext<Auth | null>(null);

/** Exposes the signed-in user (src/auth/session.ts) to screens. Rendered after restoreSession() in the root layout. */
export function AuthProvider({ children }: { children: ReactNode }) {
    const queryClient = useQueryClient();
    const [user, setUser] = useState<User | null>(() => currentSession()?.user ?? null);

    // The session also ends on its own when a refresh token is rejected.
    useEffect(() => subscribe((session) => setUser(session?.user ?? null)), []);

    // The learner's language pairs come with GET /api/me; guests keep theirs on the phone (learningLanguages.js).
    const userId = user?.id ?? null;
    useEffect(() => {
        let cancelled = false;
        if (userId === null) {
            void setGuestLearning();
            return;
        }
        fetchMe()
            .then(async (me) => {
                if (cancelled) return;
                setLearning(me.learning);
                await importGuestLearning();
            })
            .catch(() => {
                // Offline or an older server: no pairs yet, the filters simply start on "All languages".
                if (!cancelled) setLearning(null);
            });
        return () => {
            cancelled = true;
        };
    }, [userId]);

    // Personal data must not outlive the session that loaded it (my decks, reports…).
    const forgetUserData = useCallback(
        () => queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== 'categories' }),
        [queryClient],
    );

    const value = useMemo<Auth>(
        () => ({
            user,
            signIn: async (email, password) => {
                await signInRequest(email.trim(), password, Device.modelName ?? undefined);
                forgetUserData();
            },
            signUp: async (displayName, email, password) => {
                await register(displayName.trim(), email.trim(), password);
                await signInRequest(email.trim(), password, Device.modelName ?? undefined);
                forgetUserData();
            },
            signInWith: async (provider) => {
                const credential = await requestSocialCredential(provider);
                if (!credential) return false;
                await signInWithProvider(provider, credential, Device.modelName ?? undefined);
                forgetUserData();
                return true;
            },
            signOut: async () => {
                // While the token still works: this phone must stop getting the learner's reminders.
                await forgetPushOnSignOut();
                await signOutRequest();
                forgetUserData();
            },
            deleteAccount: async (confirmation) => {
                await deleteAccountRequest(confirmation);
                // The server already revoked every token with the account, and its push tokens.
                await disablePush({ remote: false });
                await clearSession();
                forgetUserData();
            },
        }),
        [user, forgetUserData],
    );

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): Auth {
    const context = useContext(AuthContext);
    if (!context) throw new Error('useAuth must be used inside <AuthProvider>');
    return context;
}

/** Initials for the avatar, like AppHeader.vue: first and last word, or one word. */
export function initials(displayName: string): string {
    const words = displayName.trim().split(/\s+/).filter(Boolean);
    if (!words.length) return '?';
    const letters = words.length === 1 ? [words[0]] : [words[0], words[words.length - 1]];
    return letters.map((word) => Array.from(word)[0].toLocaleUpperCase()).join('');
}

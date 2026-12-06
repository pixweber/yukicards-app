import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react-native';
import type { ReactElement } from 'react';

import { AuthProvider } from '@/auth/AuthProvider';
import { I18nProvider } from '@/i18n/I18nProvider';

/** Renders a screen with the same providers as src/app/_layout.tsx. */
export async function renderWithProviders(element: ReactElement) {
    // gcTime Infinity: no 5-minute cache-cleanup timers left running after a test (they kept Jest alive).
    const client = new QueryClient({
        defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { gcTime: Infinity } },
    });
    return render(
        <QueryClientProvider client={client}>
            <I18nProvider>
                <AuthProvider>{element}</AuthProvider>
            </I18nProvider>
        </QueryClientProvider>,
    );
}

export const jsonResponse = (status: number, body: unknown) =>
    new Response(body === null ? null : JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

export const testUser = { id: 7, email: 'learner@example.test', displayName: 'Hana Learner', roles: ['ROLE_USER'], isImpersonating: false };

export const tokenResponse = (n = 1) => ({
    tokenType: 'Bearer',
    accessToken: `yca_${n}`,
    accessTokenExpiresAt: '',
    refreshToken: `ycr_${n}`,
    refreshTokenExpiresAt: '',
    user: testUser,
});

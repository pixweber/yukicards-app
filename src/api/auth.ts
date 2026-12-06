import { request } from './client';

/** POST /api/register (AuthController). The app signs in right after, with the mobile token endpoint. */
export async function register(displayName: string, email: string, password: string): Promise<void> {
    await request('/api/register', { method: 'POST', auth: false, body: { displayName, email, password } });
}

/**
 * DELETE /api/me: permanently deletes the signed-in account, its decks and practice history.
 * Accounts with a password confirm with it; accounts created with Google, Facebook or Apple confirm with their email.
 */
export async function deleteAccount(confirmation: { password: string } | { confirmEmail: string }): Promise<void> {
    await request('/api/me', { method: 'DELETE', body: confirmation });
}

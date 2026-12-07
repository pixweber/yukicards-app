import { request } from './client';
import type { DeckLevel, LearningState, User } from './types';

/** GET /api/me (Bearer only: a guest call would start a session cookie). */
export async function fetchMe(): Promise<User> {
    return (await request<{ user: User }>('/api/me')).user;
}

/** POST /api/me/languages: adds the pair (or finds it) and makes it the active one. */
export function addLearningPair(pair: { from: string; to: string; level: DeckLevel | null }): Promise<LearningState> {
    return request<LearningState>('/api/me/languages', { method: 'POST', body: pair });
}

export function activateLearningPair(id: number): Promise<LearningState> {
    return request<LearningState>(`/api/me/languages/${id}/active`, { method: 'PUT' });
}

export function removeLearningPair(id: number): Promise<LearningState> {
    return request<LearningState>(`/api/me/languages/${id}`, { method: 'DELETE' });
}

/** "Not now" on the first question: it is not asked again. */
export function skipLearningOnboarding(): Promise<LearningState> {
    return request<LearningState>('/api/me/languages/skip', { method: 'POST' });
}

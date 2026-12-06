import { request } from './client';
import type { DeckFilters, DeckSummary, PracticeReport } from './types';

/** GET /api/decks: the signed-in learner's own decks plus the public decks they can practise (App.vue loadDecks). */
export async function fetchMyDecks(filters: DeckFilters): Promise<DeckSummary[]> {
    const query = new URLSearchParams({ sort: filters.sort });
    if (filters.from) query.set('from', filters.from);
    if (filters.to) query.set('to', filters.to);
    if (filters.category) query.set('category', filters.category);
    if (filters.q.trim()) query.set('q', filters.q.trim());
    const data = await request<{ decks: DeckSummary[] }>(`/api/decks?${query.toString()}`);
    return data.decks;
}

/** GET /api/practice/decks/{id}/report: the learner's saved attempts for one deck, 50 per page. */
export function fetchDeckReport(deckId: number, page = 1): Promise<PracticeReport> {
    return request<PracticeReport>(`/api/practice/decks/${deckId}/report?page=${page}`);
}

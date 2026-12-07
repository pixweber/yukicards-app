import { request } from './client';
import type { Category, DeckFilters, DeckSummary, Pagination } from './types';

export async function fetchCategories(): Promise<Category[]> {
    const data = await request<{ categories: Category[] }>('/api/categories');
    return data.categories;
}

export const DECKS_PER_PAGE = 20;

function deckQuery(filters: Partial<DeckFilters> & { sort: DeckFilters['sort'] }): URLSearchParams {
    const query = new URLSearchParams({ sort: filters.sort });
    if (filters.category) query.set('category', filters.category);
    if (filters.q?.trim()) query.set('q', filters.q.trim());
    if (filters.from) query.set('from', filters.from);
    if (filters.to) query.set('to', filters.to);
    if (filters.level) query.set('level', filters.level);
    return query;
}

/** GET /api/public/decks without ?page: every public deck matching the filters (the category page). */
export async function fetchPublicDecks(filters: DeckFilters): Promise<DeckSummary[]> {
    const data = await request<{ decks: DeckSummary[] }>(`/api/public/decks?${deckQuery(filters).toString()}`);
    return data.decks;
}

/** One page of public decks (PublicDeckBrowser.vue): `pagination.total` is the results count. */
export function fetchPublicDeckPage(
    filters: Partial<DeckFilters> & { sort: DeckFilters['sort'] },
    page: number,
    perPage = DECKS_PER_PAGE,
): Promise<{ decks: DeckSummary[]; pagination: Pagination }> {
    const query = deckQuery(filters);
    query.set('page', String(page));
    query.set('perPage', String(perPage));
    return request(`/api/public/decks?${query.toString()}`);
}

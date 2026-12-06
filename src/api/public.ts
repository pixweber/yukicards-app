import { request } from './client';
import type { Category, DeckFilters, DeckSummary } from './types';

export async function fetchCategories(): Promise<Category[]> {
    const data = await request<{ categories: Category[] }>('/api/categories');
    return data.categories;
}

/** GET /api/public/decks: every public deck matching the filters (no paging; the server caps the list). */
export async function fetchPublicDecks(filters: DeckFilters): Promise<DeckSummary[]> {
    const query = new URLSearchParams({ sort: filters.sort });
    if (filters.category) query.set('category', filters.category);
    if (filters.q.trim()) query.set('q', filters.q.trim());
    if (filters.from) query.set('from', filters.from);
    if (filters.to) query.set('to', filters.to);
    const data = await request<{ decks: DeckSummary[] }>(`/api/public/decks?${query.toString()}`);
    return data.decks;
}

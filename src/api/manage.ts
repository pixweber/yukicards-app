import { File, Paths } from 'expo-file-system';

import { request, requestRaw } from './client';
import type { CardForm, CoverDraft, CoverGeneratorStatus, DeckSettings, DeckSummary, FamilyDeck, FamilyMember, ManagedDeck } from './types';

// The learner backoffice API (Backoffice.vue, DeckEditor.vue, FeatureImage*.vue): owner-checked on the server.
// Files go up as expo-file-system Files (see AGENTS.md §4: expo/fetch cannot send { uri } parts).

/** The learner's own decks. GET /api/decks also lists public decks of others (and everything for an admin). */
export async function fetchOwnDecks(): Promise<DeckSummary[]> {
    const data = await request<{ decks: DeckSummary[] }>('/api/decks');
    return data.decks.filter((deck) => deck.isOwner);
}

export async function fetchManagedDeck(id: number): Promise<ManagedDeck> {
    return (await request<{ deck: ManagedDeck }>(`/api/decks/${id}`)).deck;
}

export async function createDeck(settings: DeckSettings): Promise<ManagedDeck> {
    return (await request<{ deck: ManagedDeck }>('/api/decks', { method: 'POST', body: settings })).deck;
}

export async function updateDeck(id: number, settings: DeckSettings): Promise<ManagedDeck> {
    return (await request<{ deck: ManagedDeck }>(`/api/decks/${id}`, { method: 'PUT', body: settings })).deck;
}

export function deleteDeck(id: number): Promise<void> {
    return request<void>(`/api/decks/${id}`, { method: 'DELETE' });
}

/** POST /api/decks/import, file field "deck"; the server needs the .json / .zip extension of the upload. */
export async function importDeck(file: { uri: string; name: string }): Promise<{ id: number; cardCount: number }> {
    const extension = /\.zip$/i.test(file.name) ? 'zip' : 'json';
    // A copy with a predictable name, so the part's filename carries the right extension.
    const upload = new File(Paths.cache, `deck-import.${extension}`);
    if (upload.exists) upload.delete();
    new File(file.uri).copy(upload);
    const body = new FormData();
    body.append('deck', upload);
    try {
        return (await request<{ deck: { id: number; cardCount: number } }>('/api/decks/import', { method: 'POST', body })).deck;
    } finally {
        if (upload.exists) upload.delete();
    }
}

/** GET /api/decks/{id}/export: the ZIP (deck.json + images) saved to the cache, ready for the share sheet. */
export async function exportDeck(id: number): Promise<File> {
    const response = await requestRaw(`/api/decks/${id}/export`);
    const name = response.headers.get('content-disposition')?.match(/filename="?([^";]+)"?/)?.[1] ?? `deck-${id}.zip`;
    const file = new File(Paths.cache, name.replace(/[/\\]/g, '_'));
    if (file.exists) file.delete();
    file.write(new Uint8Array(await response.arrayBuffer()));
    return file;
}

/** Feature image: a new picture (multipart "image"), one of the deck's card images, or an AI draft. */
export async function uploadCover(deckId: number, imageUri: string): Promise<ManagedDeck> {
    const body = new FormData();
    body.append('image', new File(imageUri));
    return (await request<{ deck: ManagedDeck }>(`/api/decks/${deckId}/cover`, { method: 'POST', body })).deck;
}

export async function setCardCover(deckId: number, cardId: number): Promise<ManagedDeck> {
    return (await request<{ deck: ManagedDeck }>(`/api/decks/${deckId}/cover`, { method: 'POST', body: { cardId } })).deck;
}

export async function applyCoverDraft(deckId: number, draftId: string): Promise<ManagedDeck> {
    return (await request<{ deck: ManagedDeck }>(`/api/decks/${deckId}/cover`, { method: 'POST', body: { draftId } })).deck;
}

export async function removeCover(deckId: number): Promise<ManagedDeck> {
    return (await request<{ deck: ManagedDeck }>(`/api/decks/${deckId}/cover`, { method: 'DELETE' })).deck;
}

export function fetchCoverGenerator(deckId: number): Promise<CoverGeneratorStatus> {
    return request<CoverGeneratorStatus>(`/api/decks/${deckId}/cover/generator`);
}

/** Asks the text provider what the deck is about; `fresh` asks for another idea than `avoid`. */
export async function suggestCoverSubject(deckId: number, fresh: boolean, avoid?: string): Promise<string> {
    const body = fresh ? { fresh: true, avoid } : {};
    return (await request<{ subject: string }>(`/api/decks/${deckId}/cover/suggest-subject`, { method: 'POST', body })).subject;
}

export function generateCover(
    deckId: number,
    options: { subject: string; background: string; format: string; position: string },
): Promise<CoverDraft> {
    return request<CoverDraft>(`/api/decks/${deckId}/cover/generate`, { method: 'POST', body: options });
}

/**
 * Creates or updates a card (DeckEditor.vue saveCard): JSON without a new picture (`removeImage` drops the
 * current one), multipart with the picture otherwise.
 */
export async function saveCard(
    deckId: number,
    cardId: number | null,
    form: CardForm,
    image: { uri: string } | null,
    removeImage: boolean,
): Promise<void> {
    const path = cardId ? `/api/decks/${deckId}/cards/${cardId}` : `/api/decks/${deckId}/cards`;
    if (!image) {
        await request(path, { method: cardId ? 'PUT' : 'POST', body: { ...form, removeImage } });
        return;
    }
    const body = new FormData();
    for (const [field, value] of Object.entries(form)) body.append(field, value);
    body.append('image', new File(image.uri));
    await request(path, { method: 'POST', body });
}

export function deleteCard(deckId: number, cardId: number): Promise<void> {
    return request<void>(`/api/decks/${deckId}/cards/${cardId}`, { method: 'DELETE' });
}

/** GET /api/decks/{id}/family: the deck's language versions (empty while it stands alone). */
export async function fetchDeckFamily(deckId: number): Promise<FamilyMember[]> {
    return (await request<{ decks: FamilyMember[] }>(`/api/decks/${deckId}/family`)).decks;
}

/** GET /api/decks/{id}/family/candidates?q=: decks the learner may link as another language of this topic. */
export async function fetchFamilyCandidates(deckId: number, search: string): Promise<FamilyDeck[]> {
    const query = search.trim() ? `?q=${encodeURIComponent(search.trim())}` : '';
    return (await request<{ decks: FamilyDeck[] }>(`/api/decks/${deckId}/family/candidates${query}`)).decks;
}

export async function linkFamilyDeck(deckId: number, otherId: number): Promise<FamilyMember[]> {
    return (await request<{ decks: FamilyMember[] }>(`/api/decks/${deckId}/family`, { method: 'POST', body: { deckId: otherId } })).decks;
}

/** DELETE /api/decks/{id}/family: takes that deck out of its family (the web calls it on the sibling itself). */
export async function unlinkFamilyDeck(deckId: number): Promise<void> {
    await request(`/api/decks/${deckId}/family`, { method: 'DELETE' });
}

/** POST /api/decks/{id}/review: a person checked the AI-written cards, so the deck stops being "Beta". */
export async function markDeckReviewed(deckId: number): Promise<void> {
    await request(`/api/decks/${deckId}/review`, { method: 'POST' });
}

import { File } from 'expo-file-system';

import { request, requestRaw } from './client';
import type { CardProgress, CheckResult, Coverage, DeckRanking, DeckSessionResult, PracticeDeck, PracticeMode, TodayWork } from './types';

/** The deck and its cards for one practice session; guests always get every card. */
export function fetchPracticeDeck(deckId: number, mode: PracticeMode): Promise<PracticeDeck> {
    return request<PracticeDeck>(`/api/practice/decks/${deckId}?mode=${mode}`);
}

export type AnswerSubmission = {
    typedAnswer: string;
    spokenAnswer: string;
    /** Every guess of the recogniser, best first (the server picks the best match). */
    spokenAlternatives?: string[];
    elapsedSeconds: number;
    /** The phone's time zone, so streaks and reviews count the learner's own day. */
    timezone?: string;
    /** Local file of the spoken answer (WAV from expo-speech-recognition), uploaded with the attempt. */
    recordingUri?: string | null;
    /** The full run this answer belongs to (startDeckSession), so it counts towards the deck score. */
    sessionId?: number | null;
};

/** Sends both answers; matching happens on the server only (AnswerMatcher). */
export function checkAnswer(cardId: number, answer: AnswerSubmission): Promise<CheckResult> {
    const body = new FormData();
    body.append('typedAnswer', answer.typedAnswer);
    body.append('spokenAnswer', answer.spokenAnswer);
    body.append('spokenAlternatives', JSON.stringify(answer.spokenAlternatives ?? []));
    body.append('elapsedSeconds', String(answer.elapsedSeconds));
    if (answer.timezone) body.append('timezone', answer.timezone);
    if (answer.sessionId) body.append('sessionId', String(answer.sessionId));
    if (answer.recordingUri) {
        // Expo replaces the global fetch with expo/fetch, which reads file parts through `bytes()` and rejects
        // React Native's { uri, name, type } objects. An expo-file-system File is a Blob it can read.
        // A missing file (cache cleared) is skipped: the answer still counts without its recording.
        const recording = new File(answer.recordingUri);
        if (recording.exists) body.append('audio', recording, 'practice-answer.wav');
    }
    return request<CheckResult>(`/api/practice/cards/${cardId}/check`, { method: 'POST', body });
}

/** "I don't know": the card is saved as a miss with nothing typed or said, and the answer comes back. */
export function skipCard(cardId: number, elapsedSeconds: number, timezone?: string, sessionId?: number | null): Promise<CheckResult> {
    const body = new FormData();
    body.append('skipped', '1');
    body.append('elapsedSeconds', String(elapsedSeconds));
    if (timezone) body.append('timezone', timezone);
    if (sessionId) body.append('sessionId', String(sessionId));
    return request<CheckResult>(`/api/practice/cards/${cardId}/check`, { method: 'POST', body });
}

/**
 * Starts a full run through the deck (mode "all"): once every card is answered, its points become the learner's
 * deck score. null when the server gives no session (an administrator acting as the learner, or no cards).
 */
export async function startDeckSession(deckId: number): Promise<number | null> {
    return (await request<{ sessionId: number | null }>(`/api/practice/decks/${deckId}/sessions`, { method: 'POST' })).sessionId;
}

/** Ends the run; refused (practiceSessionIncomplete) when an answer failed to save. */
export function finishDeckSession(sessionId: number): Promise<DeckSessionResult> {
    return request<DeckSessionResult>(`/api/practice/sessions/${sessionId}/finish`, { method: 'POST' });
}

/** The deck's ranking by deck score and where the learner stands (signed-in only). */
export function fetchDeckRanking(deckId: number): Promise<DeckRanking> {
    return request<DeckRanking>(`/api/practice/decks/${deckId}/ranking`);
}

/** GET /api/practice/today: cards due per deck, the streak and the email reminder switch. */
export function fetchToday(timezone: string): Promise<TodayWork> {
    return request<TodayWork>(`/api/practice/today${timezone ? `?timezone=${encodeURIComponent(timezone)}` : ''}`);
}

/** GET /api/practice/coverage: how much everyday speech the learner understands. */
export function fetchCoverage(): Promise<Coverage> {
    return request<Coverage>('/api/practice/coverage');
}

/** GET /api/practice/decks/{id}/cards: the learner's progress on each card (no answers). */
export async function fetchDeckCards(deckId: number): Promise<CardProgress[]> {
    return (await request<{ cards: CardProgress[] }>(`/api/practice/decks/${deckId}/cards`)).cards;
}

/** PUT /api/practice/reminders: the daily email reminder. */
export async function setEmailReminders(enabled: boolean, timezone: string, locale: string): Promise<boolean> {
    return (await request<{ reminders: boolean }>('/api/practice/reminders', { method: 'PUT', body: { enabled, timezone, locale } }))
        .reminders;
}

/** POST /api/tts: the spoken text as WAV or MP3 bytes. */
export async function synthesizeSpeech(text: string, language: string): Promise<{ bytes: Uint8Array; contentType: string }> {
    const response = await requestRaw('/api/tts', {
        method: 'POST',
        body: { text, language },
        headers: { Accept: 'audio/wav, audio/mpeg' },
    });
    return { bytes: new Uint8Array(await response.arrayBuffer()), contentType: response.headers.get('content-type') ?? 'audio/wav' };
}

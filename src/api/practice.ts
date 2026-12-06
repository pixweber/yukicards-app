import { File } from 'expo-file-system';

import { request, requestRaw } from './client';
import type { CheckResult, PracticeDeck, PracticeMode } from './types';

/** The deck and its cards for one practice session; guests always get every card. */
export function fetchPracticeDeck(deckId: number, mode: PracticeMode): Promise<PracticeDeck> {
    return request<PracticeDeck>(`/api/practice/decks/${deckId}?mode=${mode}`);
}

export type AnswerSubmission = {
    typedAnswer: string;
    spokenAnswer: string;
    elapsedSeconds: number;
    /** Local file of the spoken answer (WAV from expo-speech-recognition), uploaded with the attempt. */
    recordingUri?: string | null;
};

/** Sends both answers; matching happens on the server only (AnswerMatcher). */
export function checkAnswer(cardId: number, answer: AnswerSubmission): Promise<CheckResult> {
    const body = new FormData();
    body.append('typedAnswer', answer.typedAnswer);
    body.append('spokenAnswer', answer.spokenAnswer);
    body.append('elapsedSeconds', String(answer.elapsedSeconds));
    if (answer.recordingUri) {
        // Expo replaces the global fetch with expo/fetch, which reads file parts through `bytes()` and rejects
        // React Native's { uri, name, type } objects. An expo-file-system File is a Blob it can read.
        // A missing file (cache cleared) is skipped: the answer still counts without its recording.
        const recording = new File(answer.recordingUri);
        if (recording.exists) body.append('audio', recording, 'practice-answer.wav');
    }
    return request<CheckResult>(`/api/practice/cards/${cardId}/check`, { method: 'POST', body });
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

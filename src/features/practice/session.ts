// Pure parts of PracticeSession.vue, kept apart from the screen so they are easy to test.

/** Fisher–Yates shuffle into a new array (the web reshuffles on every start and "Practice again"). */
export function shuffle<T>(items: readonly T[], random: () => number = Math.random): T[] {
    const shuffled = [...items];
    for (let index = shuffled.length - 1; index > 0; index--) {
        const other = Math.floor(random() * (index + 1));
        [shuffled[index], shuffled[other]] = [shuffled[other], shuffled[index]];
    }
    return shuffled;
}

/** 65 → "01:05" (the per-card timer and the session time). */
export function formatTimer(totalSeconds: number): string {
    const seconds = Math.max(0, Math.floor(totalSeconds));
    return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
}

/** "07" — card counters are zero-padded to two digits. */
export const padCount = (value: number): string => String(value).padStart(2, '0');

export function scorePercent(correct: number, total: number): number {
    return total ? Math.round((correct / total) * 100) : 0;
}

/** Perfect at 100%, great from 70%, encouraging otherwise. */
export function finishHeadlineKey(percent: number): 'finishPerfect' | 'finishGreat' | 'finishKeepGoing' {
    if (percent === 100) return 'finishPerfect';
    return percent >= 70 ? 'finishGreat' : 'finishKeepGoing';
}

/** The message for a session with no cards, by mode (and image-only decks). */
export function emptySessionKey(mode: string, imageOnly: boolean): string {
    if (imageOnly) return 'imagePracticeEmpty';
    return ({ all: 'deckEmpty', review: 'practiceReviewEmpty', slow: 'practiceSlowEmpty' } as Record<string, string>)[mode] ?? 'deckEmpty';
}

/** Speech recognition error codes (expo-speech-recognition, same names as the Web Speech API) → message keys. */
export function speechErrorKey(code: string): string {
    if (code === 'not-allowed' || code === 'service-not-allowed') return 'microphoneBlocked';
    if (code === 'no-speech' || code === 'speech-timeout') return 'speechNoResult';
    if (code === 'language-not-supported') return 'speechLanguageUnsupported';
    return 'speechError';
}

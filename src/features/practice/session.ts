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
    return (
        ({ all: 'deckEmpty', due: 'practiceDueEmpty', review: 'practiceReviewEmpty', slow: 'practiceSlowEmpty' } as Record<string, string>)[
            mode
        ] ?? 'deckEmpty'
    );
}

/** Speech recognition error codes (expo-speech-recognition, same names as the Web Speech API) → message keys. */
export function speechErrorKey(code: string): string {
    if (code === 'not-allowed' || code === 'service-not-allowed') return 'microphoneBlocked';
    if (code === 'no-speech' || code === 'speech-timeout') return 'speechNoResult';
    if (code === 'language-not-supported') return 'speechLanguageUnsupported';
    return 'speechError';
}

// After a check, "Next card" waits while the expected answer is spoken (useAnswerLock.js). The wait starts from
// an estimate of how long the answer takes to say, then follows the real audio once it plays.
export const minEstimateMs = 1_500;
export const maxEstimateMs = 6_000;
export const maxLockMs = 8_000;
export const endPaddingMs = 500;

/** Vowel groups approximate syllables; words and pauses add the gaps a voice leaves between them. */
export function estimateSpeechMs(text: string): number {
    const words = String(text || '')
        .trim()
        .split(/\s+/)
        .filter(Boolean);
    if (!words.length) return minEstimateMs;
    const plain = words.join(' ').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
    const syllables = words.reduce((count, word) => {
        const groups =
            word
                .normalize('NFD')
                .replace(/\p{M}/gu, '')
                .toLowerCase()
                .match(/[aeiouy]+/g)?.length ?? 0;
        return count + Math.max(1, groups);
    }, 0);
    const pauses = (plain.match(/[,;:.!?…]/g) || []).length;
    const estimate = 400 + syllables * 260 + words.length * 80 + pauses * 300;
    return Math.min(maxEstimateMs, Math.max(minEstimateMs, estimate));
}

type BannerResult = { passed: boolean; skipped?: boolean; typingVerdict?: string; correctAnswer: string };

/**
 * The expected-answer banner (PracticeSession.vue answerBanner): which message, and whether it is the green
 * (passed) or orange version. None after a pass whose typing only missed accents: the accent hint says it.
 */
export function answerBannerKey(result: BannerResult, guest: boolean): string | null {
    if (!result.correctAnswer) return null;
    if (result.skipped && !guest) return 'skippedAnswer';
    if (!result.passed) return guest ? 'guestExpectedAnswer' : 'expectedAnswerSaved';
    if (result.typingVerdict !== 'accent') return 'expectedAnswerIs';
    return null;
}

/** Splits a message around its {answer} so the answer can sit in a badge. */
export function splitAroundAnswer(message: (params: Record<string, string>) => string): [string, string] {
    const marker = '\u0000';
    const [before, after = ''] = message({ answer: marker }).split(marker);
    return [before, after];
}

/** "Back in today's review", "Next review tomorrow", "Next review in N days"; null without a schedule (guests). */
export function nextReviewMessage(days: number | null | undefined): { key: string; params?: Record<string, number> } | null {
    if (typeof days !== 'number') return null;
    if (days === 0) return { key: 'nextReviewToday' };
    return days === 1 ? { key: 'nextReviewOneDay' } : { key: 'nextReviewDays', params: { count: days } };
}

type Translate = (key: string, params?: Record<string, string | number>) => string;

/** What finishing a full run returned (DeckSessionResult), as far as the summary line needs it. */
export type DeckScoreSummary = {
    score: number;
    passed: number;
    ranked: boolean;
    rank: number;
    total: number;
    ahead: { displayName: string; score: number } | null;
};

/**
 * PracticeSession.vue deckScoreText: the run's deck score and place, then who the learner passed and what it
 * takes to pass the next one up. Learners off the leaderboard only see their score.
 */
export function deckScoreLines(t: Translate, score: DeckScoreSummary): { main: string; detail: string } {
    if (!score.ranked) return { main: t('deckScoreOnly', { score: score.score }), detail: '' };
    const main =
        score.total === 1
            ? t('deckScoreFirstScore', { score: score.score })
            : t('deckScoreLine', { score: score.score, rank: score.rank, total: score.total });
    const details: string[] = [];
    if (score.passed === 1) details.push(t('deckScorePassedOne'));
    if (score.passed > 1) details.push(t('deckScorePassed', { count: score.passed }));
    if (score.ahead) details.push(t('deckScoreBehind', { gap: score.ahead.score - score.score + 1, name: score.ahead.displayName }));
    else if (score.total > 1) details.push(t('deckScoreTop'));
    return { main, detail: details.join(' ') };
}

import { translate } from '@/i18n/translate';

import {
    deckScoreLines,
    emptySessionKey,
    finishHeadlineKey,
    formatTimer,
    padCount,
    scorePercent,
    shuffle,
    speechErrorKey,
} from '../session';

describe('practice session helpers', () => {
    it('shuffles into a new array holding the same cards', () => {
        const cards = [1, 2, 3, 4, 5];
        const shuffled = shuffle(cards);
        expect(shuffled).not.toBe(cards);
        expect([...shuffled].sort()).toEqual(cards);
        // With random() → 0 every element swaps with the first: a deterministic Fisher–Yates check.
        expect(shuffle([1, 2, 3], () => 0)).toEqual([2, 3, 1]);
    });

    it('formats timers and counters like the web', () => {
        expect(formatTimer(0)).toBe('00:00');
        expect(formatTimer(65)).toBe('01:05');
        expect(formatTimer(-4)).toBe('00:00');
        expect(padCount(7)).toBe('07');
        expect(padCount(120)).toBe('120');
    });

    it('scores the session and picks the headline', () => {
        expect(scorePercent(2, 3)).toBe(67);
        expect(scorePercent(0, 0)).toBe(0);
        expect(finishHeadlineKey(100)).toBe('finishPerfect');
        expect(finishHeadlineKey(70)).toBe('finishGreat');
        expect(finishHeadlineKey(69)).toBe('finishKeepGoing');
    });

    it('explains an empty session by mode', () => {
        expect(emptySessionKey('all', false)).toBe('deckEmpty');
        expect(emptySessionKey('review', false)).toBe('practiceReviewEmpty');
        expect(emptySessionKey('slow', false)).toBe('practiceSlowEmpty');
        expect(emptySessionKey('review', true)).toBe('imagePracticeEmpty');
    });

    it('maps recognizer errors to the web messages', () => {
        expect(speechErrorKey('not-allowed')).toBe('microphoneBlocked');
        expect(speechErrorKey('no-speech')).toBe('speechNoResult');
        expect(speechErrorKey('language-not-supported')).toBe('speechLanguageUnsupported');
        expect(speechErrorKey('network')).toBe('speechError');
    });
});

describe('practice v2 helpers', () => {
    const { answerBannerKey, estimateSpeechMs, nextReviewMessage, splitAroundAnswer } = jest.requireActual('../session');

    it('estimates how long an answer takes to say, within the bounds of useAnswerLock.js', () => {
        expect(estimateSpeechMs('')).toBe(1_500);
        expect(estimateSpeechMs('merci')).toBe(1_500);
        // 400 + 8 syllables (je·vou·drais·un·ca·fé·mer·ci) × 260 + 5 words × 80 + 1 pause × 300
        expect(estimateSpeechMs('je voudrais un café, merci')).toBe(400 + 8 * 260 + 5 * 80 + 300);
        expect(estimateSpeechMs('a '.repeat(40))).toBe(6_000);
    });

    it('picks the expected-answer banner like PracticeSession.vue', () => {
        const result = { passed: false, correctAnswer: 'merci' };
        expect(answerBannerKey({ ...result, skipped: true }, false)).toBe('skippedAnswer');
        expect(answerBannerKey(result, false)).toBe('expectedAnswerSaved');
        expect(answerBannerKey(result, true)).toBe('guestExpectedAnswer');
        expect(answerBannerKey({ ...result, passed: true, typingVerdict: 'exact' }, false)).toBe('expectedAnswerIs');
        expect(answerBannerKey({ ...result, passed: true, typingVerdict: 'accent' }, false)).toBeNull();
    });

    it('splits a message around its answer and names the next review', () => {
        expect(splitAroundAnswer(({ answer }: { answer: string }) => `${answer} is the expected answer.`)).toEqual([
            '',
            ' is the expected answer.',
        ]);
        expect(nextReviewMessage(null)).toBeNull();
        expect(nextReviewMessage(1)).toEqual({ key: 'nextReviewOneDay' });
        expect(nextReviewMessage(5)).toEqual({ key: 'nextReviewDays', params: { count: 5 } });
    });
});

describe('deck score line', () => {
    const t = (key: string, params?: Record<string, string | number>) => translate('en', key, params);
    const score = { score: 105, passed: 0, ranked: true, rank: 3, total: 8, ahead: { displayName: 'Léa', score: 120 } };

    it('gives the place and what takes the next one', () => {
        expect(deckScoreLines(t, score)).toEqual({ main: 'Deck score: 105 pts · #3 of 8', detail: '16 more points takes Léa’s place.' });
        expect(deckScoreLines(t, { ...score, passed: 2 }).detail).toBe(
            'You took the place of 2 learners. 16 more points takes Léa’s place.',
        );
        expect(deckScoreLines(t, { ...score, rank: 1, ahead: null, passed: 1 }).detail).toBe(
            'You took the place of 1 learner. You are first on this deck.',
        );
    });

    it('marks the first score, and only shows the score off the leaderboard', () => {
        expect(deckScoreLines(t, { ...score, rank: 1, total: 1, ahead: null })).toEqual({
            main: 'Deck score: 105 pts · the first score on this deck',
            detail: '',
        });
        expect(deckScoreLines(t, { ...score, ranked: false })).toEqual({ main: 'Deck score: 105 pts', detail: '' });
    });
});

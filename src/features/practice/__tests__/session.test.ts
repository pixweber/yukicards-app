import { emptySessionKey, finishHeadlineKey, formatTimer, padCount, scorePercent, shuffle, speechErrorKey } from '../session';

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

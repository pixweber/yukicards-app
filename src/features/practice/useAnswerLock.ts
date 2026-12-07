import { useCallback, useEffect, useRef, useState } from 'react';

import { endPaddingMs, estimateSpeechMs, maxLockMs } from './session';

/**
 * Port of useAnswerLock.js: after a check, "Next card" waits while the expected answer is spoken, so the
 * learner hears it out. It starts from an estimate, follows the real audio once it plays, never outlasts
 * maxLockMs, and anything that stops the audio ends it at once.
 */
export function useAnswerLock() {
    const [remainingMs, setRemainingMs] = useState(0);
    const deadline = useRef(0);
    const hardDeadline = useRef(0);
    const timer = useRef<ReturnType<typeof setInterval> | undefined>(undefined);

    const release = useCallback(() => {
        clearInterval(timer.current);
        timer.current = undefined;
        deadline.current = 0;
        hardDeadline.current = 0;
        setRemainingMs(0);
    }, []);

    const tick = useCallback(() => {
        const left = Math.max(0, Math.min(deadline.current, hardDeadline.current) - Date.now());
        setRemainingMs(left);
        if (left <= 0) release();
    }, [release]);

    const start = useCallback(
        (text: string) => {
            release();
            const now = Date.now();
            hardDeadline.current = now + maxLockMs;
            deadline.current = now + estimateSpeechMs(text);
            timer.current = setInterval(tick, 200);
            tick();
        },
        [release, tick],
    );

    /** The audio is playing and its length is known: wait for exactly what is left of it. */
    const followAudio = useCallback(
        (secondsLeft: number) => {
            if (!timer.current || !Number.isFinite(secondsLeft)) return;
            deadline.current = Date.now() + Math.max(0, secondsLeft) * 1_000 + endPaddingMs;
            tick();
        },
        [tick],
    );

    useEffect(() => () => clearInterval(timer.current), []);

    return { locked: remainingMs > 0, secondsLeft: Math.ceil(remainingMs / 1_000), start, followAudio, release };
}

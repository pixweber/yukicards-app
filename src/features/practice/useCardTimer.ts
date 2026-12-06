import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * The per-card "mm:ss" timer (PracticeSession.vue startCardTimer/stopCardTimer): it restarts from zero
 * for each new card (`cardKey`), ticks every second while `running`, and freezes once the answer is checked.
 * `secondsNow()` gives the exact elapsed time to send with the answer.
 */
export function useCardTimer(cardKey: string | number, running: boolean) {
    const [elapsed, setElapsed] = useState(0);
    const [timedCard, setTimedCard] = useState(cardKey);
    const startedAt = useRef(0);

    // A new card starts at 00:00 (adjusting state during render, as React recommends for prop changes).
    if (timedCard !== cardKey) {
        setTimedCard(cardKey);
        setElapsed(0);
    }

    useEffect(() => {
        startedAt.current = Date.now();
    }, [cardKey]);

    useEffect(() => {
        if (!running) return;
        const tick = setInterval(() => setElapsed(Math.floor((Date.now() - startedAt.current) / 1000)), 1000);
        return () => clearInterval(tick);
    }, [running, cardKey]);

    const secondsNow = useCallback(() => Math.max(0, Math.floor((Date.now() - startedAt.current) / 1000)), []);

    return { elapsed, secondsNow };
}

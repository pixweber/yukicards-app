import { useSyncExternalStore } from 'react';

// Port of ../yuki-cards/assets/toast.js: short confirmations at the bottom of the screen, so a result is seen
// even when the form's own alert is scrolled away. Inline alerts stay; a toast only repeats them.
export type Toast = { id: number; message: string; tone: 'success' | 'error' };

const LIMIT = 3;
const DURATION = 4_000;
let nextId = 1;
let toasts: Toast[] = [];
const timers = new Map<number, ReturnType<typeof setTimeout>>();
const listeners = new Set<() => void>();

function emit(next: Toast[]) {
    toasts = next;
    listeners.forEach((listener) => listener());
}

function schedule(item: Toast) {
    clearTimeout(timers.get(item.id));
    timers.set(
        item.id,
        setTimeout(() => dismissToast(item.id), item.tone === 'error' ? DURATION * 2 : DURATION),
    );
}

function push(message: string, tone: Toast['tone']) {
    const text = String(message || '').trim();
    if (!text) return;
    // The same message again restarts its timer instead of stacking a copy.
    const existing = toasts.find((item) => item.message === text && item.tone === tone);
    if (existing) {
        schedule(existing);
        return;
    }
    const item = { id: nextId++, message: text, tone };
    let next = [...toasts, item];
    while (next.length > LIMIT) {
        clearTimeout(timers.get(next[0].id));
        timers.delete(next[0].id);
        next = next.slice(1);
    }
    emit(next);
    schedule(item);
}

export function dismissToast(id: number): void {
    clearTimeout(timers.get(id));
    timers.delete(id);
    if (toasts.some((item) => item.id === id)) emit(toasts.filter((item) => item.id !== id));
}

/** Removes every toast (tests, sign-out). */
export function clearToasts(): void {
    timers.forEach((timer) => clearTimeout(timer));
    timers.clear();
    if (toasts.length) emit([]);
}

export const toast = (message: string): void => push(message, 'success');
export const toastError = (message: string): void => push(message, 'error');

function subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
}

export function useToasts(): Toast[] {
    return useSyncExternalStore(subscribe, () => toasts);
}

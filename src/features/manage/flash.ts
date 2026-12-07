import { useSyncExternalStore } from 'react';

import { toast, toastError } from '@/features/feedback/toast';

/**
 * The backoffice's notices ("Deck created.", "Card deleted.") survive navigation like the web's flash
 * messages: a screen posts one for itself or for the screen it goes to ('list', or a deck id), and only
 * that screen shows it, until the next message or `clearFlash`.
 */
export type FlashTarget = 'list' | number;
export type Flash = { target: FlashTarget; tone: 'success' | 'error'; key: string; params?: Record<string, string | number> };

let current: Flash | null = null;
const listeners = new Set<() => void>();

export function setFlash(flash: Flash | null): void {
    current = flash;
    listeners.forEach((listener) => listener());
}

export const clearFlash = (): void => setFlash(null);

function subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
}

/** The message for `target`, if the latest one is addressed to it. */
export function useFlash(target: FlashTarget): Flash | null {
    const flash = useSyncExternalStore(subscribe, () => current);
    return flash && flash.target === target ? flash : null;
}

type Translate = (key: string, params?: Record<string, string | number>) => string;

/** A notice that also shows as a toast, as the inline one is often scrolled out of view (DeckEditor.vue run()). */
export function postFlash(flash: Flash, t: Translate): void {
    setFlash(flash);
    if (flash.tone === 'success') toast(t(flash.key, flash.params));
    else toastError(flash.key);
}

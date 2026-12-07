import AsyncStorage from '@react-native-async-storage/async-storage';
import { getLocales } from 'expo-localization';
import { useSyncExternalStore } from 'react';

import { ApiError } from '@/api/client';
import { activateLearningPair, addLearningPair, removeLearningPair, skipLearningOnboarding } from '@/api/learning';
import type { DeckLevel, LearningPair, LearningState } from '@/api/types';
import { languages } from '@/utils/languages';

// Port of ../yuki-cards/assets/learningLanguages.js: the language pairs the learner studies. Signed-in learners
// keep them on their account (/api/me → user.learning, /api/me/languages); guests keep them on this phone.
// The active pair is the default deck filter on My decks, the Decks tab and Home's trending decks.
export const GUEST_STORAGE_KEY = 'yukicards.learningLanguages';
const MAX_GUEST_PAIRS = 12;
const empty = (): LearningState => ({ languages: [], onboardingNeeded: false, suggestion: null });

/** Regional English variants share one entry, like the deck filters. */
export const learnableLanguages = languages.filter((language) => language.code !== 'en-GB');

let state: LearningState = empty();
// True while nobody is signed in: the actions below then work on the phone's storage instead of the API.
let guest = true;
const listeners = new Set<() => void>();

function publish(next: LearningState) {
    state = next;
    listeners.forEach((listener) => listener());
}

/** Signed in: the pairs from the account (GET /api/me). */
export function setLearning(data: LearningState | null | undefined): void {
    guest = false;
    publish({ ...empty(), ...(data ?? {}) });
}

type StoredPair = { from: string; to: string; level: DeckLevel | null; active: boolean };

async function readGuestPairs(): Promise<LearningPair[]> {
    try {
        const stored: unknown = JSON.parse((await AsyncStorage.getItem(GUEST_STORAGE_KEY)) || '[]');
        if (!Array.isArray(stored)) return [];
        const pairs = stored
            .filter((pair): pair is StoredPair => pair && typeof pair.from === 'string' && typeof pair.to === 'string')
            .slice(0, MAX_GUEST_PAIRS)
            .map((pair) => ({
                id: `guest:${pair.from}:${pair.to}`,
                from: pair.from,
                to: pair.to,
                level: typeof pair.level === 'string' ? pair.level : null,
                active: Boolean(pair.active),
            }));
        if (pairs.length && !pairs.some((pair) => pair.active)) pairs[pairs.length - 1].active = true;
        return pairs;
    } catch {
        return [];
    }
}

async function writeGuestPairs(pairs: LearningPair[]): Promise<LearningState> {
    publish({ ...empty(), languages: pairs });
    try {
        if (pairs.length) {
            const stored = pairs.map(({ from, to, level, active }) => ({ from, to, level, active }));
            await AsyncStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(stored));
        } else {
            await AsyncStorage.removeItem(GUEST_STORAGE_KEY);
        }
    } catch {
        // Storage failed: the pairs still last until the app is closed.
    }
    return state;
}

/** Signed out: the pairs saved on this phone. */
export async function setGuestLearning(): Promise<void> {
    guest = true;
    publish(empty());
    const pairs = await readGuestPairs();
    if (guest) publish({ ...empty(), languages: pairs });
}

/**
 * On sign-in, a new account (never asked about languages) takes over the pairs the visitor picked as a guest,
 * so they are not asked again. The phone's copy is then cleared.
 */
export async function importGuestLearning(): Promise<void> {
    const pairs = await readGuestPairs();
    if (!pairs.length || !state.onboardingNeeded || state.languages.length) return;
    // Adding a pair makes it active, so the guest's active pair goes last.
    const ordered = [...pairs.filter((pair) => !pair.active), ...pairs.filter((pair) => pair.active)];
    try {
        for (const pair of ordered) await addLearningLanguage({ from: pair.from, to: pair.to, level: pair.level });
        await AsyncStorage.removeItem(GUEST_STORAGE_KEY);
    } catch {
        // Whatever was not imported stays on the phone; the learner can add it from the switcher.
    }
}

const baseLanguage = (code: string) => String(code).split('-')[0];

function guestAdd({ from, to, level }: { from: string; to: string; level: DeckLevel | null }) {
    const supported = (code: string) => languages.some((language) => language.code === code);
    if (!supported(from) || !supported(to)) throw new ApiError('unsupportedDeckLanguage', 400);
    if (baseLanguage(from) === baseLanguage(to)) throw new ApiError('sameLearningLanguages', 400);
    const pairs = state.languages.map((pair) => ({ ...pair, active: false }));
    const existing = pairs.find((pair) => pair.from === from && pair.to === to);
    if (existing) {
        existing.active = true;
        existing.level = level || existing.level;
    } else {
        if (pairs.length >= MAX_GUEST_PAIRS) throw new ApiError('tooManyLearningLanguages', 400);
        pairs.push({ id: `guest:${from}:${to}`, from, to, level: level || null, active: true });
    }
    return writeGuestPairs(pairs);
}

function guestRemove(id: LearningPair['id']) {
    const removed = state.languages.find((pair) => pair.id === id);
    const pairs = state.languages.filter((pair) => pair.id !== id);
    if (removed?.active && pairs.length) pairs[pairs.length - 1] = { ...pairs[pairs.length - 1], active: true };
    return writeGuestPairs(pairs);
}

async function update(promise: Promise<LearningState>): Promise<LearningState> {
    const data = await promise;
    publish({ ...state, ...data, suggestion: null });
    return state;
}

export const addLearningLanguage = (pair: { from: string; to: string; level: DeckLevel | null }) =>
    guest ? guestAdd(pair) : update(addLearningPair(pair));
export const activateLearningLanguage = (id: LearningPair['id']) =>
    guest
        ? writeGuestPairs(state.languages.map((pair) => ({ ...pair, active: pair.id === id })))
        : update(activateLearningPair(Number(id)));
export const removeLearningLanguage = (id: LearningPair['id']) => (guest ? guestRemove(id) : update(removeLearningPair(Number(id))));
export const skipLanguageOnboarding = async () => (guest ? state : update(skipLearningOnboarding()));

/** The language the learner most likely speaks: the phone's languages, then the interface language. */
export function guessSpokenLanguage(interfaceLocale: string): string {
    let tags: string[] = [];
    try {
        tags = getLocales().map((item) => item.languageTag);
    } catch {
        // No device locales: use the interface language.
    }
    for (const tag of [...tags, interfaceLocale]) {
        const base = String(tag).toLowerCase().split('-')[0];
        const match = learnableLanguages.find((language) => language.code.toLowerCase().split('-')[0] === base);
        if (match) return match.code;
    }
    return 'en-US';
}

function subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
}

export const learningState = (): LearningState => state;

export function useLearning(): { learning: LearningState; activePair: LearningPair | null } {
    const learning = useSyncExternalStore(subscribe, learningState);
    return { learning, activePair: learning.languages.find((pair) => pair.active) ?? null };
}

/** Tests: back to a fresh guest with nothing loaded. */
export function resetLearning(): void {
    guest = true;
    publish(empty());
}

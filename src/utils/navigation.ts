import { router } from 'expo-router';

import type { DeckSummary, PracticeMode } from '@/api/types';

/** Opens a practice session (web route /decks/:id/practice?mode=…). */
export function openPractice(deck: Pick<DeckSummary, 'id'>, mode: PracticeMode = 'all'): void {
    router.push({ pathname: '/decks/[id]/practice', params: { id: deck.id, mode } });
}

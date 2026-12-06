import { request } from './client';
import type { Leaderboard, LeaderboardBoard, LeaderboardPeriod } from './types';

export type LeaderboardFilters = { board: LeaderboardBoard; period: LeaderboardPeriod; language: string };

/** Public: guests get the rankings, a signed-in learner also gets `me`. */
export function fetchLeaderboard({ board, period, language }: LeaderboardFilters): Promise<Leaderboard> {
    const query = new URLSearchParams({ board, period });
    if (language) query.set('language', language);
    return request<Leaderboard>(`/api/leaderboard?${query.toString()}`);
}

/** Opt out of (or back into) the public leaderboard. */
export function setLeaderboardVisibility(visible: boolean): Promise<{ visible: boolean }> {
    return request<{ visible: boolean }>('/api/leaderboard/visibility', { method: 'PUT', body: { visible } });
}

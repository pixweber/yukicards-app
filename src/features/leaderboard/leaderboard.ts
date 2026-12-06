import type { LeaderboardFilters } from '@/api/leaderboard';
import type { Leaderboard, LeaderboardBoard, LeaderboardEntry, LeaderboardPeriod } from '@/api/types';

// The logic of LeaderboardPage.vue and LeaderboardAvatar.vue, kept out of the screen so it is unit-tested.

type Translate = (key: string, params?: Record<string, string | number>) => string;

export const BOARDS: { value: LeaderboardBoard; label: string }[] = [
    { value: 'points', label: 'leaderboardBoardPoints' },
    { value: 'accuracy', label: 'leaderboardBoardAccuracy' },
    { value: 'streak', label: 'leaderboardBoardStreak' },
];
export const PERIODS: { value: LeaderboardPeriod; label: string }[] = [
    { value: 'week', label: 'leaderboardPeriodWeek' },
    { value: 'month', label: 'leaderboardPeriodMonth' },
    { value: 'all', label: 'leaderboardPeriodAll' },
];

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

/** Filters live in the link (/leaderboard?board=…&period=…&language=…), so a shared link opens the same ranking. */
export function parseFilters(params: Record<string, string | string[] | undefined>): LeaderboardFilters {
    const board = first(params.board);
    const period = first(params.period);
    const language = first(params.language);
    return {
        board: BOARDS.some((item) => item.value === board) ? (board as LeaderboardBoard) : 'points',
        period: PERIODS.some((item) => item.value === period) ? (period as LeaderboardPeriod) : 'week',
        language: language && /^[a-z]{2,3}(-[A-Z]{2})?$/.test(language) ? language : '',
    };
}

/** The learner's tier badge in the list. */
export function tierKey(rank: number): string {
    if (rank <= 10) return 'leaderboardTop10';
    if (rank <= 50) return 'leaderboardTop50';
    return 'leaderboardTop100';
}

// Podium avatar colours, picked from the name so a learner keeps the same colour from week to week.
const palette = ['#dcecff', '#e0f8ec', '#fff4e6', '#f3e8ff', '#ffe8ef', '#e5f6f8', '#fdf2d0', '#e9edf5'];
const inks = ['#005bc4', '#176743', '#8a3d06', '#6b3fa0', '#a12e46', '#0f6470', '#7a5b00', '#3c4f66'];

export function avatarColors(name: string): { background: string; color: string } {
    const index = Array.from(name).reduce((sum, character) => (sum * 31 + character.codePointAt(0)!) >>> 0, 7) % palette.length;
    return { background: palette[index], color: inks[index] };
}

/** First letters of the first and last words ("Gia Ngọc" → "GN"). */
export function avatarInitials(name: string): string {
    const words = name.trim().split(/\s+/).filter(Boolean);
    if (!words.length) return '?';
    const letters = words.length === 1 ? [words[0]] : [words[0], words[words.length - 1]];
    return letters.map((word) => Array.from(word)[0].toLocaleUpperCase()).join('');
}

/** The value the board ranks by. */
export function primaryValue(t: Translate, board: LeaderboardBoard, entry: LeaderboardEntry, format: (value: number) => string): string {
    if (board === 'accuracy') return t('leaderboardAccuracyValue', { count: entry.accuracy ?? 0 });
    if (board === 'streak') return t('leaderboardStreakDays', { count: entry.streak });
    return t('leaderboardPoints', { count: format(entry.points) });
}

/** The smaller values under it (accuracy on the points board, answers on the accuracy board). */
export function secondaryValues(
    t: Translate,
    board: LeaderboardBoard,
    entry: LeaderboardEntry,
    format: (value: number) => string,
): string[] {
    if (board === 'points' && entry.accuracy !== null) return [t('leaderboardAccuracyValue', { count: entry.accuracy })];
    if (board === 'accuracy') return [t('leaderboardAnswers', { count: format(entry.attempts) })];
    return [];
}

export function movementLabel(t: Translate, entry: LeaderboardEntry): string {
    if (entry.isNew) return t('leaderboardNewEntryLabel');
    if ((entry.movement ?? 0) > 0) return t('leaderboardMovedUp', { count: entry.movement! });
    if ((entry.movement ?? 0) < 0) return t('leaderboardMovedDown', { count: -entry.movement! });
    return t('leaderboardNoMove');
}

/** The line under the filters for boards with an entry condition. */
export function boardNote(t: Translate, board: LeaderboardBoard, data: Leaderboard | undefined): string {
    if (board === 'accuracy') return t('leaderboardAccuracyNote', { count: data?.rules.accuracyMinAttempts ?? 50 });
    if (board === 'streak') return t('leaderboardStreakNote', { count: data?.rules.streakDailyAttempts ?? 10 });
    return '';
}

/** What it takes to climb: qualify, keep the streak, pass the next learner, or enter the top 100. */
export function standingHint(t: Translate, board: LeaderboardBoard, data: Leaderboard, format: (value: number) => string): string {
    const standing = data.me;
    if (!standing || !standing.visible || standing.excluded) return '';
    if (board === 'accuracy' && standing.attemptsToQualify > 0) return t('leaderboardQualify', { count: standing.attemptsToQualify });
    if (board === 'streak') {
        return t(standing.streak > 0 ? 'leaderboardKeepStreak' : 'leaderboardStreakHint', { count: data.rules.streakDailyAttempts });
    }
    if (standing.rank === 1) return t('leaderboardFirst');
    if (standing.next) return t('leaderboardToNext', { points: format(standing.next.points), name: standing.next.displayName });
    if (standing.pointsToTop) return t('leaderboardToTop', { points: format(standing.pointsToTop) });
    return '';
}

/** Second, first, third: the winner stands in the middle. */
export function podiumOrder(entries: LeaderboardEntry[]): LeaderboardEntry[] {
    const podium = entries.slice(0, 3);
    return [podium[1], podium[0], podium[2]].filter((entry): entry is LeaderboardEntry => Boolean(entry));
}

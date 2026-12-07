import { useQuery } from '@tanstack/react-query';

import { fetchNotifications } from '@/api/reminders';
import type { AppNotification, NotificationDeck } from '@/api/types';

export const notificationsKey = ['notifications'] as const;

type Translate = (key: string, params?: Record<string, string | number>) => string;

export function useNotifications(enabled: boolean) {
    return useQuery({ queryKey: notificationsKey, queryFn: fetchNotifications, enabled, refetchOnWindowFocus: true });
}

/** "9+" past nine, like the web bell's badge. */
export const badgeLabel = (unread: number) => (unread > 9 ? '9+' : String(unread));

/** Leaderboard news (CompetitionNudges): someone took the learner's place on a deck, or the Monday recap. */
export const isCompetition = (item: AppNotification) => item.type === 'overtaken' || item.type === 'weekly_recap';

/** Points needed on top of the learner's deck score to take their place back (CompetitionNudges::gap). */
export const deckGap = (deck: NotificationDeck) => Math.max(1, (deck.rivalScore ?? 0) - (deck.userScore ?? 0) + 1);

function competitionTitle(t: Translate, item: AppNotification): string {
    if (item.type === 'weekly_recap') {
        return item.data.rank ? t('notificationRecapRank', { rank: item.data.rank }) : t('notificationRecapNew');
    }
    const decks = item.data.decks ?? [];
    if (decks.length > 1) return t('notificationOvertakenDecks', { count: decks.length });
    const [deck] = decks;
    if (!deck) return '';
    const rivals = deck.rivalCount ?? 1;
    const key = rivals > 2 ? 'notificationOvertakenMore' : rivals === 2 ? 'notificationOvertakenOne' : 'notificationOvertaken';
    return t(key, { rival: deck.rival ?? '', deck: deck.title, more: rivals - 1 });
}

function competitionDetail(t: Translate, item: AppNotification): string {
    if (item.type === 'weekly_recap') {
        return item.data.winner
            ? t('notificationRecapWinner', { winner: item.data.winner.displayName, points: item.data.winner.points })
            : t('notificationRecapNoWinner');
    }
    const decks = item.data.decks ?? [];
    return decks.length === 1 ? t('notificationOvertakenGap', { gap: deckGap(decks[0]) }) : '';
}

/** Decks where the learner's place was taken, one line each, when there are several (one is named in the title). */
export function takenDecks(item: AppNotification): NotificationDeck[] {
    const decks = isCompetition(item) ? (item.data.decks ?? []) : [];
    return item.type === 'weekly_recap' || decks.length > 1 ? decks : [];
}

/** NotificationBell.vue title(): today's reminder follows the learner's reviews (the server refreshes it). */
export function notificationTitle(t: Translate, item: AppNotification): string {
    if (isCompetition(item)) return competitionTitle(t, item);
    if (item.type !== 'reminder') return '';
    const { dueCount = 0, streakDays = 0 } = item.data;
    if (item.done) return t('notificationReminderDone');
    if (dueCount === 1) return t('notificationReminderDueOne');
    if (dueCount > 1) return t('notificationReminderDue', { count: dueCount });
    return t('notificationReminderStreak', { count: streakDays });
}

export function notificationDetail(t: Translate, item: AppNotification): string {
    if (isCompetition(item)) return competitionDetail(t, item);
    if (item.type !== 'reminder') return '';
    const { dueCount = 0, decks = [] } = item.data;
    if (item.done) {
        if (!dueCount) return t('notificationReminderAllDone');
        return dueCount === 1 ? t('notificationReminderLeftOne') : t('notificationReminderLeft', { count: dueCount });
    }
    return decks.length ? '' : t('notificationReminderStreakLead');
}

/** Decks with cards due, one line each, while today's reminder is still open. */
export const dueDecks = (item: AppNotification) => (item.type !== 'reminder' || item.done ? [] : (item.data.decks ?? []));

/** 'today', 'yesterday' or a short date, for a Y-m-d day or an ISO time. */
export function relativeDay(value: string, locale: string, now = new Date()): string {
    const day = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T12:00:00`) : new Date(value);
    const yesterday = new Date(now);
    yesterday.setDate(now.getDate() - 1);
    if (day.toDateString() === now.toDateString()) return 'today';
    if (day.toDateString() === yesterday.toDateString()) return 'yesterday';
    return day.toLocaleDateString(locale, { day: 'numeric', month: 'short' });
}

const itemDay = (item: AppNotification) => item.day ?? item.createdAt;

export function notificationWhen(t: Translate, item: AppNotification, locale: string, now?: Date): string {
    const label = relativeDay(itemDay(item), locale, now);
    if (label === 'today') return t('notificationToday');
    if (label === 'yesterday') return t('notificationYesterday');
    return label;
}

/** Missed days folded into today's reminder: "Since yesterday" rather than "Today". */
export function notificationSince(t: Translate, item: AppNotification, locale: string, now?: Date): string {
    if (!item.data.since || item.done || !((item.data.dueCount ?? 0) > 0) || relativeDay(itemDay(item), locale, now) !== 'today') return '';
    const label = relativeDay(item.data.since, locale, now);
    if (label === 'yesterday') return t('notificationSinceYesterday');
    return label === 'today' ? '' : t('notificationSince', { date: label });
}

/**
 * Where a notification leads: a reminder opens today's due cards of its only deck, otherwise My decks; a taken
 * place opens a full run of the deck easiest to take back (listed first); the recap opens the leaderboard.
 */
export function notificationTarget(
    item: AppNotification,
    locale: string,
    now?: Date,
): { deckId: number; mode: 'due' | 'all' } | 'decks' | 'leaderboard' | null {
    if (item.type === 'weekly_recap') return 'leaderboard';
    if (item.type === 'overtaken') {
        const [deck] = item.data.decks ?? [];
        return deck ? { deckId: deck.deckId, mode: 'all' } : null;
    }
    if (item.type !== 'reminder') return null;
    const decks = item.data.decks ?? [];
    if (relativeDay(itemDay(item), locale, now) === 'today' && (item.data.dueCount ?? 0) > 0 && decks.length === 1) {
        return { deckId: decks[0].deckId, mode: 'due' };
    }
    return 'decks';
}

/**
 * A push's url (PracticeReminders::pushPayload), e.g. /decks/4/practice?mode=due&notification=9 or /decks?from=push:
 * the in-app path to open, and the notification to mark read.
 */
export function parsePushUrl(url: unknown): { path: string; notificationId: number | null } | null {
    if (typeof url !== 'string' || !url.startsWith('/')) return null;
    const [pathname, query = ''] = url.split('?');
    let notificationId: number | null = null;
    const kept = query
        .split('&')
        .filter(Boolean)
        .filter((pair) => {
            const [key, value = ''] = pair.split('=');
            if (key === 'notification') notificationId = /^\d+$/.test(value) ? Number(value) : null;
            return key !== 'notification' && key !== 'from';
        });
    const rest = kept.join('&');
    return { path: rest ? `${pathname}?${rest}` : pathname, notificationId };
}

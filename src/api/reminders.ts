import { request } from './client';
import type { NotificationList, ReminderSettings } from './types';

/** GET /api/reminders/settings: the reminder hour and which channels are available. */
export function fetchReminderSettings(): Promise<ReminderSettings> {
    return request<ReminderSettings>('/api/reminders/settings');
}

/** PUT /api/reminders/time: an hour between the quiet hours, or null for the recommended one. */
export function setReminderHour(hour: number | null): Promise<ReminderSettings> {
    return request<ReminderSettings>('/api/reminders/time', { method: 'PUT', body: { hour } });
}

/** PUT /api/reminders/competition: leaderboard news on or off (it replaces that day's reminder). */
export function setCompetitionNews(enabled: boolean): Promise<ReminderSettings> {
    return request<ReminderSettings>('/api/reminders/competition', { method: 'PUT', body: { enabled } });
}

/** GET /api/notifications: the latest notifications and the unread count. */
export function fetchNotifications(): Promise<NotificationList> {
    return request<NotificationList>('/api/notifications');
}

export async function markNotificationRead(id: number): Promise<number> {
    return (await request<{ unread: number }>(`/api/notifications/${id}/read`, { method: 'POST' })).unread;
}

export async function markAllNotificationsRead(): Promise<void> {
    await request('/api/notifications/read-all', { method: 'POST' });
}

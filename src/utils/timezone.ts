import { getCalendars } from 'expo-localization';

/**
 * The phone's IANA time zone ("Europe/Paris"), sent with answers, the Today panel and reminders so the
 * server counts days (streaks, cards due) in the learner's own day, like the web's Intl time zone. '' if unknown.
 */
export function deviceTimezone(): string {
    try {
        const zone = getCalendars()[0]?.timeZone;
        if (zone) return zone;
    } catch {
        // Fall through to Intl.
    }
    try {
        return Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    } catch {
        return '';
    }
}

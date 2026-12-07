// Ported from ../yuki-cards/assets/vue/components/dashboard/DeckDetail.vue.

type RelativeUnit = 'second' | 'minute' | 'hour' | 'day';

/** "3 minutes ago", "yesterday"… in the interface language. */
export function relativeTime(createdAt: string, now: number, locale: string): string {
    const elapsedSeconds = Math.round((new Date(createdAt).getTime() - now) / 1000);
    const [value, unit]: [number, RelativeUnit] =
        Math.abs(elapsedSeconds) < 60
            ? [elapsedSeconds, 'second']
            : Math.abs(elapsedSeconds) < 3_600
              ? [Math.round(elapsedSeconds / 60), 'minute']
              : Math.abs(elapsedSeconds) < 86_400
                ? [Math.round(elapsedSeconds / 3_600), 'hour']
                : [Math.round(elapsedSeconds / 86_400), 'day'];
    return formatRelative(value, unit, locale, 'auto');
}

function formatRelative(value: number, unit: RelativeUnit, locale: string, numeric: 'auto' | 'always'): string {
    // Hermes on Android has no Intl.RelativeTimeFormat (it exists on iOS and in Jest).
    if (typeof Intl.RelativeTimeFormat === 'function') {
        return new Intl.RelativeTimeFormat(locale, { numeric }).format(value, unit);
    }
    return fallbackRelativeTime(value, unit, locale, numeric);
}

type Translate = (key: string, params?: Record<string, string | number>) => string;

/**
 * DeckDetail.vue's recent answers: seconds and days in words ("3 seconds ago", "2 days ago"), minutes and
 * hours compact ("1m20 ago", "2h05 ago" through t('relativeAgo')). Meant to be re-rendered every second.
 */
export function compactRelativeTime(createdAt: string, now: number, locale: string, t: Translate): string {
    const elapsed = Math.max(0, Math.floor((now - new Date(createdAt).getTime()) / 1_000));
    const pad = (value: number) => String(value).padStart(2, '0');
    if (elapsed < 60) return formatRelative(-elapsed, 'second', locale, 'always');
    if (elapsed < 3_600) return t('relativeAgo', { time: `${Math.floor(elapsed / 60)}m${pad(elapsed % 60)}` });
    if (elapsed < 86_400) return t('relativeAgo', { time: `${Math.floor(elapsed / 3_600)}h${pad(Math.floor((elapsed % 3_600) / 60))}` });
    return formatRelative(-Math.floor(elapsed / 86_400), 'day', locale, 'always');
}

type FallbackWords = Record<RelativeUnit, [string, string]> & Record<'now' | 'yesterday' | 'tomorrow' | 'past' | 'future', string>;

const fallbackWords: Record<'en' | 'fr', FallbackWords> = {
    en: {
        second: ['second', 'seconds'],
        minute: ['minute', 'minutes'],
        hour: ['hour', 'hours'],
        day: ['day', 'days'],
        now: 'now',
        yesterday: 'yesterday',
        tomorrow: 'tomorrow',
        past: '{n} {unit} ago',
        future: 'in {n} {unit}',
    },
    fr: {
        second: ['seconde', 'secondes'],
        minute: ['minute', 'minutes'],
        hour: ['heure', 'heures'],
        day: ['jour', 'jours'],
        now: 'maintenant',
        yesterday: 'hier',
        tomorrow: 'demain',
        past: 'il y a {n} {unit}',
        future: 'dans {n} {unit}',
    },
};

/** The same wording as Intl.RelativeTimeFormat with numeric: 'auto', for en and fr. */
function fallbackRelativeTime(value: number, unit: RelativeUnit, locale: string, numeric: 'auto' | 'always'): string {
    const words = locale.toLowerCase().startsWith('fr') ? fallbackWords.fr : fallbackWords.en;
    if (numeric === 'auto' && unit === 'second' && value === 0) return words.now;
    if (numeric === 'auto' && unit === 'day' && value === -1) return words.yesterday;
    if (numeric === 'auto' && unit === 'day' && value === 1) return words.tomorrow;
    const count = Math.abs(value);
    const french = words === fallbackWords.fr;
    const plural = french ? count >= 2 : count !== 1;
    const label = words[unit][plural ? 1 : 0];
    return words[value < 0 ? 'past' : 'future'].replace('{n}', new Intl.NumberFormat(locale).format(count)).replace('{unit}', label);
}

/** 3725 → "1h 2m", 75 → "1m 15s" (or "1m" without seconds), 9 → "9s". */
export function formatDuration(seconds: number, includeSeconds = true): string {
    const duration = Math.max(0, Math.round(seconds));
    const hours = Math.floor(duration / 3_600);
    const minutes = Math.floor((duration % 3_600) / 60);
    const remaining = duration % 60;
    if (hours) return `${hours}h ${minutes}m`;
    if (minutes) return includeSeconds ? `${minutes}m ${remaining}s` : `${minutes}m`;
    return `${remaining}s`;
}

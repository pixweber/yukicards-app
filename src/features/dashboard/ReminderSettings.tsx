import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { fetchReminderSettings, setCompetitionNews, setReminderHour } from '@/api/reminders';
import { AppText } from '@/components/AppText';
import { FormAlert } from '@/components/FormAlert';
import { SelectField } from '@/components/SelectField';
import { toast, toastError } from '@/features/feedback/toast';
import { ToggleRow } from '@/features/manage/ManageParts';
import { PushToggle } from '@/features/notifications/PushToggle';
import { useI18n } from '@/i18n/I18nProvider';
import { colors, fonts, radius } from '@/theme/tokens';

export const reminderSettingsKey = ['reminderSettings'] as const;

/** "18:00" / "6:00 PM" in the interface language. */
export function hourLabel(hour: number, locale: string): string {
    return new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit' }).format(new Date(2000, 0, 1, hour));
}

// ReminderSettings.vue: notifications on this phone and the reminder hour, under the email switch.
// Optional: when it cannot load, the email switch above still works.
export function ReminderSettings() {
    const { t, locale } = useI18n();
    const queryClient = useQueryClient();
    const settings = useQuery({ queryKey: reminderSettingsKey, queryFn: fetchReminderSettings });
    const [error, setError] = useState('');
    const [savingCompetition, setSavingCompetition] = useState(false);
    if (!settings.data) return null;
    const data = settings.data;

    const automaticHour = hourLabel(data.recommendedHour, locale);
    const options = [
        // The closed field shows only the time; the list still names it as the recommended one.
        { value: '', label: t('reminderTimeRecommended', { time: automaticHour }), selectedLabel: automaticHour },
        ...data.allowedHours.map((hour) => ({ value: String(hour), label: hourLabel(hour, locale) })),
    ];

    async function setHour(value: string) {
        setError('');
        try {
            queryClient.setQueryData(reminderSettingsKey, await setReminderHour(value === '' ? null : Number(value)));
            toast(t('reminderTimeSaved'));
        } catch {
            setError(t('reminderTimeSaveFailed'));
            toastError(t('reminderTimeSaveFailed'));
        }
    }

    // Leaderboard news ("someone took your place", the Monday recap): it replaces that day's reminder.
    async function setCompetition(enabled: boolean) {
        setError('');
        setSavingCompetition(true);
        try {
            queryClient.setQueryData(reminderSettingsKey, await setCompetitionNews(enabled));
            toast(t(enabled ? 'competitionTurnedOn' : 'competitionTurnedOff'));
        } catch {
            setError(t('competitionSaveFailed'));
            toastError(t('competitionSaveFailed'));
        } finally {
            setSavingCompetition(false);
        }
    }

    return (
        <View style={styles.settings} testID="reminder-settings">
            {data.mobilePushAvailable ? <PushToggle /> : null}
            {data.competition !== undefined ? (
                <ToggleRow
                    label={t('competitionLabel')}
                    note={t('competitionNote')}
                    value={data.competition}
                    disabled={savingCompetition}
                    onChange={(on) => void setCompetition(on)}
                    testID="competition-toggle"
                />
            ) : null}
            <View style={styles.card}>
                <AppText style={styles.label}>{t('reminderTimeLabel')}</AppText>
                <AppText variant="small">{t('reminderTimeNote')}</AppText>
                <SelectField
                    label={t('reminderTimeLabel')}
                    hideLabel
                    value={data.hour === null ? '' : String(data.hour)}
                    options={options}
                    onChange={(value) => void setHour(value)}
                    testID="reminder-hour"
                />
            </View>
            {error ? <FormAlert tone="error" message={error} /> : null}
        </View>
    );
}

const styles = StyleSheet.create({
    settings: { gap: 12 },
    card: { gap: 6, padding: 14, borderWidth: 1, borderColor: colors.line, borderRadius: radius.md },
    label: { fontFamily: fonts.semibold, color: colors.ink },
});

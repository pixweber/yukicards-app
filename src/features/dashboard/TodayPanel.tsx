import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { CheckCircleIcon, FireIcon } from 'react-native-heroicons/outline';

import { fetchToday, setEmailReminders } from '@/api/practice';
import type { TodayWork } from '@/api/types';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { FormAlert } from '@/components/FormAlert';
import { toast, toastError } from '@/features/feedback/toast';
import { ToggleRow } from '@/features/manage/ManageParts';
import { useI18n } from '@/i18n/I18nProvider';
import { colors, fonts, fontSize, radius } from '@/theme/tokens';
import { deviceTimezone } from '@/utils/timezone';

import { ReminderSettings } from './ReminderSettings';

export const todayQueryKey = ['today'] as const;

/** GET /api/practice/today, shared by the panel and Home. */
export function useToday(enabled = true) {
    return useQuery({ queryKey: todayQueryKey, queryFn: () => fetchToday(deviceTimezone()), enabled });
}

// TodayPanel.vue: cards due for review per deck, the daily streak, and the reminder settings.
// A shortcut only: when it cannot load, the deck list below still works.
export function TodayPanel() {
    const { t, locale } = useI18n();
    const queryClient = useQueryClient();
    const today = useToday();
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    if (!today.data) return null;
    const data = today.data;

    const dueTitle = !data.dueCount
        ? t('todayNothingDue')
        : data.dueCount === 1
          ? t('todayDueOne')
          : t('todayDue', { count: data.dueCount });
    const current = data.streak.current;
    const streakTitle = !current ? t('streakNone') : current === 1 ? t('streakCurrentOne') : t('streakCurrent', { count: current });
    const offWarning = !current
        ? t('remindersOffWarning')
        : current === 1
          ? t('remindersOffWarningStreakOne')
          : t('remindersOffWarningStreak', { count: current });

    async function save(enabled: boolean) {
        setSaving(true);
        setError('');
        try {
            const reminders = await setEmailReminders(enabled, deviceTimezone(), locale);
            queryClient.setQueryData<TodayWork>(todayQueryKey, (old) => (old ? { ...old, reminders } : old));
            toast(t(enabled ? 'remindersTurnedOn' : 'remindersTurnedOff'));
        } catch {
            setError(t('remindersSaveFailed'));
            toastError(t('remindersSaveFailed'));
        } finally {
            setSaving(false);
        }
    }

    // Turning reminders on saves at once; turning them off asks first, with the switch left on until confirmed.
    function toggle(enabled: boolean) {
        if (enabled) return void save(true);
        Alert.alert(t('remindersOffTitle'), offWarning, [
            { text: t('remindersKeep'), style: 'cancel' },
            { text: t('remindersTurnOff'), style: 'destructive', onPress: () => void save(false) },
        ]);
    }

    const practiseDue = (deckId: number) => router.push({ pathname: '/decks/[id]/practice', params: { id: deckId, mode: 'due' } });

    return (
        <View style={styles.panel} testID="today-panel" accessibilityLabel={t('todayEyebrow')}>
            <View style={styles.review}>
                <AppText style={styles.title} accessibilityRole="header" testID="today-due">
                    {dueTitle}
                </AppText>
                <AppText variant="muted">{data.dueCount ? t('todayDueLead') : t('todayNothingDueLead')}</AppText>
                {data.decks.slice(0, 4).map((deck) => (
                    <View key={deck.deckId} style={styles.deck}>
                        <Pressable style={styles.deckTitle} accessibilityRole="link" onPress={() => practiseDue(deck.deckId)}>
                            <AppText style={styles.deckTitleText} numberOfLines={2}>
                                {deck.title}
                            </AppText>
                        </Pressable>
                        <Button
                            title={`${t('reviewDeckDue', { count: deck.dueCount })} ${deck.dueCount === 1 ? t('reviewDeckDueUnitOne') : t('reviewDeckDueUnit')}`}
                            size="compact"
                            accessibilityLabel={t('reviewDeckDueLabel', { count: deck.dueCount, title: deck.title })}
                            onPress={() => practiseDue(deck.deckId)}
                            testID="today-review-deck"
                        />
                    </View>
                ))}
            </View>
            <View
                style={[styles.streak, current > 0 && styles.streakActive, data.streak.practicedToday && styles.streakDone]}
                testID="today-streak">
                <FireIcon color={current > 0 ? colors.warning : colors.muted} size={26} />
                <View style={styles.streakText}>
                    <AppText style={styles.streakTitle}>{streakTitle}</AppText>
                    <View style={styles.streakMeta}>
                        {data.streak.practicedToday ? (
                            <View style={styles.streakState}>
                                <CheckCircleIcon color={colors.success} size={16} />
                                <AppText variant="small" style={styles.streakDoneText}>
                                    {t('streakDoneToday')}
                                </AppText>
                            </View>
                        ) : current > 0 ? (
                            <AppText variant="small">{t('streakKeepGoing')}</AppText>
                        ) : null}
                        {data.streak.best > 1 ? <AppText variant="small">{t('streakBest', { count: data.streak.best })}</AppText> : null}
                    </View>
                </View>
            </View>
            <ToggleRow
                label={t('remindersLabel')}
                note={t('remindersNote')}
                value={data.reminders}
                disabled={saving}
                onChange={toggle}
                testID="today-reminders"
            />
            {error ? <FormAlert tone="error" message={error} /> : null}
            <ReminderSettings />
        </View>
    );
}

const styles = StyleSheet.create({
    panel: { gap: 16, padding: 18, borderWidth: 1, borderColor: colors.line, borderRadius: radius.lg, backgroundColor: colors.surface },
    review: { gap: 8 },
    title: { fontFamily: fonts.heading, fontSize: 20, lineHeight: 25, color: colors.ink },
    deck: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.line },
    deckTitle: { flex: 1, minHeight: 44, justifyContent: 'center' },
    deckTitleText: { fontFamily: fonts.semibold, color: colors.ink },
    // .today-streak: a tinted box; warm once the streak is alive.
    streak: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: radius.md, backgroundColor: colors.canvas },
    streakActive: { backgroundColor: colors.warningSoft },
    streakDone: { backgroundColor: colors.successSoft },
    streakText: { flex: 1, gap: 2 },
    streakTitle: { fontFamily: fonts.semibold, fontSize: fontSize.lead, color: colors.ink },
    streakMeta: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
    streakState: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    streakDoneText: { color: colors.success },
});

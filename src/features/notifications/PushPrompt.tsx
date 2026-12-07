import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { BellAlertIcon, CheckCircleIcon } from 'react-native-heroicons/outline';

import { fetchReminderSettings } from '@/api/reminders';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { reminderSettingsKey } from '@/features/dashboard/ReminderSettings';
import { useI18n } from '@/i18n/I18nProvider';
import { colors, fonts, radius } from '@/theme/tokens';

import { dismissPushPrompt, enablePush, loadPushState, pushPermission, pushPromptDismissed, pushSupported, usePushEnabled } from './push';

type State = 'hidden' | 'offer' | 'done' | 'blocked';

// PushPrompt.vue: after a finished session, offers reminder notifications once. The system's permission dialog
// only appears after "Turn on reminders", so a learner who is not interested never sees (or blocks) it.
export function PushPrompt() {
    const { t } = useI18n();
    const enabled = usePushEnabled();
    const settings = useQuery({ queryKey: reminderSettingsKey, queryFn: fetchReminderSettings, enabled: pushSupported() });
    const [state, setState] = useState<State>('hidden');
    const [busy, setBusy] = useState(false);

    useEffect(() => {
        if (!settings.data?.mobilePushAvailable) return;
        let active = true;
        void (async () => {
            await loadPushState();
            if ((await pushPromptDismissed()) || (await pushPermission()) === 'denied') return;
            if (active) setState((current) => (current === 'hidden' ? 'offer' : current));
        })();
        return () => {
            active = false;
        };
    }, [settings.data?.mobilePushAvailable]);

    if (state === 'hidden' || (state === 'offer' && enabled)) return null;

    async function turnOn() {
        setBusy(true);
        try {
            const result = await enablePush();
            if (result === 'granted') setState('done');
            else if (result === 'denied') setState('blocked');
            else await notNow();
        } catch {
            setState('hidden');
        } finally {
            setBusy(false);
        }
    }

    async function notNow() {
        await dismissPushPrompt();
        setState('hidden');
    }

    return (
        <View style={styles.prompt} testID="push-prompt" accessibilityLabel={t('pushPromptTitle')}>
            {state === 'offer' ? (
                <>
                    <View style={styles.row}>
                        <BellAlertIcon color={colors.primary} size={26} />
                        <View style={styles.text}>
                            <AppText style={styles.title}>{t('pushPromptTitle')}</AppText>
                            <AppText variant="small">{t('pushPromptText')}</AppText>
                        </View>
                    </View>
                    <View style={styles.actions}>
                        <Button
                            title={t('pushPromptAccept')}
                            size="small"
                            disabled={busy}
                            onPress={() => void turnOn()}
                            testID="push-prompt-accept"
                        />
                        <Button
                            title={t('pushPromptDismiss')}
                            size="small"
                            variant="ghost"
                            disabled={busy}
                            onPress={() => void notNow()}
                            testID="push-prompt-dismiss"
                        />
                    </View>
                </>
            ) : state === 'done' ? (
                <View style={styles.row} accessibilityLiveRegion="polite">
                    <CheckCircleIcon color={colors.success} size={26} />
                    <View style={styles.text}>
                        <AppText style={styles.title}>{t('pushPromptDone')}</AppText>
                        <AppText variant="small">{t('pushPromptDoneText')}</AppText>
                    </View>
                </View>
            ) : (
                <AppText style={styles.title} accessibilityLiveRegion="polite">
                    {t('pushBlockedApp')}
                </AppText>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    prompt: { gap: 12, padding: 16, borderWidth: 1, borderColor: colors.line, borderRadius: radius.lg, backgroundColor: colors.surface },
    row: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
    text: { flex: 1, gap: 2 },
    title: { fontFamily: fonts.semibold, color: colors.ink },
    actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
});

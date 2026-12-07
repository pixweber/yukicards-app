import { useEffect, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';

import { ApiError } from '@/api/client';
import { errorMessage } from '@/api/errors';
import { AppText } from '@/components/AppText';
import { toast, toastError } from '@/features/feedback/toast';
import { ToggleRow } from '@/features/manage/ManageParts';
import { useI18n } from '@/i18n/I18nProvider';
import { colors } from '@/theme/tokens';

import { disablePush, enablePush, loadPushState, pushPermission, pushSupported, usePushEnabled } from './push';

// "Notifications on this device" (ReminderSettings.vue's push switch). The system asks for permission only
// when the learner turns it on; once Android or iOS stops asking, the note links to the app's settings.
export function PushToggle() {
    const { t } = useI18n();
    const enabled = usePushEnabled();
    const [busy, setBusy] = useState(false);
    const [blocked, setBlocked] = useState(false);
    useEffect(() => {
        void loadPushState();
    }, []);
    if (!pushSupported()) return null;

    async function change(on: boolean) {
        setBusy(true);
        try {
            if (!on) {
                await disablePush();
                toast(t('pushTurnedOff'));
                return;
            }
            const result = await enablePush();
            if (result === 'granted') {
                setBlocked(false);
                toast(t('pushPromptDone'));
            } else if (result === 'denied') {
                setBlocked((await pushPermission()) === 'denied');
                toastError(t('pushBlockedApp'));
            }
        } catch (error) {
            toastError(error instanceof ApiError ? errorMessage(t, error) : t('pushSaveFailed'));
        } finally {
            setBusy(false);
        }
    }

    return (
        <View style={styles.push}>
            <ToggleRow
                label={t('pushLabel')}
                note={t('pushNote')}
                value={enabled}
                disabled={busy}
                onChange={(on) => void change(on)}
                testID="push-toggle"
            />
            {blocked ? (
                <AppText variant="small" style={styles.blocked} accessibilityRole="link" onPress={() => void Linking.openSettings()}>
                    {t('pushBlockedApp')} {t('openSettings')}
                </AppText>
            ) : null}
        </View>
    );
}

const styles = StyleSheet.create({
    push: { gap: 6 },
    blocked: { color: colors.warningDark },
});

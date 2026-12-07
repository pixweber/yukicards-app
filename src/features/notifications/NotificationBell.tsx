import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { BellIcon } from 'react-native-heroicons/outline';

import { useAuth } from '@/auth/AuthProvider';
import { AppText } from '@/components/AppText';
import { useI18n } from '@/i18n/I18nProvider';
import { colors, fonts, minTouchTarget } from '@/theme/tokens';

import { badgeLabel, useNotifications } from './notifications';

/** The header bell (NotificationBell.vue): signed-in learners only, with the unread count. */
export function NotificationBell() {
    const { t } = useI18n();
    const { user } = useAuth();
    const list = useNotifications(Boolean(user));
    if (!user) return null;
    const unread = list.data?.unread ?? 0;

    return (
        <Pressable
            style={styles.bell}
            accessibilityRole="button"
            accessibilityLabel={unread ? t('notificationsUnread', { count: unread }) : t('notifications')}
            onPress={() => router.push('/notifications')}
            testID="notification-bell">
            <BellIcon color={colors.ink} size={24} />
            {unread ? (
                <View style={styles.badge}>
                    <AppText style={styles.badgeText} testID="notification-badge">
                        {badgeLabel(unread)}
                    </AppText>
                </View>
            ) : null}
        </Pressable>
    );
}

const styles = StyleSheet.create({
    bell: { minWidth: minTouchTarget, minHeight: minTouchTarget, alignItems: 'center', justifyContent: 'center' },
    badge: {
        position: 'absolute',
        top: 4,
        right: 2,
        minWidth: 18,
        height: 18,
        paddingHorizontal: 4,
        borderRadius: 9,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: colors.danger,
    },
    badgeText: { fontFamily: fonts.bold, fontSize: 11, lineHeight: 14, color: colors.surface },
});

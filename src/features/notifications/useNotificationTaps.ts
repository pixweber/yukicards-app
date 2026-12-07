import { useQueryClient } from '@tanstack/react-query';
import * as Notifications from 'expo-notifications';
import { router, type Href } from 'expo-router';
import { useEffect } from 'react';

import { markNotificationRead } from '@/api/reminders';

import { notificationsKey, parsePushUrl } from './notifications';
import { configureNotifications } from './push';

/**
 * A tapped reminder opens the path it carries (its due cards, or My decks) and counts as read, like the web's
 * ?notification=<id> links. Also covers the tap that launched the app.
 */
export function useNotificationTaps() {
    const queryClient = useQueryClient();
    useEffect(() => {
        void configureNotifications().catch(() => {});
        let handled: string | null = null;
        function open(response: Notifications.NotificationResponse | null) {
            if (!response || response.notification.request.identifier === handled) return;
            handled = response.notification.request.identifier;
            const target = parsePushUrl(response.notification.request.content.data?.url);
            if (!target) return;
            if (target.notificationId !== null) {
                markNotificationRead(target.notificationId)
                    .then(() => queryClient.invalidateQueries({ queryKey: notificationsKey }))
                    .catch(() => {});
            }
            router.push(target.path as Href);
        }
        void Notifications.getLastNotificationResponseAsync()
            .then(open)
            .catch(() => {});
        const subscription = Notifications.addNotificationResponseReceivedListener(open);
        return () => subscription.remove();
    }, [queryClient]);
}

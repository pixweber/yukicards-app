import { useQueryClient } from '@tanstack/react-query';
import { router, Stack } from 'expo-router';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { CheckCircleIcon, ClockIcon, FireIcon, RectangleStackIcon, TrophyIcon } from 'react-native-heroicons/outline';

import { markAllNotificationsRead, markNotificationRead } from '@/api/reminders';
import type { AppNotification, NotificationList } from '@/api/types';
import { useAuth } from '@/auth/AuthProvider';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import {
    deckGap,
    dueDecks,
    isCompetition,
    notificationDetail,
    notificationsKey,
    notificationSince,
    notificationTarget,
    notificationTitle,
    notificationWhen,
    takenDecks,
    useNotifications,
} from '@/features/notifications/notifications';
import { useI18n } from '@/i18n/I18nProvider';
import { colors, fonts, radius } from '@/theme/tokens';

// NotificationBell.vue's panel as a screen: reading a notification greys it out but keeps it listed (the server
// deletes it after 30 days); today's reminder is refreshed by the server on every fetch.
export default function NotificationsScreen() {
    const { t, locale } = useI18n();
    const { user } = useAuth();
    const queryClient = useQueryClient();
    const list = useNotifications(Boolean(user));
    const items = list.data?.items ?? [];
    const unread = list.data?.unread ?? 0;

    // A fetch still in flight would bring back the old state over this change: cancel it first.
    // (Awaited: cancelling rolls the cache back to before that fetch, which must not land after the change.)
    async function update(change: (data: NotificationList) => NotificationList) {
        await queryClient.cancelQueries({ queryKey: notificationsKey });
        queryClient.setQueryData<NotificationList>(notificationsKey, (data) => (data ? change(data) : data));
    }

    async function open(item: AppNotification) {
        if (!item.read) {
            await update((data) => ({
                unread: Math.max(0, data.unread - 1),
                items: data.items.map((other) => (other.id === item.id ? { ...other, read: true } : other)),
            }));
            // Best effort; the next refresh shows the server's state.
            markNotificationRead(item.id)
                .then((left) => update((data) => ({ ...data, unread: left })))
                .catch(() => {});
        }
        const target = notificationTarget(item, locale);
        if (!target) return;
        router.back();
        if (target === 'decks') router.navigate('/decks');
        else if (target === 'leaderboard') router.navigate('/leaderboard');
        else router.push({ pathname: '/decks/[id]/practice', params: { id: target.deckId, mode: target.mode } });
    }

    async function markAll() {
        await update((data) => ({ unread: 0, items: data.items.map((item) => ({ ...item, read: true })) }));
        try {
            await markAllNotificationsRead();
        } catch {
            void list.refetch();
        }
    }

    return (
        <>
            <Stack.Screen options={{ title: t('notifications') }} />
            <FlatList
                data={items}
                keyExtractor={(item) => String(item.id)}
                contentContainerStyle={styles.page}
                ItemSeparatorComponent={() => <View style={styles.separator} />}
                ListHeaderComponent={
                    unread > 0 ? (
                        <Button
                            title={t('notificationsMarkAllRead')}
                            variant="ghost"
                            size="small"
                            onPress={() => void markAll()}
                            style={styles.markAll}
                            testID="notifications-read-all"
                        />
                    ) : undefined
                }
                ListEmptyComponent={
                    list.isPending ? (
                        <ActivityIndicator color={colors.primary} />
                    ) : (
                        <EmptyState title={t('notifications')} lead={t('notificationsEmpty')} />
                    )
                }
                renderItem={({ item }) => <NotificationRow item={item} onOpen={() => void open(item)} />}
                refreshControl={
                    <RefreshControl refreshing={list.isRefetching} onRefresh={() => void list.refetch()} tintColor={colors.primary} />
                }
            />
        </>
    );
}

function NotificationRow({ item, onOpen }: { item: AppNotification; onOpen: () => void }) {
    const { t, locale } = useI18n();
    const since = notificationSince(t, item, locale);
    const detail = notificationDetail(t, item);
    const decks = dueDecks(item);
    const taken = takenDecks(item);
    const competition = isCompetition(item);
    const Icon = competition ? TrophyIcon : item.done ? CheckCircleIcon : (item.data.dueCount ?? 0) > 0 ? RectangleStackIcon : FireIcon;
    const iconColor = competition
        ? colors.warningDark
        : item.done
          ? colors.success
          : (item.data.dueCount ?? 0) > 0
            ? colors.primary
            : colors.warning;
    const cardCount = (count: number) => (count === 1 ? t('notificationDeckCardsOne') : t('notificationDeckCards', { count }));

    return (
        <Pressable
            style={({ pressed }) => [styles.item, !item.read && styles.unread, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityHint={item.read ? undefined : t('notificationUnreadDot')}
            onPress={onOpen}
            testID={`notification-${item.id}`}>
            <Icon color={iconColor} size={24} />
            <View style={styles.body}>
                <AppText style={[styles.title, item.read && styles.readText]}>{notificationTitle(t, item)}</AppText>
                {detail ? <AppText variant="small">{detail}</AppText> : null}
                {decks.map((deck) => (
                    <AppText key={deck.deckId} variant="small" numberOfLines={1}>
                        {deck.title} · {cardCount(deck.dueCount ?? 0)}
                    </AppText>
                ))}
                {taken.map((deck) => (
                    <AppText key={deck.deckId} variant="small" numberOfLines={1} testID="notification-taken-deck">
                        {deck.title} · {t('notificationDeckGap', { gap: deckGap(deck) })}
                    </AppText>
                ))}
                <View style={styles.when}>
                    {since ? <ClockIcon color={colors.muted} size={14} /> : null}
                    <AppText variant="small">{since || notificationWhen(t, item, locale)}</AppText>
                </View>
            </View>
            {!item.read ? <View style={styles.dot} accessibilityLabel={t('notificationUnreadDot')} /> : null}
        </Pressable>
    );
}

const styles = StyleSheet.create({
    page: { padding: 20, paddingBottom: 48, gap: 0 },
    markAll: { alignSelf: 'flex-end', marginBottom: 12 },
    separator: { height: 10 },
    // Unread: a tinted background, never a side bar (AGENTS.md §3).
    item: {
        flexDirection: 'row',
        gap: 12,
        padding: 14,
        borderWidth: 1,
        borderColor: colors.line,
        borderRadius: radius.md,
        backgroundColor: colors.surface,
    },
    unread: { backgroundColor: colors.primarySoft, borderColor: colors.track },
    pressed: { opacity: 0.85 },
    body: { flex: 1, gap: 3 },
    title: { fontFamily: fonts.semibold, color: colors.ink },
    readText: { fontFamily: fonts.medium, color: colors.muted },
    when: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
    dot: { width: 10, height: 10, borderRadius: radius.pill, backgroundColor: colors.primary, marginTop: 6 },
});

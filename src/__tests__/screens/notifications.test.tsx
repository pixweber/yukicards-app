import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import * as Notifications from 'expo-notifications';

import NotificationsScreen from '@/app/notifications';
import type { AppNotification } from '@/api/types';
import { useAuth } from '@/auth/AuthProvider';
import { signIn, signOut } from '@/auth/session';
import { ReminderSettings } from '@/features/dashboard/ReminderSettings';
import { NotificationBell } from '@/features/notifications/NotificationBell';
import { PushPrompt } from '@/features/notifications/PushPrompt';
import { PushToggle } from '@/features/notifications/PushToggle';
import { resetPushState } from '@/features/notifications/push';
import { jsonResponse, renderWithProviders, tokenResponse } from '@/testing/renderWithProviders';

// An EAS project, so the phone can get an Expo push token.
jest.mock('expo-constants', () => ({ __esModule: true, default: { expoConfig: { extra: { eas: { projectId: 'project-1' } } } } }));

jest.mock('expo-router', () => ({
    router: { push: jest.fn(), back: jest.fn(), navigate: jest.fn() },
    Stack: { Screen: () => null },
}));

let items: AppNotification[];
let competition: boolean;
let fetchMock: jest.Mock;
const calls = (method: string, part: string) =>
    fetchMock.mock.calls.filter(([url, init]) => String(url).includes(part) && ((init as RequestInit)?.method ?? 'GET') === method);

// The phone's own day (the app compares local dates): toISOString() is a day behind just after midnight in Paris.
const now = new Date();
const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
const reminder = (id: number, read: boolean): AppNotification => ({
    id,
    type: 'reminder',
    day: today,
    data: { dueCount: 2, streakDays: 1, since: null, decks: [{ deckId: 4, title: 'Les fruits', dueCount: 2 }] },
    createdAt: new Date().toISOString(),
    read,
    done: false,
});

beforeEach(async () => {
    items = [reminder(7, false), reminder(6, true)];
    competition = true;
    fetchMock = jest.fn(async (url: string, init: RequestInit = {}) => {
        const path = String(url).replace(/^https?:\/\/[^/]+/, '');
        const method = init.method ?? 'GET';
        if (path.startsWith('/api/mobile/push-tokens'))
            return jsonResponse(method === 'POST' ? 201 : 200, { registered: method === 'POST' });
        if (path.startsWith('/api/mobile/')) return jsonResponse(200, tokenResponse());
        if (path === '/api/me') return jsonResponse(200, { user: tokenResponse().user, csrfToken: null });
        if (path === '/api/notifications') return jsonResponse(200, { unread: items.filter((item) => !item.read).length, items });
        if (path === '/api/notifications/read-all') {
            // Like the server: a refetch after this must not bring unread items back.
            items = items.map((item) => ({ ...item, read: true }));
            return jsonResponse(200, {});
        }
        if (/\/api\/notifications\/\d+\/read/.test(path)) return jsonResponse(200, { unread: 0 });
        if (path === '/api/reminders/settings') {
            return jsonResponse(200, {
                email: false,
                pushPublicKey: null,
                pushDevices: false,
                hour: null,
                learnedHour: null,
                recommendedHour: 18,
                effectiveHour: 18,
                allowedHours: [8, 18, 20],
                mobilePushAvailable: true,
                competition,
            });
        }
        if (path === '/api/reminders/competition') {
            competition = JSON.parse(String(init.body)).enabled;
            return jsonResponse(200, { email: false, hour: null, recommendedHour: 18, allowedHours: [18], competition });
        }
        return jsonResponse(404, { error: 'notFound' });
    });
    globalThis.fetch = fetchMock;
    jest.clearAllMocks();
    await AsyncStorage.clear();
    resetPushState();
    jest.mocked(Notifications.getPermissionsAsync).mockResolvedValue({
        granted: false,
        canAskAgain: true,
        status: 'undetermined',
    } as never);
    await signOut();
    await signIn('learner@example.test', 'secret-password');
});

describe('Notifications', () => {
    it('shows the unread count on the bell and opens the list', async () => {
        await renderWithProviders(<NotificationBell />);

        expect(await screen.findByTestId('notification-badge')).toHaveTextContent('1');
        expect(screen.getByTestId('notification-bell')).toHaveProp('accessibilityLabel', 'Notifications, 1 unread');
        await fireEvent.press(screen.getByTestId('notification-bell'));
        expect(router.push).toHaveBeenCalledWith('/notifications');
    });

    it('marks a reminder read and opens its due cards', async () => {
        await renderWithProviders(<NotificationsScreen />);

        await fireEvent.press(await screen.findByTestId('notification-7'));

        await waitFor(() => expect(calls('POST', '/api/notifications/7/read')).toHaveLength(1));
        expect(router.push).toHaveBeenCalledWith({ pathname: '/decks/[id]/practice', params: { id: 4, mode: 'due' } });
    });

    it('shows leaderboard news and opens a full run of the deck to take back', async () => {
        items = [
            {
                id: 12,
                type: 'overtaken',
                day: null,
                data: {
                    decks: [
                        { deckId: 5, title: 'Verbes 1', rival: 'Léa', rivalCount: 1, rivalScore: 120, userScore: 105 },
                        { deckId: 6, title: 'Couleurs', rival: 'Sam', rivalCount: 1, rivalScore: 40, userScore: 39 },
                    ],
                },
                createdAt: new Date().toISOString(),
                read: false,
                done: false,
            },
        ];
        await renderWithProviders(<NotificationsScreen />);

        expect(await screen.findByText('Your place was taken on 2 decks')).toBeTruthy();
        expect(screen.getAllByTestId('notification-taken-deck').map((line) => line.props.children.join(''))).toEqual([
            'Verbes 1 · +16 pts',
            'Couleurs · +2 pts',
        ]);
        await fireEvent.press(screen.getByTestId('notification-12'));
        expect(router.push).toHaveBeenCalledWith({ pathname: '/decks/[id]/practice', params: { id: 5, mode: 'all' } });
    });

    it('opens the leaderboard from the Monday recap', async () => {
        items = [
            {
                id: 13,
                type: 'weekly_recap',
                day: null,
                data: { rank: 12, points: 340, decks: [], winner: { displayName: 'Léa', points: 840 } },
                createdAt: new Date().toISOString(),
                read: false,
                done: false,
            },
        ];
        await renderWithProviders(<NotificationsScreen />);

        await fireEvent.press(await screen.findByText('Last week you finished #12'));
        expect(screen.getByText('Everyone is back at 0 points. Last week’s winner: Léa (840 pts).')).toBeTruthy();
        expect(router.navigate).toHaveBeenCalledWith('/leaderboard');
    });

    it('turns leaderboard news off and on', async () => {
        await renderWithProviders(<ReminderSettings />);

        await fireEvent(await screen.findByTestId('competition-toggle'), 'valueChange', false);

        expect(await screen.findByText('Leaderboard news turned off')).toBeTruthy();
        expect(JSON.parse(String(calls('PUT', '/api/reminders/competition')[0][1].body))).toEqual({ enabled: false });
        expect(screen.getByTestId('competition-toggle')).toHaveProp('value', false);
    });

    it('marks everything read', async () => {
        await renderWithProviders(<NotificationsScreen />);

        await fireEvent.press(await screen.findByTestId('notifications-read-all'));

        await waitFor(() => expect(calls('POST', '/api/notifications/read-all')).toHaveLength(1));
        // TanStack Query re-renders on a later tick.
        await waitFor(() => expect(screen.queryByTestId('notifications-read-all')).toBeNull());
    });
});

describe('Reminder notifications on this phone', () => {
    it('asks for permission only when turned on, then registers the Expo push token', async () => {
        await renderWithProviders(<PushToggle />);
        expect(Notifications.requestPermissionsAsync).not.toHaveBeenCalled();

        await fireEvent(screen.getByTestId('push-toggle'), 'valueChange', true);

        await waitFor(() => expect(calls('POST', '/api/mobile/push-tokens')).toHaveLength(1));
        expect(Notifications.requestPermissionsAsync).toHaveBeenCalled();
        expect(JSON.parse(String(calls('POST', '/api/mobile/push-tokens')[0][1].body))).toEqual({
            token: 'ExponentPushToken[test-phone]',
            platform: 'ios',
            deviceName: 'Test phone',
            timezone: 'Europe/Paris',
        });
        expect(await AsyncStorage.getItem('yukicards.pushToken')).toBe('ExponentPushToken[test-phone]');

        await fireEvent(screen.getByTestId('push-toggle'), 'valueChange', false);
        await waitFor(() => expect(calls('DELETE', '/api/mobile/push-tokens')).toHaveLength(1));
        expect(await AsyncStorage.getItem('yukicards.pushToken')).toBeNull();
    });

    it('says how to allow notifications once the phone stops asking', async () => {
        jest.mocked(Notifications.getPermissionsAsync).mockResolvedValue({ granted: false, canAskAgain: false, status: 'denied' } as never);
        await renderWithProviders(<PushToggle />);

        await fireEvent(screen.getByTestId('push-toggle'), 'valueChange', true);

        // In the toast, and under the switch with a link to the settings.
        expect(await screen.findAllByText(/Allow them in your phone’s settings/)).toHaveLength(2);
        expect(calls('POST', '/api/mobile/push-tokens')).toHaveLength(0);
    });

    it('offers reminders once after a session', async () => {
        await renderWithProviders(<PushPrompt />);

        await fireEvent.press(await screen.findByTestId('push-prompt-dismiss'));
        expect(screen.queryByTestId('push-prompt')).toBeNull();
        expect(await AsyncStorage.getItem('yukicards.pushPromptDismissed')).toBe('1');
    });

    it('turns reminders on from the prompt', async () => {
        await renderWithProviders(<PushPrompt />);

        await fireEvent.press(await screen.findByTestId('push-prompt-accept'));

        expect(await screen.findByText('Reminders are on')).toBeTruthy();
        expect(calls('POST', '/api/mobile/push-tokens')).toHaveLength(1);
    });

    it('stops this phone’s reminders on sign-out', async () => {
        await AsyncStorage.setItem('yukicards.pushToken', 'ExponentPushToken[test-phone]');
        let signOutNow: () => Promise<void> = async () => {};
        function Probe() {
            signOutNow = useAuth().signOut;
            return null;
        }
        await renderWithProviders(<Probe />);
        fetchMock.mockClear();

        await signOutNow();

        expect(calls('DELETE', '/api/mobile/push-tokens')).toHaveLength(1);
        expect(calls('POST', '/api/mobile/logout')).toHaveLength(1);
        expect(await AsyncStorage.getItem('yukicards.pushToken')).toBeNull();
    });
});

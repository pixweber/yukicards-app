import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';

import { registerPushToken, unregisterPushToken } from '@/api/push';
import { deviceTimezone } from '@/utils/timezone';

// Reminder notifications on this phone (the web's push.js, with Expo push tokens instead of Web Push).
// The server sends one reminder a day through the Expo push service to every token registered with
// POST /api/mobile/push-tokens; this module keeps the token this phone registered, so the switch, the
// after-session prompt and sign-out agree.

const tokenKey = 'yukicards.pushToken';
const promptKey = 'yukicards.pushPromptDismissed';
/** Must match ExpoPushSender's channelId in ../yuki-cards. */
export const reminderChannel = 'reminders';

export type PushResult = 'granted' | 'denied' | 'unavailable';

let registeredToken: string | null = null;
let loaded = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((listener) => listener());

/** The EAS project id the Expo push token belongs to; push is off until `eas init` sets it. */
export function easProjectId(): string | null {
    const fromConfig = (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)?.eas?.projectId;
    return fromConfig ?? Constants.easConfig?.projectId ?? null;
}

/** Push needs a real phone (simulators get no token) and an EAS project. */
export function pushSupported(): boolean {
    return Device.isDevice && easProjectId() !== null && (Platform.OS === 'ios' || Platform.OS === 'android');
}

/** Shows reminders that arrive while the app is open, and creates the Android channel they use. */
export async function configureNotifications(): Promise<void> {
    Notifications.setNotificationHandler({
        handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
    });
    if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync(reminderChannel, {
            name: 'Reminders',
            importance: AndroidImportance.DEFAULT,
        });
    }
}

export async function loadPushState(): Promise<void> {
    if (loaded) return;
    registeredToken = await AsyncStorage.getItem(tokenKey);
    loaded = true;
    emit();
}

function subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
}

/** Whether reminders are on for this phone (it registered a token). */
export function usePushEnabled(): boolean {
    return useSyncExternalStore(subscribe, () => registeredToken !== null);
}

/** Whether the phone can still show the system's permission dialog (else only the settings can allow it). */
export async function pushPermission(): Promise<'granted' | 'denied' | 'undetermined'> {
    const permission = await Notifications.getPermissionsAsync();
    if (permission.granted) return 'granted';
    return permission.canAskAgain ? 'undetermined' : 'denied';
}

/** Asks for permission (only now, never at launch), then registers this phone for reminders. */
export async function enablePush(): Promise<PushResult> {
    const projectId = easProjectId();
    if (!pushSupported() || !projectId) return 'unavailable';
    let permission = await Notifications.getPermissionsAsync();
    if (!permission.granted && permission.canAskAgain) permission = await Notifications.requestPermissionsAsync();
    if (!permission.granted) return 'denied';
    await configureNotifications();
    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
    await registerPushToken(
        token,
        Platform.OS === 'ios' ? 'ios' : 'android',
        Device.deviceName ?? Device.modelName ?? null,
        deviceTimezone(),
    );
    registeredToken = token;
    await AsyncStorage.setItem(tokenKey, token);
    emit();
    return 'granted';
}

/** Stops reminders on this phone. With `remote: false` (the account is gone) only the local state is cleared. */
export async function disablePush({ remote = true }: { remote?: boolean } = {}): Promise<void> {
    const token = registeredToken ?? (await AsyncStorage.getItem(tokenKey));
    if (token && remote) await unregisterPushToken(token);
    registeredToken = null;
    await AsyncStorage.removeItem(tokenKey);
    emit();
}

/** Sign-out: best effort, so a phone handed to someone else stops getting the previous learner's reminders. */
export async function forgetPushOnSignOut(): Promise<void> {
    await disablePush().catch(() => disablePush({ remote: false }));
}

export async function pushPromptDismissed(): Promise<boolean> {
    return (await AsyncStorage.getItem(promptKey)) === '1';
}

export async function dismissPushPrompt(): Promise<void> {
    await AsyncStorage.setItem(promptKey, '1');
}

/** Tests only. */
export function resetPushState(): void {
    registeredToken = null;
    loaded = false;
    emit();
}

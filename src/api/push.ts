import { request } from './client';

export type PushPlatform = 'ios' | 'android';

/** POST /api/mobile/push-tokens: reminders go to this phone through the Expo push service. */
export async function registerPushToken(token: string, platform: PushPlatform, deviceName: string | null, timezone: string): Promise<void> {
    await request('/api/mobile/push-tokens', { method: 'POST', body: { token, platform, deviceName, timezone } });
}

/** DELETE /api/mobile/push-tokens: no more reminders on this phone. */
export async function unregisterPushToken(token: string): Promise<void> {
    await request('/api/mobile/push-tokens', { method: 'DELETE', body: { token } });
}

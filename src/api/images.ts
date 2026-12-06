import { currentSession } from '@/auth/session';

import { absoluteUrl } from './client';

/**
 * expo-image source for an API image (deck covers, card images). Private decks' images need the
 * Bearer token; public ones work without it. The URL carries a version (?v=…), so caching by URL is safe.
 */
export function apiImageSource(path: string): { uri: string; headers?: Record<string, string>; cacheKey: string } {
    const token = currentSession()?.accessToken;
    return {
        uri: absoluteUrl(path),
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        cacheKey: path,
    };
}

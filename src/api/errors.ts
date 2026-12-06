import { ApiError } from './client';

type Translate = (key: string, params?: Record<string, string | number>) => string;

/** The message to show for any failed call: the server's code in the interface language (like api.js#apiError). */
export function errorMessage(t: Translate, error: unknown): string {
    if (error instanceof ApiError) return t(error.code, error.params);
    return t('networkError');
}

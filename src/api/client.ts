// HTTP client for the Yuki Cards API. Contract: AGENTS.md §4.
// - Signed in: "Authorization: Bearer <access token>". Never X-CSRF-TOKEN, never cookies.
// - A 401 {error: "invalidAccessToken"} triggers one shared token refresh, then one retry.
// - Errors become ApiError with the server's message code; screens show t(error.code).

export const apiUrl = (process.env.EXPO_PUBLIC_API_URL ?? '').replace(/\/+$/, '');

export class ApiError extends Error {
    constructor(
        public readonly code: string,
        public readonly status: number,
        public readonly params: Record<string, string | number> = {},
    ) {
        super(code);
        this.name = 'ApiError';
    }
}

/** Supplies and renews the access token. Implemented by src/auth/session.ts. */
export type TokenSource = {
    accessToken(): string | null;
    /** Renews the tokens; resolves false when the session is over (the user must sign in again). */
    refresh(): Promise<boolean>;
};

let tokenSource: TokenSource | null = null;

export function setTokenSource(source: TokenSource | null): void {
    tokenSource = source;
}

export type RequestOptions = {
    method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
    body?: unknown;
    headers?: Record<string, string>;
    /** false for calls that must never carry the access token (sign-in, refresh). */
    auth?: boolean;
    signal?: AbortSignal;
};

export const absoluteUrl = (path: string): string => (/^https?:\/\//.test(path) ? path : apiUrl + path);

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
    const response = await send(path, options);
    if (response.status === 204) return null as T;
    return (await response.json()) as T;
}

/** Same as request() but returns the raw response (audio, files). */
export async function requestRaw(path: string, options: RequestOptions = {}): Promise<Response> {
    return send(path, options);
}

async function send(path: string, options: RequestOptions, retried = false): Promise<Response> {
    const useAuth = options.auth !== false && tokenSource !== null;
    const token = useAuth ? tokenSource!.accessToken() : null;
    const headers: Record<string, string> = { Accept: 'application/json', ...options.headers };
    let body: BodyInit | undefined;
    if (options.body instanceof FormData) {
        body = options.body;
    } else if (options.body !== undefined) {
        headers['Content-Type'] = 'application/json';
        body = JSON.stringify(options.body);
    }
    if (token) headers.Authorization = `Bearer ${token}`;

    let response: Response;
    try {
        response = await fetch(absoluteUrl(path), {
            method: options.method ?? 'GET',
            headers,
            body,
            // Guests send no cookie: the server then needs no CSRF token (ApiCsrfGuard).
            credentials: 'omit',
            signal: options.signal,
        });
    } catch (error) {
        if ((error as Error)?.name === 'AbortError') throw error;
        // fetch also rejects for local problems (an unreadable request body, for example), which the learner
        // sees as "cannot reach Yuki Cards": keep the real cause visible in development.
        if (__DEV__) console.warn(`[api] ${options.method ?? 'GET'} ${path} failed before a response:`, error);
        throw new ApiError('networkError', 0);
    }

    if (response.ok) return response;

    const data = await readError(response);
    if (response.status === 401 && data.code === 'invalidAccessToken' && token && !retried && (await tokenSource!.refresh())) {
        return send(path, options, true);
    }
    throw new ApiError(data.code, response.status, data.params);
}

async function readError(response: Response): Promise<{ code: string; params: Record<string, string | number> }> {
    try {
        const data = await response.json();
        // Most errors are {error}; Symfony HttpExceptions render as problem+json {detail}.
        const code = typeof data?.error === 'string' ? data.error : typeof data?.detail === 'string' ? data.detail : null;
        return { code: code ?? 'requestFailed', params: data?.params ?? { status: response.status } };
    } catch {
        return { code: 'requestFailed', params: { status: response.status } };
    }
}

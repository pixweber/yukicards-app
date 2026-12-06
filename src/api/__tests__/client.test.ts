import { ApiError, request, setTokenSource, type TokenSource } from '../client';

const json = (status: number, body: unknown) =>
    new Response(body === null ? null : JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

describe('API client', () => {
    let fetchMock: jest.Mock;
    let token: string | null;
    let refresh: jest.Mock<Promise<boolean>, []>;

    beforeEach(() => {
        token = 'yca_old';
        refresh = jest.fn(async () => {
            token = 'yca_new';
            return true;
        });
        const source: TokenSource = { accessToken: () => token, refresh };
        setTokenSource(source);
        fetchMock = jest.fn();
        globalThis.fetch = fetchMock;
    });

    afterEach(() => setTokenSource(null));

    const sentHeaders = (call = 0) => fetchMock.mock.calls[call][1].headers as Record<string, string>;

    it('sends the Bearer token, asks for JSON, omits cookies and never sends a CSRF token', async () => {
        fetchMock.mockResolvedValueOnce(json(200, { decks: [] }));

        await expect(request('/api/decks')).resolves.toEqual({ decks: [] });

        expect(fetchMock.mock.calls[0][0]).toMatch(/\/api\/decks$/);
        expect(sentHeaders()).toMatchObject({ Accept: 'application/json', Authorization: 'Bearer yca_old' });
        expect(sentHeaders()).not.toHaveProperty('X-CSRF-TOKEN');
        expect(fetchMock.mock.calls[0][1].credentials).toBe('omit');
    });

    it('sends JSON bodies as JSON and FormData untouched', async () => {
        fetchMock.mockResolvedValue(json(204, null));
        await request('/api/leaderboard/visibility', { method: 'PUT', body: { visible: false } });
        expect(sentHeaders(0)['Content-Type']).toBe('application/json');
        expect(fetchMock.mock.calls[0][1].body).toBe('{"visible":false}');

        const form = new FormData();
        await request('/api/practice/cards/1/check', { method: 'POST', body: form });
        expect(fetchMock.mock.calls[1][1].body).toBe(form);
        expect(sentHeaders(1)).not.toHaveProperty('Content-Type');
    });

    it('refreshes once on invalidAccessToken and retries with the new token', async () => {
        fetchMock.mockResolvedValueOnce(json(401, { error: 'invalidAccessToken' })).mockResolvedValueOnce(json(200, { ok: true }));

        await expect(request('/api/decks')).resolves.toEqual({ ok: true });

        expect(refresh).toHaveBeenCalledTimes(1);
        expect(sentHeaders(1).Authorization).toBe('Bearer yca_new');
    });

    it('gives up when the refresh fails or the retry is rejected again', async () => {
        refresh.mockResolvedValueOnce(false);
        fetchMock.mockResolvedValueOnce(json(401, { error: 'invalidAccessToken' }));
        await expect(request('/api/decks')).rejects.toMatchObject({ code: 'invalidAccessToken', status: 401 });

        fetchMock.mockResolvedValue(json(401, { error: 'invalidAccessToken' }));
        await expect(request('/api/decks')).rejects.toBeInstanceOf(ApiError);
        expect(fetchMock).toHaveBeenCalledTimes(3);
    });

    it('does not attach or refresh tokens for sign-in calls', async () => {
        fetchMock.mockResolvedValueOnce(json(401, { error: 'invalidCredentials' }));

        await expect(request('/api/mobile/login', { method: 'POST', auth: false, body: {} })).rejects.toMatchObject({
            code: 'invalidCredentials',
        });
        expect(sentHeaders()).not.toHaveProperty('Authorization');
        expect(refresh).not.toHaveBeenCalled();
    });

    it('reads error codes from {error} and from problem+json {detail}', async () => {
        fetchMock.mockResolvedValueOnce(json(400, { error: 'deckFileTooManyCards', params: { max: 500 } }));
        await expect(request('/api/decks/import')).rejects.toMatchObject({ code: 'deckFileTooManyCards', params: { max: 500 } });

        fetchMock.mockResolvedValueOnce(json(403, { title: 'An error occurred', detail: 'deckIsPrivate' }));
        await expect(request('/api/practice/decks/4')).rejects.toMatchObject({ code: 'deckIsPrivate', status: 403 });

        fetchMock.mockResolvedValueOnce(new Response('<html>', { status: 500 }));
        await expect(request('/api/x')).rejects.toMatchObject({ code: 'requestFailed', params: { status: 500 } });
    });

    it('reports a network failure as networkError', async () => {
        const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
        const cause = new TypeError('Network request failed');
        fetchMock.mockRejectedValueOnce(cause);
        await expect(request('/api/categories')).rejects.toMatchObject({ code: 'networkError', status: 0 });
        // Development builds keep the real cause visible (a local failure reads as "cannot reach" otherwise).
        expect(warn).toHaveBeenCalledWith('[api] GET /api/categories failed before a response:', cause);
        warn.mockRestore();
    });
});

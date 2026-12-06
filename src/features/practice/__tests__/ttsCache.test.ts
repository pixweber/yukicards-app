import { clipKey, MAX_BYTES, MAX_CLIPS, TtsCache, type TtsIo } from '../ttsCache';

function fakeIo(clipSize = 100) {
    const removed: string[] = [];
    const io: TtsIo & { fetchClip: jest.Mock } = {
        fetchClip: jest.fn(async () => ({ bytes: new Uint8Array(clipSize), contentType: 'audio/wav' })),
        storeClip: async (name, bytes) => ({ uri: `file:///cache/${name}`, size: bytes.length, remove: () => void removed.push(name) }),
    };
    return { io, removed };
}

describe('TtsCache', () => {
    it('normalises the key like the web (language case, inner spaces)', () => {
        expect(clipKey('  bonjour   tout  le monde ', 'FR-fr')).toBe(clipKey('bonjour tout le monde', 'fr-FR'));
    });

    it('fetches a clip once, even when it is requested twice at the same time', async () => {
        const { io } = fakeIo();
        const cache = new TtsCache(io);

        const [first, second] = await Promise.all([cache.load('bonjour', 'fr-FR'), cache.load('bonjour ', 'fr-fr')]);
        const third = await cache.load('bonjour', 'fr-FR');

        expect(io.fetchClip).toHaveBeenCalledTimes(1);
        expect(first).toBe(second);
        expect(third).toBe(first);
        expect(first).toMatch(/^file:\/\/\/cache\/tts-[0-9a-f]+-[0-9a-z]+\.wav$/);
    });

    it(`keeps at most ${MAX_CLIPS} clips, evicting (and deleting) the least recently used`, async () => {
        const { io, removed } = fakeIo();
        const cache = new TtsCache(io);

        for (let index = 0; index < MAX_CLIPS; index++) await cache.load(`word ${index}`, 'fr-FR');
        await cache.load('word 0', 'fr-FR'); // word 0 becomes the most recently used
        await cache.load('one more', 'fr-FR');

        expect(cache.size.clips).toBe(MAX_CLIPS);
        expect(removed).toHaveLength(1);
        await cache.load('word 0', 'fr-FR');
        expect(io.fetchClip).toHaveBeenCalledTimes(MAX_CLIPS + 1);
        await cache.load('word 1', 'fr-FR');
        expect(io.fetchClip).toHaveBeenCalledTimes(MAX_CLIPS + 2);
    });

    it('keeps the total size under the byte budget', async () => {
        const { io } = fakeIo(5 * 1024 * 1024);
        const cache = new TtsCache(io);

        await cache.load('a', 'fr-FR');
        await cache.load('b', 'fr-FR');
        await cache.load('c', 'fr-FR');

        expect(cache.size.bytes).toBeLessThanOrEqual(MAX_BYTES);
        expect(cache.size.clips).toBe(2);
    });

    it('does not cache a failed request, so the next tap retries', async () => {
        const { io } = fakeIo();
        io.fetchClip.mockRejectedValueOnce(new Error('offline'));
        const cache = new TtsCache(io);

        await expect(cache.load('bonjour', 'fr-FR')).rejects.toThrow('offline');
        await expect(cache.load('bonjour', 'fr-FR')).resolves.toMatch(/\.wav$/);
        expect(io.fetchClip).toHaveBeenCalledTimes(2);
    });
});

// The spoken-prompt cache from PracticeSession.vue (loadAudio): an LRU of at most 12 clips and 12 MB,
// keyed by language + normalised text, where concurrent requests for the same clip share one fetch.
// Clips live as files in the cache directory, because expo-audio plays from a URI.

export type StoredClip = { uri: string; size: number; remove: () => void };

export type TtsIo = {
    fetchClip: (text: string, language: string) => Promise<{ bytes: Uint8Array; contentType: string }>;
    storeClip: (name: string, bytes: Uint8Array) => Promise<StoredClip>;
};

export const MAX_CLIPS = 12;
export const MAX_BYTES = 12 * 1024 * 1024;

export function clipKey(text: string, language: string): string {
    return `${language.trim().toLowerCase()}\u0000${text.trim().replace(/\s+/gu, ' ')}`;
}

/** A short, file-name-safe hash of the key (FNV-1a), so the same clip keeps the same file name. */
function fileNameFor(key: string, contentType: string): string {
    let hash = 0x811c9dc5;
    for (let index = 0; index < key.length; index++) {
        hash ^= key.charCodeAt(index);
        hash = Math.imul(hash, 0x01000193) >>> 0;
    }
    const extension = contentType.includes('mpeg') ? 'mp3' : 'wav';
    return `tts-${hash.toString(16)}-${Date.now().toString(36)}.${extension}`;
}

export class TtsCache {
    private readonly clips = new Map<string, StoredClip>();
    private readonly pending = new Map<string, Promise<StoredClip>>();
    private bytes = 0;

    constructor(private readonly io: TtsIo) {}

    /** Resolves to a playable file URI for the clip, fetching it at most once. */
    async load(text: string, language: string): Promise<string> {
        const key = clipKey(text, language);
        const cached = this.clips.get(key);
        if (cached) {
            // Re-insert on access so the Map's order doubles as least-recently-used order.
            this.clips.delete(key);
            this.clips.set(key, cached);
            return cached.uri;
        }
        let promise = this.pending.get(key);
        if (!promise) {
            promise = this.fetchAndStore(key, text, language);
            this.pending.set(key, promise);
        }
        return (await promise).uri;
    }

    get size(): { clips: number; bytes: number } {
        return { clips: this.clips.size, bytes: this.bytes };
    }

    clear(): void {
        this.clips.forEach((clip) => clip.remove());
        this.clips.clear();
        this.bytes = 0;
    }

    private async fetchAndStore(key: string, text: string, language: string): Promise<StoredClip> {
        try {
            const { bytes, contentType } = await this.io.fetchClip(text, language);
            const clip = await this.io.storeClip(fileNameFor(key, contentType), bytes);
            this.clips.set(key, clip);
            this.bytes += clip.size;
            this.trim();
            return clip;
        } finally {
            this.pending.delete(key);
        }
    }

    private trim(): void {
        while (this.clips.size > MAX_CLIPS || this.bytes > MAX_BYTES) {
            const oldest = this.clips.keys().next();
            if (oldest.done) return;
            const clip = this.clips.get(oldest.value)!;
            this.clips.delete(oldest.value);
            this.bytes -= clip.size;
            clip.remove();
        }
    }
}

import { type AudioPlayer, type AudioSource, createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import { File, Paths } from 'expo-file-system';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { synthesizeSpeech } from '@/api/practice';

import { TtsCache } from './ttsCache';

/** One cache for the whole app session: the same prompt is never fetched twice while it stays in the LRU. */
const ttsCache = new TtsCache({
    fetchClip: synthesizeSpeech,
    storeClip: async (name, bytes) => {
        const file = new File(Paths.cache, name);
        await file.write(bytes);
        return {
            uri: file.uri,
            size: bytes.length,
            remove: () => {
                try {
                    file.delete();
                } catch {
                    // Already gone (the OS may clear the cache directory).
                }
            },
        };
    },
});

/**
 * Plays text-to-speech clips and recordings, one at a time (PracticeSession.vue speak/stopSpeaking).
 * Starting a new sound stops the previous one; audio stops when the screen unmounts or the app leaves
 * the foreground. `loadingKey` drives the speaker button's spinner, `playingKey` its stop icon.
 */
export function useSpeaker() {
    const player = useRef<AudioPlayer | null>(null);
    const request = useRef(0);
    const [loadingKey, setLoadingKey] = useState<string | null>(null);
    const [playingKey, setPlayingKey] = useState<string | null>(null);

    const stop = useCallback(() => {
        request.current++;
        player.current?.remove();
        player.current = null;
        setLoadingKey(null);
        setPlayingKey(null);
    }, []);

    const playUri = useCallback(
        (source: AudioSource, key: string, requestId: number) => {
            if (requestId !== request.current) return;
            const sound = createAudioPlayer(source);
            player.current = sound;
            setLoadingKey(null);
            setPlayingKey(key);
            sound.addListener('playbackStatusUpdate', (status) => {
                if (status.didJustFinish && player.current === sound) stop();
            });
            sound.play();
        },
        [stop],
    );

    /** Speaks `text` in `language` through POST /api/tts (cached). Fails silently, like the web: the button stays available. */
    const speak = useCallback(
        async (text: string, language: string, key = 'tts') => {
            if (!text) return;
            stop();
            const requestId = request.current;
            setLoadingKey(key);
            try {
                playUri(await ttsCache.load(text, language), key, requestId);
            } catch {
                if (requestId === request.current) setLoadingKey(null);
            }
        },
        [playUri, stop],
    );

    /** Plays a URL or file directly (a learner's recording in the report); pass `headers` for protected URLs. */
    const play = useCallback(
        (source: AudioSource, key: string) => {
            stop();
            playUri(source, key, request.current);
        },
        [playUri, stop],
    );

    useEffect(() => {
        // Play through the speaker even when the phone is on silent, as a language app should.
        void setAudioModeAsync({ playsInSilentMode: true }).catch(() => {});
        const subscription = AppState.addEventListener('change', (next) => {
            if (next !== 'active') stop();
        });
        return () => {
            subscription.remove();
            stop();
        };
    }, [stop]);

    return { speak, play, stop, loadingKey, playingKey };
}

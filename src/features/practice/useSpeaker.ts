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
/** Follow one sound: `onPlaying` gets the seconds left once playback starts, `onEnd` fires however it ends. */
export type SpeakHooks = { onPlaying?: (secondsLeft: number) => void; onEnd?: () => void };

export function useSpeaker() {
    const player = useRef<AudioPlayer | null>(null);
    const request = useRef(0);
    const hooks = useRef<SpeakHooks | null>(null);
    const [loadingKey, setLoadingKey] = useState<string | null>(null);
    const [playingKey, setPlayingKey] = useState<string | null>(null);

    const stop = useCallback(() => {
        request.current++;
        const ended = hooks.current;
        hooks.current = null;
        ended?.onEnd?.();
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
            let started = false;
            sound.addListener('playbackStatusUpdate', (status) => {
                if (player.current !== sound) return;
                if (!started && status.playing && status.duration > 0) {
                    started = true;
                    hooks.current?.onPlaying?.(status.duration - status.currentTime);
                }
                if (status.didJustFinish) stop();
            });
            sound.play();
        },
        [stop],
    );

    /** Speaks `text` in `language` through POST /api/tts (cached). Fails silently, like the web: the button stays available. */
    const speak = useCallback(
        async (text: string, language: string, key = 'tts', follow?: SpeakHooks) => {
            if (!text) return;
            stop();
            hooks.current = follow ?? null;
            const requestId = request.current;
            setLoadingKey(key);
            try {
                playUri(await ttsCache.load(text, language), key, requestId);
            } catch {
                // Nothing was heard, so there is nothing to wait for.
                if (requestId === request.current) stop();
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

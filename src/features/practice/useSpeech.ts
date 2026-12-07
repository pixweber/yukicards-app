import { ExpoSpeechRecognitionModule, useSpeechRecognitionEvent } from 'expo-speech-recognition';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Linking } from 'react-native';

import { speechErrorKey } from './session';

export const LISTEN_TIMEOUT_MS = 15_000;

type SpeechState = {
    listening: boolean;
    transcript: string;
    /** Every guess the recogniser offered for the utterance, best first; the server accepts the best match. */
    alternatives: string[];
    /** Local WAV of the spoken answer, ready once listening has ended (Android 13+ / iOS). */
    recordingUri: string | null;
    /** A message key (speechNoResult, speechError…), with params for speechError. */
    error: { key: string; params?: Record<string, string> } | null;
    /**
     * The microphone permission is denied. 'ask': the system can still show its dialog.
     * 'settings': it no longer asks (after "Don't allow"), so only the phone settings can allow it.
     */
    micBlocked: MicBlocked;
};

export type MicBlocked = 'ask' | 'settings' | null;

const idle: SpeechState = { listening: false, transcript: '', alternatives: [], recordingUri: null, error: null, micBlocked: null };

/**
 * The "Say it aloud" button (PracticeSession.vue startListening) on the platform recognizer:
 * one utterance in the deck's target language, final results only, 3 alternatives, a 15-second limit,
 * and the audio saved to a file so it can be uploaded with the attempt. Tapping again stops listening.
 */
export function useSpeech() {
    const [state, setState] = useState<SpeechState>(idle);
    const active = useRef(false);
    const timeout = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const heard = useRef('');

    const finish = useCallback(() => {
        clearTimeout(timeout.current);
        active.current = false;
        setState((current) => ({ ...current, listening: false }));
    }, []);

    useSpeechRecognitionEvent('result', (event) => {
        if (!active.current) return;
        const transcript = event.results[0]?.transcript ?? '';
        if (transcript) {
            heard.current = transcript;
            const alternatives = event.results.map((item) => item.transcript).filter(Boolean);
            setState((current) => ({ ...current, transcript, alternatives }));
            // One answer is all we need. While recording, Android keeps a "segmented session" open for more
            // speech (about 1.6 s after the result on a Galaxy A26), so close it now: `end` and the recording follow.
            if (event.isFinal) ExpoSpeechRecognitionModule.stop();
        }
    });
    useSpeechRecognitionEvent('error', (event) => {
        if (!active.current) return;
        // "aborted" is our own cancel (next card, leaving the screen); it is not an error for the learner.
        // Once an answer was heard, a late error (the recognizer closing after stop()) does not undo it.
        if (event.error === 'not-allowed') {
            setState((current) => ({ ...current, micBlocked: 'ask' }));
        } else if (event.error !== 'aborted' && !heard.current.trim()) {
            setState((current) => ({ ...current, error: { key: speechErrorKey(event.error), params: { error: event.error } } }));
        }
        finish();
    });
    useSpeechRecognitionEvent('audioend', (event) => {
        if (event.uri) setState((current) => ({ ...current, recordingUri: event.uri }));
    });
    useSpeechRecognitionEvent('end', () => {
        if (!active.current) return;
        if (!heard.current.trim()) setState((current) => (current.error ? current : { ...current, error: { key: 'speechNoResult' } }));
        finish();
    });

    const start = useCallback(async (language: string) => {
        if (active.current) {
            ExpoSpeechRecognitionModule.stop();
            return;
        }
        heard.current = '';
        setState({ ...idle, listening: true });
        const permission = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
        if (!permission.granted) {
            // After a "Don't allow" (twice on Android 11+), the system refuses at once without showing its dialog.
            setState({ ...idle, micBlocked: permission.canAskAgain === false ? 'settings' : 'ask' });
            return;
        }
        active.current = true;
        ExpoSpeechRecognitionModule.start({
            lang: language,
            interimResults: false,
            maxAlternatives: 3,
            continuous: false,
            recordingOptions: { persist: ExpoSpeechRecognitionModule.supportsRecording() },
        });
        timeout.current = setTimeout(() => {
            if (active.current) ExpoSpeechRecognitionModule.stop();
        }, LISTEN_TIMEOUT_MS);
    }, []);

    /** Stops listening without keeping anything ("I don't know" while the microphone is open). */
    const cancel = useCallback(() => {
        if (active.current) ExpoSpeechRecognitionModule.abort();
        clearTimeout(timeout.current);
        active.current = false;
        setState((current) => ({ ...current, listening: false }));
    }, []);

    /** Cancels any recognition and forgets the previous answer (next card, retry). */
    const reset = useCallback(() => {
        if (active.current) ExpoSpeechRecognitionModule.abort();
        clearTimeout(timeout.current);
        active.current = false;
        heard.current = '';
        // A blocked microphone stays blocked on the next card: keep the "Enable mic" link.
        setState((current) => ({ ...idle, micBlocked: current.micBlocked }));
    }, []);

    // Back from the phone settings: if the microphone was allowed there, drop the "Enable mic" link.
    const micBlocked = state.micBlocked;
    useEffect(() => {
        if (!micBlocked) return;
        const subscription = AppState.addEventListener('change', (next) => {
            if (next !== 'active') return;
            void ExpoSpeechRecognitionModule.getPermissionsAsync().then((permission) => {
                if (permission.granted) setState((current) => ({ ...current, micBlocked: null }));
            });
        });
        return () => subscription.remove();
    }, [micBlocked]);

    useEffect(
        () => () => {
            clearTimeout(timeout.current);
            if (active.current) ExpoSpeechRecognitionModule.abort();
        },
        [],
    );

    /**
     * The "Enable mic" link: shows the system dialog again when it can, else opens the app's settings page.
     * Returns true when the microphone is allowed now, so the caller can start listening at once.
     */
    const enableMic = useCallback(async () => {
        if (micBlocked === 'settings') {
            await Linking.openSettings();
            return false;
        }
        const permission = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
        setState((current) => ({
            ...current,
            micBlocked: permission.granted ? null : permission.canAskAgain === false ? 'settings' : 'ask',
        }));
        return permission.granted;
    }, [micBlocked]);

    return { ...state, available: ExpoSpeechRecognitionModule.isRecognitionAvailable(), start, reset, cancel, enableMic };
}

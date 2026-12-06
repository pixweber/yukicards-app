import { act } from '@testing-library/react-native';

type Handlers = Map<string, Set<(event: unknown) => void>>;

/** Fires an expo-speech-recognition event at the mounted useSpeech() hooks (see jest.setup.ts). */
export async function emitSpeechEvent(name: string, event: unknown = null): Promise<void> {
    const { __handlers: handlers } = jest.requireMock('expo-speech-recognition') as { __handlers: Handlers };
    await act(async () => {
        handlers.get(name)?.forEach((handler) => handler(event));
    });
}

/** The learner says `transcript`: a final result, the saved recording, then the end of recognition. */
export async function speak(transcript: string, recordingUri = 'file:///cache/recording_1.wav'): Promise<void> {
    await emitSpeechEvent('result', { isFinal: true, results: [{ transcript, confidence: 0.9, segments: [] }] });
    await emitSpeechEvent('audioend', { uri: recordingUri, timestamp: Date.now() });
    await emitSpeechEvent('end');
}

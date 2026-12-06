import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { ExpoSpeechRecognitionModule } from 'expo-speech-recognition';
import { AppState, Linking } from 'react-native';

import PracticeScreen from '@/app/decks/[id]/practice';
import { apiUrl } from '@/api/client';
import type { CheckResult, PracticeDeck } from '@/api/types';
import { signIn, signOut } from '@/auth/session';
import { multipartParts } from '@/testing/multipart';
import { jsonResponse, renderWithProviders, tokenResponse } from '@/testing/renderWithProviders';
import { emitSpeechEvent, speak } from '@/testing/speech';

jest.mock('expo-router', () => {
    const { View } = jest.requireActual('react-native');
    return {
        router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), navigate: jest.fn(), canGoBack: jest.fn(() => true) },
        useCanGoBack: jest.fn(() => true),
        useLocalSearchParams: jest.fn(() => ({ id: '4', mode: 'review' })),
        Stack: { Screen: () => <View /> },
    };
});

const { useLocalSearchParams } = jest.requireMock('expo-router');

const deck: PracticeDeck = {
    deck: {
        id: 4,
        title: 'Les salutations',
        description: null,
        isPublic: true,
        ownerName: 'Demo Learner',
        sourceLanguage: 'en-US',
        targetLanguage: 'fr-FR',
        imageOnlyPractice: false,
        sourceTtsSupported: true,
        targetTtsSupported: true,
    },
    cards: [
        { id: 11, prompt: 'goodbye', imageUrl: null },
        { id: 12, prompt: 'thank you', imageUrl: null },
    ],
};

let practiceDeck: PracticeDeck;
let checkResults: CheckResult[];
let fetchMock: jest.Mock;
const calls = (part: string) => fetchMock.mock.calls.filter(([url]) => String(url).includes(part));

beforeEach(async () => {
    practiceDeck = deck;
    checkResults = [
        { passed: true, typingPassed: true, speakingPassed: true, correctAnswer: 'au revoir', points: 14 },
        { passed: false, typingPassed: false, speakingPassed: true, correctAnswer: 'merci', points: 0 },
    ];
    fetchMock = jest.fn(async (url: string) => {
        if (url.includes('/api/mobile/')) return jsonResponse(200, tokenResponse());
        if (url.includes('/api/tts'))
            return new Response(new Uint8Array([82, 73, 70, 70]), { status: 200, headers: { 'Content-Type': 'audio/wav' } });
        if (url.includes('/check')) return jsonResponse(200, checkResults.shift());
        return jsonResponse(200, practiceDeck);
    });
    globalThis.fetch = fetchMock;
    jest.clearAllMocks();
    // Keep the deck order: Fisher–Yates with random() just under 1 swaps nothing.
    jest.spyOn(Math, 'random').mockReturnValue(0.999);
    useLocalSearchParams.mockReturnValue({ id: '4', mode: 'review' });
    await signOut();
});

afterEach(() => jest.restoreAllMocks());

async function answer(typed: string, spoken: string) {
    await fireEvent.changeText(screen.getByTestId('practice-typed'), typed);
    await fireEvent.press(screen.getByTestId('practice-speak'));
    await waitFor(() => expect(ExpoSpeechRecognitionModule.start).toHaveBeenCalled());
    await speak(spoken);
}

describe('Practice session', () => {
    it('runs a signed-in session: type, speak, check both, next card, finish', async () => {
        await signIn('learner@example.test', 'secret-password');
        await renderWithProviders(<PracticeScreen />);

        expect(await screen.findByTestId('practice-prompt')).toHaveTextContent('goodbye');
        expect(screen.getByTestId('practice-counter')).toHaveTextContent('01 / 02');
        expect(calls('/api/practice/decks/4')[0][0]).toMatch(/\?mode=review$/);
        // The prompt is read aloud in the source language.
        await waitFor(() => expect(calls('/api/tts')).toHaveLength(1));
        expect(JSON.parse(calls('/api/tts')[0][1].body)).toEqual({ text: 'goodbye', language: 'en-US' });

        // Both answers are required before checking.
        expect(screen.getByTestId('practice-check')).toBeDisabled();
        await answer('au revoir', 'au revoir');
        expect(ExpoSpeechRecognitionModule.start).toHaveBeenCalledWith(
            expect.objectContaining({ lang: 'fr-FR', interimResults: false, maxAlternatives: 3, recordingOptions: { persist: true } }),
        );
        expect(screen.getByTestId('practice-speak')).toHaveTextContent('au revoir');
        await fireEvent.press(screen.getByTestId('practice-check'));

        expect(await screen.findByLabelText('Matched')).toBeTruthy();
        expect(screen.getByLabelText('Pronunciation matched')).toBeTruthy();
        expect(screen.getByText('+14 pts')).toBeTruthy();
        expect(Haptics.notificationAsync).toHaveBeenCalledWith('success');
        // The attempt goes up as multipart, with the recording and the Bearer token.
        const [url, init] = calls('/check')[0];
        expect(url).toMatch(/\/api\/practice\/cards\/11\/check$/);
        expect(init.headers.Authorization).toBe('Bearer yca_1');
        // Serialized as the phone's fetch (expo/fetch) does: the recording's bytes go up as a WAV file part.
        const parts = await multipartParts(init.body);
        expect(parts.typedAnswer.content).toBe('au revoir');
        expect(parts.spokenAnswer.content).toBe('au revoir');
        expect(parts.audio).toMatchObject({ filename: 'recording_1.wav', contentType: 'audio/wav', content: 'RIFF' });
        // Then the expected answer is spoken in the target language.
        await waitFor(() => expect(calls('/api/tts').map(([, request]) => JSON.parse(request.body).language)).toContain('fr-FR'));

        await fireEvent.press(screen.getByTestId('practice-next'));
        expect(await screen.findByTestId('practice-counter')).toHaveTextContent('02 / 02');
        expect(screen.getByTestId('practice-typed').props.value).toBe('');

        await answer('mersi', 'merci');
        await fireEvent.press(screen.getByTestId('practice-check'));
        expect(await screen.findByText('The expected answer is merci. This result has been saved to your report.')).toBeTruthy();
        expect(screen.getByText('Card already scored today')).toBeTruthy();
        expect(screen.getByLabelText('Incorrect')).toBeTruthy();

        await fireEvent.press(screen.getByTestId('practice-next'));
        expect(await screen.findByTestId('session-complete')).toBeTruthy();
        expect(screen.getByTestId('finish-headline')).toHaveTextContent('Every word counts.');
        expect(screen.getByLabelText('50% correct')).toBeTruthy();
        expect(screen.getByText('1 correct')).toBeTruthy();
        expect(screen.getByText('1 to review')).toBeTruthy();
    });

    it('lets guests practise without saving, then invites them to create an account', async () => {
        useLocalSearchParams.mockReturnValue({ id: '4' });
        practiceDeck = { ...deck, cards: [deck.cards[0]] };
        checkResults = [{ passed: true, typingPassed: true, speakingPassed: true, correctAnswer: 'au revoir', points: null }];
        await renderWithProviders(<PracticeScreen />);

        await screen.findByTestId('practice-prompt');
        expect(screen.getByTestId('guest-notice')).toBeTruthy();
        await answer('au revoir', 'au revoir');
        await fireEvent.press(screen.getByTestId('practice-check'));
        await screen.findByLabelText('Matched');

        expect(screen.queryByTestId('practice-points')).toBeNull();
        expect(calls('/check')[0][1].headers.Authorization).toBeUndefined();
        expect(calls('/api/practice/decks/4')[0][0]).toMatch(/\?mode=all$/);
        await fireEvent.press(screen.getByTestId('practice-next'));
        expect(await screen.findByTestId('guest-create-account')).toBeTruthy();
        expect(screen.getByTestId('finish-headline')).toHaveTextContent('Perfect run!');

        // A public deck can be shared as a challenge, with the score in the link (SessionSharePanel.vue).
        const challenge = `${apiUrl}/decks/4/practice?s=1-1`;
        await fireEvent.press(screen.getByTestId('share-copy'));
        expect(Clipboard.setStringAsync).toHaveBeenCalledWith(challenge);
        expect(await screen.findByText('Link copied. Send it to anyone.')).toBeTruthy();
        const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
        await fireEvent.press(screen.getByTestId('share-whatsapp'));
        const message = 'I got 1/1 on “Les salutations” on Yuki Cards — can you beat me?';
        expect(openURL).toHaveBeenCalledWith(`https://wa.me/?text=${encodeURIComponent(`${message} ${challenge}`)}`);
    });

    it('offers no challenge for a private deck', async () => {
        practiceDeck = { deck: { ...deck.deck, isPublic: false }, cards: [deck.cards[0]] };
        checkResults = [{ passed: true, typingPassed: true, speakingPassed: true, correctAnswer: 'au revoir', points: 14 }];
        await signIn('learner@example.test', 'secret-password');
        await renderWithProviders(<PracticeScreen />);
        await screen.findByTestId('practice-prompt');
        await answer('au revoir', 'au revoir');
        await fireEvent.press(screen.getByTestId('practice-check'));
        await screen.findByLabelText('Matched');
        await fireEvent.press(screen.getByTestId('practice-next'));

        expect(await screen.findByTestId('session-complete')).toBeTruthy();
        expect(screen.queryByTestId('session-share')).toBeNull();
    });

    it('explains an empty practice mode', async () => {
        practiceDeck = { ...deck, cards: [] };
        await signIn('learner@example.test', 'secret-password');
        await renderWithProviders(<PracticeScreen />);

        expect(await screen.findByText('No cards need review yet.')).toBeTruthy();
    });

    it('closes the recognizer as soon as the answer is heard, and keeps it despite a late error', async () => {
        await renderWithProviders(<PracticeScreen />);
        await screen.findByTestId('practice-prompt');
        await fireEvent.changeText(screen.getByTestId('practice-typed'), 'au revoir');
        await fireEvent.press(screen.getByTestId('practice-speak'));
        await waitFor(() => expect(ExpoSpeechRecognitionModule.start).toHaveBeenCalled());

        await emitSpeechEvent('result', { isFinal: true, results: [{ transcript: 'au revoir', confidence: 0.9, segments: [] }] });
        // No waiting for Android's segmented session to time out.
        expect(ExpoSpeechRecognitionModule.stop).toHaveBeenCalledTimes(1);
        await emitSpeechEvent('error', { error: 'no-speech', message: 'No speech input' });
        await emitSpeechEvent('end');

        expect(screen.queryByText('No speech was heard. Tap the microphone and try again.')).toBeNull();
        expect(screen.getByTestId('practice-speak')).toHaveTextContent('au revoir');
        expect(screen.getByTestId('practice-check')).toBeEnabled();
    });

    it('explains a silent answer', async () => {
        await renderWithProviders(<PracticeScreen />);
        await screen.findByTestId('practice-prompt');

        await fireEvent.press(screen.getByTestId('practice-speak'));
        await waitFor(() => expect(ExpoSpeechRecognitionModule.start).toHaveBeenCalled());
        await emitSpeechEvent('end');
        expect(await screen.findByText('No speech was heard. Tap the microphone and try again.')).toBeTruthy();
        expect(screen.getByTestId('practice-check')).toBeDisabled();
    });

    it('asks for the microphone again from the "Enable mic" link, then listens', async () => {
        await renderWithProviders(<PracticeScreen />);
        await screen.findByTestId('practice-prompt');
        const request = ExpoSpeechRecognitionModule.requestPermissionsAsync as jest.Mock;

        request.mockResolvedValueOnce({ granted: false, status: 'denied', canAskAgain: true });
        await fireEvent.press(screen.getByTestId('practice-speak'));
        expect(await screen.findByTestId('practice-enable-mic')).toHaveTextContent('Enable mic');
        expect(screen.queryByRole('alert')).toBeNull();
        expect(ExpoSpeechRecognitionModule.start).not.toHaveBeenCalled();

        await fireEvent.press(screen.getByTestId('practice-enable-mic'));
        await waitFor(() => expect(ExpoSpeechRecognitionModule.start).toHaveBeenCalled());
        expect(screen.queryByTestId('practice-enable-mic')).toBeNull();
    });

    it('opens the phone settings once the system stops asking, and drops the link when allowed there', async () => {
        const openSettings = jest.spyOn(Linking, 'openSettings').mockResolvedValue();
        const appState = jest.spyOn(AppState, 'addEventListener');
        await renderWithProviders(<PracticeScreen />);
        await screen.findByTestId('practice-prompt');

        (ExpoSpeechRecognitionModule.requestPermissionsAsync as jest.Mock).mockResolvedValueOnce({
            granted: false,
            status: 'denied',
            canAskAgain: false,
        });
        await fireEvent.press(screen.getByTestId('practice-speak'));
        await fireEvent.press(await screen.findByTestId('practice-enable-mic'));
        expect(openSettings).toHaveBeenCalled();
        expect(screen.getByTestId('practice-enable-mic')).toBeTruthy();

        // Back in the app with the microphone allowed in the settings.
        const onChange = appState.mock.calls.filter(([type]) => type === 'change').at(-1)![1];
        await act(async () => onChange('active'));
        await waitFor(() => expect(screen.queryByTestId('practice-enable-mic')).toBeNull());
    });
});

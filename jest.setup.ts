// Native modules that have no JavaScript implementation under Jest.
import mockAsyncStorage from '@react-native-async-storage/async-storage/jest/async-storage-mock';

jest.mock('@react-native-async-storage/async-storage', () => mockAsyncStorage);
jest.mock('expo-localization', () => ({
    getLocales: () => [{ languageTag: 'en-US', languageCode: 'en' }],
    getCalendars: () => [{ timeZone: 'Europe/Paris', calendar: 'gregorian', uses24hourClock: true, firstWeekday: 2 }],
}));

// The keychain: an in-memory store per test file.
jest.mock('expo-secure-store', () => {
    const store = new Map<string, string>();
    return {
        getItemAsync: jest.fn(async (key: string) => store.get(key) ?? null),
        setItemAsync: jest.fn(async (key: string, value: string) => void store.set(key, value)),
        deleteItemAsync: jest.fn(async (key: string) => void store.delete(key)),
    };
});

// Speech recognition: tests drive it with emitSpeechEvent() from src/testing/speech.ts.
jest.mock('expo-speech-recognition', () => {
    const handlers = new Map<string, Set<(event: unknown) => void>>();
    const { useEffect } = jest.requireActual('react');
    return {
        __handlers: handlers,
        ExpoSpeechRecognitionModule: {
            start: jest.fn(),
            stop: jest.fn(),
            abort: jest.fn(),
            requestPermissionsAsync: jest.fn(async () => ({ granted: true, status: 'granted' })),
            getPermissionsAsync: jest.fn(async () => ({ granted: true, status: 'granted' })),
            isRecognitionAvailable: jest.fn(() => true),
            supportsRecording: jest.fn(() => true),
        },
        useSpeechRecognitionEvent: (name: string, handler: (event: unknown) => void) => {
            useEffect(() => {
                if (!handlers.has(name)) handlers.set(name, new Set());
                handlers.get(name)!.add(handler);
                return () => handlers.get(name)!.delete(handler);
            }, [name, handler]);
        },
    };
});

jest.mock('expo-audio', () => ({
    // A short clip that plays to its end as soon as play() is called (tests swap in a longer one when they need to).
    createAudioPlayer: jest.fn(() => {
        const listeners: ((status: object) => void)[] = [];
        const emit = (status: object) => listeners.forEach((listener) => listener(status));
        return {
            addListener: jest.fn((_event: string, listener: (status: object) => void) => listeners.push(listener)),
            play: jest.fn(() => {
                emit({ playing: true, duration: 0.4, currentTime: 0, didJustFinish: false });
                emit({ playing: false, duration: 0.4, currentTime: 0.4, didJustFinish: true });
            }),
            remove: jest.fn(),
        };
    }),
    setAudioModeAsync: jest.fn(async () => {}),
}));

jest.mock('expo-file-system', () => {
    // new File(directory, name) or new File(uri), like the real class; recordings read back as 4 bytes ("RIFF").
    class File {
        uri: string;
        exists = true;
        // The real File derives the MIME type from the extension.
        get type() {
            const types: Record<string, string> = {
                wav: 'audio/wav',
                jpg: 'image/jpeg',
                jpeg: 'image/jpeg',
                zip: 'application/zip',
                json: 'application/json',
            };
            return types[this.uri.split('.').pop() ?? ''] ?? 'application/octet-stream';
        }
        constructor(directoryOrUri: { uri: string } | string, name?: string) {
            this.uri = typeof directoryOrUri === 'string' ? directoryOrUri : `${directoryOrUri.uri}/${name}`;
        }
        get size() {
            return 1234;
        }
        get name() {
            return this.uri.split('/').pop() ?? '';
        }
        async bytes() {
            return new Uint8Array([82, 73, 70, 70]);
        }
        write() {}
        copy() {}
        delete() {}
    }
    return { File, Paths: { cache: { uri: 'file:///cache' } } };
});

jest.mock('expo-document-picker', () => ({ getDocumentAsync: jest.fn(async () => ({ canceled: true, assets: null })) }));

jest.mock('expo-sharing', () => ({ shareAsync: jest.fn(async () => {}) }));

// The picker returns a large photo; the manipulator "renders" it to a JPEG in the cache.
jest.mock('expo-image-picker', () => {
    const photo = { canceled: false, assets: [{ uri: 'file:///picker/photo.heic', width: 4032, height: 3024 }] };
    return {
        launchImageLibraryAsync: jest.fn(async () => photo),
        launchCameraAsync: jest.fn(async () => photo),
        requestCameraPermissionsAsync: jest.fn(async () => ({ granted: true, status: 'granted' })),
    };
});

jest.mock('expo-image-manipulator', () => {
    type MockContext = { resize: jest.Mock; renderAsync: jest.Mock };
    const context: MockContext = {
        resize: jest.fn((): MockContext => context),
        renderAsync: jest.fn(async () => ({
            saveAsync: jest.fn(async () => ({ uri: 'file:///cache/ImageManipulator/picked.jpg', width: 1600, height: 1200 })),
        })),
    };
    return { ImageManipulator: { manipulate: jest.fn(() => context) }, SaveFormat: { JPEG: 'jpeg', PNG: 'png', WEBP: 'webp' } };
});

jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn(async () => true) }));

// Social sign-in (src/auth/social.ts): no provider is configured unless a test sets the IDs.
jest.mock('@/auth/socialConfig', () => ({
    socialConfig: { googleWebClientId: '', googleIosClientId: '', facebookAppId: '', facebookClientToken: '' },
}));

jest.mock('@react-native-google-signin/google-signin', () => ({
    GoogleSignin: {
        configure: jest.fn(),
        hasPlayServices: jest.fn(async () => true),
        signIn: jest.fn(async () => ({ type: 'success', data: { idToken: 'google-id-token', user: { email: 'learner@example.test' } } })),
        signOut: jest.fn(async () => null),
    },
    isSuccessResponse: (response: { type: string }) => response.type === 'success',
    isErrorWithCode: (error: unknown) => typeof error === 'object' && error !== null && 'code' in error,
    statusCodes: {
        SIGN_IN_CANCELLED: 'SIGN_IN_CANCELLED',
        IN_PROGRESS: 'IN_PROGRESS',
        PLAY_SERVICES_NOT_AVAILABLE: 'PLAY_SERVICES_NOT_AVAILABLE',
    },
}));

jest.mock('react-native-fbsdk-next', () => ({
    LoginManager: { logInWithPermissions: jest.fn(async () => ({ isCancelled: false })), logOut: jest.fn() },
    AccessToken: { getCurrentAccessToken: jest.fn(async () => ({ accessToken: 'fb-access-token' })) },
    AuthenticationToken: {
        getAuthenticationTokenIOS: jest.fn(async () => ({ authenticationToken: 'fb-limited-token', nonce: 'nonce-1' })),
    },
}));

jest.mock('expo-apple-authentication', () => ({
    isAvailableAsync: jest.fn(async () => false),
    signInAsync: jest.fn(async () => ({ identityToken: 'apple-identity-token', fullName: { givenName: 'Hana', familyName: 'Learner' } })),
    formatFullName: (name: { givenName?: string; familyName?: string }) => [name.givenName, name.familyName].filter(Boolean).join(' '),
    AppleAuthenticationScope: { FULL_NAME: 0, EMAIL: 1 },
    AppleAuthenticationButtonType: { SIGN_IN: 0, CONTINUE: 1 },
    AppleAuthenticationButtonStyle: { WHITE: 0, WHITE_OUTLINE: 1, BLACK: 2 },
    AppleAuthenticationButton: () => null,
}));

jest.mock('expo-crypto', () => ({
    randomUUID: () => 'nonce-1',
    getRandomValues: <T extends Uint32Array>(array: T) => {
        for (let index = 0; index < array.length; index += 1) array[index] = Math.floor(Math.random() * 0xffffffff);
        return array;
    },
    digestStringAsync: jest.fn(async () => 'sha256-of-nonce-1'),
    CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
}));

jest.mock('expo-haptics', () => ({
    notificationAsync: jest.fn(async () => {}),
    NotificationFeedbackType: { Success: 'success', Error: 'error', Warning: 'warning' },
}));

// The phone's FormData: React Native's, patched by Expo's runtime (append/entries) for expo/fetch, which is the
// global fetch there. Tests serialize request bodies with expo/fetch's converter (src/testing/multipart.ts),
// so a part that the phone cannot send fails here too.
const ReactNativeFormData = jest.requireActual('react-native/Libraries/Network/FormData').default;
jest.requireActual('expo/build/winter/FormData').installFormDataPatch(ReactNativeFormData);
globalThis.FormData = ReactNativeFormData;

// Notifications: permission granted, a fixed Expo push token; tests flip Device.isDevice / the project id when needed.
jest.mock('expo-notifications', () => ({
    setNotificationHandler: jest.fn(),
    setNotificationChannelAsync: jest.fn(async () => null),
    getPermissionsAsync: jest.fn(async () => ({ granted: false, canAskAgain: true, status: 'undetermined' })),
    requestPermissionsAsync: jest.fn(async () => ({ granted: true, canAskAgain: true, status: 'granted' })),
    getExpoPushTokenAsync: jest.fn(async () => ({ type: 'expo', data: 'ExponentPushToken[test-phone]' })),
    getLastNotificationResponseAsync: jest.fn(async () => null),
    addNotificationResponseReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
    AndroidImportance: { DEFAULT: 5, HIGH: 6 },
}));

jest.mock('expo-device', () => ({ isDevice: true, deviceName: 'Test phone', modelName: 'Pixel' }));

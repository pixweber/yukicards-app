import { fireEvent, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import OnboardingScreen from '@/app/onboarding';
import { signIn, signOut } from '@/auth/session';
import { onboardingSlides } from '@/features/onboarding/onboarding';
import { jsonResponse, renderWithProviders, tokenResponse } from '@/testing/renderWithProviders';

jest.mock('expo-router', () => ({
    router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: jest.fn(() => true) },
    useLocalSearchParams: jest.fn(() => ({})),
}));

const { useLocalSearchParams } = jest.requireMock('expo-router');

// Pages through the slides with Next (the FlatList only renders what is on screen, so the buttons drive it).
async function goToLastSlide() {
    for (let index = 0; index < onboardingSlides.length - 1; index++) {
        await fireEvent.press(screen.getByTestId('onboarding-next'));
    }
}

beforeEach(async () => {
    globalThis.fetch = jest.fn();
    await signOut();
    jest.clearAllMocks();
    useLocalSearchParams.mockReturnValue({});
});

describe('Onboarding', () => {
    it('has six short slides, each with an illustration', async () => {
        await renderWithProviders(<OnboardingScreen />);

        expect(onboardingSlides).toHaveLength(6);
        expect(screen.getByTestId('onboarding-slide-welcome')).toBeTruthy();
        expect(screen.getByText('Any language. Your words.')).toBeTruthy();
        expect(screen.getByTestId('onboarding-skip')).toHaveTextContent('Skip');
    });

    it('ends with account choices for a guest', async () => {
        await renderWithProviders(<OnboardingScreen />);
        await goToLastSlide();

        expect(screen.queryByTestId('onboarding-next')).toBeNull();
        await fireEvent.press(screen.getByTestId('onboarding-register'));
        expect(router.replace).toHaveBeenCalledWith({ pathname: '/auth', params: { mode: 'register' } });
        await fireEvent.press(screen.getByTestId('onboarding-sign-in'));
        expect(router.replace).toHaveBeenCalledWith('/auth');
        await fireEvent.press(screen.getByTestId('onboarding-guest'));
        expect(router.back).toHaveBeenCalled();
    });

    it('can be skipped at any time', async () => {
        await renderWithProviders(<OnboardingScreen />);

        await fireEvent.press(screen.getByTestId('onboarding-skip'));
        expect(router.back).toHaveBeenCalled();
    });

    it('replays from Profile with a close button and no sign-up offer', async () => {
        jest.mocked(globalThis.fetch).mockResolvedValueOnce(jsonResponse(200, tokenResponse()));
        await signIn('learner@example.test', 'secret-password');
        useLocalSearchParams.mockReturnValue({ replay: '1' });
        await renderWithProviders(<OnboardingScreen />);

        expect(screen.getByTestId('onboarding-skip')).toHaveTextContent('Close');
        await goToLastSlide();
        expect(screen.queryByTestId('onboarding-register')).toBeNull();
        await fireEvent.press(screen.getByTestId('onboarding-done'));
        expect(router.back).toHaveBeenCalled();
    });

    it('is translated into French', async () => {
        const { translate } = jest.requireActual('@/i18n/translate');
        for (const slide of onboardingSlides) {
            expect(translate('fr', slide.title)).not.toBe(translate('en', slide.title));
            expect(translate('fr', slide.lead)).not.toBe(translate('en', slide.lead));
        }
    });
});

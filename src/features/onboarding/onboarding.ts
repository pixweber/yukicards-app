import AsyncStorage from '@react-native-async-storage/async-storage';

// First-launch introduction: the landing page's pitch, as short slides (the web's long Home text stays on the web).
// It shows once. The flag is read before the splash screen hides, so Home never flashes first.
const storageKey = 'yukicards.onboardingSeen';
let seen = false;

export async function loadOnboardingSeen(): Promise<boolean> {
    try {
        seen = (await AsyncStorage.getItem(storageKey)) === '1';
    } catch {
        seen = false;
    }
    return seen;
}

export const isOnboardingSeen = () => seen;

/** Marks the introduction as shown: in memory at once (no second push), then on disk. */
export function markOnboardingSeen(): void {
    seen = true;
    AsyncStorage.setItem(storageKey, '1').catch(() => {});
}

export type OnboardingSlide = { key: string; /** A bundled asset (require()). */ image: number; title: string; lead: string };

// 3D clay illustrations generated with the web's AI cover style (fal.ai FLUX.1 schnell);
// the prompts are kept in assets/images/onboarding/prompts.json.
export const onboardingSlides: OnboardingSlide[] = [
    {
        key: 'welcome',
        image: require('../../../assets/images/onboarding/1-welcome.webp'),
        title: 'onboarding1Title',
        lead: 'onboarding1Lead',
    },
    { key: 'type', image: require('../../../assets/images/onboarding/2-type.webp'), title: 'onboarding2Title', lead: 'onboarding2Lead' },
    { key: 'say', image: require('../../../assets/images/onboarding/3-say.webp'), title: 'onboarding3Title', lead: 'onboarding3Lead' },
    {
        key: 'create',
        image: require('../../../assets/images/onboarding/4-create.webp'),
        title: 'onboarding4Title',
        lead: 'onboarding4Lead',
    },
    {
        key: 'points',
        image: require('../../../assets/images/onboarding/5-points.webp'),
        title: 'onboarding5Title',
        lead: 'onboarding5Lead',
    },
    { key: 'ready', image: require('../../../assets/images/onboarding/6-ready.webp'), title: 'onboarding6Title', lead: 'onboarding6Lead' },
];

export const welcomeImage = onboardingSlides[0].image;

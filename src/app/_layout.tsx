import {
    PlusJakartaSans_200ExtraLight,
    PlusJakartaSans_400Regular,
    PlusJakartaSans_400Regular_Italic,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
    PlusJakartaSans_800ExtraBold_Italic,
    useFonts,
} from '@expo-google-fonts/plus-jakarta-sans';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ApiError } from '@/api/client';
import { AuthProvider } from '@/auth/AuthProvider';
import { restoreSession } from '@/auth/session';
import { ToastHost } from '@/features/feedback/ToastHost';
import { useNotificationTaps } from '@/features/notifications/useNotificationTaps';
import { loadOnboardingSeen } from '@/features/onboarding/onboarding';
import { I18nProvider, useI18n } from '@/i18n/I18nProvider';
import { colors, fonts } from '@/theme/tokens';

SplashScreen.preventAutoHideAsync();

const queryClient = new QueryClient({
    defaultOptions: {
        queries: {
            staleTime: 30_000,
            // Retry network hiccups, not answers the server has already given (4xx).
            retry: (failures, error) => failures < 2 && !(error instanceof ApiError && error.status >= 400 && error.status < 500),
        },
    },
});

export default function RootLayout() {
    const [fontsLoaded, fontError] = useFonts({
        PlusJakartaSans_200ExtraLight,
        PlusJakartaSans_400Regular,
        PlusJakartaSans_400Regular_Italic,
        PlusJakartaSans_500Medium,
        PlusJakartaSans_600SemiBold,
        PlusJakartaSans_700Bold,
        PlusJakartaSans_800ExtraBold,
        PlusJakartaSans_800ExtraBold_Italic,
    });
    const [sessionReady, setSessionReady] = useState(false);

    useEffect(() => {
        // The onboarding flag is read here too, so Home knows before the splash hides whether to open it.
        Promise.allSettled([restoreSession(), loadOnboardingSeen()]).finally(() => setSessionReady(true));
    }, []);

    const ready = (fontsLoaded || fontError !== null) && sessionReady;
    useEffect(() => {
        if (ready) SplashScreen.hideAsync();
    }, [ready]);

    if (!ready) return null;

    return (
        <SafeAreaProvider>
            <QueryClientProvider client={queryClient}>
                <I18nProvider>
                    <AuthProvider>
                        <StatusBar style="dark" />
                        <RootStack />
                        <ToastHost />
                    </AuthProvider>
                </I18nProvider>
            </QueryClientProvider>
        </SafeAreaProvider>
    );
}

function RootStack() {
    const { t } = useI18n();
    // Inside the QueryClientProvider, after the session is restored.
    useNotificationTaps();
    return (
        <Stack
            screenOptions={{
                contentStyle: { backgroundColor: colors.canvas },
                headerStyle: { backgroundColor: colors.surface },
                headerTintColor: colors.ink,
                headerTitleStyle: { fontFamily: fonts.heading },
                headerShadowVisible: false,
                headerBackButtonDisplayMode: 'minimal',
            }}>
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen
                name="onboarding"
                options={{ headerShown: false, presentation: 'fullScreenModal', animation: 'fade', gestureEnabled: false }}
            />
            <Stack.Screen name="auth" options={{ presentation: 'modal', title: t('account') }} />
            <Stack.Screen name="languages" options={{ presentation: 'modal', title: '' }} />
            <Stack.Screen name="notifications" options={{ title: t('notifications') }} />
            <Stack.Screen name="delete-account" options={{ presentation: 'modal', title: t('deleteAccount') }} />
            <Stack.Screen name="privacy" options={{ title: t('privacyPolicy') }} />
            <Stack.Screen name="decks/[id]/practice" options={{ title: t('practice') }} />
            <Stack.Screen name="categories/[slug]" options={{ title: '' }} />
            <Stack.Screen name="decks/[id]/index" options={{ title: t('allDecks') }} />
            <Stack.Screen name="manage/index" options={{ title: t('manage') }} />
            <Stack.Screen name="manage/new" options={{ title: t('createDeck') }} />
            <Stack.Screen name="manage/[id]/index" options={{ title: '' }} />
        </Stack>
    );
}

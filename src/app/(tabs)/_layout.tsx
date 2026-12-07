import { router, Tabs } from 'expo-router';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { HomeIcon, RectangleStackIcon, Squares2X2Icon, TrophyIcon, UserIcon } from 'react-native-heroicons/outline';

import { useAuth } from '@/auth/AuthProvider';
import { Brand } from '@/components/Brand';
import { LearningSwitcher } from '@/features/learning/LearningSwitcher';
import { NotificationBell } from '@/features/notifications/NotificationBell';
import { useLearning } from '@/features/learning/learning';
import { useI18n } from '@/i18n/I18nProvider';
import { colors, fonts } from '@/theme/tokens';

// Same icons as the web header (AppHeader.vue): heroicons outline 24.
// The one-time "What do you want to learn?" question opens once per launch at most (App.vue's watcher).
let languageQuestionAsked = false;

export default function TabsLayout() {
    const { t } = useI18n();
    const { user } = useAuth();
    const { learning } = useLearning();

    // A signed-in learner who was never asked which language to learn gets the question (LanguageDialog.vue).
    useEffect(() => {
        if (!user || user.isImpersonating || !learning.onboardingNeeded || languageQuestionAsked) return;
        languageQuestionAsked = true;
        router.push({ pathname: '/languages', params: { mode: 'onboarding' } });
    }, [user, learning.onboardingNeeded]);

    return (
        <Tabs
            screenOptions={{
                headerTitle: () => <Brand />,
                headerTitleAlign: 'left',
                // AppHeader.vue's tools: the language being learned (and, signed in, the notifications).
                headerRight: () => (
                    <View style={styles.headerTools}>
                        <LearningSwitcher />
                        <NotificationBell />
                    </View>
                ),
                headerStyle: { backgroundColor: colors.surface },
                headerShadowVisible: false,
                sceneStyle: { backgroundColor: colors.canvas },
                tabBarActiveTintColor: colors.primaryDark,
                tabBarInactiveTintColor: colors.muted,
                tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.line },
                // Tab labels stay at a fixed size, like most apps: at large system font sizes they truncated ("Leaderbo…").
                tabBarAllowFontScaling: false,
                tabBarLabelStyle: { fontFamily: fonts.semibold, fontSize: 11 },
            }}>
            <Tabs.Screen
                name="index"
                options={{ title: t('tabHome'), tabBarIcon: ({ color, size }) => <HomeIcon color={color} size={size} /> }}
            />
            <Tabs.Screen
                name="explore"
                options={{ title: t('tabExplore'), tabBarIcon: ({ color, size }) => <RectangleStackIcon color={color} size={size} /> }}
            />
            <Tabs.Screen
                name="decks"
                options={{ title: t('tabMyDecks'), tabBarIcon: ({ color, size }) => <Squares2X2Icon color={color} size={size} /> }}
            />
            <Tabs.Screen
                name="leaderboard"
                options={{ title: t('tabLeaderboard'), tabBarIcon: ({ color, size }) => <TrophyIcon color={color} size={size} /> }}
            />
            <Tabs.Screen
                name="profile"
                options={{ title: t('tabProfile'), tabBarIcon: ({ color, size }) => <UserIcon color={color} size={size} /> }}
            />
        </Tabs>
    );
}

const styles = StyleSheet.create({
    headerTools: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingRight: 16 },
});

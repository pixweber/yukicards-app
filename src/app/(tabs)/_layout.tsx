import { Tabs } from 'expo-router';
import { HomeIcon, RectangleStackIcon, Squares2X2Icon, TrophyIcon, UserIcon } from 'react-native-heroicons/outline';

import { Brand } from '@/components/Brand';
import { useI18n } from '@/i18n/I18nProvider';
import { colors, fonts } from '@/theme/tokens';

// Same icons as the web header (AppHeader.vue): heroicons outline 24.
export default function TabsLayout() {
    const { t } = useI18n();

    return (
        <Tabs
            screenOptions={{
                headerTitle: () => <Brand />,
                headerTitleAlign: 'left',
                headerStyle: { backgroundColor: colors.surface },
                headerShadowVisible: false,
                sceneStyle: { backgroundColor: colors.canvas },
                tabBarActiveTintColor: colors.primaryDark,
                tabBarInactiveTintColor: colors.muted,
                tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.line },
                tabBarLabelStyle: { fontFamily: fonts.semibold, fontSize: 12 },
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

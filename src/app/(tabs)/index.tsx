import { useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

import { useAuth } from '@/auth/AuthProvider';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { CategoryCards } from '@/components/CategoryCards';
import { ContinueCard } from '@/components/ContinueCard';
import { HomeDecks } from '@/components/HomeDecks';
import { RichText } from '@/components/RichText';
import { isOnboardingSeen, markOnboardingSeen, welcomeImage } from '@/features/onboarding/onboarding';
import { useI18n } from '@/i18n/I18nProvider';
import { colors, fonts, radius } from '@/theme/tokens';

// The app Home: short and task-first. The web landing page's pitch lives in the onboarding slides
// (first launch, and Profile → About); Home keeps a compact hero, categories and popular decks.
export default function HomeScreen() {
    const { t } = useI18n();
    const { user } = useAuth();
    const queryClient = useQueryClient();
    const [refreshing, setRefreshing] = useState(false);

    // First launch as a guest: show the introduction once. A signed-in learner already knows the app.
    useFocusEffect(
        useCallback(() => {
            if (isOnboardingSeen()) return;
            markOnboardingSeen();
            if (!user) router.push('/onboarding');
        }, [user]),
    );

    async function refresh() {
        setRefreshing(true);
        await Promise.all([
            queryClient.invalidateQueries({ queryKey: ['categories'] }),
            queryClient.invalidateQueries({ queryKey: ['publicDecks'] }),
            user ? queryClient.invalidateQueries({ queryKey: ['myDecks'] }) : null,
        ]);
        setRefreshing(false);
    }

    return (
        <ScrollView
            contentContainerStyle={styles.page}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary} />}>
            {user ? (
                <View style={styles.greeting}>
                    <AppText style={styles.greetingText} accessibilityRole="header" numberOfLines={1} testID="home-greeting">
                        {t('homeGreeting', { name: user.displayName.split(' ')[0] })}
                    </AppText>
                </View>
            ) : (
                <View style={styles.hero} testID="home-hero">
                    <Image source={welcomeImage} style={styles.heroImage} contentFit="cover" accessible={false} />
                    <View style={styles.heroBody}>
                        <View style={styles.heroText}>
                            <RichText source={t('landingTitle')} style={styles.heroTitle} />
                            <AppText variant="muted" style={styles.heroLead}>
                                {t('homeGuestLead')}
                            </AppText>
                        </View>
                        <Button title={t('signIn')} fullWidth onPress={() => router.push('/auth')} testID="home-sign-in" />
                    </View>
                </View>
            )}
            {user ? <ContinueCard /> : null}
            <CategoryCards />
            <HomeDecks />
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    // 20 pt between Home blocks; the greeting sits closer (10 pt) to the Continue card it introduces.
    page: { gap: 20, paddingTop: 12, paddingBottom: 32 },
    greeting: { paddingHorizontal: 20, marginBottom: -10 },
    greetingText: { fontFamily: fonts.heading, fontSize: 23, lineHeight: 28, letterSpacing: -1, color: colors.ink },
    hero: {
        marginHorizontal: 20,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: colors.line,
        borderRadius: radius.lg,
        backgroundColor: colors.surface,
    },
    // The cover bleeds to the card's edges, like a deck card's cover; the card's corners clip it.
    heroImage: { width: '100%', aspectRatio: 2 },
    heroBody: { padding: 16, gap: 14 },
    heroText: { gap: 4 },
    // landingTitle ("Learn it. Say it. Own it."), at a card's size instead of the web's 46px hero.
    heroTitle: { fontFamily: fonts.heading, fontSize: 22, lineHeight: 25, letterSpacing: -1, color: colors.ink },
    heroLead: { fontSize: 15, lineHeight: 22 },
});

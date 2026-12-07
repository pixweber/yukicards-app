import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '@/auth/AuthProvider';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { RichText } from '@/components/RichText';
import { markOnboardingSeen, type OnboardingSlide, onboardingSlides } from '@/features/onboarding/onboarding';
import { useI18n } from '@/i18n/I18nProvider';
import { colors, fonts, maxFontScale, radius } from '@/theme/tokens';

// Six short slides with a clay illustration each. Opened by Home on first launch, and by Profile → About (?replay=1).
export default function OnboardingScreen() {
    const { t } = useI18n();
    const { user } = useAuth();
    const { replay } = useLocalSearchParams<{ replay?: string }>();
    const { width, height } = useWindowDimensions();
    const list = useRef<FlatList<OnboardingSlide>>(null);
    const [page, setPage] = useState(0);
    const last = onboardingSlides.length - 1;
    // The account buttons only make sense for a guest seeing the app for the first time.
    const offerAccount = !user && replay !== '1';
    const imageSize = Math.min(width - 64, height * 0.4, 340);

    function close() {
        markOnboardingSeen();
        if (router.canGoBack()) router.back();
        else router.replace('/');
    }

    function openAuth(mode?: 'register') {
        markOnboardingSeen();
        router.replace(mode ? { pathname: '/auth', params: { mode } } : '/auth');
    }

    function goTo(index: number) {
        list.current?.scrollToIndex({ index, animated: true });
        setPage(index);
    }

    return (
        <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
            <View style={styles.top}>
                {page < last || !offerAccount ? (
                    <Pressable onPress={close} hitSlop={8} style={styles.skip} accessibilityRole="button" testID="onboarding-skip">
                        <Text maxFontSizeMultiplier={maxFontScale} style={styles.skipText}>
                            {replay === '1' ? t('close') : t('onboardingSkip')}
                        </Text>
                    </Pressable>
                ) : null}
            </View>

            <FlatList
                ref={list}
                data={onboardingSlides}
                keyExtractor={(slide) => slide.key}
                horizontal
                pagingEnabled
                bounces={false}
                showsHorizontalScrollIndicator={false}
                getItemLayout={(_, index) => ({ length: width, offset: width * index, index })}
                onMomentumScrollEnd={(event) => setPage(Math.round(event.nativeEvent.contentOffset.x / width))}
                renderItem={({ item, index }) => (
                    <View
                        style={[styles.slide, { width }]}
                        accessibilityLabel={t('onboardingStep', { page: index + 1, pages: onboardingSlides.length })}
                        testID={`onboarding-slide-${item.key}`}>
                        <View style={[styles.tile, { width: imageSize, height: imageSize }]}>
                            <Image source={item.image} style={StyleSheet.absoluteFill} contentFit="cover" accessible={false} />
                        </View>
                        <RichText source={t(item.title)} style={styles.title} emphasisStyle={styles.titleAccent} />
                        <AppText variant="muted" style={styles.lead}>
                            {t(item.lead)}
                        </AppText>
                    </View>
                )}
            />

            <View style={styles.bottom}>
                <View style={styles.dots} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
                    {onboardingSlides.map((slide, index) => (
                        <View key={slide.key} style={[styles.dot, index === page && styles.dotActive]} />
                    ))}
                </View>
                {page < last ? (
                    <Button title={t('onboardingNext')} size="large" fullWidth onPress={() => goTo(page + 1)} testID="onboarding-next" />
                ) : offerAccount ? (
                    <View style={styles.actions}>
                        <Button
                            title={t('createAccount')}
                            size="large"
                            fullWidth
                            onPress={() => openAuth('register')}
                            testID="onboarding-register"
                        />
                        <Button title={t('signIn')} variant="ghost" fullWidth onPress={() => openAuth()} testID="onboarding-sign-in" />
                        <Pressable onPress={close} hitSlop={8} style={styles.guest} accessibilityRole="button" testID="onboarding-guest">
                            <Text maxFontSizeMultiplier={maxFontScale} style={styles.guestText}>
                                {t('browseAsGuest')}
                            </Text>
                        </Pressable>
                    </View>
                ) : (
                    <Button title={t('onboardingDone')} size="large" fullWidth onPress={close} testID="onboarding-done" />
                )}
            </View>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.canvas },
    top: { height: 48, flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: 12 },
    skip: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10 },
    skipText: { fontFamily: fonts.semibold, fontSize: 15, color: colors.primaryDark },
    slide: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32, gap: 14 },
    // The generated backgrounds are close to, not exactly, the canvas: a rounded tile makes the edge intentional.
    tile: {
        overflow: 'hidden',
        marginBottom: 18,
        borderRadius: 28,
        borderWidth: 1,
        borderColor: colors.line,
        backgroundColor: colors.surface,
    },
    title: { fontFamily: fonts.heading, fontSize: 24, lineHeight: 29, letterSpacing: -1, color: colors.ink, textAlign: 'center' },
    titleAccent: { color: colors.primary },
    lead: { fontSize: 16, lineHeight: 23, textAlign: 'center' },
    bottom: { gap: 20, paddingHorizontal: 24, paddingTop: 8, paddingBottom: 16 },
    dots: { flexDirection: 'row', justifyContent: 'center', gap: 8 },
    dot: { width: 8, height: 8, borderRadius: radius.pill, backgroundColor: colors.track },
    dotActive: { width: 24, backgroundColor: colors.primary },
    actions: { gap: 10 },
    guest: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
    guestText: { fontFamily: fonts.semibold, fontSize: 15, color: colors.primaryDark },
});

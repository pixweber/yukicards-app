import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { ArrowDownIcon, ArrowRightIcon, ChatBubbleLeftRightIcon, CheckIcon, RectangleStackIcon } from 'react-native-heroicons/outline';

import { useAuth } from '@/auth/AuthProvider';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { RichText } from '@/components/RichText';
import { useI18n } from '@/i18n/I18nProvider';
import { colors, fonts, fontSize } from '@/theme/tokens';

// LandingPage.vue .story-section: the dark band where a deck card becomes a real conversation.
// The call to action opens "My decks" when signed in, otherwise account creation.
export function StorySection() {
    const { t } = useI18n();
    const { user } = useAuth();
    const points = ['unlimitedLanguages', 'typedSpokenRecall', 'progressRecorded'];

    return (
        <View style={styles.section} testID="story-section">
            <AppText variant="eyebrow" style={styles.eyebrow}>
                {t('startFirstDeck')}
            </AppText>
            <RichText source={t('authPromiseTitle')} style={styles.title} emphasisStyle={styles.titleAccent} />
            <AppText style={styles.lead}>{t('authPromiseLead')}</AppText>
            <View style={styles.points}>
                {points.map((key) => (
                    <View key={key} style={styles.point}>
                        <CheckIcon color={colors.accentOnDark} size={16} />
                        <AppText style={styles.pointText}>{t(key)}</AppText>
                    </View>
                ))}
            </View>

            <View style={styles.example} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
                <View style={styles.flashcard}>
                    <View style={styles.caption}>
                        <RectangleStackIcon color={colors.primaryDark} size={18} />
                        <Text style={styles.captionText}>{t('storyInYourDeck')}</Text>
                    </View>
                    <AppText variant="muted">{t('storyPrompt')}</AppText>
                    <Text style={styles.answer}>À demain !</Text>
                </View>
                <View style={styles.connector}>
                    <ArrowDownIcon color={colors.accentOnDark} size={18} />
                </View>
                <View style={styles.conversation}>
                    <View style={styles.caption}>
                        <ChatBubbleLeftRightIcon color={colors.accentOnDark} size={18} />
                        <Text style={[styles.captionText, styles.captionOnDark]}>{t('storyInConversation')}</Text>
                    </View>
                    <Text style={[styles.bubble, styles.incoming]}>On se retrouve demain ?</Text>
                    <Text style={[styles.bubble, styles.outgoing]}>À demain !</Text>
                </View>
            </View>

            <Button
                title={user ? t('myDecks') : t('startLearning')}
                icon={<ArrowRightIcon color={colors.surface} size={18} />}
                style={styles.cta}
                onPress={() => (user ? router.navigate('/decks') : router.push({ pathname: '/auth', params: { mode: 'register' } }))}
                testID="story-cta"
            />
        </View>
    );
}

const styles = StyleSheet.create({
    section: { paddingVertical: 64, paddingHorizontal: 20, backgroundColor: colors.ink },
    eyebrow: { color: colors.accentOnDark },
    // .story-copy h2: clamp(38px, …), -2px, white with an accent-on-dark <em>.
    title: {
        marginTop: 16,
        marginBottom: 20,
        fontFamily: fonts.bold,
        fontSize: 38,
        lineHeight: 43,
        letterSpacing: -2,
        color: colors.surface,
    },
    titleAccent: { color: colors.accentOnDark },
    lead: { color: colors.mutedOnDark, lineHeight: 27 },
    points: { gap: 10, marginTop: 24 },
    point: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    pointText: { color: colors.onDark },
    example: { marginTop: 36 },
    flashcard: {
        marginRight: 30,
        padding: 20,
        gap: 4,
        borderWidth: 1,
        borderColor: colors.line,
        borderRadius: 16,
        backgroundColor: colors.surface,
    },
    caption: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
    captionText: { color: colors.primaryDark, fontFamily: fonts.bold, fontSize: fontSize.sm },
    captionOnDark: { color: colors.accentOnDark },
    answer: { color: colors.ink, fontFamily: fonts.bold, fontSize: 26 },
    connector: {
        zIndex: 1,
        width: 34,
        height: 34,
        marginVertical: -5,
        alignSelf: 'center',
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderColor: colors.darkBorder,
        borderRadius: 17,
        backgroundColor: colors.ink,
    },
    conversation: {
        marginLeft: 30,
        padding: 20,
        gap: 8,
        borderWidth: 1,
        borderColor: colors.darkBorder,
        borderRadius: 16,
        backgroundColor: colors.darkSurface,
    },
    bubble: { paddingVertical: 8, paddingHorizontal: 12, overflow: 'hidden', fontFamily: fonts.regular, fontSize: 16 },
    incoming: {
        alignSelf: 'flex-start',
        borderTopLeftRadius: 12,
        borderTopRightRadius: 12,
        borderBottomRightRadius: 12,
        borderBottomLeftRadius: 3,
        backgroundColor: colors.darkHover,
        color: colors.onDark,
    },
    outgoing: {
        alignSelf: 'flex-end',
        borderTopLeftRadius: 12,
        borderTopRightRadius: 12,
        borderBottomRightRadius: 3,
        borderBottomLeftRadius: 12,
        backgroundColor: colors.accentOnDark,
        color: colors.ink,
        fontFamily: fonts.bold,
    },
    cta: { alignSelf: 'flex-end', marginTop: 20 },
});

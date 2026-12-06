import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { ArrowRightIcon, CheckIcon, MicrophoneIcon } from 'react-native-heroicons/outline';

import { AppText } from '@/components/AppText';
import { useI18n } from '@/i18n/I18nProvider';
import { colors, fonts, fontSize, shadow } from '@/theme/tokens';

// LandingPage.vue .hero-visual: dashed orbits, a blue card behind, the white demo card in front and a
// "both matched" pill. Drawn at web size, then scaled to 72% like landing.css does on phones.
const SCALE = 0.72;
const VISUAL_HEIGHT = 380;

export function HeroDemo() {
    const { t } = useI18n();
    const { width } = useWindowDimensions();
    const cardWidth = Math.min(360, width * 0.8);

    return (
        <View style={styles.frame} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
            <View style={[styles.visual, { transform: [{ scale: SCALE }] }]}>
                <View style={[styles.orbit, styles.orbitOne]} />
                <View style={[styles.orbit, styles.orbitTwo]} />

                <View style={[styles.card, styles.back, { width: cardWidth }]}>
                    <Text style={styles.backPill}>FR</Text>
                    <Text style={styles.backWord}>une découverte</Text>
                </View>

                <View style={[styles.card, styles.front, { width: cardWidth }]}>
                    <View style={styles.meta}>
                        <View style={styles.metaPair}>
                            <Text style={styles.metaText}>EN</Text>
                            <ArrowRightIcon color={colors.primary} size={13} />
                            <Text style={styles.metaText}>FR</Text>
                        </View>
                        <Text style={[styles.metaText, styles.metaCount]}>07 / 20</Text>
                    </View>
                    <AppText variant="muted" style={styles.prompt}>
                        {t('demoPrompt')}
                    </AppText>
                    <Text style={styles.word}>{t('demoWord')}</Text>
                    <View style={styles.answer}>
                        <View style={styles.answerCheck}>
                            <CheckIcon color={colors.surface} size={14} />
                        </View>
                        <Text style={styles.answerText}>une découverte</Text>
                    </View>
                    <View style={styles.speech}>
                        <View style={styles.mic}>
                            <MicrophoneIcon color={colors.primaryDark} size={17} />
                        </View>
                        <View>
                            <Text style={styles.speechTitle}>{t('pronunciationMatched')}</Text>
                            <AppText variant="small">“une découverte”</AppText>
                        </View>
                    </View>
                </View>

                <View style={styles.successPill}>
                    <CheckIcon color={colors.surface} size={17} />
                    <Text style={styles.successText}>{t('bothMatched')}</Text>
                </View>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    frame: { height: VISUAL_HEIGHT * SCALE + 20, alignItems: 'center', justifyContent: 'center', overflow: 'visible' },
    visual: { width: 420, height: VISUAL_HEIGHT, alignItems: 'center', justifyContent: 'center' },
    orbit: { position: 'absolute', borderWidth: 1, borderStyle: 'dashed', borderColor: 'rgba(0, 113, 235, 0.25)', borderRadius: 999 },
    orbitOne: { width: 420, height: 300, transform: [{ rotate: '-15deg' }] },
    orbitTwo: { width: 340, height: 400, transform: [{ rotate: '30deg' }] },
    card: { position: 'absolute', borderRadius: 21 },
    back: {
        height: 300,
        padding: 28,
        justifyContent: 'flex-end',
        backgroundColor: colors.primary,
        transform: [{ translateX: 55 }, { translateY: -15 }, { rotate: '7deg' }],
    },
    backPill: {
        position: 'absolute',
        top: 22,
        right: 22,
        paddingVertical: 5,
        paddingHorizontal: 9,
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.5)',
        borderRadius: 20,
        overflow: 'hidden',
        color: colors.surface,
        fontFamily: fonts.regular,
        fontSize: fontSize.xs,
    },
    backWord: { color: colors.surface, fontFamily: fonts.regular, fontSize: 34 },
    front: {
        zIndex: 3,
        minHeight: 320,
        padding: 24,
        borderWidth: 1,
        borderColor: colors.line,
        backgroundColor: colors.surface,
        transform: [{ rotate: '-2deg' }],
        ...shadow,
    },
    meta: { flexDirection: 'row', justifyContent: 'space-between' },
    metaPair: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    metaText: { color: colors.primary, fontFamily: fonts.extrabold, fontSize: fontSize.xs, letterSpacing: 1 },
    metaCount: { color: colors.muted },
    prompt: { marginTop: 30, marginBottom: 8, textAlign: 'center' },
    word: { marginBottom: 28, color: colors.ink, fontFamily: fonts.regular, fontSize: 32, textAlign: 'center' },
    answer: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        paddingVertical: 12,
        paddingHorizontal: 14,
        borderWidth: 1,
        borderColor: colors.successLine,
        borderRadius: 9,
        backgroundColor: colors.successSoft,
    },
    answerCheck: {
        width: 24,
        height: 24,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 12,
        backgroundColor: colors.success,
    },
    answerText: { color: colors.success, fontFamily: fonts.semibold, fontSize: 16 },
    speech: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        marginTop: 12,
        paddingVertical: 11,
        paddingHorizontal: 13,
        borderWidth: 1,
        borderColor: colors.line,
        borderRadius: 9,
    },
    mic: { width: 37, height: 37, alignItems: 'center', justifyContent: 'center', borderRadius: 19, backgroundColor: colors.primarySoft },
    speechTitle: { color: colors.ink, fontFamily: fonts.bold, fontSize: 16 },
    successPill: {
        position: 'absolute',
        zIndex: 5,
        right: '4%',
        bottom: 16,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 7,
        paddingVertical: 12,
        paddingHorizontal: 20,
        borderRadius: 50,
        backgroundColor: colors.success,
        transform: [{ rotate: '3deg' }],
        ...shadow,
    },
    successText: { color: colors.surface, fontFamily: fonts.bold, fontSize: 16 },
});

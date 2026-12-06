import type { ComponentType } from 'react';
import { StyleSheet, View } from 'react-native';
import { CheckIcon, MicrophoneIcon, PencilSquareIcon } from 'react-native-heroicons/outline';

import { AppText } from '@/components/AppText';
import { RichText } from '@/components/RichText';
import { useI18n } from '@/i18n/I18nProvider';
import { colors, fonts } from '@/theme/tokens';

type Step = { title: string; lead: string; Icon: ComponentType<{ color?: string; size?: number }>; tile: string; icon: string };

// LandingPage.vue .how-section: centred heading, then the three steps one per line (landing.css on phones).
export function HowItWorks() {
    const { t } = useI18n();
    const steps: Step[] = [
        { title: 'stepTypeTitle', lead: 'stepTypeLead', Icon: PencilSquareIcon, tile: colors.successSoft, icon: colors.success },
        { title: 'stepSayTitle', lead: 'stepSayLead', Icon: MicrophoneIcon, tile: colors.primarySoft, icon: colors.primaryDark },
        { title: 'stepLockTitle', lead: 'stepLockLead', Icon: CheckIcon, tile: colors.primary, icon: colors.surface },
    ];

    return (
        <View style={styles.section} testID="how-it-works">
            <AppText variant="eyebrow" style={styles.center}>
                {t('howItWorks')}
            </AppText>
            <RichText source={t('howTitle')} style={styles.title} />
            {steps.map(({ title, lead, Icon, tile, icon }) => (
                <View key={title} style={styles.step}>
                    <View style={[styles.stepIcon, { backgroundColor: tile }]}>
                        <Icon color={icon} size={24} />
                    </View>
                    <AppText variant="heading" style={styles.center}>
                        {t(title)}
                    </AppText>
                    <AppText variant="muted" style={styles.center}>
                        {t(lead)}
                    </AppText>
                </View>
            ))}
        </View>
    );
}

const styles = StyleSheet.create({
    section: { paddingTop: 56, paddingHorizontal: 20, paddingBottom: 64, backgroundColor: colors.surface },
    center: { textAlign: 'center' },
    // .how-section > h2: clamp(34px, …), letter-spacing -2px.
    title: {
        marginTop: 12,
        marginBottom: 28,
        fontFamily: fonts.bold,
        fontSize: 34,
        lineHeight: 40,
        letterSpacing: -2,
        color: colors.ink,
        textAlign: 'center',
    },
    // .steps-grid article: a top hairline, centred content.
    step: {
        alignItems: 'center',
        gap: 10,
        paddingTop: 28,
        paddingBottom: 10,
        paddingHorizontal: 18,
        borderTopWidth: 1,
        borderTopColor: colors.line,
    },
    stepIcon: { width: 52, height: 52, alignItems: 'center', justifyContent: 'center', borderRadius: 14, marginBottom: 6 },
});

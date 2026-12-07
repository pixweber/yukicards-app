import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { useI18n } from '@/i18n/I18nProvider';
import { colors, fonts, radius } from '@/theme/tokens';

// PrivacyPolicy.vue, section by section, with the same keys from privacy.js (synced from the web).
// Keep this list in step with the web template.
const collectedData = ['privacyDataAccount', 'privacyDataContent', 'privacyDataPractice', 'privacyDataTechnical'];
const purposes = ['privacyPurposeService', 'privacyPurposeSecurity', 'privacyPurposeImprovement'];
const recipients = ['privacyRecipientOperator', 'privacyRecipientSocial', 'privacyRecipientSpeech', 'privacyRecipientTts'];
const rights = [
    'privacyRightAccess',
    'privacyRightCorrection',
    'privacyRightDeletion',
    'privacyRightRestriction',
    'privacyRightPortability',
    'privacyRightObjection',
    'privacyRightComplaint',
];
const storage = [
    ['privacySessionName', 'privacySessionPurpose', 'privacySessionDuration'],
    ['yuki-cards.locale', 'privacyLocalePurpose', 'privacyLocaleDuration'],
    ['yuki_locale', 'privacyLocaleCookiePurpose', 'privacyLocaleCookieDuration'],
];

export default function PrivacyScreen() {
    const { t } = useI18n();
    const paragraph = (key: string) => <AppText style={styles.paragraph}>{t(key)}</AppText>;
    const list = (keys: string[]) => (
        <View style={styles.list}>
            {keys.map((key) => (
                <View key={key} style={styles.listItem}>
                    <AppText style={styles.bullet}>•</AppText>
                    <AppText style={styles.listText}>{t(key)}</AppText>
                </View>
            ))}
        </View>
    );

    return (
        <ScrollView contentContainerStyle={styles.page}>
            <View style={styles.hero}>
                <AppText variant="eyebrow">{t('privacyEyebrow')}</AppText>
                <AppText variant="title" accessibilityRole="header">
                    {t('privacyTitle')}
                </AppText>
                <AppText variant="muted">{t('privacyIntroduction')}</AppText>
                <AppText variant="small">{t('privacyUpdated')}</AppText>
            </View>

            <Section title={t('privacyControllerTitle')}>
                {paragraph('privacyControllerBody')}
                {paragraph('privacyContactBody')}
            </Section>
            <Section title={t('privacyDataTitle')}>
                {paragraph('privacyDataLead')}
                {list(collectedData)}
                {paragraph('privacyPublicContent')}
                {paragraph('privacyLeaderboard')}
                {paragraph('privacyMicrophone')}
            </Section>
            <Section title={t('privacyPurposeTitle')}>
                {list(purposes)}
                {paragraph('privacyLegalBasis')}
            </Section>
            <Section title={t('privacyCookiesTitle')}>
                {paragraph('privacyCookiesLead')}
                <View style={styles.table}>
                    {storage.map(([name, purpose, duration]) => (
                        <View key={name} style={styles.tableRow}>
                            <AppText style={styles.tableName}>{name.startsWith('privacy') ? t(name) : name}</AppText>
                            <AppText style={styles.paragraph}>
                                <AppText style={styles.tableLabel}>{t('privacyStoragePurpose')}: </AppText>
                                {t(purpose)}
                            </AppText>
                            <AppText style={styles.paragraph}>
                                <AppText style={styles.tableLabel}>{t('privacyStorageDuration')}: </AppText>
                                {t(duration)}
                            </AppText>
                        </View>
                    ))}
                </View>
                {paragraph('privacyNoTracking')}
                {paragraph('privacyCookieControls')}
            </Section>
            <Section title={t('privacySharingTitle')}>
                {paragraph('privacySharingLead')}
                {list(recipients)}
                {paragraph('privacyTransfers')}
            </Section>
            <Section title={t('privacyRetentionTitle')}>{paragraph('privacyRetentionBody')}</Section>
            <Section title={t('privacyRightsTitle')}>
                {paragraph('privacyRightsLead')}
                {list(rights)}
                {paragraph('privacyRightsContact')}
            </Section>
            <Section title={t('privacySecurityTitle')}>
                {paragraph('privacySecurityBody')}
                <AppText style={styles.subheading}>{t('privacyChildrenTitle')}</AppText>
                {paragraph('privacyChildrenBody')}
            </Section>
            <Section title={t('privacyChangesTitle')}>{paragraph('privacyChangesBody')}</Section>
        </ScrollView>
    );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
    return (
        <View style={styles.section}>
            <AppText variant="heading" accessibilityRole="header">
                {title}
            </AppText>
            {children}
        </View>
    );
}

const styles = StyleSheet.create({
    page: { padding: 20, paddingBottom: 48, gap: 26, backgroundColor: colors.surface },
    hero: { gap: 10 },
    section: { gap: 10 },
    paragraph: { lineHeight: 22 },
    subheading: { fontFamily: fonts.heading, marginTop: 6 },
    list: { gap: 8 },
    listItem: { flexDirection: 'row', gap: 8 },
    bullet: { color: colors.primary, lineHeight: 22 },
    listText: { flex: 1, lineHeight: 22 },
    table: { gap: 10 },
    tableRow: { gap: 4, padding: 12, borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, backgroundColor: colors.canvas },
    tableName: { fontFamily: fonts.bold },
    tableLabel: { fontFamily: fonts.semibold, color: colors.muted },
});

import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import {
    ArrowRightStartOnRectangleIcon,
    InformationCircleIcon,
    ShieldCheckIcon,
    TrashIcon,
    WrenchScrewdriverIcon,
} from 'react-native-heroicons/outline';

import { initials, useAuth } from '@/auth/AuthProvider';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { SelectField } from '@/components/SelectField';
import { SettingsRow } from '@/components/SettingsRow';
import { useI18n } from '@/i18n/I18nProvider';
import { isLocale } from '@/i18n/translate';
import { colors, fonts, radius } from '@/theme/tokens';

// The web keeps these in the header menu (AppHeader.vue, LocaleSwitcher.vue); the app gathers them in one tab.
export default function ProfileScreen() {
    const { t, locale, locales, setLocale } = useI18n();
    const { user, signOut } = useAuth();

    return (
        <ScrollView contentContainerStyle={styles.page}>
            {user ? (
                <View style={styles.identity}>
                    <View style={styles.avatar}>
                        <Text style={styles.avatarText}>{initials(user.displayName)}</Text>
                    </View>
                    <View style={styles.identityText}>
                        <AppText variant="heading" numberOfLines={1}>
                            {user.displayName}
                        </AppText>
                        <AppText variant="muted" numberOfLines={1}>
                            {user.email}
                        </AppText>
                    </View>
                </View>
            ) : (
                <View style={styles.guest}>
                    <AppText variant="heading">{t('profileGuestTitle')}</AppText>
                    <AppText variant="muted">{t('profileGuestLead')}</AppText>
                    <View style={styles.guestActions}>
                        <Button title={t('signIn')} onPress={() => router.push('/auth')} testID="profile-sign-in" />
                    </View>
                </View>
            )}

            {/* A select rather than a list of rows, so the section stays short as locales are added. */}
            <View style={styles.section}>
                <AppText variant="eyebrow" style={styles.sectionTitle}>
                    {t('language')}
                </AppText>
                <SelectField
                    label={t('language')}
                    hideLabel
                    value={locale}
                    options={locales.map((item) => ({ value: item.code, label: `${item.flag}  ${item.name}` }))}
                    onChange={(code) => isLocale(code) && setLocale(code)}
                    testID="locale"
                />
            </View>

            <Section title={t('legalNavigation')}>
                <SettingsRow
                    label={t('aboutApp')}
                    icon={InformationCircleIcon}
                    onPress={() => router.push({ pathname: '/onboarding', params: { replay: '1' } })}
                    testID="profile-about"
                />
                <SettingsRow label={t('privacyPolicy')} icon={ShieldCheckIcon} onPress={() => router.push('/privacy')} />
            </Section>

            {user ? (
                <Section title={t('account')}>
                    <SettingsRow
                        label={t('manage')}
                        icon={WrenchScrewdriverIcon}
                        onPress={() => router.push('/manage')}
                        testID="profile-manage"
                    />
                    <SettingsRow
                        label={t('logout')}
                        icon={ArrowRightStartOnRectangleIcon}
                        onPress={() => void signOut()}
                        testID="profile-logout"
                    />
                    <SettingsRow
                        label={t('deleteAccount')}
                        icon={TrashIcon}
                        tone="danger"
                        onPress={() => router.push('/delete-account')}
                        testID="profile-delete-account"
                    />
                </Section>
            ) : null}
        </ScrollView>
    );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
    return (
        <View style={styles.section}>
            <AppText variant="eyebrow" style={styles.sectionTitle}>
                {title}
            </AppText>
            <View style={styles.sectionBody}>{children}</View>
        </View>
    );
}

const styles = StyleSheet.create({
    page: { padding: 20, paddingBottom: 40, gap: 24 },
    identity: { flexDirection: 'row', alignItems: 'center', gap: 14 },
    // landing.css .learner-avatar-toggle: primary disc, white initials, weight 800, ringed.
    avatar: {
        width: 56,
        height: 56,
        borderRadius: 28,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: colors.primary,
        borderWidth: 2,
        borderColor: colors.surface,
        outlineColor: colors.controlBorder,
        outlineWidth: 1,
        outlineStyle: 'solid',
    },
    avatarText: { color: colors.surface, fontFamily: fonts.extrabold, fontSize: 20, letterSpacing: 0.4 },
    identityText: { flex: 1, minWidth: 0 },
    guest: { gap: 8, padding: 18, borderWidth: 1, borderColor: colors.line, borderRadius: radius.lg, backgroundColor: colors.surface },
    guestActions: { gap: 10, marginTop: 8 },
    section: { gap: 8 },
    sectionTitle: { paddingHorizontal: 4 },
    sectionBody: { overflow: 'hidden', borderWidth: 1, borderColor: colors.line, borderRadius: radius.lg, backgroundColor: colors.surface },
});

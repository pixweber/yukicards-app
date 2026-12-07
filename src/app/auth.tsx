import * as AppleAuthentication from 'expo-apple-authentication';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, type TextInputInstance, View } from 'react-native';
import { ArrowRightEndOnRectangleIcon, EnvelopeIcon, LockClosedIcon, UserIcon, UserPlusIcon } from 'react-native-heroicons/outline';

import { errorMessage } from '@/api/errors';
import { useAuth } from '@/auth/AuthProvider';
import { appleSignInAvailable, type SocialProvider, socialProviders } from '@/auth/social';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { FormAlert } from '@/components/FormAlert';
import { TextField } from '@/components/TextField';
import { useI18n } from '@/i18n/I18nProvider';
import { colors, fonts, fontSize, minTouchTarget, radius } from '@/theme/tokens';
import { generatePassword } from '@/utils/password';

type Mode = 'login' | 'register';

// AuthPanel.vue: "Sign in" / "Create account" tabs over one form, then "or continue with" Google and
// Facebook (native SDKs, src/auth/social.ts) and, on iOS, Sign in with Apple. A provider appears once
// its IDs are configured. Unlike the web, creating an account signs the learner in straight away.
export default function AuthScreen() {
    const params = useLocalSearchParams<{ mode?: string }>();
    const { t } = useI18n();
    const { signIn, signUp, signInWith } = useAuth();
    const [mode, setMode] = useState<Mode>(params.mode === 'register' ? 'register' : 'login');
    const [displayName, setDisplayName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    // AuthForm.vue: a generated password is shown, with a note to save it.
    const [passwordGenerated, setPasswordGenerated] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [socialBusy, setSocialBusy] = useState<SocialProvider | null>(null);
    const [appleAvailable, setAppleAvailable] = useState(false);
    const providers = socialProviders();
    const emailInput = useRef<TextInputInstance>(null);

    useEffect(() => {
        let active = true;
        void appleSignInAvailable().then((available) => {
            if (active) setAppleAvailable(available);
        });
        return () => {
            active = false;
        };
    }, []);
    const passwordInput = useRef<TextInputInstance>(null);

    function selectMode(next: Mode) {
        setMode(next);
        setError('');
    }

    function close() {
        if (router.canGoBack()) router.back();
        else router.replace('/');
    }

    async function continueWith(provider: SocialProvider) {
        if (busy || socialBusy) return;
        setSocialBusy(provider);
        setError('');
        try {
            if (await signInWith(provider)) close();
        } catch (caught) {
            setError(errorMessage(t, caught));
        } finally {
            setSocialBusy(null);
        }
    }

    async function submit() {
        if (busy || socialBusy) return;
        setBusy(true);
        setError('');
        try {
            if (mode === 'register') await signUp(displayName, email, password);
            else await signIn(email, password);
            close();
        } catch (caught) {
            setError(errorMessage(t, caught));
        } finally {
            setBusy(false);
        }
    }

    const tabs = [
        { mode: 'login' as const, label: t('signIn'), Icon: ArrowRightEndOnRectangleIcon },
        { mode: 'register' as const, label: t('createAccount'), Icon: UserPlusIcon },
    ];

    return (
        <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
            <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
                <View style={styles.tabs} accessibilityRole="tablist">
                    {tabs.map(({ mode: tabMode, label, Icon }) => {
                        const selected = mode === tabMode;
                        return (
                            <Pressable
                                key={tabMode}
                                style={[styles.tab, selected && styles.tabSelected]}
                                accessibilityRole="tab"
                                accessibilityState={{ selected }}
                                onPress={() => selectMode(tabMode)}
                                testID={`auth-tab-${tabMode}`}>
                                <Icon color={selected ? colors.primaryDark : colors.muted} size={18} />
                                <AppText style={[styles.tabLabel, selected && styles.tabLabelSelected]}>{label}</AppText>
                            </Pressable>
                        );
                    })}
                </View>

                <View style={styles.form}>
                    {mode === 'register' ? (
                        <TextField
                            label={t('yourName')}
                            icon={UserIcon}
                            value={displayName}
                            onChangeText={setDisplayName}
                            autoComplete="name"
                            textContentType="name"
                            autoCapitalize="words"
                            returnKeyType="next"
                            onSubmitEditing={() => emailInput.current?.focus()}
                            testID="auth-name"
                        />
                    ) : null}
                    <TextField
                        ref={emailInput}
                        label={t('emailAddress')}
                        icon={EnvelopeIcon}
                        value={email}
                        onChangeText={setEmail}
                        keyboardType="email-address"
                        autoComplete="email"
                        textContentType="username"
                        autoCapitalize="none"
                        autoCorrect={false}
                        returnKeyType="next"
                        onSubmitEditing={() => passwordInput.current?.focus()}
                        testID="auth-email"
                    />
                    <TextField
                        ref={passwordInput}
                        label={t('password')}
                        icon={LockClosedIcon}
                        password
                        revealPassword={passwordGenerated}
                        labelAction={
                            mode === 'register' ? (
                                <Pressable
                                    style={styles.generate}
                                    accessibilityRole="button"
                                    onPress={() => {
                                        setPassword(generatePassword());
                                        setPasswordGenerated(true);
                                    }}
                                    testID="generate-password">
                                    <AppText style={styles.generateText}>{t('generatePassword')}</AppText>
                                </Pressable>
                            ) : null
                        }
                        value={password}
                        onChangeText={(value) => {
                            setPassword(value);
                            setPasswordGenerated(false);
                        }}
                        placeholder={mode === 'register' ? t('passwordPlaceholder') : undefined}
                        autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                        textContentType={mode === 'login' ? 'password' : 'newPassword'}
                        returnKeyType="go"
                        onSubmitEditing={submit}
                        testID="auth-password"
                    />

                    {mode === 'register' && passwordGenerated ? (
                        <AppText variant="small" accessibilityLiveRegion="polite" testID="generated-password-note">
                            {t('passwordGeneratedNote')}
                        </AppText>
                    ) : null}
                    {error ? <FormAlert tone="error" message={error} /> : null}

                    <Button
                        title={busy ? t('pleaseWait') : mode === 'login' ? t('signIn') : t('createMyAccount')}
                        icon={
                            mode === 'login' ? (
                                <ArrowRightEndOnRectangleIcon color={colors.surface} size={18} />
                            ) : (
                                <UserPlusIcon color={colors.surface} size={18} />
                            )
                        }
                        loading={busy}
                        fullWidth
                        onPress={submit}
                        testID="auth-submit"
                    />
                </View>

                {providers.length || appleAvailable ? (
                    <View>
                        <View style={styles.divider}>
                            <AppText style={styles.dividerText}>{t('orContinueWith')}</AppText>
                        </View>
                        <View style={styles.socialGrid}>
                            {providers.map((provider) => (
                                <Pressable
                                    key={provider}
                                    style={({ pressed }) => [styles.socialButton, pressed && styles.socialButtonPressed]}
                                    accessibilityRole="button"
                                    accessibilityLabel={t('continueWith', { provider: providerNames[provider] })}
                                    accessibilityState={{ busy: socialBusy === provider, disabled: busy || socialBusy !== null }}
                                    disabled={busy || socialBusy !== null}
                                    onPress={() => void continueWith(provider)}
                                    testID={`auth-${provider}`}>
                                    <AppText
                                        style={provider === 'google' ? styles.googleMark : styles.facebookMark}
                                        importantForAccessibility="no">
                                        {provider === 'google' ? 'G' : 'f'}
                                    </AppText>
                                    <AppText style={styles.socialLabel}>
                                        {socialBusy === provider ? t('pleaseWait') : providerNames[provider]}
                                    </AppText>
                                </Pressable>
                            ))}
                        </View>
                        {appleAvailable ? (
                            <AppleAuthentication.AppleAuthenticationButton
                                buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
                                buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
                                cornerRadius={radius.sm}
                                style={styles.appleButton}
                                onPress={() => void continueWith('apple')}
                                testID="auth-apple"
                            />
                        ) : null}
                    </View>
                ) : null}
            </ScrollView>
        </KeyboardAvoidingView>
    );
}

const providerNames: Record<'google' | 'facebook', string> = { google: 'Google', facebook: 'Facebook' };

const styles = StyleSheet.create({
    generate: { minHeight: minTouchTarget, justifyContent: 'center' },
    generateText: { fontFamily: fonts.semibold, color: colors.primary },
    screen: { flex: 1, backgroundColor: colors.surface },
    content: { padding: 20, paddingBottom: 40 },
    // .auth-tabs: two equal tabs over a hairline; the selected one gets a primary underline and text.
    tabs: { flexDirection: 'row', marginBottom: 18, borderBottomWidth: 1, borderBottomColor: colors.line },
    tab: {
        flex: 1,
        minHeight: 48,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 7,
        padding: 12,
        borderBottomWidth: 2,
        borderBottomColor: 'transparent',
        marginBottom: -1,
    },
    tabSelected: { borderBottomColor: colors.primary },
    tabLabel: { fontFamily: fonts.bold, color: colors.muted },
    tabLabelSelected: { color: colors.primaryDark },
    form: { gap: 16 },
    // .divider: a hairline with the label sitting on it.
    divider: { height: 1, marginTop: 27, marginBottom: 22, backgroundColor: colors.line, alignItems: 'center', overflow: 'visible' },
    dividerText: {
        position: 'absolute',
        top: -11,
        paddingHorizontal: 12,
        backgroundColor: colors.surface,
        color: colors.muted,
        fontSize: fontSize.xs,
    },
    // .social-grid / .social-button
    socialGrid: { flexDirection: 'row', gap: 10 },
    socialButton: {
        flex: 1,
        minHeight: 48,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 9,
        padding: 12,
        borderWidth: 1,
        borderColor: colors.line,
        borderRadius: radius.sm,
    },
    socialButtonPressed: { borderColor: colors.controlBorder, backgroundColor: colors.canvas },
    socialLabel: { fontFamily: fonts.bold, fontSize: fontSize.sm },
    // .google-g / .facebook-f: the providers' brand colours, as on the web (landing.css), not theme colours.
    googleMark: { fontFamily: fonts.bold, fontSize: 15, color: '#4285f4' },
    facebookMark: { fontFamily: fonts.bold, fontSize: 17, color: '#1877f2' },
    appleButton: { height: 48, marginTop: 10 },
});

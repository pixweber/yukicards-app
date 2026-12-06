import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { EnvelopeIcon, LockClosedIcon, TrashIcon } from 'react-native-heroicons/outline';

import { errorMessage } from '@/api/errors';
import { useAuth } from '@/auth/AuthProvider';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { FormAlert } from '@/components/FormAlert';
import { TextField } from '@/components/TextField';
import { useI18n } from '@/i18n/I18nProvider';
import { colors, radius } from '@/theme/tokens';

// In-app account deletion (App Store 5.1.1(v), Google Play). DELETE /api/me, confirmed with the password.
// Accounts created with Google, Facebook or Apple have no password (hasPassword: false); they type their email instead.
export default function DeleteAccountScreen() {
    const { t } = useI18n();
    const { user, deleteAccount } = useAuth();
    const [password, setPassword] = useState('');
    const usesEmail = user?.hasPassword === false;
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');

    if (!user) return null;

    async function submit() {
        if (busy || !password) return;
        setBusy(true);
        setError('');
        try {
            await deleteAccount(usesEmail ? { confirmEmail: password.trim() } : { password });
            router.dismissAll();
            Alert.alert(t('accountDeleted'));
        } catch (caught) {
            setError(errorMessage(t, caught));
            setBusy(false);
        }
    }

    return (
        <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
            <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
                <View style={styles.warning}>
                    <TrashIcon color={colors.danger} size={24} />
                    <AppText style={styles.warningText}>{t('deleteAccountLead')}</AppText>
                </View>
                <AppText variant="muted">{t(usesEmail ? 'deleteAccountConfirmEmail' : 'deleteAccountConfirm')}</AppText>
                {usesEmail ? (
                    <TextField
                        label={t('emailAddress')}
                        icon={EnvelopeIcon}
                        value={password}
                        onChangeText={setPassword}
                        placeholder={user.email}
                        keyboardType="email-address"
                        autoCapitalize="none"
                        autoCorrect={false}
                        returnKeyType="done"
                        onSubmitEditing={submit}
                        testID="delete-email"
                    />
                ) : (
                    <TextField
                        label={t('password')}
                        icon={LockClosedIcon}
                        password
                        value={password}
                        onChangeText={setPassword}
                        autoComplete="current-password"
                        textContentType="password"
                        returnKeyType="done"
                        onSubmitEditing={submit}
                        testID="delete-password"
                    />
                )}
                {error ? <FormAlert tone="error" message={error} /> : null}
                <Button
                    title={busy ? t('pleaseWait') : t('deleteAccountButton')}
                    variant="danger"
                    loading={busy}
                    disabled={!password}
                    fullWidth
                    onPress={submit}
                    testID="delete-submit"
                />
                <Button title={t('close')} variant="ghost" fullWidth onPress={() => router.back()} />
            </ScrollView>
        </KeyboardAvoidingView>
    );
}

const styles = StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.surface },
    content: { padding: 20, gap: 16 },
    warning: {
        flexDirection: 'row',
        gap: 12,
        padding: 14,
        borderWidth: 1,
        borderColor: colors.dangerLine,
        borderRadius: radius.md,
        backgroundColor: colors.dangerSoft,
    },
    warningText: { flex: 1, color: colors.dangerDark },
});

import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { errorMessage } from '@/api/errors';
import type { DeckLevel } from '@/api/types';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { FormAlert } from '@/components/FormAlert';
import { SelectField } from '@/components/SelectField';
import { toast, toastError } from '@/features/feedback/toast';
import {
    addLearningLanguage,
    guessSpokenLanguage,
    learnableLanguages,
    skipLanguageOnboarding,
    useLearning,
} from '@/features/learning/learning';
import { useI18n } from '@/i18n/I18nProvider';
import { colors, fonts, fontSize, minTouchTarget, radius } from '@/theme/tokens';
import { deckLevels, languageChoices, levelLabel } from '@/utils/filterOptions';
import { languageDisplayName } from '@/utils/languages';

const base = (code: string) => String(code || '').split('-')[0];

// LanguageDialog.vue: which language the learner wants to learn, which one they speak, and their level.
// ?mode=onboarding is the one-time question after sign-up ("Not now" skips it for good); ?mode=add comes from
// the language switcher.
export default function LanguagesScreen() {
    const params = useLocalSearchParams<{ mode?: string }>();
    const onboarding = params.mode === 'onboarding';
    const { t, locale } = useI18n();
    const { learning, activePair } = useLearning();
    const suggestion = learning.suggestion;
    const [source, setSource] = useState(suggestion?.from || activePair?.from || guessSpokenLanguage(locale));
    const [target, setTarget] = useState(suggestion?.to || '');
    const [level, setLevel] = useState<DeckLevel | ''>('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');

    const languageOptions = languageChoices(locale, learnableLanguages);
    const targetOptions = [
        { value: '', label: t('chooseLearningLanguage') },
        ...languageOptions.filter((option) => base(option.value) !== base(source)),
    ];
    const levelChoices: { value: DeckLevel | ''; label: string }[] = [
        { value: '', label: t('levelNotSure') },
        ...deckLevels.map((value) => ({ value, label: levelLabel(t, value) })),
    ];

    function changeSource(value: string) {
        setSource(value);
        if (base(target) === base(value)) setTarget('');
    }

    async function submit() {
        if (!target) {
            setError(t('chooseTargetLanguage'));
            return;
        }
        setBusy(true);
        setError('');
        try {
            await addLearningLanguage({ from: source, to: target, level: level || null });
            const pair = t('learningPair', { target: languageDisplayName(target, locale), source: languageDisplayName(source, locale) });
            toast(t('learningLanguageAddedToast', { pair }));
            router.back();
        } catch (caught) {
            const message = errorMessage(t, caught);
            setError(message);
            toastError(message);
            setBusy(false);
        }
    }

    async function dismiss() {
        if (onboarding) {
            // Closing the first question counts as "Not now", so it is not asked on every launch.
            try {
                await skipLanguageOnboarding();
            } catch {
                // Asked again next time; nothing else depends on it.
            }
        }
        router.back();
    }

    return (
        <ScrollView style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            <Stack.Screen options={{ title: onboarding ? t('onboardingEyebrow') : t('addLanguageTitle') }} />
            <View style={styles.intro}>
                {onboarding ? (
                    <AppText variant="title" style={styles.title} accessibilityRole="header">
                        {t('onboardingTitle')}
                    </AppText>
                ) : null}
                <AppText variant="muted">{onboarding ? t('onboardingLead') : t('addLanguageLead')}</AppText>
            </View>
            <SelectField
                label={t('iWantToLearn')}
                value={target}
                options={targetOptions}
                onChange={(value) => {
                    setTarget(value);
                    setError('');
                }}
                testID="language-target"
            />
            <SelectField label={t('iSpeak')} value={source} options={languageOptions} onChange={changeSource} testID="language-source" />
            <View style={styles.levels} accessibilityRole="radiogroup" accessibilityLabel={t('myLevel')}>
                <AppText variant="label">{t('myLevel')}</AppText>
                <View style={styles.levelRow}>
                    {levelChoices.map((choice) => {
                        const selected = level === choice.value;
                        return (
                            <Pressable
                                key={choice.value || 'unsure'}
                                style={[styles.level, selected && styles.levelSelected]}
                                accessibilityRole="radio"
                                accessibilityState={{ selected }}
                                onPress={() => setLevel(choice.value)}
                                testID={`language-level-${choice.value || 'unsure'}`}>
                                <AppText style={[styles.levelText, selected && styles.levelTextSelected]}>{choice.label}</AppText>
                            </Pressable>
                        );
                    })}
                </View>
            </View>
            {error ? <FormAlert tone="error" message={error} /> : null}
            <View style={styles.actions}>
                <Button
                    title={onboarding ? t('startLearningLanguage') : t('addThisLanguage')}
                    loading={busy}
                    disabled={busy}
                    fullWidth
                    onPress={() => void submit()}
                    testID="language-submit"
                />
                <Button
                    title={onboarding ? t('notNow') : t('cancelCardDialog')}
                    variant="ghost"
                    fullWidth
                    disabled={busy}
                    onPress={() => void dismiss()}
                    testID="language-dismiss"
                />
            </View>
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.surface },
    content: { gap: 18, padding: 20, paddingBottom: 40 },
    intro: { gap: 8 },
    title: { fontSize: 23, lineHeight: 28 },
    levels: { gap: 8 },
    levelRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    // .language-level-choice: a bordered chip; the chosen one is tinted (never a side bar).
    level: {
        minHeight: minTouchTarget,
        justifyContent: 'center',
        paddingHorizontal: 14,
        borderWidth: 1,
        borderColor: colors.controlBorder,
        borderRadius: radius.pill,
        backgroundColor: colors.surface,
    },
    levelSelected: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
    levelText: { fontFamily: fonts.medium, fontSize: fontSize.sm, color: colors.ink },
    levelTextSelected: { color: colors.primaryDark, fontFamily: fonts.semibold },
    actions: { gap: 10, paddingTop: 8 },
});

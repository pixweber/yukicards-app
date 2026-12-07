import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Modal, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CheckIcon, PlusIcon, XMarkIcon } from 'react-native-heroicons/outline';

import type { LearningPair } from '@/api/types';
import { AppText } from '@/components/AppText';
import { toast, toastError } from '@/features/feedback/toast';
import { useI18n } from '@/i18n/I18nProvider';
import { colors, fonts, fontSize, minTouchTarget, radius } from '@/theme/tokens';
import { languageDisplayName, languageFor } from '@/utils/languages';

import { activateLearningLanguage, removeLearningLanguage, useLearning } from './learning';

export const openAddLanguage = () => router.push({ pathname: '/languages', params: { mode: 'add' } });

// LearningLanguageSwitcher.vue: the header button showing the language being learned. Its sheet switches,
// adds and removes language pairs; with no pair yet, it goes straight to the question.
export function LearningSwitcher() {
    const { t, locale } = useI18n();
    const { learning, activePair } = useLearning();
    const [open, setOpen] = useState(false);
    const label = activePair
        ? t('learningLanguageSwitcher', {
              target: languageDisplayName(activePair.to, locale),
              source: languageDisplayName(activePair.from, locale),
          })
        : t('chooseLearningLanguage');

    return (
        <>
            <Pressable
                style={({ pressed }) => [styles.toggle, !activePair && styles.toggleEmpty, pressed && styles.pressed]}
                accessibilityRole="button"
                accessibilityLabel={label}
                hitSlop={6}
                onPress={() => (learning.languages.length ? setOpen(true) : openAddLanguage())}
                testID="learning-switcher">
                {activePair ? (
                    <>
                        <AppText style={styles.flag}>{languageFor(activePair.to).flag}</AppText>
                        <AppText style={styles.code}>{activePair.to.split('-')[0].toUpperCase()}</AppText>
                    </>
                ) : (
                    <PlusIcon color={colors.primaryDark} size={18} />
                )}
            </Pressable>
            <LearningSheet visible={open} onClose={() => setOpen(false)} />
        </>
    );
}

/** "My languages": the pairs, the active one checked, each removable, then "Add a language". */
export function LearningSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
    const { t, locale } = useI18n();
    const { learning } = useLearning();
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const pairLabel = (pair: LearningPair) =>
        t('learningPair', { target: languageDisplayName(pair.to, locale), source: languageDisplayName(pair.from, locale) });

    async function run(action: () => Promise<unknown>, message: string, close = false) {
        if (busy) return;
        setBusy(true);
        setError('');
        try {
            await action();
            toast(message);
            if (close) onClose();
        } catch {
            setError(t('learningLanguageUpdateFailed'));
            toastError(t('learningLanguageUpdateFailed'));
        } finally {
            setBusy(false);
        }
    }

    function choose(pair: LearningPair) {
        if (pair.active) return onClose();
        void run(() => activateLearningLanguage(pair.id), t('learningLanguageSwitchedToast', { pair: pairLabel(pair) }), true);
    }

    return (
        <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
            <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel={t('close')} />
            <SafeAreaView edges={['bottom']} style={styles.sheet}>
                <View style={styles.content} testID="learning-sheet">
                    <View style={styles.header}>
                        <AppText variant="heading">{t('myLanguages')}</AppText>
                        {busy ? <ActivityIndicator color={colors.primary} /> : null}
                    </View>
                    {learning.languages.map((pair) => (
                        <View key={String(pair.id)} style={[styles.item, pair.active && styles.itemActive]}>
                            <Pressable
                                style={styles.choose}
                                accessibilityRole="button"
                                accessibilityState={{ selected: pair.active, disabled: busy }}
                                disabled={busy}
                                onPress={() => choose(pair)}
                                testID={`learning-pair-${pair.from}:${pair.to}`}>
                                <AppText style={styles.itemFlag}>{languageFor(pair.to).flag}</AppText>
                                <View style={styles.itemText}>
                                    <AppText style={styles.itemName}>{languageDisplayName(pair.to, locale)}</AppText>
                                    <AppText variant="small">{pairLabel(pair)}</AppText>
                                </View>
                                {pair.active ? <CheckIcon color={colors.primaryDark} size={20} /> : null}
                            </Pressable>
                            <Pressable
                                style={styles.remove}
                                accessibilityRole="button"
                                accessibilityLabel={t('removeLearningLanguage', { pair: pairLabel(pair) })}
                                disabled={busy}
                                onPress={() =>
                                    void run(
                                        () => removeLearningLanguage(pair.id),
                                        t('learningLanguageRemovedToast', { pair: pairLabel(pair) }),
                                    )
                                }
                                testID={`learning-remove-${pair.from}:${pair.to}`}>
                                <XMarkIcon color={colors.muted} size={18} />
                            </Pressable>
                        </View>
                    ))}
                    {error ? (
                        <AppText style={styles.error} accessibilityRole="alert">
                            {error}
                        </AppText>
                    ) : null}
                    <Pressable
                        style={({ pressed }) => [styles.add, pressed && styles.pressed]}
                        accessibilityRole="button"
                        onPress={() => {
                            onClose();
                            openAddLanguage();
                        }}
                        testID="learning-add">
                        <PlusIcon color={colors.primaryDark} size={18} />
                        <AppText style={styles.addText}>{t('addLanguage')}</AppText>
                    </Pressable>
                </View>
            </SafeAreaView>
        </Modal>
    );
}

const styles = StyleSheet.create({
    // .learning-switcher-toggle: a pill with the target flag and its code.
    toggle: {
        minHeight: 36,
        minWidth: 44,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 5,
        paddingHorizontal: 10,
        borderWidth: 1,
        borderColor: colors.line,
        borderRadius: radius.pill,
        backgroundColor: colors.surface,
    },
    toggleEmpty: { borderStyle: 'dashed', borderColor: colors.controlBorder },
    pressed: { opacity: 0.7 },
    flag: { fontSize: 16, lineHeight: 21 },
    code: { fontFamily: fonts.bold, fontSize: fontSize.xs, color: colors.ink },
    backdrop: { flex: 1, backgroundColor: 'rgba(16, 44, 70, 0.45)' },
    sheet: { borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, backgroundColor: colors.surface },
    content: { gap: 4, padding: 16, paddingTop: 20 },
    header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 4, marginBottom: 8 },
    item: { flexDirection: 'row', alignItems: 'center', borderRadius: radius.sm },
    itemActive: { backgroundColor: colors.primarySoft },
    choose: { flex: 1, minHeight: minTouchTarget + 8, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12 },
    itemFlag: { fontSize: 19, lineHeight: 24 },
    itemText: { flex: 1 },
    itemName: { fontFamily: fonts.semibold },
    remove: { width: minTouchTarget, height: minTouchTarget, alignItems: 'center', justifyContent: 'center' },
    error: { color: colors.danger, paddingHorizontal: 4 },
    add: { minHeight: minTouchTarget, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, marginTop: 6 },
    addText: { fontFamily: fonts.semibold, color: colors.primaryDark },
});

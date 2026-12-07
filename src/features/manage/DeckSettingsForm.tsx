import * as Clipboard from 'expo-clipboard';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { LinkIcon } from 'react-native-heroicons/outline';

import type { Category, DeckSettings, ManagedDeck } from '@/api/types';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { SelectField } from '@/components/SelectField';
import { TextField } from '@/components/TextField';
import { useI18n } from '@/i18n/I18nProvider';
import { colors, fonts, fontSize } from '@/theme/tokens';
import { categoryName } from '@/utils/categories';
import { deckLevelChoice, deckLevelChoices, deckLevelFields, languageChoices } from '@/utils/filterOptions';
import { deckShareUrl } from '@/utils/share';

import { Panel, ToggleRow } from './ManageParts';

export const blankDeck = (): DeckSettings => ({
    title: '',
    description: '',
    sourceLanguage: 'en-US',
    targetLanguage: 'fr-FR',
    category: null,
    level: null,
    cefrLevel: null,
    isPublic: false,
    imageOnlyPractice: false,
});

/** The form for a saved deck (DeckEditor.vue formFor). */
export const settingsFor = (deck: ManagedDeck): DeckSettings => ({
    title: deck.title,
    description: deck.description ?? '',
    sourceLanguage: deck.sourceLanguage,
    targetLanguage: deck.targetLanguage,
    category: deck.category ?? null,
    level: deck.level ?? null,
    cefrLevel: deck.cefrLevel ?? null,
    isPublic: deck.isPublic,
    imageOnlyPractice: deck.imageOnlyPractice,
});

type Props = {
    form: DeckSettings;
    onChange: (form: DeckSettings) => void;
    /** The saved deck when editing; null while creating. */
    deck: ManagedDeck | null;
    categories: Category[];
    busy: boolean;
    /** The feature image box (edit only), rendered between the description and the toggles. */
    cover?: React.ReactNode;
    onSave: () => void;
    onDelete?: () => void;
    onExport?: () => void;
};

// DeckSettingsForm.vue at phone width: name, from / target language and category (one per row), description,
// feature image, the public and image-only switches, the share link of a saved public deck, and the actions.
export function DeckSettingsForm({ form, onChange, deck, categories, busy, cover, onSave, onDelete, onExport }: Props) {
    const { t, locale } = useI18n();
    const set = <K extends keyof DeckSettings>(field: K, value: DeckSettings[K]) => onChange({ ...form, [field]: value });
    const languageOptions = languageChoices(locale);
    const categoryOptions = [
        { value: '', label: t('noCategory') },
        ...categories.map((category) => ({ value: category.value, label: categoryName(category, locale) })),
    ];

    return (
        <Panel title={t('deckSettings')} note={t('targetSelectionSpeech')}>
            <View style={styles.form}>
                <TextField
                    label={t('deckName')}
                    value={form.title}
                    onChangeText={(value) => set('title', value)}
                    placeholder={t('deckNamePlaceholder')}
                    maxLength={160}
                    testID="deck-title"
                />
                <Field note={t('sourceLanguageNote')}>
                    <SelectField
                        label={t('fromLanguage')}
                        value={form.sourceLanguage}
                        options={languageOptions}
                        onChange={(value) => set('sourceLanguage', value)}
                        testID="deck-source-language"
                    />
                </Field>
                <Field note={t('targetLanguageNote')}>
                    <SelectField
                        label={t('targetLanguage')}
                        value={form.targetLanguage}
                        options={languageOptions}
                        onChange={(value) => set('targetLanguage', value)}
                        testID="deck-target-language"
                    />
                </Field>
                <Field note={t('categoryNote')}>
                    <SelectField
                        label={t('category')}
                        value={form.category ?? ''}
                        options={categoryOptions}
                        onChange={(value) => set('category', value || null)}
                        testID="deck-category"
                    />
                </Field>
                <Field note={t('levelNote')}>
                    <SelectField
                        label={t('deckLevel')}
                        value={deckLevelChoice(form)}
                        options={deckLevelChoices(t)}
                        onChange={(value) => onChange({ ...form, ...deckLevelFields(value) })}
                        testID="deck-level"
                    />
                </Field>
                <TextField
                    label={t('description')}
                    value={form.description}
                    onChangeText={(value) => set('description', value)}
                    placeholder={t('descriptionPlaceholder')}
                    multiline
                    numberOfLines={3}
                    style={styles.multiline}
                    testID="deck-description"
                />
                {cover ?? (
                    <AppText variant="small" testID="cover-save-first">
                        {t('featureImageSaveFirst')}
                    </AppText>
                )}
                <ToggleRow
                    label={t('publicDeck')}
                    note={t('publicDeckNote')}
                    value={form.isPublic}
                    onChange={(value) => set('isPublic', value)}
                    testID="deck-public"
                />
                <ToggleRow
                    label={t('imageOnlyPractice')}
                    note={t('imageOnlyPracticeNote')}
                    value={form.imageOnlyPractice}
                    onChange={(value) => set('imageOnlyPractice', value)}
                    testID="deck-image-only"
                />
                {/* The link only works once the deck is saved as public, so it follows the saved deck. */}
                {deck?.isPublic ? <ShareLink url={deckShareUrl(deck.id)} /> : null}
                <View style={styles.actions}>
                    <Button
                        title={busy ? t('saving') : deck ? t('saveChanges') : t('createDeck')}
                        disabled={busy}
                        fullWidth
                        onPress={onSave}
                        testID="save-deck"
                    />
                    {deck && onExport ? (
                        <Button title={t('exportDeck')} variant="ghost" fullWidth disabled={busy} onPress={onExport} testID="export-deck" />
                    ) : null}
                    {deck && onDelete ? (
                        <Pressable
                            style={styles.danger}
                            accessibilityRole="button"
                            accessibilityState={{ disabled: busy }}
                            disabled={busy}
                            onPress={onDelete}
                            testID="delete-deck">
                            <AppText style={styles.dangerText}>{t('deleteDeck')}</AppText>
                        </Pressable>
                    ) : null}
                </View>
            </View>
        </Panel>
    );
}

function Field({ note, children }: { note: string; children: React.ReactNode }) {
    return (
        <View style={styles.field}>
            {children}
            <AppText variant="small">{note}</AppText>
        </View>
    );
}

/** .share-link-block: the public link, read-only, with Copy link. */
function ShareLink({ url }: { url: string }) {
    const { t } = useI18n();
    const [status, setStatus] = useState('');
    const timeout = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    useEffect(() => () => clearTimeout(timeout.current), []);

    async function copy() {
        try {
            await Clipboard.setStringAsync(url);
            setStatus(t('shareLinkCopied'));
        } catch {
            setStatus(t('shareCopyFailed', { url }));
        }
        clearTimeout(timeout.current);
        timeout.current = setTimeout(() => setStatus(''), 4_000);
    }

    return (
        <View style={styles.share}>
            <AppText style={styles.shareLabel}>{t('shareLink')}</AppText>
            <AppText style={styles.shareUrl} selectable testID="deck-share-link">
                {url}
            </AppText>
            <Button
                title={t('copyLink')}
                variant="ghost"
                size="small"
                icon={<LinkIcon color={colors.ink} size={16} />}
                onPress={() => void copy()}
                style={styles.shareButton}
                testID="copy-share-link"
            />
            {status ? (
                <AppText variant="small" accessibilityLiveRegion="polite">
                    {status}
                </AppText>
            ) : null}
        </View>
    );
}

const styles = StyleSheet.create({
    form: { gap: 18, padding: 18 },
    field: { gap: 6 },
    multiline: { minHeight: 88, textAlignVertical: 'top', paddingTop: 10 },
    actions: { gap: 10, paddingTop: 18, borderTopWidth: 1, borderTopColor: colors.line },
    danger: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
    dangerText: { fontFamily: fonts.semibold, color: colors.danger },
    share: { gap: 7 },
    shareLabel: { fontFamily: fonts.semibold },
    shareUrl: {
        paddingVertical: 10,
        paddingHorizontal: 12,
        borderWidth: 1,
        borderColor: colors.controlBorder,
        borderRadius: 9,
        fontSize: fontSize.sm,
        color: colors.ink,
    },
    shareButton: { alignSelf: 'flex-start' },
});

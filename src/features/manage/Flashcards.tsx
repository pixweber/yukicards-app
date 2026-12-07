import { Image } from 'expo-image';
import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CameraIcon, PhotoIcon, PlusIcon, XMarkIcon } from 'react-native-heroicons/outline';

import { apiImageSource } from '@/api/images';
import type { CardForm, ManagedCard, ManagedDeck } from '@/api/types';
import { AppText } from '@/components/AppText';
import { BetaBadge } from '@/components/DeckBadges';
import { Button } from '@/components/Button';
import { FormAlert } from '@/components/FormAlert';
import { TextField } from '@/components/TextField';
import { useI18n } from '@/i18n/I18nProvider';
import { colors, fonts, fontSize, minTouchTarget, radius } from '@/theme/tokens';
import { languageLabel } from '@/utils/languages';

import { Panel } from './ManageParts';
import { pickImage, type ImageSourceKind } from './pickImage';

/** FlashcardList.vue: numbered cards with prompt, answer and alternatives; Add card, Edit and delete. */
export function FlashcardList({
    deck,
    busy,
    onAdd,
    onEdit,
    onDelete,
    onMarkReviewed,
}: {
    deck: ManagedDeck;
    busy: boolean;
    onAdd: () => void;
    onEdit: (card: ManagedCard) => void;
    onDelete: (card: ManagedCard) => void;
    /** AI-written cards were checked: the deck stops being "Beta". */
    onMarkReviewed: () => void;
}) {
    const { t } = useI18n();
    return (
        <Panel
            title={t('flashcards')}
            note={t('cards', { count: deck.cardCount })}
            actions={
                <Button
                    title={t('addCard')}
                    size="small"
                    disabled={busy}
                    icon={<PlusIcon color={colors.surface} size={16} />}
                    onPress={onAdd}
                    testID="add-card"
                />
            }>
            {deck.reviewPendingCount ? (
                // .cards-review-bar: the cards written by AI that wait for the author's review.
                <View style={styles.reviewBar} testID="cards-review-bar">
                    <View style={styles.reviewText}>
                        <BetaBadge />
                        <AppText variant="small" style={styles.reviewLead}>
                            {t('reviewPendingLead', { count: deck.reviewPendingCount })}
                        </AppText>
                    </View>
                    <Button
                        title={t('markAllReviewed')}
                        variant="ghost"
                        size="small"
                        disabled={busy}
                        onPress={onMarkReviewed}
                        testID="mark-reviewed"
                    />
                </View>
            ) : null}
            {deck.cards.length ? (
                deck.cards.map((card, index) => (
                    <View key={card.id} style={[styles.row, index > 0 && styles.rowNext]} testID={`card-row-${card.id}`}>
                        <AppText style={styles.number}>{String(index + 1).padStart(2, '0')}</AppText>
                        <View style={styles.rowText}>
                            <AppText style={styles.prompt}>{card.prompt}</AppText>
                            <AppText>
                                {card.answer}
                                {card.machineTranslated ? (
                                    <AppText
                                        style={styles.aiBadge}
                                        accessibilityLabel={t('machineTranslatedCard')}
                                        testID={`card-ai-${card.id}`}>
                                        {'  '}
                                        {t('aiBadge')}
                                    </AppText>
                                ) : null}
                            </AppText>
                            <AppText variant="small">{card.acceptedAnswers.join(' · ') || '—'}</AppText>
                        </View>
                        {card.imageUrl ? <Image source={apiImageSource(card.imageUrl)} style={styles.thumb} contentFit="cover" /> : null}
                        <View style={styles.rowActions}>
                            <Pressable
                                style={styles.edit}
                                accessibilityRole="button"
                                accessibilityLabel={`${t('edit')} ${card.prompt}`}
                                disabled={busy}
                                onPress={() => onEdit(card)}
                                testID={`edit-card-${card.id}`}>
                                <AppText style={styles.editText}>{t('edit')}</AppText>
                            </Pressable>
                            <Pressable
                                style={styles.delete}
                                accessibilityRole="button"
                                accessibilityLabel={t('deleteCardLabel', { prompt: card.prompt })}
                                disabled={busy}
                                onPress={() => onDelete(card)}
                                testID={`delete-card-${card.id}`}>
                                <XMarkIcon color={colors.danger} size={18} />
                            </Pressable>
                        </View>
                    </View>
                ))
            ) : (
                <View style={styles.empty}>
                    <View style={styles.emptyIcon}>
                        <PlusIcon color={colors.primary} size={18} />
                    </View>
                    <AppText variant="muted">{t('noCardsYet')}</AppText>
                </View>
            )}
        </Panel>
    );
}

export const blankCard = (): CardForm => ({ prompt: '', answer: '', acceptedAnswers: '', spokenAcceptedAnswers: '' });

export const cardFormFor = (card: ManagedCard): CardForm => ({
    prompt: card.prompt,
    answer: card.answer,
    acceptedAnswers: card.acceptedAnswers.join(', '),
    spokenAcceptedAnswers: card.spokenAcceptedAnswers.join(', '),
});

export type CardDraft = {
    /** The card being edited, or null for a new one. */
    card: ManagedCard | null;
    form: CardForm;
    /** A newly picked picture (local file). */
    image: { uri: string } | null;
    removeImage: boolean;
};

type EditorProps = {
    deck: ManagedDeck;
    draft: CardDraft | null;
    onChange: (draft: CardDraft) => void;
    busy: boolean;
    error: string;
    onSave: () => void;
    onCancel: () => void;
};

/** FlashcardEditor.vue in a sheet over the list: prompt, answer, optional picture, alternatives. */
export function FlashcardEditor({ deck, draft, onChange, busy, error, onSave, onCancel }: EditorProps) {
    const { t, locale } = useI18n();
    const [imageError, setImageError] = useState('');
    const [picking, setPicking] = useState(false);
    if (!draft) return null;

    const setForm = (field: keyof CardForm, value: string) => onChange({ ...draft, form: { ...draft.form, [field]: value } });
    const preview = draft.image?.uri ?? (draft.removeImage ? null : (draft.card?.imageUrl ?? null));
    const close = () => {
        if (!busy) {
            setImageError('');
            onCancel();
        }
    };

    async function choose(source: ImageSourceKind) {
        if (!draft) return;
        setImageError('');
        setPicking(true);
        try {
            const result = await pickImage(source);
            if (result.status === 'picked') onChange({ ...draft, image: { uri: result.uri }, removeImage: false });
            else if (result.status === 'denied') setImageError(t('cameraBlocked'));
            else if (result.status === 'invalid') setImageError(t('invalidCardImage'));
        } finally {
            setPicking(false);
        }
    }

    return (
        <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={close}>
            <SafeAreaView style={styles.sheet} edges={['top', 'bottom']}>
                <View style={styles.header}>
                    <View style={styles.headerText}>
                        <AppText variant="eyebrow" numberOfLines={1}>
                            {deck.title}
                        </AppText>
                        <AppText variant="heading" accessibilityRole="header">
                            {draft.card ? t('editCard') : t('addCard')}
                        </AppText>
                    </View>
                    <Pressable
                        style={styles.close}
                        accessibilityRole="button"
                        accessibilityLabel={t('closeCardDialog')}
                        disabled={busy}
                        onPress={close}>
                        <XMarkIcon color={colors.muted} size={24} />
                    </Pressable>
                </View>
                <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
                    <ScrollView contentContainerStyle={styles.form} keyboardShouldPersistTaps="handled">
                        {error ? <FormAlert tone="error" message={error} /> : null}
                        <TextField
                            label={`${t('prompt')} (${languageLabel(deck.sourceLanguage, locale)})`}
                            value={draft.form.prompt}
                            onChangeText={(value) => setForm('prompt', value)}
                            placeholder={t('promptPlaceholder')}
                            multiline
                            style={styles.multiline}
                            testID="card-prompt"
                        />
                        <TextField
                            label={`${t('expectedAnswer')} (${languageLabel(deck.targetLanguage, locale)})`}
                            value={draft.form.answer}
                            onChangeText={(value) => setForm('answer', value)}
                            placeholder={t('expectedAnswerPlaceholder')}
                            multiline
                            autoCapitalize="none"
                            style={styles.multiline}
                            testID="card-answer"
                        />
                        <View style={styles.imageField}>
                            {preview ? (
                                <Image
                                    source={draft.image ? { uri: draft.image.uri } : apiImageSource(preview)}
                                    style={styles.preview}
                                    contentFit="contain"
                                    accessibilityLabel={t('cardImage')}
                                    testID="card-image-preview"
                                />
                            ) : (
                                <PhotoIcon color={colors.muted} size={32} />
                            )}
                            <View style={styles.imageControls}>
                                <AppText style={styles.bold}>{t('cardImage')}</AppText>
                                <AppText variant="small">{t('cardImageHintMobile')}</AppText>
                                <View style={styles.imageButtons}>
                                    <Button
                                        title={t('browseCardImage')}
                                        variant="ghost"
                                        size="small"
                                        loading={picking}
                                        disabled={busy || picking}
                                        onPress={() => void choose('library')}
                                        testID="card-image-browse"
                                    />
                                    <Button
                                        title={t('takePhoto')}
                                        variant="ghost"
                                        size="small"
                                        disabled={busy || picking}
                                        icon={<CameraIcon color={colors.ink} size={16} />}
                                        onPress={() => void choose('camera')}
                                        testID="card-image-camera"
                                    />
                                    {preview ? (
                                        <Pressable
                                            style={styles.textButton}
                                            accessibilityRole="button"
                                            disabled={busy}
                                            onPress={() => {
                                                setImageError('');
                                                onChange({ ...draft, image: null, removeImage: Boolean(draft.card?.imageUrl) });
                                            }}
                                            testID="card-image-remove">
                                            <AppText style={styles.textButtonLabel}>{t('removeCardImage')}</AppText>
                                        </Pressable>
                                    ) : null}
                                </View>
                            </View>
                        </View>
                        {imageError ? <FormAlert tone="error" message={imageError} /> : null}
                        <View style={styles.field}>
                            <TextField
                                label={t('alsoAccept')}
                                value={draft.form.acceptedAnswers}
                                onChangeText={(value) => setForm('acceptedAnswers', value)}
                                placeholder={t('alternativesPlaceholder')}
                                autoCapitalize="none"
                                testID="card-accepted"
                            />
                            <AppText variant="small">{t('alternativesNote')}</AppText>
                        </View>
                        <View style={styles.field}>
                            <TextField
                                label={t('alsoAcceptWhenSpoken')}
                                value={draft.form.spokenAcceptedAnswers}
                                onChangeText={(value) => setForm('spokenAcceptedAnswers', value)}
                                placeholder={t('speechAlternativePlaceholder')}
                                autoCapitalize="none"
                                testID="card-spoken-accepted"
                            />
                            <AppText variant="small">{t('spokenAlternativesNote')}</AppText>
                        </View>
                    </ScrollView>
                    <View style={styles.actions}>
                        <Button title={t('cancelCardDialog')} variant="ghost" disabled={busy} onPress={close} />
                        <Button
                            title={busy ? t('saving') : draft.card ? t('updateCard') : t('addCard')}
                            disabled={busy}
                            icon={!draft.card && !busy ? <PlusIcon color={colors.surface} size={18} /> : undefined}
                            onPress={onSave}
                            testID="save-card"
                        />
                    </View>
                </KeyboardAvoidingView>
            </SafeAreaView>
        </Modal>
    );
}

const styles = StyleSheet.create({
    reviewBar: {
        gap: 10,
        margin: 14,
        padding: 12,
        borderWidth: 1,
        borderColor: colors.warningLine,
        borderRadius: radius.md,
        backgroundColor: colors.warningSoft,
    },
    reviewText: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
    reviewLead: { flex: 1, color: colors.warningDark },
    aiBadge: { fontFamily: fonts.bold, fontSize: 11, color: colors.muted },
    row: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingVertical: 14, paddingLeft: 16, paddingRight: 8 },
    rowNext: { borderTopWidth: 1, borderTopColor: colors.line },
    number: { width: 24, color: colors.muted, fontVariant: ['tabular-nums'] },
    rowText: { flex: 1, minWidth: 0, gap: 2 },
    prompt: { fontFamily: fonts.bold },
    thumb: { width: 44, height: 44, borderRadius: 6, backgroundColor: colors.canvas },
    rowActions: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    edit: {
        minHeight: minTouchTarget,
        justifyContent: 'center',
        paddingHorizontal: 10,
        borderWidth: 1,
        borderColor: colors.line,
        borderRadius: 6,
        backgroundColor: colors.surface,
    },
    editText: { fontSize: fontSize.xs, fontFamily: fonts.semibold },
    delete: { width: minTouchTarget, height: minTouchTarget, alignItems: 'center', justifyContent: 'center' },
    empty: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 18 },
    emptyIcon: {
        width: 34,
        height: 34,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 17,
        backgroundColor: colors.primarySoft,
    },
    sheet: { flex: 1, backgroundColor: colors.surface },
    flex: { flex: 1 },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingVertical: 10,
        paddingLeft: 18,
        paddingRight: 8,
        borderBottomWidth: 1,
        borderBottomColor: colors.line,
    },
    headerText: { flex: 1, gap: 2 },
    close: { width: minTouchTarget, height: minTouchTarget, alignItems: 'center', justifyContent: 'center' },
    form: { gap: 18, padding: 18 },
    multiline: { minHeight: 76, textAlignVertical: 'top', paddingTop: 10 },
    field: { gap: 6 },
    // .card-image-drop: a dashed box on the canvas with the preview and the buttons.
    imageField: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: 14,
        padding: 14,
        borderWidth: 1,
        borderStyle: 'dashed',
        borderColor: colors.controlBorder,
        borderRadius: 9,
        backgroundColor: colors.canvas,
    },
    preview: { width: 100, height: 76 },
    imageControls: { flex: 1, minWidth: 180, gap: 5 },
    bold: { fontFamily: fonts.bold },
    imageButtons: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10, marginTop: 4 },
    textButton: { minHeight: minTouchTarget, justifyContent: 'center' },
    textButtonLabel: { fontFamily: fonts.bold, color: colors.primaryDark },
    actions: {
        flexDirection: 'row',
        justifyContent: 'flex-end',
        gap: 10,
        paddingVertical: 12,
        paddingHorizontal: 18,
        borderTopWidth: 1,
        borderTopColor: colors.line,
    },
});

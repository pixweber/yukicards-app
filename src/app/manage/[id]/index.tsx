import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { useRef, useState } from 'react';
import {
    ActivityIndicator,
    KeyboardAvoidingView,
    Platform,
    Pressable,
    ScrollView,
    type ScrollViewInstance,
    StyleSheet,
    View,
} from 'react-native';
import { Cog6ToothIcon, LanguageIcon, RectangleStackIcon } from 'react-native-heroicons/outline';

import { ApiError } from '@/api/client';
import { errorMessage } from '@/api/errors';
import {
    applyCoverDraft,
    deleteCard,
    deleteDeck,
    exportDeck,
    fetchManagedDeck,
    removeCover,
    saveCard,
    setCardCover,
    updateDeck,
    uploadCover,
    markDeckReviewed,
} from '@/api/manage';
import { fetchCategories } from '@/api/public';
import type { DeckSettings, ManagedDeck } from '@/api/types';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { FormAlert } from '@/components/FormAlert';
import { CoverField } from '@/features/manage/CoverField';
import { DeckFamily } from '@/features/manage/DeckFamily';
import { DeckSettingsForm, settingsFor } from '@/features/manage/DeckSettingsForm';
import { clearFlash, postFlash, useFlash } from '@/features/manage/flash';
import { blankCard, type CardDraft, cardFormFor, FlashcardEditor, FlashcardList } from '@/features/manage/Flashcards';
import { ManageIntro } from '@/features/manage/ManageParts';
import { confirmDelete, invalidateDecks } from '@/features/manage/queries';
import { useI18n } from '@/i18n/I18nProvider';
import { colors, fonts, fontSize } from '@/theme/tokens';

type Tab = 'settings' | 'flashcards' | 'languages';

// DeckEditor.vue: the Settings and Flashcards tabs of one of the learner's decks. Settings edits are kept
// while cards change; the feature image saves at once; cards are edited in a sheet over the list.
export default function DeckEditorScreen() {
    const { t } = useI18n();
    const queryClient = useQueryClient();
    const params = useLocalSearchParams<{ id: string; tab?: string }>();
    const deckId = Number(params.id);
    const flash = useFlash(deckId);
    const scroll = useRef<ScrollViewInstance>(null);
    const [tab, setTab] = useState<Tab>(params.tab === 'flashcards' || params.tab === 'languages' ? params.tab : 'settings');
    const [form, setForm] = useState<DeckSettings | null>(null);
    const [cardDraft, setCardDraft] = useState<CardDraft | null>(null);
    const [cardError, setCardError] = useState('');
    const [working, setWorking] = useState(false);

    const deck = useQuery({ queryKey: ['manageDeck', deckId], queryFn: () => fetchManagedDeck(deckId) });
    const categories = useQuery({ queryKey: ['categories'], queryFn: fetchCategories });

    // The form starts from the first loaded deck (adjusting state during render, as React recommends).
    if (deck.data && form === null) setForm(settingsFor(deck.data));

    function notify(key: string, params?: Record<string, string | number>) {
        postFlash({ target: deckId, tone: 'success', key, params }, t);
        scroll.current?.scrollTo({ y: 0, animated: true });
    }
    function fail(error: unknown, fallback?: string) {
        const message =
            fallback && !(error instanceof ApiError && error.code === 'deckArchiveTooLarge') ? t(fallback) : errorMessage(t, error);
        postFlash({ target: deckId, tone: 'error', key: message }, t);
        scroll.current?.scrollTo({ y: 0, animated: true });
    }

    /** Runs one action with the editor busy, like DeckEditor.vue run(). */
    async function run(action: () => Promise<void>, fallback?: string) {
        setWorking(true);
        clearFlash();
        try {
            await action();
        } catch (error) {
            fail(error, fallback);
        } finally {
            setWorking(false);
        }
    }

    // Cover changes only patch coverUrl, so unsaved settings and the loaded cards stay as they are.
    const changeCover = (request: () => Promise<ManagedDeck>, message: string) =>
        run(async () => {
            const updated = await request();
            queryClient.setQueryData<ManagedDeck>(['manageDeck', deckId], (current) =>
                current ? { ...current, coverUrl: updated.coverUrl } : updated,
            );
            invalidateDecks(queryClient);
            notify(message);
        });

    const save = useMutation({
        mutationFn: (settings: DeckSettings) => updateDeck(deckId, settings),
        onMutate: () => clearFlash(),
        onSuccess: (updated) => {
            queryClient.setQueryData(['manageDeck', deckId], updated);
            setForm(settingsFor(updated));
            invalidateDecks(queryClient, deckId);
            notify('deckSaved');
        },
        onError: (error) => fail(error),
    });
    const busy = working || save.isPending;

    function askDeleteDeck(current: ManagedDeck) {
        confirmDelete({
            message: t('deleteDeckConfirm', { title: current.title }),
            confirm: t('deleteDeck'),
            cancel: t('cancel'),
            onConfirm: () =>
                void run(async () => {
                    await deleteDeck(deckId);
                    invalidateDecks(queryClient, deckId);
                    queryClient.removeQueries({ queryKey: ['manageDeck', deckId] });
                    postFlash({ target: 'list', tone: 'success', key: 'deckDeleted' }, t);
                    if (router.canGoBack()) router.back();
                    else router.replace('/manage');
                }),
        });
    }

    const exportZip = (current: ManagedDeck) =>
        run(async () => {
            const file = await exportDeck(deckId);
            await Sharing.shareAsync(file.uri, { mimeType: 'application/zip', UTI: 'public.zip-archive', dialogTitle: current.title });
        }, 'deckExportFailed');

    async function saveCardDraft() {
        if (!cardDraft) return;
        setWorking(true);
        setCardError('');
        try {
            await saveCard(deckId, cardDraft.card?.id ?? null, cardDraft.form, cardDraft.image, cardDraft.removeImage);
            const message = cardDraft.card ? 'cardUpdated' : 'cardAdded';
            setCardDraft(null);
            await queryClient.invalidateQueries({ queryKey: ['manageDeck', deckId] });
            invalidateDecks(queryClient);
            notify(message);
        } catch (error) {
            setCardError(errorMessage(t, error));
        } finally {
            setWorking(false);
        }
    }

    function askDeleteCard(cardId: number) {
        confirmDelete({
            message: t('deleteCardConfirm'),
            confirm: t('deleteCard'),
            cancel: t('cancel'),
            onConfirm: () =>
                void run(async () => {
                    await deleteCard(deckId, cardId);
                    await queryClient.invalidateQueries({ queryKey: ['manageDeck', deckId] });
                    invalidateDecks(queryClient);
                    notify('cardDeleted');
                }),
        });
    }

    if (deck.isPending) {
        return (
            <View style={[styles.screen, styles.center]}>
                <Stack.Screen options={{ title: '' }} />
                <ActivityIndicator color={colors.primary} />
                <AppText variant="muted">{t('loadingWorkspace')}</AppText>
            </View>
        );
    }
    if (deck.isError || !deck.data) {
        return (
            <View style={[styles.screen, styles.page]}>
                <Stack.Screen options={{ title: '' }} />
                <EmptyState title={t('deckNotFound')} lead="" />
                <Button title={t('myDecks')} variant="ghost" onPress={() => router.replace('/manage')} />
            </View>
        );
    }

    const current = deck.data;
    const tabs: { key: Tab; label: string; Icon: typeof Cog6ToothIcon; count?: number }[] = [
        { key: 'settings', label: t('deckSettings'), Icon: Cog6ToothIcon },
        { key: 'flashcards', label: t('flashcards'), Icon: RectangleStackIcon, count: current.cardCount },
        { key: 'languages', label: t('deckLanguages'), Icon: LanguageIcon },
    ];

    return (
        <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
            <Stack.Screen options={{ title: current.title }} />
            <ScrollView ref={scroll} contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
                <ManageIntro eyebrow={t('deckBuilder')} title={t('shapeDeck')} lead={t('deckBuilderLead')} />
                {flash ? <FormAlert tone={flash.tone} message={flash.tone === 'success' ? t(flash.key, flash.params) : flash.key} /> : null}

                <View style={styles.tabs} accessibilityRole="tablist" accessibilityLabel={t('deckEditorSections')}>
                    {tabs.map(({ key, label, Icon, count }) => {
                        const active = tab === key;
                        return (
                            <Pressable
                                key={key}
                                style={[styles.tab, active && styles.tabActive]}
                                accessibilityRole="tab"
                                accessibilityState={{ selected: active }}
                                onPress={() => setTab(key)}
                                testID={`deck-tab-${key}`}>
                                {/* Three tabs share a phone's width: the icon (and count) sit above the label. */}
                                <View style={styles.tabTop}>
                                    <Icon color={active ? colors.primaryDark : colors.muted} size={17} />
                                    {count !== undefined ? (
                                        <AppText style={[styles.count, active && styles.countActive]}>{count}</AppText>
                                    ) : null}
                                </View>
                                <AppText
                                    style={[styles.tabText, active && styles.tabTextActive]}
                                    numberOfLines={1}
                                    adjustsFontSizeToFit
                                    minimumFontScale={0.8}>
                                    {label}
                                </AppText>
                            </Pressable>
                        );
                    })}
                </View>

                {tab === 'settings' && form ? (
                    <DeckSettingsForm
                        form={form}
                        onChange={setForm}
                        deck={current}
                        categories={categories.data ?? []}
                        busy={busy}
                        cover={
                            <CoverField
                                deck={current}
                                busy={busy}
                                onUpload={(uri) => void changeCover(() => uploadCover(deckId, uri), 'featureImageSaved')}
                                onPickCard={(cardId) => void changeCover(() => setCardCover(deckId, cardId), 'featureImageSaved')}
                                onUseDraft={(draftId) => void changeCover(() => applyCoverDraft(deckId, draftId), 'featureImageSaved')}
                                onRemove={() => void changeCover(() => removeCover(deckId), 'featureImageRemoved')}
                            />
                        }
                        onSave={() => save.mutate(form)}
                        onDelete={() => askDeleteDeck(current)}
                        onExport={() => void exportZip(current)}
                    />
                ) : null}
                {tab === 'flashcards' ? (
                    <FlashcardList
                        deck={current}
                        busy={busy}
                        onAdd={() => {
                            setCardError('');
                            setCardDraft({ card: null, form: blankCard(), image: null, removeImage: false });
                        }}
                        onEdit={(card) => {
                            setCardError('');
                            setCardDraft({ card, form: cardFormFor(card), image: null, removeImage: false });
                        }}
                        onDelete={(card) => askDeleteCard(card.id)}
                        onMarkReviewed={() =>
                            void run(async () => {
                                await markDeckReviewed(deckId);
                                await queryClient.invalidateQueries({ queryKey: ['manageDeck', deckId] });
                                invalidateDecks(queryClient);
                                notify('cardsMarkedReviewed');
                            })
                        }
                    />
                ) : null}
                {tab === 'languages' ? <DeckFamily deck={current} /> : null}
            </ScrollView>
            <FlashcardEditor
                deck={current}
                draft={cardDraft}
                onChange={setCardDraft}
                busy={working}
                error={cardError}
                onSave={() => void saveCardDraft()}
                onCancel={() => setCardDraft(null)}
            />
        </KeyboardAvoidingView>
    );
}

const styles = StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.canvas },
    center: { alignItems: 'center', justifyContent: 'center', gap: 12 },
    page: { gap: 16, padding: 16, paddingBottom: 48 },
    // .deck-editor-tabs: the active tab is a filled pill (primary-soft), not an underline.
    tabs: {
        flexDirection: 'row',
        gap: 4,
        padding: 4,
        borderWidth: 1,
        borderColor: colors.line,
        borderRadius: 11,
        backgroundColor: colors.surface,
    },
    tab: {
        flex: 1,
        minHeight: 52,
        alignItems: 'center',
        justifyContent: 'center',
        gap: 2,
        paddingHorizontal: 6,
        paddingVertical: 6,
        borderRadius: 8,
    },
    tabTop: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    tabActive: { backgroundColor: colors.primarySoft },
    tabText: { fontFamily: fonts.bold, fontSize: fontSize.sm, color: colors.muted },
    tabTextActive: { color: colors.primaryDark },
    count: {
        minWidth: 22,
        paddingHorizontal: 7,
        paddingVertical: 1,
        borderRadius: 999,
        overflow: 'hidden',
        backgroundColor: colors.canvas,
        fontSize: fontSize.xs,
        textAlign: 'center',
        color: colors.muted,
    },
    countActive: { backgroundColor: colors.surface, color: colors.primaryDark },
});

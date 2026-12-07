import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as DocumentPicker from 'expo-document-picker';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { ArrowUpTrayIcon, PencilSquareIcon, PlusIcon, TrashIcon } from 'react-native-heroicons/outline';

import { errorMessage } from '@/api/errors';
import { deleteDeck, fetchOwnDecks, importDeck } from '@/api/manage';
import { fetchCategories } from '@/api/public';
import type { DeckSummary } from '@/api/types';
import { useAuth } from '@/auth/AuthProvider';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { FormAlert } from '@/components/FormAlert';
import { clearFlash, postFlash, useFlash } from '@/features/manage/flash';
import { DeckThumbnail, ManageIntro, Panel, VisibilityBadge } from '@/features/manage/ManageParts';
import { confirmDelete, invalidateDecks } from '@/features/manage/queries';
import { useI18n } from '@/i18n/I18nProvider';
import { colors, fonts, fontSize, minTouchTarget } from '@/theme/tokens';
import { categoryDeckCount, categoryName } from '@/utils/categories';
import { languageLabel } from '@/utils/languages';

// Backoffice.vue + DeckTable.vue: the learner's own decks (never other people's, even for an admin),
// with Import deck, New deck, edit and delete. A row opens the deck editor.
export default function ManageDecksScreen() {
    const { t, locale } = useI18n();
    const { user } = useAuth();
    const queryClient = useQueryClient();
    const flash = useFlash('list');
    const [importing, setImporting] = useState(false);

    const decks = useQuery({ queryKey: ['manageDecks', user?.id], queryFn: fetchOwnDecks, enabled: Boolean(user) });
    const categories = useQuery({ queryKey: ['categories'], queryFn: fetchCategories, enabled: Boolean(user) });
    const removal = useMutation({
        mutationFn: (deck: DeckSummary) => deleteDeck(deck.id),
        onMutate: () => clearFlash(),
        onSuccess: (_, deck) => {
            invalidateDecks(queryClient, deck.id);
            postFlash({ target: 'list', tone: 'success', key: 'deckDeleted' }, t);
        },
        onError: (error) => postFlash({ target: 'list', tone: 'error', key: errorMessage(t, error) }, t),
    });
    const busy = importing || removal.isPending;

    async function startImport() {
        const picked = await DocumentPicker.getDocumentAsync({
            type: ['application/json', 'application/zip', 'application/x-zip-compressed', 'application/octet-stream', 'text/plain'],
            copyToCacheDirectory: true,
            multiple: false,
        });
        const file = picked.canceled ? null : picked.assets[0];
        if (!file) return;
        setImporting(true);
        clearFlash();
        try {
            const deck = await importDeck({ uri: file.uri, name: file.name });
            invalidateDecks(queryClient);
            postFlash({ target: deck.id, tone: 'success', key: 'deckImported', params: { count: deck.cardCount } }, t);
            router.push({ pathname: '/manage/[id]', params: { id: String(deck.id) } });
        } catch (error) {
            postFlash({ target: 'list', tone: 'error', key: errorMessage(t, error) }, t);
        } finally {
            setImporting(false);
        }
    }

    function askDelete(deck: DeckSummary) {
        confirmDelete({
            message: t('deleteDeckConfirm', { title: deck.title }),
            confirm: t('deleteDeck'),
            cancel: t('cancel'),
            onConfirm: () => removal.mutate(deck),
        });
    }

    const openDeck = (deck: DeckSummary) => router.push({ pathname: '/manage/[id]', params: { id: String(deck.id) } });

    if (!user) {
        return (
            <View style={[styles.screen, styles.page]}>
                <EmptyState title={t('myDecksGuestTitle')} lead={t('myDecksGuestLead')} />
                <Button title={t('signIn')} onPress={() => router.push('/auth')} />
            </View>
        );
    }

    const list = decks.data ?? [];
    const date = new Intl.DateTimeFormat(locale, { dateStyle: 'medium' });
    const categoryLabel = (slug: string | null) => {
        if (!slug) return t('noCategory');
        const category = categories.data?.find((item) => item.value === slug);
        return category ? categoryName(category, locale) : slug;
    };
    const practitioners = (deck: DeckSummary) =>
        !deck.isPublic
            ? null
            : deck.practitionerCount === 1
              ? t('practitionerCountOne')
              : t('practitionerCount', { count: deck.practitionerCount });

    return (
        <ScrollView
            style={styles.screen}
            contentContainerStyle={styles.page}
            refreshControl={<RefreshControl refreshing={decks.isRefetching} onRefresh={() => void decks.refetch()} />}>
            <ManageIntro eyebrow={t('workspace')} title={t('myDecks')} lead={t('myDecksLead')} />
            {flash ? <FormAlert tone={flash.tone} message={flash.tone === 'success' ? t(flash.key, flash.params) : flash.key} /> : null}
            {decks.isError ? <FormAlert tone="error" message={errorMessage(t, decks.error)} /> : null}
            <Panel
                title={t('myDecks')}
                note={decks.data ? categoryDeckCount(t, list.length) : undefined}
                actions={
                    <>
                        <Button
                            title={t('importDeck')}
                            variant="ghost"
                            size="small"
                            loading={importing}
                            disabled={busy}
                            icon={<ArrowUpTrayIcon color={colors.ink} size={16} />}
                            onPress={() => void startImport()}
                            testID="import-deck"
                        />
                        <Button
                            title={t('newDeck')}
                            size="small"
                            icon={<PlusIcon color={colors.surface} size={16} />}
                            onPress={() => router.push('/manage/new')}
                            testID="new-deck"
                        />
                    </>
                }>
                {decks.isPending ? <ActivityIndicator color={colors.primary} style={styles.loading} /> : null}
                {decks.isSuccess && !list.length ? (
                    <AppText variant="muted" style={styles.empty}>
                        {t('noDecksYet')} {t('createFirstDeck')}
                    </AppText>
                ) : null}
                {list.map((deck, index) => (
                    <View key={deck.id} style={[styles.row, index > 0 && styles.rowNext]} testID={`manage-deck-${deck.id}`}>
                        <Pressable
                            style={({ pressed }) => [styles.rowMain, pressed && styles.pressed]}
                            accessibilityRole="link"
                            accessibilityLabel={t('editDeckLabel', { title: deck.title })}
                            onPress={() => openDeck(deck)}>
                            <DeckThumbnail deck={deck} />
                            <View style={styles.rowText}>
                                <AppText style={styles.title} numberOfLines={2}>
                                    {deck.title}
                                </AppText>
                                <AppText variant="small" numberOfLines={1}>
                                    {languageLabel(deck.sourceLanguage, locale)} → {languageLabel(deck.targetLanguage, locale)}
                                </AppText>
                                <View style={styles.meta}>
                                    <VisibilityBadge isPublic={deck.isPublic} />
                                    <AppText variant="small">{t('cards', { count: deck.cardCount })}</AppText>
                                    <AppText variant="small">{categoryLabel(deck.category)}</AppText>
                                    {practitioners(deck) ? <AppText variant="small">{practitioners(deck)}</AppText> : null}
                                    <AppText variant="small">{date.format(new Date(deck.updatedAt))}</AppText>
                                </View>
                            </View>
                        </Pressable>
                        <View style={styles.actions}>
                            <Pressable
                                style={styles.iconAction}
                                accessibilityRole="button"
                                accessibilityLabel={t('editDeckLabel', { title: deck.title })}
                                onPress={() => openDeck(deck)}>
                                <PencilSquareIcon color={colors.muted} size={20} />
                            </Pressable>
                            <Pressable
                                style={styles.iconAction}
                                accessibilityRole="button"
                                accessibilityLabel={t('deleteDeckLabel', { title: deck.title })}
                                accessibilityState={{ disabled: busy }}
                                disabled={busy}
                                onPress={() => askDelete(deck)}
                                testID={`delete-deck-${deck.id}`}>
                                <TrashIcon color={colors.danger} size={20} />
                            </Pressable>
                        </View>
                    </View>
                ))}
            </Panel>
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.canvas },
    page: { gap: 16, padding: 16, paddingBottom: 48 },
    loading: { padding: 24 },
    empty: { padding: 18 },
    row: { flexDirection: 'row', alignItems: 'flex-start', gap: 6, paddingVertical: 14, paddingLeft: 14, paddingRight: 6 },
    rowNext: { borderTopWidth: 1, borderTopColor: colors.line },
    rowMain: { flex: 1, flexDirection: 'row', gap: 12 },
    pressed: { opacity: 0.7 },
    rowText: { flex: 1, minWidth: 0, gap: 3 },
    title: { fontFamily: fonts.heading, fontSize: fontSize.sm, color: colors.ink },
    meta: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 10, rowGap: 4, marginTop: 4 },
    actions: { gap: 2 },
    iconAction: { width: minTouchTarget, height: minTouchTarget, alignItems: 'center', justifyContent: 'center', borderRadius: 7 },
});

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { LinkIcon, MagnifyingGlassIcon, PencilSquareIcon, XMarkIcon } from 'react-native-heroicons/outline';

import { errorMessage } from '@/api/errors';
import { fetchDeckFamily, fetchFamilyCandidates, linkFamilyDeck, unlinkFamilyDeck } from '@/api/manage';
import type { FamilyDeck, FamilyMember, ManagedDeck } from '@/api/types';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { FormAlert } from '@/components/FormAlert';
import { LanguagePair } from '@/components/LanguagePair';
import { TextField } from '@/components/TextField';
import { toast, toastError } from '@/features/feedback/toast';
import { useI18n } from '@/i18n/I18nProvider';
import { colors, fonts, fontSize, minTouchTarget, radius } from '@/theme/tokens';

import { Panel } from './ManageParts';
import { invalidateDecks } from './queries';

const working = (member: FamilyMember) => member.translation?.status === 'pending' || member.translation?.status === 'running';

// DeckFamilyPanel.vue, the deck editor's "Languages" tab: the deck's family (the original and one deck per other
// language pair), and linking decks the learner already has for the same topic. Creating a language version
// with AI is an administrator feature and stays on the web.
export function DeckFamily({ deck, onChanged }: { deck: ManagedDeck; onChanged?: (count: number) => void }) {
    const { t } = useI18n();
    const queryClient = useQueryClient();
    const [search, setSearch] = useState('');
    const [query, setQuery] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const family = useQuery({
        queryKey: ['deckFamily', deck.id],
        queryFn: () => fetchDeckFamily(deck.id),
        // While a language version is being written (on the web), its progress refreshes every few seconds.
        refetchInterval: (state) => (state.state.data?.some(working) ? 2_500 : false),
    });
    const candidates = useQuery({
        queryKey: ['deckFamilyCandidates', deck.id, query],
        queryFn: () => fetchFamilyCandidates(deck.id, query),
    });

    // The search follows typing after a short pause, like the web's 250 ms debounce.
    useEffect(() => {
        const timer = setTimeout(() => setQuery(search.trim()), 250);
        return () => clearTimeout(timer);
    }, [search]);

    const members = family.data ?? [];
    const current = members.find((member) => member.isCurrent);
    const original = members.find((member) => member.isOriginal);

    async function run(action: () => Promise<void>, message: string) {
        setBusy(true);
        setError('');
        try {
            await action();
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: ['deckFamily', deck.id] }),
                queryClient.invalidateQueries({ queryKey: ['deckFamilyCandidates', deck.id] }),
                queryClient.invalidateQueries({ queryKey: ['deckSiblings'] }),
            ]);
            invalidateDecks(queryClient);
            onChanged?.(queryClient.getQueryData<FamilyMember[]>(['deckFamily', deck.id])?.length ?? 0);
            toast(message);
        } catch (failure) {
            const text = errorMessage(t, failure);
            setError(text);
            toastError(text);
        } finally {
            setBusy(false);
        }
    }

    const link = (candidate: FamilyDeck) =>
        run(
            async () => {
                queryClient.setQueryData(['deckFamily', deck.id], await linkFamilyDeck(deck.id, candidate.id));
            },
            t('deckFamilyLinked', { title: candidate.title }),
        );
    // Unlinking a sibling from this page uses that sibling's own endpoint.
    const unlink = (member: FamilyMember) => run(() => unlinkFamilyDeck(member.id), t('deckFamilyUnlinked', { title: member.title }));

    return (
        <Panel title={t('deckLanguages')} note={members.length ? t('deckLanguagesCount', { count: members.length }) : t('deckStandsAlone')}>
            <View style={styles.body} testID="deck-family">
                <AppText variant="muted">{t('deckLanguagesLead')}</AppText>
                {error ? <FormAlert tone="error" message={error} /> : null}
                {current && !current.isOriginal && original ? (
                    <AppText style={styles.note} testID="deck-family-sibling-note">
                        {t('deckIsSiblingOf', { title: original.title })}
                    </AppText>
                ) : null}
                {family.isPending ? <ActivityIndicator color={colors.primary} /> : null}
                {members.length ? (
                    <View style={styles.list} testID="deck-family-members">
                        {members.map((member) => (
                            <View
                                key={member.id}
                                style={[styles.row, member.isCurrent && styles.rowCurrent]}
                                testID={`deck-family-member-${member.id}`}>
                                <LanguagePair sourceLanguage={member.sourceLanguage} targetLanguage={member.targetLanguage} />
                                <View style={styles.title}>
                                    <AppText style={styles.titleText}>{member.title}</AppText>
                                    <AppText variant="small">
                                        {t('cards', { count: member.cardCount })} ·{' '}
                                        {member.isPublic ? t('visibilityPublic') : t('visibilityPrivate')} · {member.ownerName}
                                    </AppText>
                                    <View style={styles.badges}>
                                        {member.isOriginal ? <Badge label={t('deckOriginal')} tone="original" /> : null}
                                        {member.isCurrent ? <Badge label={t('deckThisOne')} /> : null}
                                        {working(member) && member.translation ? (
                                            <Badge
                                                label={t('translationProgress', {
                                                    done: member.translation.doneCards,
                                                    total: member.translation.totalCards,
                                                })}
                                            />
                                        ) : member.translation?.status === 'failed' ? (
                                            <Badge
                                                label={`${t('translationFailedBadge')}: ${t(member.translation.error || 'aiTranslationFailed')}`}
                                                tone="failed"
                                            />
                                        ) : member.reviewPendingCount ? (
                                            <Badge label={t('betaToReview', { count: member.reviewPendingCount })} tone="beta" />
                                        ) : null}
                                    </View>
                                </View>
                                <View style={styles.actions}>
                                    {!member.isCurrent && member.canEdit ? (
                                        <Pressable
                                            style={styles.iconButton}
                                            accessibilityRole="button"
                                            accessibilityLabel={t('editDeckLabel', { title: member.title })}
                                            onPress={() => router.push({ pathname: '/manage/[id]', params: { id: member.id } })}
                                            testID={`deck-family-edit-${member.id}`}>
                                            <PencilSquareIcon color={colors.ink} size={20} />
                                        </Pressable>
                                    ) : null}
                                    {!member.isOriginal && member.canEdit ? (
                                        <Pressable
                                            style={styles.iconButton}
                                            accessibilityRole="button"
                                            accessibilityLabel={t('unlinkDeckLabel', { title: member.title })}
                                            accessibilityState={{ disabled: busy }}
                                            disabled={busy}
                                            onPress={() => void unlink(member)}
                                            testID={`deck-family-unlink-${member.id}`}>
                                            <XMarkIcon color={colors.danger} size={20} />
                                        </Pressable>
                                    ) : null}
                                </View>
                            </View>
                        ))}
                    </View>
                ) : null}

                <View style={styles.link}>
                    <AppText style={styles.linkTitle} accessibilityRole="header">
                        {t('linkDeckTitle')}
                    </AppText>
                    <AppText variant="small">{t('linkDeckLead')}</AppText>
                    <TextField
                        label={t('linkDeckSearch')}
                        icon={MagnifyingGlassIcon}
                        value={search}
                        onChangeText={setSearch}
                        placeholder={t('linkDeckSearch')}
                        maxLength={100}
                        returnKeyType="search"
                        testID="deck-family-search"
                    />
                    {candidates.data?.length ? (
                        <View style={styles.list} testID="deck-family-candidates">
                            {candidates.data.map((candidate) => (
                                <View key={candidate.id} style={styles.row} testID={`deck-family-candidate-${candidate.id}`}>
                                    <LanguagePair sourceLanguage={candidate.sourceLanguage} targetLanguage={candidate.targetLanguage} />
                                    <View style={styles.title}>
                                        <AppText style={styles.titleText}>{candidate.title}</AppText>
                                        <AppText variant="small">
                                            {t('cards', { count: candidate.cardCount })} · {candidate.ownerName}
                                        </AppText>
                                    </View>
                                    <Button
                                        title={t('linkDeck')}
                                        variant="ghost"
                                        size="small"
                                        icon={<LinkIcon color={colors.ink} size={16} />}
                                        disabled={busy}
                                        onPress={() => void link(candidate)}
                                        testID={`deck-family-link-${candidate.id}`}
                                    />
                                </View>
                            ))}
                        </View>
                    ) : candidates.isSuccess ? (
                        <AppText variant="small" testID="deck-family-no-candidates">
                            {t('linkDeckNone')}
                        </AppText>
                    ) : null}
                </View>
            </View>
        </Panel>
    );
}

type BadgeTone = 'plain' | 'original' | 'beta' | 'failed';

const badgeColors: Record<BadgeTone, { backgroundColor: string; color: string }> = {
    plain: { backgroundColor: colors.canvas, color: colors.muted },
    original: { backgroundColor: colors.primarySoft, color: colors.primaryDark },
    beta: { backgroundColor: colors.warningSoft, color: colors.warningDark },
    failed: { backgroundColor: colors.dangerSoft, color: colors.danger },
};

function Badge({ label, tone = 'plain' }: { label: string; tone?: BadgeTone }) {
    return <AppText style={[styles.badge, badgeColors[tone]]}>{label}</AppText>;
}

const styles = StyleSheet.create({
    body: { gap: 14, padding: 18 },
    note: { fontFamily: fonts.medium, color: colors.ink },
    list: { gap: 10 },
    // The current deck: a tinted row with a full border (never a side bar).
    row: { gap: 8, padding: 12, borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, backgroundColor: colors.surface },
    rowCurrent: { backgroundColor: colors.primarySoft, borderColor: colors.track },
    title: { gap: 2 },
    titleText: { fontFamily: fonts.semibold, color: colors.ink },
    badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
    badge: {
        paddingVertical: 2,
        paddingHorizontal: 8,
        overflow: 'hidden',
        borderRadius: radius.pill,
        fontFamily: fonts.bold,
        fontSize: fontSize.xs,
    },
    actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 4 },
    iconButton: { width: minTouchTarget, height: minTouchTarget, alignItems: 'center', justifyContent: 'center' },
    link: { gap: 10, paddingTop: 14, borderTopWidth: 1, borderTopColor: colors.line },
    linkTitle: { fontFamily: fonts.heading, fontSize: 16, color: colors.ink },
});

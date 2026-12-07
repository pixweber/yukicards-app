import { Image } from 'expo-image';
import { useState } from 'react';
import { FlatList, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CameraIcon, CheckIcon, PhotoIcon, SparklesIcon, XMarkIcon } from 'react-native-heroicons/outline';

import { apiImageSource } from '@/api/images';
import type { ManagedDeck } from '@/api/types';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { FormAlert } from '@/components/FormAlert';
import { useI18n } from '@/i18n/I18nProvider';
import { colors, fonts, fontSize, minTouchTarget, radius } from '@/theme/tokens';

import { CoverGenerator } from './CoverGenerator';
import { pickImage, type ImageSourceKind } from './pickImage';

type Props = {
    deck: ManagedDeck;
    busy: boolean;
    onUpload: (uri: string) => void;
    onPickCard: (cardId: number) => void;
    onUseDraft: (draftId: string) => void;
    onRemove: () => void;
};

type Tab = 'upload' | 'cards' | 'generate';

// FeatureImageField.vue + DeckCoverField.vue: the deck's feature image (2:1), and a library with three tabs:
// upload a picture (photo library or camera), use one of the deck's card images, or generate one with AI.
// Changes are saved at once, like the web. Administrators' media library stays on the web.
export function CoverField({ deck, busy, onUpload, onPickCard, onUseDraft, onRemove }: Props) {
    const { t } = useI18n();
    const cardImages = deck.cards.filter((card) => card.imageUrl);
    const [open, setOpen] = useState(false);
    const [tab, setTab] = useState<Tab>('upload');
    const [selectedCard, setSelectedCard] = useState<number | null>(null);
    const [error, setError] = useState('');
    const [picking, setPicking] = useState(false);
    const [session, setSession] = useState(0);

    function openLibrary() {
        setTab(cardImages.length ? 'cards' : 'upload');
        setSelectedCard(cardImages.find((card) => card.imageUrl === deck.coverUrl)?.id ?? null);
        setError('');
        // A fresh generator each time: a new subject and no stale draft.
        setSession((value) => value + 1);
        setOpen(true);
    }

    async function choose(source: ImageSourceKind) {
        setError('');
        setPicking(true);
        try {
            const result = await pickImage(source);
            if (result.status === 'picked') {
                setOpen(false);
                onUpload(result.uri);
            } else if (result.status === 'denied') setError(t('cameraBlocked'));
            else if (result.status === 'invalid') setError(t('invalidCardImage'));
        } finally {
            setPicking(false);
        }
    }

    const tabs: { key: Tab; label: string }[] = [
        { key: 'upload', label: t('uploadFeatureImage') },
        { key: 'cards', label: t('cardImagesLibrary', { count: cardImages.length }) },
        { key: 'generate', label: t('generateFeatureImage') },
    ];

    return (
        <View style={styles.field}>
            <View style={styles.heading}>
                <AppText style={styles.headingTitle}>{t('featureImage')}</AppText>
                <AppText variant="small">{t('featureImageNote')}</AppText>
            </View>
            {deck.coverUrl ? (
                <>
                    <Pressable
                        style={[styles.box, styles.preview]}
                        accessibilityRole="button"
                        accessibilityLabel={t('replaceFeatureImage')}
                        disabled={busy}
                        onPress={openLibrary}>
                        <Image
                            source={apiImageSource(deck.coverUrl)}
                            style={StyleSheet.absoluteFill}
                            contentFit="cover"
                            testID="deck-cover-preview"
                        />
                    </Pressable>
                    <View style={styles.buttons}>
                        <Button title={t('replaceFeatureImage')} variant="ghost" size="small" disabled={busy} onPress={openLibrary} />
                        <Pressable
                            style={styles.textButton}
                            accessibilityRole="button"
                            disabled={busy}
                            onPress={onRemove}
                            testID="remove-deck-cover">
                            <AppText style={styles.textButtonLabel}>{t('removeFeatureImage')}</AppText>
                        </Pressable>
                    </View>
                </>
            ) : (
                <Pressable
                    style={({ pressed }) => [styles.box, styles.empty, pressed && styles.emptyPressed]}
                    accessibilityRole="button"
                    disabled={busy}
                    onPress={openLibrary}
                    testID="set-deck-cover">
                    <PhotoIcon color={colors.primaryDark} size={30} />
                    <AppText style={styles.emptyText}>{t('setFeatureImage')}</AppText>
                </Pressable>
            )}

            <Modal visible={open} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setOpen(false)}>
                <SafeAreaView style={styles.sheet} edges={['top', 'bottom']}>
                    <View style={styles.sheetHeader}>
                        <AppText variant="heading" style={styles.sheetTitle} numberOfLines={2} testID="cover-library-title">
                            {deck.title ? t('featureImageLibraryFor', { subject: deck.title }) : t('featureImageLibrary')}
                        </AppText>
                        <Pressable
                            style={styles.close}
                            accessibilityRole="button"
                            accessibilityLabel={t('closeFeatureImageLibrary')}
                            onPress={() => setOpen(false)}>
                            <XMarkIcon color={colors.muted} size={24} />
                        </Pressable>
                    </View>
                    <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        style={styles.tabsBar}
                        contentContainerStyle={styles.tabs}>
                        {tabs.map((item) => (
                            <Pressable
                                key={item.key}
                                style={[styles.tab, tab === item.key && styles.tabActive]}
                                accessibilityRole="tab"
                                accessibilityState={{ selected: tab === item.key }}
                                onPress={() => setTab(item.key)}
                                testID={`cover-tab-${item.key}`}>
                                {item.key === 'generate' ? (
                                    <SparklesIcon color={tab === item.key ? colors.ink : colors.muted} size={16} />
                                ) : null}
                                <AppText style={[styles.tabText, tab === item.key && styles.tabTextActive]}>{item.label}</AppText>
                            </Pressable>
                        ))}
                    </ScrollView>

                    {tab === 'generate' ? (
                        <CoverGenerator
                            key={session}
                            deckId={deck.id}
                            busy={busy}
                            onUseDraft={(draftId) => {
                                setOpen(false);
                                onUseDraft(draftId);
                            }}
                            onCancel={() => setOpen(false)}
                        />
                    ) : tab === 'upload' ? (
                        <View style={styles.body}>
                            <View style={styles.drop}>
                                <PhotoIcon color={colors.muted} size={36} />
                                <AppText variant="muted" style={styles.center}>
                                    {t('cardImageHintMobile')}
                                </AppText>
                                <Button
                                    title={t('browseCardImage')}
                                    size="small"
                                    loading={picking}
                                    disabled={busy || picking}
                                    onPress={() => void choose('library')}
                                    testID="cover-browse"
                                />
                                <Button
                                    title={t('takePhoto')}
                                    variant="ghost"
                                    size="small"
                                    disabled={busy || picking}
                                    icon={<CameraIcon color={colors.ink} size={16} />}
                                    onPress={() => void choose('camera')}
                                    testID="cover-camera"
                                />
                            </View>
                            {error ? <FormAlert tone="error" message={error} /> : null}
                        </View>
                    ) : (
                        <>
                            {cardImages.length ? (
                                <FlatList
                                    style={styles.body}
                                    contentContainerStyle={styles.grid}
                                    columnWrapperStyle={styles.gridRow}
                                    numColumns={2}
                                    data={cardImages}
                                    keyExtractor={(card) => String(card.id)}
                                    renderItem={({ item: card }) => {
                                        const selected = selectedCard === card.id;
                                        return (
                                            <Pressable
                                                style={[styles.item, selected && styles.itemSelected]}
                                                accessibilityRole="radio"
                                                accessibilityState={{ selected }}
                                                accessibilityLabel={card.prompt}
                                                onPress={() => setSelectedCard(card.id)}
                                                testID="cover-library-item">
                                                <Image
                                                    source={apiImageSource(card.imageUrl!)}
                                                    style={styles.itemImage}
                                                    contentFit="cover"
                                                />
                                                <AppText variant="small" numberOfLines={1} style={styles.itemText}>
                                                    {card.prompt}
                                                </AppText>
                                                {selected ? (
                                                    <View style={styles.check}>
                                                        <CheckIcon color={colors.surface} size={14} strokeWidth={3} />
                                                    </View>
                                                ) : null}
                                            </Pressable>
                                        );
                                    }}
                                />
                            ) : (
                                <View style={styles.body}>
                                    <AppText variant="muted">{t('noCardImagesYet')}</AppText>
                                </View>
                            )}
                            {cardImages.length ? (
                                <View style={styles.footer}>
                                    <Button title={t('cancelFeatureImage')} variant="ghost" size="small" onPress={() => setOpen(false)} />
                                    <Button
                                        title={t('useAsFeatureImage')}
                                        size="small"
                                        disabled={busy || !selectedCard}
                                        onPress={() => {
                                            if (!selectedCard) return;
                                            setOpen(false);
                                            onPickCard(selectedCard);
                                        }}
                                        testID="use-cover"
                                    />
                                </View>
                            ) : null}
                        </>
                    )}
                </SafeAreaView>
            </Modal>
        </View>
    );
}

const styles = StyleSheet.create({
    field: { gap: 10 },
    heading: { gap: 2 },
    headingTitle: { fontFamily: fonts.heading },
    box: { width: '100%', aspectRatio: 2, borderRadius: 9, overflow: 'hidden' },
    preview: { borderWidth: 1, borderColor: colors.line, backgroundColor: colors.canvas },
    empty: {
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
        borderWidth: 1,
        borderStyle: 'dashed',
        borderColor: colors.controlBorder,
        backgroundColor: colors.canvas,
    },
    emptyPressed: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
    emptyText: { fontFamily: fonts.semibold, color: colors.primaryDark },
    buttons: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10 },
    textButton: { minHeight: minTouchTarget, justifyContent: 'center', paddingHorizontal: 6 },
    textButtonLabel: { fontFamily: fonts.bold, color: colors.primaryDark },
    sheet: { flex: 1, backgroundColor: colors.surface },
    sheetHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
        paddingVertical: 8,
        paddingLeft: 18,
        paddingRight: 8,
        borderBottomWidth: 1,
        borderBottomColor: colors.line,
    },
    sheetTitle: { flex: 1, fontSize: fontSize.lead },
    close: { width: minTouchTarget, height: minTouchTarget, alignItems: 'center', justifyContent: 'center' },
    tabsBar: { flexGrow: 0, borderBottomWidth: 1, borderBottomColor: colors.line },
    tabs: { gap: 4, paddingTop: 10, paddingHorizontal: 18 },
    // .cover-library-tabs: the active tab joins the panel below (line border, white).
    tab: {
        minHeight: minTouchTarget,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 12,
        borderWidth: 1,
        borderBottomWidth: 0,
        borderColor: 'transparent',
        borderTopLeftRadius: radius.sm,
        borderTopRightRadius: radius.sm,
    },
    tabActive: { borderColor: colors.line, backgroundColor: colors.surface, marginBottom: -1 },
    tabText: { fontFamily: fonts.semibold, fontSize: fontSize.xs, color: colors.muted },
    tabTextActive: { color: colors.ink },
    body: { flex: 1, padding: 18, gap: 14 },
    drop: {
        alignItems: 'center',
        gap: 12,
        paddingVertical: 28,
        paddingHorizontal: 18,
        borderWidth: 1,
        borderStyle: 'dashed',
        borderColor: colors.controlBorder,
        borderRadius: 10,
        backgroundColor: colors.canvas,
    },
    center: { textAlign: 'center' },
    grid: { gap: 12, paddingBottom: 18 },
    gridRow: { gap: 12 },
    item: { flex: 1, gap: 6, padding: 6, borderWidth: 1, borderColor: 'transparent', borderRadius: 10 },
    itemSelected: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
    itemImage: { width: '100%', aspectRatio: 1, borderRadius: 7, backgroundColor: colors.canvas },
    itemText: { paddingHorizontal: 4 },
    check: {
        position: 'absolute',
        top: 12,
        right: 12,
        width: 24,
        height: 24,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 12,
        backgroundColor: colors.primary,
    },
    footer: {
        flexDirection: 'row',
        justifyContent: 'flex-end',
        gap: 10,
        paddingVertical: 12,
        paddingHorizontal: 18,
        borderTopWidth: 1,
        borderTopColor: colors.line,
    },
});

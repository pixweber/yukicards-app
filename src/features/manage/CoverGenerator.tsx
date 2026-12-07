import { Image } from 'expo-image';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { ArrowPathIcon, CheckIcon, SparklesIcon } from 'react-native-heroicons/outline';

import { errorMessage } from '@/api/errors';
import { ApiError } from '@/api/client';
import { apiImageSource } from '@/api/images';
import { fetchCoverGenerator, generateCover, suggestCoverSubject } from '@/api/manage';
import type { CoverDraft, CoverGeneratorStatus } from '@/api/types';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { FormAlert } from '@/components/FormAlert';
import { useI18n } from '@/i18n/I18nProvider';
import { colors, fonts, fontSize, maxFontScale, minTouchTarget } from '@/theme/tokens';

// Swatch colours shown next to each background choice (the server sends matching words to the provider).
const SWATCHES: Record<string, string> = {
    coral: '#f6b3a7',
    peach: '#f9cfae',
    yellow: '#f8e7a3',
    mint: '#bfe6cd',
    aqua: '#b3e3e3',
    sky: '#b8d6f3',
    lavender: '#d3c7f0',
    pink: '#f5bdd1',
    cream: '#f4eee0',
    grey: '#e3e5e8',
};
const SELECTED_TINT = '#e6f1fd'; // color-mix(primary 10%, surface)

type Props = { deckId: number; busy: boolean; onUseDraft: (draftId: string) => void; onCancel: () => void };

/**
 * FeatureImageGenerator.vue: an original AI illustration from a short subject. The subject is suggested
 * from the deck (and can be asked again), with format, position and background choices; the draft is
 * previewed before it becomes the feature image. Daily quota and errors come from the server.
 */
export function CoverGenerator({ deckId, busy, onUseDraft, onCancel }: Props) {
    const { t } = useI18n();
    const [generator, setGenerator] = useState<CoverGeneratorStatus | null>(null);
    const [error, setError] = useState('');
    const [subject, setSubject] = useState('');
    const [background, setBackground] = useState('');
    const [format, setFormat] = useState('');
    const [position, setPosition] = useState('');
    const [suggesting, setSuggesting] = useState(false);
    const [generating, setGenerating] = useState(false);
    const [draft, setDraft] = useState<(CoverDraft & { format: string }) | null>(null);
    // The last text we filled in: a suggestion only replaces the subject while the owner has not typed their own.
    const lastSuggestion = useRef('');
    // The subject is also kept in a ref, for suggestions that resolve after the learner typed.
    const subjectRef = useRef('');
    const updateSubject = (text: string) => {
        subjectRef.current = text;
        setSubject(text);
    };

    function fillSubject(text: string) {
        const current = subjectRef.current;
        if (!current.trim() || current === lastSuggestion.current) updateSubject(text);
        lastSuggestion.current = text;
    }

    async function suggest(fresh: boolean) {
        setSuggesting(true);
        setError('');
        try {
            const avoid = subjectRef.current;
            const suggestion = await suggestCoverSubject(deckId, fresh, fresh ? avoid : undefined);
            if (fresh) lastSuggestion.current = avoid;
            fillSubject(suggestion);
        } catch (failure) {
            if (fresh) setError(errorMessage(t, failure));
        } finally {
            setSuggesting(false);
        }
    }

    useEffect(() => {
        let active = true;
        fetchCoverGenerator(deckId).then(
            (status) => {
                if (!active) return;
                setGenerator(status);
                fillSubject(status.defaultSubject);
                setBackground(status.background);
                setFormat(status.format);
                setPosition(status.position);
                if (status.enabled && status.configured && status.canSuggest && !status.suggested) void suggest(false);
            },
            (failure) => active && setError(errorMessage(t, failure)),
        );
        return () => {
            active = false;
        };
        // Loaded once per opening of the library (the parent remounts this component).
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [deckId]);

    async function generate() {
        if (generating || !generator) return;
        setGenerating(true);
        setError('');
        try {
            const result = await generateCover(deckId, { subject, background, format, position });
            setDraft({ ...result, format });
            setGenerator((current) => (current ? { ...current, remaining: result.remaining } : current));
        } catch (failure) {
            setError(errorMessage(t, failure));
            if (failure instanceof ApiError && failure.code === 'aiCoverLimitReached') {
                setGenerator((current) => (current ? { ...current, remaining: 0 } : current));
            }
        } finally {
            setGenerating(false);
        }
    }

    const ratioOf = (key: string) => {
        const size = generator?.formats.find((item) => item.key === key);
        return size ? size.width / size.height : 16 / 9;
    };
    const canGenerate = Boolean(generator && (generator.unlimited || generator.remaining > 0));
    const ready = generator && generator.enabled && generator.configured;

    return (
        <>
            <ScrollView style={styles.body} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
                {!generator && !error ? (
                    <View style={styles.row}>
                        <ActivityIndicator color={colors.primary} />
                        <AppText variant="muted">{t('loadingGenerator')}</AppText>
                    </View>
                ) : generator && !generator.enabled ? (
                    <AppText variant="muted">{t('aiCoverDisabled')}</AppText>
                ) : generator && !generator.configured ? (
                    <AppText variant="muted">{t('aiCoverNotConfigured')}</AppText>
                ) : generator ? (
                    <View style={styles.form}>
                        <View style={styles.labelRow}>
                            <AppText style={styles.label} nativeID="cover-subject-label">
                                {t('generateSubjectLabel')}
                            </AppText>
                            {generator.canSuggest ? (
                                <Pressable
                                    style={styles.suggest}
                                    accessibilityRole="button"
                                    disabled={suggesting || generating}
                                    onPress={() => void suggest(true)}
                                    testID="cover-suggest">
                                    <ArrowPathIcon color={colors.primaryDark} size={14} />
                                    <AppText style={styles.suggestText}>
                                        {suggesting ? t('suggestingSubject') : t('suggestSubjectAgain')}
                                    </AppText>
                                </Pressable>
                            ) : null}
                        </View>
                        <TextInput
                            maxFontSizeMultiplier={maxFontScale}
                            value={subject}
                            onChangeText={updateSubject}
                            maxLength={160}
                            placeholder={generator.defaultSubject}
                            placeholderTextColor={colors.muted}
                            accessibilityLabelledBy="cover-subject-label"
                            accessibilityLabel={t('generateSubjectLabel')}
                            accessibilityState={{ busy: suggesting }}
                            style={[styles.input, suggesting && styles.inputSuggesting]}
                            testID="cover-subject"
                        />
                        <AppText variant="small">{t('generateSubjectHint')}</AppText>

                        <Choice legend={t('coverFormat')}>
                            {generator.formats.map((item) => (
                                <Block
                                    key={item.key}
                                    selected={format === item.key}
                                    label={`${t(`coverFormat_${item.key}`)}${item.key === generator.format ? ` · ${t('coverChoiceDefault')}` : ''}`}
                                    onPress={() => setFormat(item.key)}
                                    testID={`cover-format-${item.key}`}
                                    icon={(color) => (
                                        <View
                                            style={[
                                                styles.shape,
                                                { borderColor: color, width: Math.min(40, 18 * (item.width / item.height)) },
                                            ]}
                                        />
                                    )}
                                />
                            ))}
                        </Choice>
                        <Choice legend={t('coverPosition')}>
                            {generator.positions.map((key) => (
                                <Block
                                    key={key}
                                    selected={position === key}
                                    label={`${t(`coverPosition_${key}`)}${key === generator.position ? ` · ${t('coverChoiceDefault')}` : ''}`}
                                    onPress={() => setPosition(key)}
                                    testID={`cover-position-${key}`}
                                    icon={(color) => (
                                        <View
                                            style={[
                                                styles.frame,
                                                {
                                                    borderColor: color,
                                                    justifyContent: key === 'left' ? 'flex-start' : key === 'right' ? 'flex-end' : 'center',
                                                },
                                            ]}>
                                            <View style={[styles.dot, { backgroundColor: color }]} />
                                        </View>
                                    )}
                                />
                            ))}
                        </Choice>
                        <Choice legend={t('coverBackground')}>
                            {generator.backgrounds.map((key) => {
                                const selected = background === key;
                                return (
                                    <Pressable
                                        key={key}
                                        style={styles.swatchTarget}
                                        accessibilityRole="radio"
                                        accessibilityState={{ selected }}
                                        accessibilityLabel={`${t(`coverBg_${key}`)}${key === generator.background ? ` (${t('coverBackgroundDeck')})` : ''}`}
                                        onPress={() => setBackground(key)}
                                        testID={`cover-bg-${key}`}>
                                        <View
                                            style={[
                                                styles.swatch,
                                                { backgroundColor: SWATCHES[key] ?? colors.canvas },
                                                selected && styles.swatchSelected,
                                            ]}>
                                            {selected ? <CheckIcon color={colors.ink} size={14} strokeWidth={2.5} /> : null}
                                        </View>
                                    </Pressable>
                                );
                            })}
                        </Choice>
                        <AppText variant="small">
                            {t(`coverBg_${background}`)}
                            {background === generator.background ? ` · ${t('coverBackgroundDeck')}` : ''}
                        </AppText>

                        <Button
                            title={generating ? t('generatingImage') : draft ? t('regenerateImage') : t('generateImage')}
                            loading={generating}
                            disabled={generating || !canGenerate}
                            icon={<SparklesIcon color={colors.surface} size={16} />}
                            onPress={() => void generate()}
                            testID="cover-generate"
                        />
                        <AppText style={styles.quota} testID="cover-remaining">
                            {generator.unlimited
                                ? t('generationsUnlimited')
                                : t('generationsLeft', { remaining: generator.remaining, limit: generator.limit })}
                        </AppText>
                    </View>
                ) : null}
                {error ? <FormAlert tone="error" message={error} /> : null}
                {ready ? (
                    <View
                        style={[
                            styles.preview,
                            { aspectRatio: draft ? ratioOf(draft.format) : ratioOf(format) },
                            generating && styles.previewLoading,
                        ]}
                        accessibilityLiveRegion="polite">
                        {draft ? (
                            <Image
                                source={apiImageSource(draft.previewUrl)}
                                style={StyleSheet.absoluteFill}
                                contentFit="cover"
                                accessibilityLabel={t('generatedPreview')}
                                testID="cover-draft"
                            />
                        ) : (
                            <View style={styles.row}>
                                <SparklesIcon color={colors.muted} size={20} />
                                <AppText variant="muted" style={styles.previewText}>
                                    {t('generatePreviewEmpty')}
                                </AppText>
                            </View>
                        )}
                    </View>
                ) : null}
            </ScrollView>
            {draft ? (
                <View style={styles.footer}>
                    <Button title={t('cancelFeatureImage')} variant="ghost" size="small" onPress={onCancel} />
                    <Button
                        title={t('useAsFeatureImage')}
                        size="small"
                        disabled={busy || generating}
                        onPress={() => onUseDraft(draft.draftId)}
                        testID="use-draft"
                    />
                </View>
            ) : null}
        </>
    );
}

function Choice({ legend, children }: { legend: string; children: React.ReactNode }) {
    return (
        <View style={styles.choice} accessibilityRole="radiogroup" accessibilityLabel={legend}>
            <AppText style={styles.legend}>{legend}</AppText>
            <View style={styles.choiceItems}>{children}</View>
        </View>
    );
}

/** .cover-choice-block: the selected one has a full primary border and a tint, never a side bar. */
function Block({
    selected,
    label,
    onPress,
    testID,
    icon,
}: {
    selected: boolean;
    label: string;
    onPress: () => void;
    testID: string;
    icon: (color: string) => React.ReactNode;
}) {
    const color = selected ? colors.primary : colors.ink;
    return (
        <Pressable
            style={[styles.block, selected && styles.blockSelected]}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            accessibilityLabel={label}
            onPress={onPress}
            testID={testID}>
            <View style={styles.blockIcon}>{icon(color)}</View>
            <AppText style={[styles.blockText, { color }, selected && styles.blockTextSelected]}>{label}</AppText>
        </Pressable>
    );
}

const styles = StyleSheet.create({
    body: { flex: 1, padding: 18 },
    footer: {
        flexDirection: 'row',
        justifyContent: 'flex-end',
        gap: 10,
        paddingVertical: 12,
        paddingHorizontal: 18,
        borderTopWidth: 1,
        borderTopColor: colors.line,
    },
    content: { gap: 14, paddingBottom: 24 },
    row: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 18 },
    form: { gap: 8 },
    labelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
    label: { fontFamily: fonts.semibold },
    suggest: { minHeight: minTouchTarget, flexDirection: 'row', alignItems: 'center', gap: 5 },
    suggestText: { fontFamily: fonts.bold, fontSize: fontSize.xs, color: colors.primaryDark },
    input: {
        minHeight: minTouchTarget,
        paddingVertical: 9,
        paddingHorizontal: 12,
        borderWidth: 1,
        borderColor: colors.controlBorder,
        borderRadius: 8,
        fontFamily: fonts.regular,
        fontSize: fontSize.sm,
        color: colors.ink,
    },
    inputSuggesting: { color: colors.muted },
    choice: { gap: 6, marginTop: 6 },
    legend: { fontFamily: fonts.semibold, fontSize: fontSize.xs },
    choiceItems: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    block: {
        minHeight: minTouchTarget,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingVertical: 6,
        paddingHorizontal: 12,
        borderWidth: 1,
        borderColor: colors.controlBorder,
        borderRadius: 10,
        backgroundColor: colors.surface,
    },
    blockSelected: { borderColor: colors.primary, backgroundColor: SELECTED_TINT },
    blockText: { fontFamily: fonts.medium, fontSize: fontSize.xs },
    blockTextSelected: { fontFamily: fonts.semibold },
    blockIcon: { opacity: 0.75 },
    shape: { height: 18, borderWidth: 1.5, borderRadius: 3 },
    frame: { width: 30, height: 18, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 3, borderWidth: 1.5, borderRadius: 3 },
    dot: { width: 8, height: 8, borderRadius: 4 },
    swatchTarget: { width: minTouchTarget, height: minTouchTarget, alignItems: 'center', justifyContent: 'center' },
    swatch: {
        width: 30,
        height: 30,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderColor: 'rgba(15, 23, 42, 0.14)',
        borderRadius: 15,
    },
    swatchSelected: { borderWidth: 2, borderColor: colors.ink },
    quota: { fontFamily: fonts.semibold, fontSize: fontSize.xs, color: colors.muted },
    preview: {
        width: '100%',
        overflow: 'hidden',
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderStyle: 'dashed',
        borderColor: colors.controlBorder,
        borderRadius: 10,
        backgroundColor: colors.canvas,
    },
    previewLoading: { opacity: 0.55 },
    previewText: { flexShrink: 1, textAlign: 'center' },
});

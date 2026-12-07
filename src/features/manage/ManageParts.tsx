import { Image } from 'expo-image';
import type { ReactNode } from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';

import { apiImageSource } from '@/api/images';
import { AppText } from '@/components/AppText';
import { useI18n } from '@/i18n/I18nProvider';
import { colors, fonts, fontSize, maxFontScale, radius } from '@/theme/tokens';
import { deckCoverHue, deckCoverPlaceholder, deckInitial, deckInitialColor } from '@/utils/decks';

// Shared pieces of the learner backoffice (backoffice.css, admin.css), at phone width.

/** .admin-intro: eyebrow, title, lead. */
export function ManageIntro({ eyebrow, title, lead }: { eyebrow: string; title: string; lead: string }) {
    return (
        <View style={styles.intro}>
            <AppText variant="eyebrow">{eyebrow}</AppText>
            <AppText style={styles.introTitle} accessibilityRole="header">
                {title}
            </AppText>
            <AppText variant="muted">{lead}</AppText>
        </View>
    );
}

/** .admin-panel with its .panel-heading: title, a small note or count, and actions. */
export function Panel({ title, note, actions, children }: { title: string; note?: string; actions?: ReactNode; children: ReactNode }) {
    return (
        <View style={styles.panel}>
            <View style={styles.panelHeading}>
                <View style={styles.panelTitleRow}>
                    <AppText style={styles.panelTitle} accessibilityRole="header">
                        {title}
                    </AppText>
                    {note ? <AppText variant="small">{note}</AppText> : null}
                </View>
                {actions ? <View style={styles.panelActions}>{actions}</View> : null}
            </View>
            {children}
        </View>
    );
}

/** .toggle-row: a switch with a bold label and a muted explanation, on the canvas tint. */
export function ToggleRow({
    label,
    note,
    value,
    onChange,
    disabled,
    testID,
}: {
    label: string;
    note: string;
    value: boolean;
    onChange: (value: boolean) => void;
    disabled?: boolean;
    testID?: string;
}) {
    return (
        <View style={styles.toggleRow}>
            <Switch
                value={value}
                onValueChange={onChange}
                disabled={disabled}
                trackColor={{ false: colors.disabled, true: colors.primary }}
                thumbColor={colors.surface}
                accessibilityLabel={label}
                accessibilityHint={note}
                testID={testID}
            />
            <View style={styles.toggleText}>
                <AppText style={styles.toggleLabel}>{label}</AppText>
                <AppText variant="small">{note}</AppText>
            </View>
        </View>
    );
}

/** .deck-thumbnail: the deck's cover at 2:1, or the language-hue placeholder with its initial. */
export function DeckThumbnail({
    deck,
    width = 84,
}: {
    deck: { title: string; coverUrl: string | null; sourceLanguage: string; targetLanguage: string };
    width?: number;
}) {
    const hue = deckCoverHue(deck.sourceLanguage, deck.targetLanguage);
    return (
        <View
            style={[styles.thumbnail, { width, height: width / 2 }, !deck.coverUrl && { backgroundImage: deckCoverPlaceholder(hue) }]}
            importantForAccessibility="no-hide-descendants">
            {deck.coverUrl ? (
                <Image source={apiImageSource(deck.coverUrl)} style={StyleSheet.absoluteFill} contentFit="cover" />
            ) : (
                <Text maxFontSizeMultiplier={maxFontScale} style={[styles.thumbnailInitial, { color: deckInitialColor(hue) }]}>
                    {deckInitial(deck.title)}
                </Text>
            )}
        </View>
    );
}

/** .admin-status: PUBLIC on the success tint, PRIVATE on the canvas. */
export function VisibilityBadge({ isPublic }: { isPublic: boolean }) {
    const { t } = useI18n();
    return (
        <Text maxFontSizeMultiplier={maxFontScale} style={[styles.status, isPublic ? styles.statusPublic : styles.statusPrivate]}>
            {t(isPublic ? 'visibilityPublic' : 'visibilityPrivate')}
        </Text>
    );
}

const styles = StyleSheet.create({
    intro: { gap: 7, marginBottom: 6 },
    introTitle: { fontFamily: fonts.heading, fontSize: 26, lineHeight: 31, letterSpacing: -2, color: colors.ink },
    panel: { overflow: 'hidden', borderWidth: 1, borderColor: colors.line, borderRadius: 14, backgroundColor: colors.surface },
    panelHeading: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
        minHeight: 70,
        paddingVertical: 16,
        paddingHorizontal: 18,
        borderBottomWidth: 1,
        borderBottomColor: colors.line,
    },
    panelTitleRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', gap: 10, flexShrink: 1 },
    panelTitle: { fontFamily: fonts.heading, fontSize: 16, color: colors.ink },
    panelActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    toggleRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 9, backgroundColor: colors.canvas },
    toggleText: { flex: 1, gap: 3 },
    toggleLabel: { fontFamily: fonts.bold },
    thumbnail: {
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: colors.line,
        borderRadius: radius.sm,
        backgroundColor: colors.canvas,
    },
    thumbnailInitial: { fontFamily: fonts.bold, fontSize: 18 },
    status: {
        alignSelf: 'flex-start',
        paddingVertical: 6,
        paddingHorizontal: 9,
        borderRadius: 999,
        overflow: 'hidden',
        fontFamily: fonts.extrabold,
        fontSize: 11,
        lineHeight: 12,
        textTransform: 'uppercase',
    },
    statusPublic: { backgroundColor: colors.successSoft, color: colors.success },
    statusPrivate: { backgroundColor: colors.canvas, color: colors.muted },
});

export const manageStyles = StyleSheet.create({
    page: { gap: 16, padding: 16, paddingBottom: 48 },
    screen: { flex: 1, backgroundColor: colors.canvas },
    small: { fontSize: fontSize.xs },
});

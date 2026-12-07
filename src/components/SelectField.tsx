import { type ReactNode, useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CheckIcon, ChevronDownIcon, XMarkIcon } from 'react-native-heroicons/outline';

import { AppText } from '@/components/AppText';
import { useI18n } from '@/i18n/I18nProvider';
import { colors, fonts, fontSize, minTouchTarget } from '@/theme/tokens';
import type { Option } from '@/utils/filterOptions';

type Props = {
    label: string;
    value: string;
    options: Option[];
    onChange: (value: string) => void;
    testID?: string;
    /** "pill": the leaderboard's rounded select (.leaderboard-select), label read by screen readers only. */
    variant?: 'field' | 'pill';
    /** A leading icon inside the control (pill only), e.g. the calendar of the period select. */
    icon?: ReactNode;
    /** Hide the visible label (when a section title already names the field); screen readers still read it. */
    hideLabel?: boolean;
};

// The web's <select> in a deck filter bar (dashboard.css .deck-filter-select). On a phone it opens a
// sheet listing the options; the chosen one is tinted and checked (never marked with a side bar).
export function SelectField({ label, value, options, onChange, testID, variant = 'field', icon, hideLabel = false }: Props) {
    const pill = variant === 'pill';
    const { t } = useI18n();
    const [open, setOpen] = useState(false);
    const selected = options.find((option) => option.value === value) ?? options[0];

    return (
        <View style={[styles.field, pill && styles.pillField]}>
            {pill || hideLabel ? null : (
                <AppText variant="label" style={styles.label}>
                    {label}
                </AppText>
            )}
            <Pressable
                style={[styles.control, pill && styles.pill]}
                accessibilityRole="button"
                accessibilityLabel={`${label}: ${selected?.label ?? ''}`}
                onPress={() => setOpen(true)}
                testID={testID}>
                {pill ? icon : null}
                <AppText style={[styles.value, pill && styles.pillValue]} numberOfLines={1}>
                    {selected?.flag ? `${selected.flag} ` : ''}
                    {selected?.selectedLabel ?? selected?.label}
                </AppText>
                <ChevronDownIcon color={pill ? colors.muted : colors.ink} size={pill ? 14 : 16} />
            </Pressable>

            <Modal visible={open} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setOpen(false)}>
                <SafeAreaView style={styles.sheet} edges={['top', 'bottom']}>
                    <View style={styles.sheetHeader}>
                        <AppText variant="heading">{label}</AppText>
                        <Pressable
                            style={styles.close}
                            accessibilityRole="button"
                            accessibilityLabel={t('close')}
                            onPress={() => setOpen(false)}>
                            <XMarkIcon color={colors.ink} size={24} />
                        </Pressable>
                    </View>
                    <FlatList
                        data={options}
                        keyExtractor={(option) => option.value || '__all'}
                        renderItem={({ item }) => {
                            const isSelected = item.value === value;
                            return (
                                <Pressable
                                    style={({ pressed }) => [
                                        styles.option,
                                        isSelected && styles.optionSelected,
                                        pressed && styles.optionPressed,
                                    ]}
                                    accessibilityRole="radio"
                                    accessibilityState={{ selected: isSelected }}
                                    onPress={() => {
                                        setOpen(false);
                                        if (!isSelected) onChange(item.value);
                                    }}
                                    testID={testID ? `${testID}-option-${item.value || 'all'}` : undefined}>
                                    <AppText style={[styles.optionText, isSelected && styles.optionTextSelected]}>
                                        {item.flag ? `${item.flag} ` : ''}
                                        {item.label}
                                    </AppText>
                                    {isSelected ? <CheckIcon color={colors.primaryDark} size={20} /> : null}
                                </Pressable>
                            );
                        }}
                    />
                </SafeAreaView>
            </Modal>
        </View>
    );
}

const styles = StyleSheet.create({
    field: { gap: 6 },
    label: { fontSize: 14 },
    control: {
        minHeight: minTouchTarget,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        paddingVertical: 10,
        paddingHorizontal: 14,
        borderWidth: 1,
        borderColor: colors.controlBorder,
        borderRadius: 9,
        backgroundColor: colors.surface,
    },
    value: { flex: 1 },
    pillField: { flexGrow: 1, flexBasis: 140 },
    // .leaderboard-select select: 48 px, line border, pill radius, bold small text.
    pill: { minHeight: 48, paddingHorizontal: 16, borderColor: colors.line, borderRadius: 999 },
    pillValue: { fontFamily: fonts.semibold, fontSize: fontSize.sm },
    sheet: { flex: 1, backgroundColor: colors.surface },
    sheetHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingLeft: 20,
        paddingRight: 8,
        paddingVertical: 8,
        borderBottomWidth: 1,
        borderBottomColor: colors.line,
    },
    close: { width: minTouchTarget, height: minTouchTarget, alignItems: 'center', justifyContent: 'center' },
    option: {
        minHeight: minTouchTarget + 8,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingHorizontal: 20,
        paddingVertical: 12,
    },
    optionSelected: { backgroundColor: colors.primarySoft },
    optionPressed: { backgroundColor: colors.canvas },
    optionText: { flex: 1 },
    optionTextSelected: { fontFamily: fonts.semibold, color: colors.primaryDark },
});

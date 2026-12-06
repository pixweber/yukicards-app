import type { ComponentType, ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { ChevronRightIcon } from 'react-native-heroicons/outline';

import { AppText } from '@/components/AppText';
import { colors, fonts, minTouchTarget } from '@/theme/tokens';

type Props = {
    label: string;
    icon?: ComponentType<{ color?: string; size?: number }>;
    onPress: () => void;
    tone?: 'default' | 'danger';
    /** Shown at the end instead of the chevron (e.g. a check mark for the selected language). */
    trailing?: ReactNode;
    selected?: boolean;
    testID?: string;
};

/** One tappable line in a settings list. Selection is shown with a background tint and an icon, never a side bar. */
export function SettingsRow({ label, icon: Icon, onPress, tone = 'default', trailing, selected, testID }: Props) {
    const color = tone === 'danger' ? colors.danger : colors.ink;
    return (
        <Pressable
            onPress={onPress}
            accessibilityRole="button"
            accessibilityState={selected === undefined ? undefined : { selected }}
            testID={testID}
            style={({ pressed }) => [styles.row, selected && styles.selected, pressed && styles.pressed]}>
            {Icon ? <Icon color={tone === 'danger' ? colors.danger : colors.muted} size={22} /> : null}
            <AppText style={[styles.label, { color }, selected && styles.labelSelected]}>{label}</AppText>
            <View style={styles.trailing}>{trailing ?? <ChevronRightIcon color={colors.disabled} size={18} />}</View>
        </Pressable>
    );
}

const styles = StyleSheet.create({
    row: { minHeight: minTouchTarget + 8, flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16, paddingVertical: 12 },
    selected: { backgroundColor: colors.primarySoft },
    pressed: { backgroundColor: colors.canvas },
    label: { flex: 1, fontFamily: fonts.semibold },
    labelSelected: { color: colors.primaryDark },
    trailing: { minWidth: 18, alignItems: 'flex-end' },
});

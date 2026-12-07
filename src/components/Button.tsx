import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, type PressableProps, StyleSheet, Text, View } from 'react-native';

import { colors, fonts, maxFontScale, minTouchTarget, primaryGlow, radius } from '@/theme/tokens';

// Mirrors ../yuki-cards/assets/styles/components/buttons.css. The web's hover lift becomes a press state.
type Props = Omit<PressableProps, 'children'> & {
    title: string;
    variant?: 'primary' | 'ghost' | 'danger';
    /** compact: 36 pt tall with a 14 px label (dense rows); hitSlop keeps the 44 pt touch target. */
    size?: 'default' | 'small' | 'large' | 'compact';
    icon?: ReactNode;
    loading?: boolean;
    fullWidth?: boolean;
};

export function Button({ title, variant = 'primary', size = 'default', icon, loading, fullWidth, disabled, style, ...props }: Props) {
    const isDisabled = disabled || loading;
    return (
        <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: !!isDisabled, busy: !!loading }}
            disabled={isDisabled}
            hitSlop={size === 'compact' ? compactHitSlop : undefined}
            style={(state) => [
                styles.base,
                styles[size],
                styles[variant],
                variant === 'primary' && state.pressed && styles.primaryPressed,
                variant === 'ghost' && state.pressed && styles.ghostPressed,
                variant === 'danger' && state.pressed && styles.dangerPressed,
                state.pressed && styles.pressed,
                fullWidth && styles.fullWidth,
                isDisabled && styles.disabled,
                typeof style === 'function' ? style(state) : style,
            ]}
            {...props}>
            {loading ? <ActivityIndicator color={variant === 'ghost' ? colors.ink : colors.surface} /> : icon ? <View>{icon}</View> : null}
            <Text
                maxFontSizeMultiplier={maxFontScale}
                numberOfLines={size === 'compact' ? 1 : undefined}
                style={[
                    styles.label,
                    size === 'small' && styles.labelSmall,
                    size === 'compact' && styles.labelCompact,
                    { color: variant === 'ghost' ? colors.ink : colors.surface },
                ]}>
                {title}
            </Text>
        </Pressable>
    );
}

const compactHeight = 36;
const compactHitSlop = { top: (minTouchTarget - compactHeight) / 2, bottom: (minTouchTarget - compactHeight) / 2 };

const styles = StyleSheet.create({
    base: {
        minHeight: minTouchTarget,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 12,
        paddingVertical: 11,
        paddingHorizontal: 22,
        borderWidth: 1,
        borderColor: 'transparent',
        borderRadius: radius.md,
    },
    default: {},
    small: { paddingVertical: 8, paddingHorizontal: 16, borderRadius: radius.sm },
    large: { paddingVertical: 14, paddingHorizontal: 25 },
    compact: { minHeight: compactHeight, gap: 6, paddingVertical: 6, paddingHorizontal: 12, borderRadius: radius.sm },
    primary: { backgroundColor: colors.primary, ...primaryGlow },
    primaryPressed: { backgroundColor: colors.primaryDark },
    ghost: { backgroundColor: 'transparent', borderColor: colors.controlBorder },
    ghostPressed: { backgroundColor: colors.primarySoft },
    // admin.css .button-danger: danger fill, darker when pressed.
    danger: { backgroundColor: colors.danger, borderColor: colors.danger },
    dangerPressed: { backgroundColor: colors.dangerDark, borderColor: colors.dangerDark },
    pressed: { transform: [{ scale: 0.98 }] },
    fullWidth: { alignSelf: 'stretch' },
    disabled: { opacity: 0.45 },
    label: { fontFamily: fonts.semibold, fontSize: 15 },
    labelSmall: { fontSize: 15 },
    labelCompact: { flexShrink: 1, fontSize: 14, lineHeight: 18 },
});

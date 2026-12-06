import { type ComponentType, forwardRef, useState } from 'react';
import { Pressable, StyleSheet, TextInput, type TextInputInstance, type TextInputProps, View } from 'react-native';
import { EyeIcon, EyeSlashIcon } from 'react-native-heroicons/outline';

import { AppText } from '@/components/AppText';
import { useI18n } from '@/i18n/I18nProvider';
import { colors, fonts, minTouchTarget } from '@/theme/tokens';

type IconProps = { color?: string; size?: number };

// forms.css input + landing.css .auth-input: control-border, radius 9, a leading icon that turns
// primary on focus, a primary border plus a soft ring when focused, and an optional show/hide toggle.
type Props = TextInputProps & {
    label: string;
    icon?: ComponentType<IconProps>;
    /** Masks the value and adds the show/hide password button. */
    password?: boolean;
};

export const TextField = forwardRef<TextInputInstance, Props>(function TextField(
    { label, icon: Icon, password, style, onFocus, onBlur, ...props },
    ref,
) {
    const { t } = useI18n();
    const [focused, setFocused] = useState(false);
    const [visible, setVisible] = useState(false);

    return (
        <View style={styles.field}>
            <AppText variant="label" style={styles.label} nativeID={`${label}-label`}>
                {label}
            </AppText>
            <View style={[styles.control, focused && styles.controlFocused]}>
                {Icon ? (
                    <View style={styles.icon} pointerEvents="none">
                        <Icon color={focused ? colors.primary : colors.muted} size={18} />
                    </View>
                ) : null}
                <TextInput
                    ref={ref}
                    accessibilityLabel={label}
                    placeholderTextColor={colors.muted}
                    secureTextEntry={password && !visible}
                    autoCapitalize={password ? 'none' : props.autoCapitalize}
                    autoCorrect={password ? false : props.autoCorrect}
                    style={[styles.input, Icon && styles.inputWithIcon, password && styles.inputWithToggle, style]}
                    onFocus={(event) => {
                        setFocused(true);
                        onFocus?.(event);
                    }}
                    onBlur={(event) => {
                        setFocused(false);
                        onBlur?.(event);
                    }}
                    {...props}
                />
                {password ? (
                    <Pressable
                        style={styles.toggle}
                        accessibilityRole="button"
                        accessibilityLabel={t(visible ? 'hidePassword' : 'showPassword')}
                        hitSlop={4}
                        onPress={() => setVisible((value) => !value)}>
                        {visible ? <EyeSlashIcon color={colors.muted} size={20} /> : <EyeIcon color={colors.muted} size={20} />}
                    </Pressable>
                ) : null}
            </View>
        </View>
    );
});

const styles = StyleSheet.create({
    field: { gap: 7 },
    label: { fontSize: 15 },
    control: {
        minHeight: 48,
        justifyContent: 'center',
        borderWidth: 1,
        borderColor: colors.controlBorder,
        borderRadius: 9,
        backgroundColor: colors.surface,
    },
    // box-shadow: 0 0 0 3px primary at 12% → a primary border with a soft outline.
    controlFocused: { borderColor: colors.primary, outlineColor: 'rgba(0, 113, 235, 0.12)', outlineWidth: 3, outlineStyle: 'solid' },
    icon: { position: 'absolute', left: 13, zIndex: 1 },
    input: { minHeight: 46, paddingVertical: 12, paddingHorizontal: 13, fontFamily: fonts.regular, fontSize: 16, color: colors.ink },
    inputWithIcon: { paddingLeft: 40 },
    inputWithToggle: { paddingRight: 48 },
    toggle: {
        position: 'absolute',
        right: 0,
        width: minTouchTarget,
        height: minTouchTarget,
        alignItems: 'center',
        justifyContent: 'center',
    },
});

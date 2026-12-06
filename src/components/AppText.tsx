import { StyleSheet, Text, type TextProps } from 'react-native';

import { colors, fonts, fontSize } from '@/theme/tokens';

// React Native text does not inherit a font family, so every string goes through this component.
const variants = StyleSheet.create({
    body: { fontFamily: fonts.regular, fontSize: fontSize.body, lineHeight: 23, color: colors.ink },
    muted: { fontFamily: fonts.regular, fontSize: fontSize.body, lineHeight: 23, color: colors.muted },
    small: { fontFamily: fonts.regular, fontSize: fontSize.xs, lineHeight: 19, color: colors.muted },
    // .eyebrow on the web: small, letter-spaced, uppercase, primary.
    eyebrow: {
        fontFamily: fonts.extrabold,
        fontSize: fontSize.xs,
        letterSpacing: 1.4,
        textTransform: 'uppercase',
        color: colors.primaryDark,
    },
    title: { fontFamily: fonts.bold, fontSize: 30, lineHeight: 36, letterSpacing: -0.6, color: colors.ink },
    // The italic, primary-coloured second line of the web's display headlines ("every word.").
    titleAccent: { fontFamily: fonts.italic, fontSize: 30, lineHeight: 36, letterSpacing: -0.6, color: colors.primaryDark },
    heading: { fontFamily: fonts.bold, fontSize: 21, lineHeight: 27, color: colors.ink },
    label: { fontFamily: fonts.bold, fontSize: fontSize.sm, color: colors.ink },
});

export type AppTextVariant = keyof typeof variants;

export function AppText({ variant = 'body', style, ...props }: TextProps & { variant?: AppTextVariant }) {
    return <Text {...props} style={[variants[variant], style]} />;
}

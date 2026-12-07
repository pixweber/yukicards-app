import { StyleSheet, Text, type TextProps } from 'react-native';

import { colors, fonts, fontSize, maxFontScale } from '@/theme/tokens';

// React Native text does not inherit a font family, so every string goes through this component.
const variants = StyleSheet.create({
    body: { fontFamily: fonts.paragraph, fontSize: fontSize.body, lineHeight: 22, color: colors.ink },
    muted: { fontFamily: fonts.paragraph, fontSize: fontSize.body, lineHeight: 22, color: colors.muted },
    small: { fontFamily: fonts.regular, fontSize: fontSize.xs, lineHeight: 17, color: colors.muted },
    // .eyebrow on the web: small, letter-spaced, uppercase, primary.
    eyebrow: {
        fontFamily: fonts.extrabold,
        fontSize: fontSize.xs,
        letterSpacing: 1.4,
        textTransform: 'uppercase',
        color: colors.primaryDark,
    },
    title: { fontFamily: fonts.heading, fontSize: 24, lineHeight: 29, letterSpacing: -0.6, color: colors.ink },
    // The italic, primary-coloured second line of the web's display headlines ("every word.").
    titleAccent: { fontFamily: fonts.italic, fontSize: 24, lineHeight: 29, letterSpacing: -0.6, color: colors.primaryDark },
    heading: { fontFamily: fonts.heading, fontSize: 18, lineHeight: 23, color: colors.ink },
    label: { fontFamily: fonts.semibold, fontSize: fontSize.sm, color: colors.ink },
});

export type AppTextVariant = keyof typeof variants;

export function AppText({ variant = 'body', style, ...props }: TextProps & { variant?: AppTextVariant }) {
    return <Text maxFontSizeMultiplier={maxFontScale} {...props} style={[variants[variant], style]} />;
}

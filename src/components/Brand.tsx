import { StyleSheet, Text, View } from 'react-native';

import { colors, fonts, maxFontScale } from '@/theme/tokens';

// AppBrand.vue + components/brand.css: a tilted blue "Y" tile (one sharp corner) followed by the name.
export function Brand() {
    return (
        <View style={styles.brand} accessible accessibilityRole="header" accessibilityLabel="Yuki Cards">
            <View style={styles.mark}>
                <Text maxFontSizeMultiplier={maxFontScale} style={styles.markLetter}>
                    Y
                </Text>
            </View>
            <Text maxFontSizeMultiplier={maxFontScale} style={styles.name}>
                Yuki Cards
            </Text>
        </View>
    );
}

const styles = StyleSheet.create({
    brand: { flexDirection: 'row', alignItems: 'center', gap: 11 },
    mark: {
        width: 34,
        height: 34,
        alignItems: 'center',
        justifyContent: 'center',
        borderTopLeftRadius: 10,
        borderTopRightRadius: 10,
        borderBottomRightRadius: 10,
        borderBottomLeftRadius: 3,
        backgroundColor: colors.primary,
        transform: [{ rotate: '-3deg' }],
    },
    markLetter: { color: colors.surface, fontFamily: fonts.extraboldItalic, fontSize: 17 },
    name: { color: colors.ink, fontFamily: fonts.extrabold, fontSize: 17, letterSpacing: -0.5 },
});

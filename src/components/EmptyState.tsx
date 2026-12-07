import { StyleSheet, Text, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { colors, fonts, maxFontScale } from '@/theme/tokens';

// feedback.css .empty-state: dashed card, a blue "Y" tile, a title and a muted lead.
export function EmptyState({ title, lead }: { title: string; lead: string }) {
    return (
        <View style={styles.box} testID="empty-state">
            <View style={styles.mark}>
                <Text maxFontSizeMultiplier={maxFontScale} style={styles.markText}>
                    Y
                </Text>
            </View>
            <AppText variant="heading" style={styles.center}>
                {title}
            </AppText>
            <AppText variant="muted" style={styles.center}>
                {lead}
            </AppText>
        </View>
    );
}

const styles = StyleSheet.create({
    box: {
        alignItems: 'center',
        gap: 10,
        paddingVertical: 40,
        paddingHorizontal: 24,
        borderWidth: 1,
        borderStyle: 'dashed',
        borderColor: colors.line,
        borderRadius: 16,
        backgroundColor: colors.surface,
    },
    mark: {
        width: 50,
        height: 50,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 10,
        borderRadius: 15,
        backgroundColor: colors.primary,
    },
    markText: { fontFamily: fonts.bold, fontSize: 18, color: colors.surface },
    center: { textAlign: 'center' },
});

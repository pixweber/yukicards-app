import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { colors, radius } from '@/theme/tokens';

// feedback.css .form-alert.error / .success: a full tinted box with a matching border.
export function FormAlert({ tone, message }: { tone: 'error' | 'success'; message: string }) {
    const palette = tone === 'error' ? errorStyles : successStyles;
    return (
        <View style={[styles.box, palette.box]} accessibilityRole={tone === 'error' ? 'alert' : 'text'} accessibilityLiveRegion="polite">
            <AppText style={palette.text}>{message}</AppText>
        </View>
    );
}

const styles = StyleSheet.create({ box: { paddingVertical: 11, paddingHorizontal: 13, borderWidth: 1, borderRadius: radius.sm } });
const errorStyles = StyleSheet.create({
    box: { borderColor: colors.dangerLine, backgroundColor: colors.dangerSoft },
    text: { color: colors.danger },
});
const successStyles = StyleSheet.create({
    box: { borderColor: colors.successLine, backgroundColor: colors.successSoft },
    text: { color: colors.success },
});

import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ChevronRightIcon } from 'react-native-heroicons/outline';

import { AppText } from '@/components/AppText';
import { colors, fonts, maxFontScale } from '@/theme/tokens';

type Props = { title: string; action?: string; onAction?: () => void; actionTestID?: string };

/** A Home section title with an optional "See all" link on the right. */
export function SectionHeader({ title, action, onAction, actionTestID }: Props) {
    return (
        <View style={styles.row}>
            <AppText variant="heading" accessibilityRole="header" style={styles.title}>
                {title}
            </AppText>
            {action && onAction ? (
                <Pressable onPress={onAction} hitSlop={actionHitSlop} style={styles.action} accessibilityRole="link" testID={actionTestID}>
                    <Text maxFontSizeMultiplier={maxFontScale} style={styles.actionText}>
                        {action}
                    </Text>
                    <ChevronRightIcon color={colors.primaryDark} size={16} />
                </Pressable>
            ) : null}
        </View>
    );
}

// The link is only as tall as its text, so the section sits close to its carousel; hitSlop keeps the 44 pt target.
const actionHitSlop = { top: 12, bottom: 12, left: 8, right: 8 };

const styles = StyleSheet.create({
    row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingHorizontal: 20 },
    title: { flexShrink: 1 },
    action: { flexDirection: 'row', alignItems: 'center', gap: 2 },
    actionText: { fontFamily: fonts.semibold, fontSize: 15, color: colors.primaryDark },
});

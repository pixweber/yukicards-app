import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ChevronRightIcon } from 'react-native-heroicons/outline';

import { AppText } from '@/components/AppText';
import { colors, fonts } from '@/theme/tokens';

type Props = { title: string; action?: string; onAction?: () => void; actionTestID?: string };

/** A Home section title with an optional "See all" link on the right. */
export function SectionHeader({ title, action, onAction, actionTestID }: Props) {
    return (
        <View style={styles.row}>
            <AppText variant="heading" accessibilityRole="header" style={styles.title}>
                {title}
            </AppText>
            {action && onAction ? (
                <Pressable onPress={onAction} hitSlop={8} style={styles.action} accessibilityRole="link" testID={actionTestID}>
                    <Text style={styles.actionText}>{action}</Text>
                    <ChevronRightIcon color={colors.primaryDark} size={16} />
                </Pressable>
            ) : null}
        </View>
    );
}

const styles = StyleSheet.create({
    row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingHorizontal: 20 },
    title: { flexShrink: 1 },
    action: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 2 },
    actionText: { fontFamily: fonts.semibold, fontSize: 16, color: colors.primaryDark },
});

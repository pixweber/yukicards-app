import { Pressable, StyleSheet, View } from 'react-native';
import { CheckCircleIcon, ExclamationCircleIcon, XMarkIcon } from 'react-native-heroicons/outline';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { useI18n } from '@/i18n/I18nProvider';
import { colors, fonts, fontSize, minTouchTarget } from '@/theme/tokens';

import { dismissToast, useToasts } from './toast';

// ToastHost.vue at phone width (toast.css @max-width 640px): full-width toasts above the bottom edge.
export function ToastHost() {
    const toasts = useToasts();
    const insets = useSafeAreaInsets();
    const { t } = useI18n();
    if (!toasts.length) return null;
    return (
        <View pointerEvents="box-none" style={[styles.host, { bottom: insets.bottom + 64 }]} accessibilityLiveRegion="polite">
            {toasts.map((item) => {
                const error = item.tone === 'error';
                const Icon = error ? ExclamationCircleIcon : CheckCircleIcon;
                return (
                    <View key={item.id} style={[styles.toast, error && styles.toastError]} testID="toast" accessibilityRole="alert">
                        <Icon color={error ? colors.danger : colors.success} size={20} />
                        <AppText style={styles.message} testID="toast-message">
                            {item.message}
                        </AppText>
                        <Pressable
                            style={styles.close}
                            accessibilityRole="button"
                            accessibilityLabel={t('toastDismiss')}
                            hitSlop={10}
                            onPress={() => dismissToast(item.id)}>
                            <XMarkIcon color={colors.muted} size={16} />
                        </Pressable>
                    </View>
                );
            })}
        </View>
    );
}

const styles = StyleSheet.create({
    host: { position: 'absolute', left: 12, right: 12, gap: 8, zIndex: 60 },
    toast: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 10,
        paddingVertical: 11,
        paddingLeft: 13,
        paddingRight: 6,
        borderWidth: 1,
        borderColor: colors.successLine,
        borderRadius: 10,
        backgroundColor: colors.surface,
        shadowColor: colors.ink,
        shadowOpacity: 0.16,
        shadowRadius: 13,
        shadowOffset: { width: 0, height: 12 },
        elevation: 8,
    },
    toastError: { borderColor: colors.dangerLine },
    message: { flex: 1, paddingTop: 1, fontFamily: fonts.semibold, fontSize: fontSize.sm, lineHeight: 21 },
    close: { width: minTouchTarget / 2, height: minTouchTarget / 2, alignItems: 'center', justifyContent: 'center' },
});

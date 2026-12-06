import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { useI18n } from '@/i18n/I18nProvider';

/** Placeholder for tabs whose screens arrive in later milestones (AGENTS.md §8). */
export function ComingSoon({ titleKey }: { titleKey: string }) {
    const { t } = useI18n();
    return (
        <View style={styles.page}>
            <AppText variant="heading">{t(titleKey)}</AppText>
            <AppText variant="muted">{t('comingSoon')}</AppText>
        </View>
    );
}

const styles = StyleSheet.create({ page: { flex: 1, padding: 22, gap: 6 } });

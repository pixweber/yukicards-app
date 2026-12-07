import { useQuery } from '@tanstack/react-query';
import { StyleSheet, View } from 'react-native';
import { ChatBubbleLeftRightIcon } from 'react-native-heroicons/outline';

import { fetchCoverage } from '@/api/practice';
import { AppText } from '@/components/AppText';
import { useI18n } from '@/i18n/I18nProvider';
import { colors, fonts, radius } from '@/theme/tokens';

export const coverageQueryKey = ['coverage'] as const;

/** "4.2%" below 10% (a first word already counts), "37%" above. */
export function coveragePercent(value: number, locale: string): string {
    return new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: value > 0 && value < 0.1 ? 1 : 0 }).format(value);
}

// CoveragePanel.vue: how much of everyday speech in the target language the learner understands, from the
// cards they have mastered, weighted by how often natives say each word. Hidden without a frequency list.
export function CoveragePanel() {
    const { t, locale, languageName } = useI18n();
    const query = useQuery({ queryKey: coverageQueryKey, queryFn: fetchCoverage });
    const coverage = query.data;
    if (!coverage?.available) return null;

    const number = (value: number) => new Intl.NumberFormat(locale).format(value);
    const name = languageName(coverage.language);
    // French puts the language name mid-sentence, where it takes no capital.
    const language = locale === 'fr' ? name.toLocaleLowerCase('fr') : name;
    const title = t('coverageTitle', { language });
    const next = coverage.nextBand;

    return (
        <View style={styles.panel} testID="coverage-panel">
            <View style={styles.score}>
                <ChatBubbleLeftRightIcon color={colors.primary} size={26} />
                <View style={styles.heading}>
                    <AppText style={styles.title} accessibilityRole="header">
                        {title}
                    </AppText>
                    <AppText variant="small">{t('coverageLead')}</AppText>
                </View>
                <AppText style={styles.percent} testID="coverage-percent">
                    {coveragePercent(coverage.coverage, locale)}
                </AppText>
            </View>
            <View
                style={styles.meter}
                accessibilityRole="progressbar"
                accessibilityLabel={title}
                accessibilityValue={{ min: 0, max: 100, now: Math.round(coverage.coverage * 100) }}>
                <View style={[styles.meterFill, { width: `${coverage.coverage * 100}%` }]} />
            </View>
            <AppText variant="muted" testID="coverage-words">
                {coverage.knownWords
                    ? t('coverageWords', { known: number(coverage.knownWords), total: number(coverage.listedWords) })
                    : t('coverageEmpty')}
            </AppText>
            <View style={styles.bands}>
                {coverage.bands.map((band) => {
                    const isNext = next?.from === band.from;
                    return (
                        <View key={band.from} style={[styles.band, isNext && styles.bandNext]}>
                            <AppText variant="small" style={[styles.bandLabel, isNext && styles.bandLabelNext]}>
                                {t('coverageBand', { from: number(band.from), to: number(band.to) })}
                            </AppText>
                            <View style={styles.bandBar}>
                                <View style={[styles.bandFill, { width: `${band.total ? (band.known / band.total) * 100 : 0}%` }]} />
                            </View>
                            <AppText variant="small" style={styles.bandCount}>
                                {t('coverageBandCount', { known: number(band.known), total: number(band.total) })}
                            </AppText>
                        </View>
                    );
                })}
            </View>
            <AppText style={styles.next} testID="coverage-next">
                {next
                    ? t('coverageNext', { from: number(next.from), to: number(next.to), count: number(next.total - next.known) })
                    : t('coverageAllDone', { total: number(coverage.listedWords) })}
            </AppText>
            {coverage.credit ? <AppText variant="small">{t('coverageSource', { source: coverage.credit })}</AppText> : null}
        </View>
    );
}

const styles = StyleSheet.create({
    panel: { gap: 12, padding: 18, borderWidth: 1, borderColor: colors.line, borderRadius: radius.lg, backgroundColor: colors.surface },
    score: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
    heading: { flex: 1, gap: 2 },
    title: { fontFamily: fonts.heading, fontSize: 18, lineHeight: 23, color: colors.ink },
    percent: { fontFamily: fonts.bold, fontSize: 23, lineHeight: 28, color: colors.primary },
    meter: { height: 10, borderRadius: radius.pill, backgroundColor: colors.track, overflow: 'hidden' },
    meterFill: { height: '100%', borderRadius: radius.pill, backgroundColor: colors.primary },
    bands: { gap: 6 },
    // The next band to learn: a tinted row, not a side bar.
    band: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4, paddingHorizontal: 6, borderRadius: radius.sm },
    bandNext: { backgroundColor: colors.primarySoft },
    bandLabel: { width: 104 },
    bandLabelNext: { fontFamily: fonts.semibold, color: colors.primaryDark },
    bandBar: { flex: 1, height: 6, borderRadius: radius.pill, backgroundColor: colors.line, overflow: 'hidden' },
    bandFill: { height: '100%', backgroundColor: colors.successMid },
    bandCount: { minWidth: 64, textAlign: 'right' },
    next: { fontFamily: fonts.medium, color: colors.ink },
});

import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { AdjustmentsVerticalIcon } from 'react-native-heroicons/outline';

import { AppText } from '@/components/AppText';
import { SearchField } from '@/components/SearchField';
import { SelectField } from '@/components/SelectField';
import { useI18n } from '@/i18n/I18nProvider';
import { colors, fonts, minTouchTarget, radius } from '@/theme/tokens';
import type { Option } from '@/utils/filterOptions';

export type FilterField = { key: string; label: string; value: string; options: Option[]; defaultValue?: string; testID?: string };

type Props = {
    fields: FilterField[];
    onChange: (key: string, value: string) => void;
    search: string;
    onSearch: (query: string) => void;
};

// DeckFilterBar.vue on phones: the search box, then a toggle (with the number of active filters) that
// unfolds the selects. Used by the Decks tab and My decks, like the web dashboard and explore page.
export function DeckFilterBar({ fields, onChange, search, onSearch }: Props) {
    const { t } = useI18n();
    const [open, setOpen] = useState(false);
    const activeCount = fields.filter((field) => field.value !== (field.defaultValue ?? '')).length;
    const toggleLabel = `${t(open ? 'hideFilters' : 'showFilters')}${activeCount ? ` (${t('activeFiltersCount', { count: activeCount })})` : ''}`;

    return (
        <View style={styles.bar}>
            <View style={styles.searchRow}>
                <View style={styles.search}>
                    <SearchField value={search} onSubmit={onSearch} />
                </View>
                <Pressable
                    style={[styles.toggle, open && styles.toggleOpen]}
                    accessibilityRole="button"
                    accessibilityState={{ expanded: open }}
                    accessibilityLabel={toggleLabel}
                    onPress={() => setOpen((value) => !value)}
                    testID="deck-filters-toggle">
                    <AdjustmentsVerticalIcon color={open ? colors.primaryDark : colors.ink} size={22} />
                    {activeCount ? (
                        <View style={styles.count}>
                            <AppText style={styles.countText}>{activeCount}</AppText>
                        </View>
                    ) : null}
                </Pressable>
            </View>
            {open ? (
                <View style={styles.fields}>
                    {fields.map((field) => (
                        <SelectField
                            key={field.key}
                            label={field.label}
                            value={field.value}
                            options={field.options}
                            onChange={(value) => onChange(field.key, value)}
                            testID={field.testID}
                        />
                    ))}
                </View>
            ) : null}
        </View>
    );
}

const styles = StyleSheet.create({
    bar: { gap: 10 },
    searchRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    search: { flex: 1 },
    // .deck-filters-toggle: a square icon button next to the search box.
    toggle: {
        width: 46,
        height: 46,
        minWidth: minTouchTarget,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderColor: colors.controlBorder,
        borderRadius: 10,
        backgroundColor: colors.surface,
    },
    toggleOpen: { borderColor: colors.primaryDark, backgroundColor: colors.primarySoft },
    count: {
        position: 'absolute',
        top: -7,
        right: -7,
        minWidth: 20,
        height: 20,
        paddingHorizontal: 5,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 10,
        backgroundColor: colors.primary,
    },
    countText: { fontFamily: fonts.extrabold, fontSize: 12, lineHeight: 14, color: colors.surface },
    fields: { gap: 12, padding: 14, borderWidth: 1, borderColor: colors.line, borderRadius: radius.lg, backgroundColor: colors.surface },
});

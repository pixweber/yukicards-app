import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { MagnifyingGlassIcon, XMarkIcon } from 'react-native-heroicons/outline';

import { useI18n } from '@/i18n/I18nProvider';
import { colors, fonts, maxFontScale, minTouchTarget } from '@/theme/tokens';

// DeckSearchField.vue: the keyword applies on submit (the keyboard's search key), with a clear button.
export function SearchField({ value, onSubmit }: { value: string; onSubmit: (query: string) => void }) {
    const { t } = useI18n();
    const [text, setText] = useState(value);
    const [appliedValue, setAppliedValue] = useState(value);
    const [focused, setFocused] = useState(false);

    // When the applied keyword changes from outside, show it (React's "adjust state during render" pattern).
    if (value !== appliedValue) {
        setAppliedValue(value);
        setText(value);
    }

    return (
        <View style={[styles.field, focused && styles.focused]} accessibilityRole="search">
            <Pressable
                style={styles.iconButton}
                accessibilityRole="button"
                accessibilityLabel={t('searchDecks')}
                onPress={() => onSubmit(text.trim())}>
                <MagnifyingGlassIcon color={colors.muted} size={20} />
            </Pressable>
            <TextInput
                maxFontSizeMultiplier={maxFontScale}
                value={text}
                onChangeText={setText}
                onSubmitEditing={() => onSubmit(text.trim())}
                onFocus={() => setFocused(true)}
                onBlur={() => setFocused(false)}
                placeholder={t('searchPlaceholder')}
                placeholderTextColor={colors.muted}
                accessibilityLabel={t('search')}
                returnKeyType="search"
                maxLength={100}
                autoCorrect={false}
                style={styles.input}
                testID="deck-search"
            />
            {text ? (
                <Pressable
                    style={styles.iconButton}
                    accessibilityRole="button"
                    accessibilityLabel={t('clearSearch')}
                    onPress={() => {
                        setText('');
                        onSubmit('');
                    }}
                    testID="deck-search-clear">
                    <XMarkIcon color={colors.muted} size={20} />
                </Pressable>
            ) : null}
        </View>
    );
}

const styles = StyleSheet.create({
    // header-tools.css .deck-search-field input: 46px, control-border, radius 10; primary-dark when focused.
    field: {
        minHeight: 46,
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: colors.controlBorder,
        borderRadius: 10,
        backgroundColor: colors.surface,
    },
    focused: { borderColor: colors.primaryDark, outlineColor: 'rgba(0, 113, 235, 0.25)', outlineWidth: 2, outlineStyle: 'solid' },
    iconButton: { width: minTouchTarget, height: minTouchTarget, alignItems: 'center', justifyContent: 'center' },
    input: { flex: 1, minHeight: 44, paddingVertical: 10, fontFamily: fonts.regular, fontSize: 15, color: colors.ink },
});

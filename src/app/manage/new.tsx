import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { ArrowRightIcon } from 'react-native-heroicons/outline';

import { errorMessage } from '@/api/errors';
import { createDeck } from '@/api/manage';
import { fetchCategories } from '@/api/public';
import { AppText } from '@/components/AppText';
import { FormAlert } from '@/components/FormAlert';
import { blankDeck, DeckSettingsForm } from '@/features/manage/DeckSettingsForm';
import { postFlash } from '@/features/manage/flash';
import { ManageIntro } from '@/features/manage/ManageParts';
import { invalidateDecks } from '@/features/manage/queries';
import { useI18n } from '@/i18n/I18nProvider';
import { colors } from '@/theme/tokens';

// DeckEditor.vue for a new deck: the settings only; once created, the deck opens on its flashcards.
export default function NewDeckScreen() {
    const { t } = useI18n();
    const queryClient = useQueryClient();
    const [form, setForm] = useState(blankDeck);
    const categories = useQuery({ queryKey: ['categories'], queryFn: fetchCategories });
    const creation = useMutation({
        mutationFn: createDeck,
        onSuccess: (deck) => {
            invalidateDecks(queryClient);
            postFlash({ target: deck.id, tone: 'success', key: 'deckCreated' }, t);
            router.replace({ pathname: '/manage/[id]', params: { id: String(deck.id), tab: 'flashcards' } });
        },
    });

    return (
        <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
            <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
                <ManageIntro eyebrow={t('deckBuilder')} title={t('createNewDeck')} lead={t('deckBuilderLead')} />
                {creation.isError ? <FormAlert tone="error" message={errorMessage(t, creation.error)} /> : null}
                <DeckSettingsForm
                    form={form}
                    onChange={setForm}
                    deck={null}
                    categories={categories.data ?? []}
                    busy={creation.isPending}
                    onSave={() => creation.mutate(form)}
                />
                <View style={styles.hint}>
                    <ArrowRightIcon color={colors.primary} size={20} />
                    <AppText variant="muted" style={styles.hintText}>
                        {t('flashcardEditorHint')}
                    </AppText>
                </View>
            </ScrollView>
        </KeyboardAvoidingView>
    );
}

const styles = StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.canvas },
    page: { gap: 16, padding: 16, paddingBottom: 48 },
    // .admin-next-hint
    hint: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 4 },
    hintText: { flex: 1 },
});

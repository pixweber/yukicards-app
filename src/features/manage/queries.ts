import type { QueryClient } from '@tanstack/react-query';
import { Alert } from 'react-native';

/** Every list or screen that shows decks changes when the owner edits one (cards, covers, visibility). */
export function invalidateDecks(queryClient: QueryClient, deckId?: number): void {
    void queryClient.invalidateQueries({ queryKey: ['manageDecks'] });
    if (deckId !== undefined) void queryClient.invalidateQueries({ queryKey: ['manageDeck', deckId] });
    void queryClient.invalidateQueries({ queryKey: ['myDecks'] });
    void queryClient.invalidateQueries({ queryKey: ['myDeck'] });
    void queryClient.invalidateQueries({ queryKey: ['publicDecks'] });
    void queryClient.invalidateQueries({ queryKey: ['practiceDeck'] });
    void queryClient.invalidateQueries({ queryKey: ['categories'] });
}

/** The web's confirm() before a delete, as a native dialog with a destructive button. */
export function confirmDelete({
    message,
    confirm,
    cancel,
    onConfirm,
}: {
    message: string;
    confirm: string;
    cancel: string;
    onConfirm: () => void;
}) {
    Alert.alert(message, undefined, [
        { text: cancel, style: 'cancel' },
        { text: confirm, style: 'destructive', onPress: onConfirm },
    ]);
}

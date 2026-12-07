import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import * as DocumentPicker from 'expo-document-picker';
import { router } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { Alert } from 'react-native';

import DeckEditorScreen from '@/app/manage/[id]';
import ManageDecksScreen from '@/app/manage/index';
import NewDeckScreen from '@/app/manage/new';
import type { DeckSummary, ManagedDeck } from '@/api/types';
import { signIn, signOut } from '@/auth/session';
import { clearFlash } from '@/features/manage/flash';
import { translate } from '@/i18n/translate';
import { deckFixture } from '@/testing/fixtures';
import { multipartParts } from '@/testing/multipart';
import { jsonResponse, renderWithProviders, tokenResponse } from '@/testing/renderWithProviders';

jest.mock('expo-router', () => {
    const { View } = jest.requireActual('react-native');
    return {
        router: { push: jest.fn(), replace: jest.fn(), back: jest.fn(), canGoBack: jest.fn(() => true), navigate: jest.fn() },
        useCanGoBack: jest.fn(() => true),
        useLocalSearchParams: jest.fn(() => ({ id: '9' })),
        Stack: { Screen: () => <View /> },
    };
});

const { useLocalSearchParams } = jest.requireMock('expo-router');
const t = (key: string, params?: Record<string, string | number>) => translate('en', key, params);

const managedDeck = (overrides: Partial<ManagedDeck> = {}): ManagedDeck => ({
    id: 9,
    title: 'Les fruits',
    description: 'Fruits du marché',
    sourceLanguage: 'en-US',
    targetLanguage: 'fr-FR',
    category: 'food',
    isPublic: true,
    imageOnlyPractice: false,
    coverUrl: null,
    isOwner: true,
    ownerName: 'Hana Learner',
    cardCount: 2,
    updatedAt: '2026-11-30T10:00:00+01:00',
    cards: [
        {
            id: 31,
            prompt: 'apple',
            imageUrl: '/api/practice/cards/31/image?v=abc',
            answer: 'pomme',
            acceptedAnswers: ['une pomme'],
            spokenAcceptedAnswers: [],
            position: 0,
        },
        { id: 32, prompt: 'pear', imageUrl: null, answer: 'poire', acceptedAnswers: [], spokenAcceptedAnswers: ['poires'], position: 1 },
    ],
    ...overrides,
});

const categories = [{ value: 'food', names: { en: 'Food', fr: 'Cuisine' }, imageUrl: null, publicDeckCount: 1 }];

let fetchMock: jest.Mock;
let routes: Record<string, (init: RequestInit) => Response>;
/** The request sent to exactly `path` (query ignored) with `method`. */
const call = (method: string, path: string) =>
    fetchMock.mock.calls.find(
        ([url, init]) =>
            String(url)
                .replace(/^https?:\/\/[^/]+/, '')
                .split('?')[0] === path && (init?.method ?? 'GET') === method,
    );

beforeEach(async () => {
    routes = {};
    fetchMock = jest.fn(async (url: string, init: RequestInit = {}) => {
        const path = String(url).replace(/^https?:\/\/[^/]+/, '');
        const method = init.method ?? 'GET';
        if (path.startsWith('/api/mobile/')) return jsonResponse(200, tokenResponse());
        if (path.startsWith('/api/categories')) return jsonResponse(200, { categories });
        const handler = routes[`${method} ${path}`];
        return handler ? handler(init) : jsonResponse(404, { error: 'notFound' });
    });
    globalThis.fetch = fetchMock;
    jest.clearAllMocks();
    clearFlash();
    useLocalSearchParams.mockReturnValue({ id: '9' });
    await signOut();
    await signIn('learner@example.test', 'secret-password');
});

/** A backoffice notice shows inline and as a toast (DeckEditor.vue run()). */
async function expectNotice(text: string) {
    await waitFor(() => expect(screen.getAllByTestId('toast-message').some((toast) => toast.props.children === text)).toBe(true));
}

/** Confirms the next native confirmation dialog with its destructive button. */
function confirmNextAlert() {
    jest.spyOn(Alert, 'alert').mockImplementationOnce((_title, _message, buttons) => {
        buttons?.find((button) => button.style === 'destructive')?.onPress?.();
    });
}

describe('Manage: the learner’s decks', () => {
    beforeEach(() => {
        const decks: DeckSummary[] = [
            deckFixture({
                id: 9,
                title: 'Les fruits',
                isOwner: true,
                isPublic: true,
                category: 'food',
                cardCount: 2,
                practitionerCount: 3,
            }),
            deckFixture({ id: 10, title: 'Someone else’s deck', isOwner: false }),
            deckFixture({ id: 11, title: 'Brouillon', isOwner: true, isPublic: false, category: null, cardCount: 0 }),
        ];
        routes['GET /api/decks'] = () => jsonResponse(200, { decks });
    });

    it('lists only the learner’s own decks, with visibility, category and counts', async () => {
        await renderWithProviders(<ManageDecksScreen />);

        const row = await screen.findByTestId('manage-deck-9');
        expect(within(row).getByText('Les fruits')).toBeTruthy();
        expect(within(row).getByText(t('visibilityPublic'))).toBeTruthy();
        expect(within(row).getByText('Food')).toBeTruthy();
        expect(within(row).getByText(t('practitionerCount', { count: 3 }))).toBeTruthy();
        expect(within(screen.getByTestId('manage-deck-11')).getByText(t('visibilityPrivate'))).toBeTruthy();
        expect(screen.queryByText('Someone else’s deck')).toBeNull();
        expect(screen.getByText(t('categoryDeckCount', { count: 2 }))).toBeTruthy();

        // Both the row and its pencil icon open the editor.
        const [rowLink, editIcon] = within(row).getAllByLabelText(t('editDeckLabel', { title: 'Les fruits' }));
        await fireEvent.press(rowLink);
        expect(router.push).toHaveBeenCalledWith({ pathname: '/manage/[id]', params: { id: '9' } });
        await fireEvent.press(editIcon);
        expect(router.push).toHaveBeenCalledWith({ pathname: '/manage/[id]', params: { id: '9' } });
        await fireEvent.press(screen.getByTestId('new-deck'));
        expect(router.push).toHaveBeenCalledWith('/manage/new');
    });

    it('deletes a deck after confirmation', async () => {
        routes['DELETE /api/decks/11'] = () => new Response(null, { status: 204 });
        await renderWithProviders(<ManageDecksScreen />);

        confirmNextAlert();
        await fireEvent.press(await screen.findByTestId('delete-deck-11'));
        expect(Alert.alert).toHaveBeenCalledWith(t('deleteDeckConfirm', { title: 'Brouillon' }), undefined, expect.any(Array));
        await expectNotice(t('deckDeleted'));
        expect(call('DELETE', '/api/decks/11')![1].headers.Authorization).toBe('Bearer yca_1');
    });

    it('imports a ZIP and opens the new deck', async () => {
        (DocumentPicker.getDocumentAsync as jest.Mock).mockResolvedValueOnce({
            canceled: false,
            assets: [{ uri: 'file:///cache/DocumentPicker/123.zip', name: 'Les fruits.zip', mimeType: 'application/zip' }],
        });
        routes['POST /api/decks/import'] = () => jsonResponse(201, { deck: { id: 12, cardCount: 40 } });
        await renderWithProviders(<ManageDecksScreen />);

        await fireEvent.press(await screen.findByTestId('import-deck'));
        await waitFor(() => expect(router.push).toHaveBeenCalledWith({ pathname: '/manage/[id]', params: { id: '12' } }));
        // The file goes up as "deck", named with its extension (the server checks .json / .zip).
        const parts = await multipartParts(call('POST', '/api/decks/import')![1].body);
        expect(parts.deck.filename).toBe('deck-import.zip');
    });

    it('shows a translated error for a rejected import', async () => {
        (DocumentPicker.getDocumentAsync as jest.Mock).mockResolvedValueOnce({
            canceled: false,
            assets: [{ uri: 'file:///cache/notes.json', name: 'notes.json', mimeType: 'application/json' }],
        });
        routes['POST /api/decks/import'] = () => jsonResponse(400, { detail: 'deckFileNoCards' });
        await renderWithProviders(<ManageDecksScreen />);

        await fireEvent.press(await screen.findByTestId('import-deck'));
        await expectNotice(t('deckFileNoCards'));
        expect(router.push).not.toHaveBeenCalled();
    });
});

describe('Manage: a new deck', () => {
    it('creates the deck with the chosen settings and opens its flashcards', async () => {
        routes['POST /api/decks'] = (init) =>
            jsonResponse(201, { deck: managedDeck({ ...JSON.parse(String(init.body)), id: 15, cards: [] }) });
        await renderWithProviders(<NewDeckScreen />);

        expect(screen.getByTestId('cover-save-first')).toBeTruthy();
        await fireEvent.changeText(screen.getByTestId('deck-title'), 'Les légumes');
        await fireEvent.press(screen.getByTestId('deck-target-language'));
        await fireEvent.press(screen.getByTestId('deck-target-language-option-de-DE'));
        await fireEvent.press(screen.getByTestId('deck-category'));
        await fireEvent.press(await screen.findByTestId('deck-category-option-food'));
        // One choice sets both the band and the CEFR level (DeckSettingsForm.vue levelChoice).
        await fireEvent.press(screen.getByTestId('deck-level'));
        expect(screen.getByText('A2 · Beginner')).toBeTruthy();
        await fireEvent.press(screen.getByTestId('deck-level-option-A2'));
        expect(screen.getByTestId('deck-level')).toHaveTextContent('A2 · Beginner');
        await fireEvent(screen.getByTestId('deck-public'), 'valueChange', true);
        await fireEvent.press(screen.getByTestId('save-deck'));

        await waitFor(() =>
            expect(router.replace).toHaveBeenCalledWith({ pathname: '/manage/[id]', params: { id: '15', tab: 'flashcards' } }),
        );
        expect(JSON.parse(call('POST', '/api/decks')![1].body)).toEqual({
            title: 'Les légumes',
            description: '',
            sourceLanguage: 'en-US',
            targetLanguage: 'de-DE',
            category: 'food',
            level: 'beginner',
            cefrLevel: 'A2',
            isPublic: true,
            imageOnlyPractice: false,
        });
    });

    it('shows the server’s validation message', async () => {
        routes['POST /api/decks'] = () => jsonResponse(400, { detail: 'deckTitleRequired' });
        await renderWithProviders(<NewDeckScreen />);

        await fireEvent.press(screen.getByTestId('save-deck'));
        expect(await screen.findByText(t('deckTitleRequired'))).toBeTruthy();
    });
});

describe('Manage: the deck editor', () => {
    let deck: ManagedDeck;

    beforeEach(() => {
        deck = managedDeck();
        routes['GET /api/decks/9'] = () => jsonResponse(200, { deck });
    });

    it('saves settings and keeps the public share link', async () => {
        routes['PUT /api/decks/9'] = (init) => {
            deck = { ...deck, ...JSON.parse(String(init.body)) };
            return jsonResponse(200, { deck });
        };
        await renderWithProviders(<DeckEditorScreen />);

        expect(await screen.findByTestId('deck-share-link')).toHaveTextContent(/\/decks\/9\/practice$/);
        await fireEvent.changeText(screen.getByTestId('deck-title'), 'Les fruits d’été');
        await fireEvent.press(screen.getByTestId('save-deck'));

        await expectNotice(t('deckSaved'));
        expect(JSON.parse(call('PUT', '/api/decks/9')![1].body)).toMatchObject({
            title: 'Les fruits d’été',
            category: 'food',
            isPublic: true,
        });
    });

    it('adds a card with a photo, edits one without it, and deletes one', async () => {
        routes['POST /api/decks/9/cards'] = () => {
            deck = { ...deck, cardCount: 3 };
            return jsonResponse(201, { card: {} });
        };
        routes['PUT /api/decks/9/cards/31'] = () => jsonResponse(200, { card: {} });
        routes['DELETE /api/decks/9/cards/32'] = () => new Response(null, { status: 204 });
        useLocalSearchParams.mockReturnValue({ id: '9', tab: 'flashcards' });
        await renderWithProviders(<DeckEditorScreen />);

        expect(await screen.findByTestId('card-row-31')).toBeTruthy();
        expect(screen.getByTestId('card-row-32')).toHaveTextContent(/pear/);

        // New card, with a picture from the library.
        await fireEvent.press(screen.getByTestId('add-card'));
        await fireEvent.changeText(screen.getByTestId('card-prompt'), 'cherry');
        await fireEvent.changeText(screen.getByTestId('card-answer'), 'cerise');
        await fireEvent.changeText(screen.getByTestId('card-accepted'), 'une cerise, cerises');
        await fireEvent.press(screen.getByTestId('card-image-browse'));
        expect(await screen.findByTestId('card-image-preview')).toBeTruthy();
        await fireEvent.press(screen.getByTestId('save-card'));
        await expectNotice(t('cardAdded'));
        const parts = await multipartParts(call('POST', '/api/decks/9/cards')![1].body);
        expect(parts.prompt.content).toBe('cherry');
        expect(parts.answer.content).toBe('cerise');
        expect(parts.acceptedAnswers.content).toBe('une cerise, cerises');
        expect(parts.image).toMatchObject({ filename: 'picked.jpg', contentType: 'image/jpeg' });
        expect(parts.image.content).toBe('RIFF');

        // Editing a card and removing its picture sends JSON with removeImage.
        await fireEvent.press(screen.getByTestId('edit-card-31'));
        expect(screen.getByTestId('card-answer').props.value).toBe('pomme');
        expect(screen.getByTestId('card-accepted').props.value).toBe('une pomme');
        await fireEvent.press(screen.getByTestId('card-image-remove'));
        await fireEvent.press(screen.getByTestId('save-card'));
        await expectNotice(t('cardUpdated'));
        expect(JSON.parse(call('PUT', '/api/decks/9/cards/31')![1].body)).toEqual({
            prompt: 'apple',
            answer: 'pomme',
            acceptedAnswers: 'une pomme',
            spokenAcceptedAnswers: '',
            removeImage: true,
        });

        confirmNextAlert();
        await fireEvent.press(screen.getByTestId('delete-card-32'));
        await expectNotice(t('cardDeleted'));
        expect(call('DELETE', '/api/decks/9/cards/32')).toBeTruthy();
    });

    it('keeps the card sheet open with the server’s error', async () => {
        routes['POST /api/decks/9/cards'] = () => jsonResponse(400, { detail: 'cardSidesRequired' });
        useLocalSearchParams.mockReturnValue({ id: '9', tab: 'flashcards' });
        await renderWithProviders(<DeckEditorScreen />);

        await fireEvent.press(await screen.findByTestId('add-card'));
        await fireEvent.press(screen.getByTestId('save-card'));
        expect(await screen.findByText(t('cardSidesRequired'))).toBeTruthy();
        expect(screen.getByTestId('card-prompt')).toBeTruthy();
    });

    it('uses a card image as the feature image, and removes it', async () => {
        routes['POST /api/decks/9/cover'] = () =>
            jsonResponse(200, { deck: { ...deck, coverUrl: '/api/practice/decks/9/cover?v=card-31' } });
        routes['DELETE /api/decks/9/cover'] = () => jsonResponse(200, { deck: { ...deck, coverUrl: null } });
        await renderWithProviders(<DeckEditorScreen />);

        await fireEvent.press(await screen.findByTestId('set-deck-cover'));
        // Opens on the deck's card images (one card has a picture).
        await fireEvent.press(screen.getByTestId('cover-library-item'));
        await fireEvent.press(screen.getByTestId('use-cover'));
        await expectNotice(t('featureImageSaved'));
        expect(JSON.parse(call('POST', '/api/decks/9/cover')![1].body)).toEqual({ cardId: 31 });
        expect(screen.getByTestId('deck-cover-preview')).toBeTruthy();

        await fireEvent.press(screen.getByTestId('remove-deck-cover'));
        await expectNotice(t('featureImageRemoved'));
        expect(screen.getByTestId('set-deck-cover')).toBeTruthy();
    });

    it('generates an AI cover from the suggested subject and uses the draft', async () => {
        routes['GET /api/decks/9/cover/generator'] = () =>
            jsonResponse(200, {
                enabled: true,
                configured: true,
                limit: 5,
                remaining: 3,
                unlimited: false,
                defaultSubject: 'fruits',
                suggested: true,
                canSuggest: true,
                background: 'mint',
                backgrounds: ['mint', 'sky'],
                format: 'landscape',
                formats: [
                    { key: 'landscape', width: 1536, height: 1024 },
                    { key: 'square', width: 1024, height: 1024 },
                ],
                position: 'center',
                positions: ['left', 'center', 'right'],
            });
        routes['POST /api/decks/9/cover/generate'] = () =>
            jsonResponse(201, { draftId: 'a'.repeat(64), previewUrl: `/api/decks/9/cover/drafts/${'a'.repeat(64)}`, remaining: 2 });
        routes['POST /api/decks/9/cover'] = () => jsonResponse(200, { deck: { ...deck, coverUrl: '/api/practice/decks/9/cover?v=2' } });
        await renderWithProviders(<DeckEditorScreen />);

        await fireEvent.press(await screen.findByTestId('set-deck-cover'));
        await fireEvent.press(screen.getByTestId('cover-tab-generate'));
        expect(await screen.findByTestId('cover-remaining')).toHaveTextContent(t('generationsLeft', { remaining: 3, limit: 5 }));
        expect(screen.getByTestId('cover-subject').props.value).toBe('fruits');
        await fireEvent.press(screen.getByTestId('cover-format-square'));
        await fireEvent.press(screen.getByTestId('cover-bg-sky'));
        await fireEvent.press(screen.getByTestId('cover-generate'));

        expect(await screen.findByTestId('cover-draft')).toBeTruthy();
        expect(screen.getByTestId('cover-remaining')).toHaveTextContent(t('generationsLeft', { remaining: 2, limit: 5 }));
        expect(JSON.parse(call('POST', '/api/decks/9/cover/generate')![1].body)).toEqual({
            subject: 'fruits',
            background: 'sky',
            format: 'square',
            position: 'center',
        });
        await fireEvent.press(screen.getByTestId('use-draft'));
        await expectNotice(t('featureImageSaved'));
        expect(JSON.parse(call('POST', '/api/decks/9/cover')![1].body)).toEqual({ draftId: 'a'.repeat(64) });
    });

    it('exports the deck as a ZIP through the share sheet', async () => {
        routes['GET /api/decks/9/export'] = () =>
            new Response(new Uint8Array([80, 75, 3, 4]), {
                status: 200,
                headers: { 'Content-Type': 'application/zip', 'Content-Disposition': 'attachment; filename="les-fruits.zip"' },
            });
        await renderWithProviders(<DeckEditorScreen />);

        await fireEvent.press(await screen.findByTestId('export-deck'));
        await waitFor(() =>
            expect(Sharing.shareAsync).toHaveBeenCalledWith(
                'file:///cache/les-fruits.zip',
                expect.objectContaining({ mimeType: 'application/zip' }),
            ),
        );
    });

    it('deletes the deck and returns to the list', async () => {
        routes['DELETE /api/decks/9'] = () => new Response(null, { status: 204 });
        await renderWithProviders(<DeckEditorScreen />);

        confirmNextAlert();
        await fireEvent.press(await screen.findByTestId('delete-deck'));
        await waitFor(() => expect(router.back).toHaveBeenCalled());
        await act(async () => {});
    });

    it('marks the AI-written cards as reviewed', async () => {
        deck = managedDeck({
            reviewPendingCount: 1,
            cards: [{ ...managedDeck().cards[0], machineTranslated: true }],
        });
        routes['POST /api/decks/9/review'] = () => {
            deck = { ...deck, reviewPendingCount: 0, cards: deck.cards.map((card) => ({ ...card, machineTranslated: false })) };
            return jsonResponse(200, { reviewed: 1 });
        };
        useLocalSearchParams.mockReturnValue({ id: '9', tab: 'flashcards' });
        await renderWithProviders(<DeckEditorScreen />);

        expect(await screen.findByTestId('cards-review-bar')).toBeTruthy();
        expect(screen.getByTestId(`card-ai-${deck.cards[0].id}`)).toHaveTextContent(/AI/);
        await fireEvent.press(screen.getByTestId('mark-reviewed'));

        await waitFor(() => expect(screen.queryByTestId('cards-review-bar')).toBeNull());
        expect(call('POST', '/api/decks/9/review')).toBeTruthy();
        await expectNotice(t('cardsMarkedReviewed'));
    });

    it('links another language version of the deck, and unlinks it', async () => {
        const spanish = {
            id: 12,
            title: 'Las frutas',
            sourceLanguage: 'en-US',
            targetLanguage: 'es-ES',
            isPublic: false,
            isOriginal: true,
            ownerName: 'Hana',
            cardCount: 8,
        };
        let members: object[] = [];
        routes['GET /api/decks/9/family'] = () => jsonResponse(200, { decks: members, generation: null });
        routes['GET /api/decks/9/family/candidates'] = () => jsonResponse(200, { decks: members.length ? [] : [spanish] });
        routes['POST /api/decks/9/family'] = () => {
            members = [
                {
                    ...managedDeck(),
                    isOriginal: true,
                    isCurrent: true,
                    canEdit: true,
                    reviewPendingCount: 0,
                    translation: null,
                    ownerName: 'Hana',
                    cardCount: 2,
                },
                { ...spanish, isOriginal: false, isCurrent: false, canEdit: true, reviewPendingCount: 0, translation: null },
            ];
            return jsonResponse(200, { decks: members, generation: null });
        };
        routes['DELETE /api/decks/12/family'] = () => {
            members = [];
            return jsonResponse(200, { decks: [], generation: null });
        };
        useLocalSearchParams.mockReturnValue({ id: '9', tab: 'languages' });
        await renderWithProviders(<DeckEditorScreen />);

        expect(await screen.findByText(t('deckStandsAlone'))).toBeTruthy();
        await fireEvent.press(await screen.findByTestId('deck-family-link-12'));

        expect(JSON.parse(call('POST', '/api/decks/9/family')![1].body)).toEqual({ deckId: 12 });
        expect(await screen.findByTestId('deck-family-member-12')).toBeTruthy();
        expect(screen.getByText(t('deckLanguagesCount', { count: 2 }))).toBeTruthy();
        await expectNotice(t('deckFamilyLinked', { title: 'Las frutas' }));

        await fireEvent.press(screen.getByTestId('deck-family-unlink-12'));
        await waitFor(() => expect(screen.queryByTestId('deck-family-member-12')).toBeNull());
        expect(call('DELETE', '/api/decks/12/family')).toBeTruthy();
    });

    it('shows why a deck cannot join the family', async () => {
        const french = {
            id: 13,
            title: 'Fruits again',
            sourceLanguage: 'en-US',
            targetLanguage: 'fr-FR',
            isPublic: false,
            isOriginal: true,
            ownerName: 'Hana',
            cardCount: 3,
        };
        routes['GET /api/decks/9/family'] = () => jsonResponse(200, { decks: [], generation: null });
        routes['GET /api/decks/9/family/candidates'] = () => jsonResponse(200, { decks: [french] });
        routes['POST /api/decks/9/family'] = () => jsonResponse(400, { detail: 'familyPairTaken' });
        useLocalSearchParams.mockReturnValue({ id: '9', tab: 'languages' });
        await renderWithProviders(<DeckEditorScreen />);

        await fireEvent.press(await screen.findByTestId('deck-family-link-13'));
        expect(await screen.findAllByText(t('familyPairTaken'))).toHaveLength(2);
    });

    it('says so when the deck is not the learner’s', async () => {
        routes['GET /api/decks/9'] = () => jsonResponse(403, { detail: 'cannotEditDeck' });
        await renderWithProviders(<DeckEditorScreen />);

        expect(await screen.findByText(t('deckNotFound'))).toBeTruthy();
    });
});

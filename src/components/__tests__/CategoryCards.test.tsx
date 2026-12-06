import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react-native';

import { fetchCategories } from '@/api/public';
import { CategoryCards } from '@/components/CategoryCards';
import { I18nProvider } from '@/i18n/I18nProvider';

jest.mock('@/api/public', () => ({ fetchCategories: jest.fn() }));

const fetchCategoriesMock = fetchCategories as jest.MockedFunction<typeof fetchCategories>;

async function renderCards() {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    await render(
        <QueryClientProvider client={client}>
            <I18nProvider>
                <CategoryCards />
            </I18nProvider>
        </QueryClientProvider>,
    );
}

describe('CategoryCards', () => {
    it('shows a Categories heading and one card per category with its public deck count', async () => {
        fetchCategoriesMock.mockResolvedValueOnce([
            { value: 'travel', names: { en: 'Travel', fr: 'Voyage' }, imageUrl: '/api/categories/travel/image?v=1', publicDeckCount: 1 },
            { value: 'food_drink', names: { en: 'Food & drink', fr: 'Cuisine et boissons' }, imageUrl: null, publicDeckCount: 0 },
        ]);

        await renderCards();

        expect(screen.getByText('Categories')).toBeTruthy();
        expect(await screen.findByText('Travel')).toBeTruthy();
        expect(screen.getByText('1 deck')).toBeTruthy();
        expect(screen.getByText('Food & drink')).toBeTruthy();
        expect(screen.getByText('0 decks')).toBeTruthy();
        expect(screen.getByTestId('category-card-food_drink')).toBeTruthy();
    });

    it('shows a translated error with a retry button when the API cannot be reached', async () => {
        const { ApiError } = jest.requireActual('@/api/client');
        fetchCategoriesMock.mockRejectedValueOnce(new ApiError('networkError', 0));

        await renderCards();

        expect(await screen.findByText(/Cannot reach Yuki Cards/)).toBeTruthy();
        expect(screen.getByText('Try again')).toBeTruthy();
    });
});

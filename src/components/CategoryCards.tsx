import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { absoluteUrl } from '@/api/client';
import { errorMessage } from '@/api/errors';
import { fetchCategories } from '@/api/public';
import type { Category } from '@/api/types';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { SectionHeader } from '@/components/SectionHeader';
import { useI18n } from '@/i18n/I18nProvider';
import { colors, fonts } from '@/theme/tokens';
import { categoryDeckCount, categoryName, categoryPlaceholderGradient } from '@/utils/categories';

// CategoryCards.vue as a phone carousel: the same feature images, name and deck count, swiped sideways
// instead of stacked one per line. A card opens the category page (categories/[slug]).
export function CategoryCards() {
    const { t } = useI18n();
    const categories = useQuery({ queryKey: ['categories'], queryFn: fetchCategories });

    return (
        <View style={styles.section} testID="home-categories">
            <SectionHeader title={t('categoryCardsEyebrow')} />
            {categories.isPending ? (
                <ActivityIndicator color={colors.primary} style={styles.loading} />
            ) : categories.isError ? (
                <View style={styles.errorBox}>
                    <AppText style={styles.errorText}>{errorMessage(t, categories.error)}</AppText>
                    <Button title={t('retry')} variant="ghost" size="small" onPress={() => categories.refetch()} />
                </View>
            ) : (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.list} accessibilityRole="list">
                    {categories.data.map((category) => (
                        <CategoryCard key={category.value} category={category} />
                    ))}
                </ScrollView>
            )}
        </View>
    );
}

function CategoryCard({ category }: { category: Category }) {
    const { t, locale } = useI18n();
    const name = categoryName(category, locale);
    const count = category.publicDeckCount;

    return (
        <Pressable
            style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
            onPress={() => router.push({ pathname: '/categories/[slug]', params: { slug: category.value } })}
            accessibilityRole="link"
            accessibilityLabel={count === undefined ? name : `${name}, ${categoryDeckCount(t, count)}`}
            testID={`category-card-${category.value}`}>
            <View style={[styles.image, !category.imageUrl && { backgroundImage: categoryPlaceholderGradient(category.value) }]}>
                {category.imageUrl ? (
                    <Image source={absoluteUrl(category.imageUrl)} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} />
                ) : null}
            </View>
            <View style={styles.text}>
                <AppText style={styles.name} numberOfLines={1}>
                    {name}
                </AppText>
                {count !== undefined ? <AppText style={styles.count}>{categoryDeckCount(t, count)}</AppText> : null}
            </View>
        </Pressable>
    );
}

const styles = StyleSheet.create({
    section: { gap: 8 },
    loading: { marginVertical: 24 },
    list: { gap: 12, paddingHorizontal: 20, paddingVertical: 4 },
    card: { width: 168, overflow: 'hidden', borderWidth: 1, borderColor: colors.line, borderRadius: 18, backgroundColor: colors.surface },
    cardPressed: { borderColor: colors.primary },
    // The category images are 2:1 banners.
    image: { aspectRatio: 2, backgroundColor: colors.canvas },
    text: { gap: 2, paddingHorizontal: 12, paddingVertical: 10 },
    name: { fontFamily: fonts.bold, fontSize: 16, lineHeight: 21, color: colors.ink },
    count: { fontFamily: fonts.medium, fontSize: 13.6, color: colors.muted },
    errorBox: {
        marginHorizontal: 20,
        padding: 14,
        gap: 10,
        borderWidth: 1,
        borderColor: colors.dangerLine,
        borderRadius: 10,
        backgroundColor: colors.dangerSoft,
    },
    errorText: { color: colors.danger },
});

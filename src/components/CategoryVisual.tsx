import { Image } from 'expo-image';
import type { ComponentType } from 'react';
import { StyleSheet, View } from 'react-native';
import {
    AcademicCapIcon,
    BookOpenIcon,
    BriefcaseIcon,
    CakeIcon,
    HomeIcon,
    LanguageIcon,
    PaperAirplaneIcon,
    PuzzlePieceIcon,
    Squares2X2Icon,
    TagIcon,
} from 'react-native-heroicons/outline';

import { absoluteUrl } from '@/api/client';
import type { Category } from '@/api/types';
import { colors } from '@/theme/tokens';

// assets/categories.js: icons for the original categories; later ones show a tag until they get an image.
const defaultIcons: Record<string, ComponentType<{ color?: string; size?: number }>> = {
    travel: PaperAirplaneIcon,
    food_drink: CakeIcon,
    business: BriefcaseIcon,
    daily_life: HomeIcon,
    grammar: BookOpenIcon,
    vocabulary: LanguageIcon,
    exam_prep: AcademicCapIcon,
    kids: PuzzlePieceIcon,
    other: Squares2X2Icon,
};

// CategoryVisual.vue (.category-card-icon.large on phones: 52px, radius 14): the feature image, otherwise the icon.
export function CategoryVisual({ category }: { category: Category }) {
    const Icon = defaultIcons[category.value] ?? TagIcon;
    return (
        <View style={styles.tile}>
            {category.imageUrl ? (
                <Image source={absoluteUrl(category.imageUrl)} style={StyleSheet.absoluteFill} contentFit="cover" />
            ) : (
                <Icon color={colors.primaryDark} size={28} />
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    tile: {
        width: 52,
        height: 52,
        flexShrink: 0,
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
        borderRadius: 14,
        backgroundColor: colors.primarySoft,
    },
});

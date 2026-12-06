import { Pressable, StyleSheet } from 'react-native';
import { ShareIcon } from 'react-native-heroicons/outline';

import { Button } from '@/components/Button';
import { useI18n } from '@/i18n/I18nProvider';
import { colors, radius } from '@/theme/tokens';
import { deckShareUrl, shareLink } from '@/utils/share';

type Props = {
    deck: { id: number; title: string };
    /** "icon": the compact square (deck card cover, practice header); "button": a labelled small ghost button. */
    variant?: 'icon' | 'button';
    testID?: string;
};

// ShareButton.vue (components/share.css): shares the public practice link through the system share sheet,
// which also offers "Copy" on both platforms, so there is no clipboard fallback to show.
export function ShareButton({ deck, variant = 'button', testID = 'share-deck' }: Props) {
    const { t } = useI18n();
    const label = t('shareDeckLabel', { title: deck.title });
    const share = () => void shareLink({ title: deck.title, message: t('shareText', { title: deck.title }), url: deckShareUrl(deck.id) });

    if (variant === 'icon') {
        return (
            <Pressable
                style={({ pressed }) => [styles.icon, pressed && styles.iconPressed]}
                hitSlop={4}
                accessibilityRole="button"
                accessibilityLabel={label}
                onPress={share}
                testID={testID}>
                {({ pressed }) => <ShareIcon color={pressed ? colors.primaryDark : colors.muted} size={20} />}
            </Pressable>
        );
    }
    return (
        <Button
            title={t('shareDeck')}
            variant="ghost"
            size="small"
            icon={<ShareIcon color={colors.ink} size={18} />}
            accessibilityLabel={label}
            onPress={share}
            testID={testID}
        />
    );
}

const styles = StyleSheet.create({
    // .share-button-icon: 36 px, 1 px line border, radius 8, white; hitSlop brings the target to 44.
    icon: {
        width: 36,
        height: 36,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderColor: colors.line,
        borderRadius: radius.sm,
        backgroundColor: colors.surface,
    },
    iconPressed: { borderColor: colors.primaryDark },
});

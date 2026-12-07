import * as Clipboard from 'expo-clipboard';
import { useEffect, useRef, useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { LinkIcon, ShareIcon } from 'react-native-heroicons/outline';
import Svg, { Path } from 'react-native-svg';

import { AppText } from '@/components/AppText';
import { useI18n } from '@/i18n/I18nProvider';
import { colors, fonts, fontSize } from '@/theme/tokens';
import { networkShareUrl, sessionShareUrl, shareLink, type ShareNetwork } from '@/utils/share';

type Props = { deck: { id: number; title: string }; correct: number; total: number };

// The networks' brand colours and marks, as in practice.css .session-share-network.is-*.
const networks: { id: ShareNetwork; label: string; color: string; path: string }[] = [
    {
        id: 'facebook',
        label: 'shareOnFacebook',
        color: '#1877f2',
        path: 'M13.5 21v-7.6h2.6l.4-3h-3V8.5c0-.9.3-1.5 1.5-1.5h1.6V4.3c-.3 0-1.2-.1-2.3-.1-2.3 0-3.9 1.4-3.9 4v2.2H7.8v3h2.6V21h3.1z',
    },
    {
        id: 'x',
        label: 'shareOnX',
        color: '#0f1419',
        path: 'M17.8 3h3l-6.6 7.6L22 21h-6.1l-4.8-6.3L5.6 21h-3l7.1-8.1L2.2 3h6.2l4.3 5.7L17.8 3zm-1 16.2h1.7L7.3 4.7H5.5l11.3 14.5z',
    },
    {
        id: 'whatsapp',
        label: 'shareOnWhatsApp',
        color: '#1a8f4c',
        path: 'M12 2.2a9.7 9.7 0 0 0-8.4 14.6L2.3 21.8l5.1-1.3A9.7 9.7 0 1 0 12 2.2zm0 17.7c-1.5 0-2.9-.4-4.2-1.1l-.3-.2-3 .8.8-2.9-.2-.3A8 8 0 1 1 12 19.9zm4.4-6c-.2-.1-1.4-.7-1.7-.8-.2-.1-.4-.1-.5.1l-.8 1c-.1.2-.3.2-.5.1a6.6 6.6 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.5-.4h-.5a.9.9 0 0 0-.7.3c-.2.3-.9.9-.9 2.2s1 2.6 1.1 2.7c.1.2 1.9 2.9 4.6 4.1 1.7.7 2.4.8 3.2.7.5-.1 1.4-.6 1.6-1.2.2-.6.2-1.1.1-1.2l-.4-.3z',
    },
    {
        id: 'linkedin',
        label: 'shareOnLinkedIn',
        color: '#0a66c2',
        path: 'M6.9 8.9H3.6V20h3.3V8.9zM5.3 3.5a1.9 1.9 0 1 0 0 3.8 1.9 1.9 0 0 0 0-3.8zM20.4 13.6c0-3-1.6-4.9-4.3-4.9-1.6 0-2.6.9-3 1.6V8.9H9.8V20h3.3v-5.8c0-1.5.6-2.6 2-2.6s1.9 1 1.9 2.6V20h3.4v-6.4z',
    },
];

/**
 * SessionSharePanel.vue: share a finished session as a challenge. The link carries the score (?s=4-6) so
 * the web page shows it in its preview. Network buttons open the network's app or site; "More" is the
 * system share sheet.
 */
export function SessionSharePanel({ deck, correct, total }: Props) {
    const { t } = useI18n();
    const [status, setStatus] = useState('');
    const statusTimeout = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const url = sessionShareUrl(deck.id, correct, total);
    const message = t('shareScoreText', { correct, total, title: deck.title });

    useEffect(() => () => clearTimeout(statusTimeout.current), []);

    function showStatus(text: string) {
        setStatus(text);
        clearTimeout(statusTimeout.current);
        statusTimeout.current = setTimeout(() => setStatus(''), 4_000);
    }

    async function copyLink() {
        try {
            await Clipboard.setStringAsync(url);
            showStatus(t('shareLinkCopied'));
        } catch {
            showStatus(t('shareCopyFailed', { url }));
        }
    }

    return (
        <View style={styles.panel} testID="session-share">
            <View style={styles.copy}>
                <AppText style={styles.title} accessibilityRole="header">
                    {t('shareChallengeTitle')}
                </AppText>
                <AppText variant="small" style={styles.lead}>
                    {t('shareChallengeLead')}
                </AppText>
            </View>
            <View style={styles.actions}>
                {networks.map((network) => (
                    <Pressable
                        key={network.id}
                        style={({ pressed }) => [styles.network, { backgroundColor: network.color }, pressed && styles.pressed]}
                        accessibilityRole="link"
                        accessibilityLabel={t(network.label)}
                        onPress={() => void Linking.openURL(networkShareUrl(network.id, url, message)).catch(() => {})}
                        testID={`share-${network.id}`}>
                        <Svg width={21} height={21} viewBox="0 0 24 24" fill={colors.surface}>
                            <Path d={network.path} />
                        </Svg>
                    </Pressable>
                ))}
                <Pressable
                    style={({ pressed }) => [styles.network, styles.outline, pressed && styles.pressed]}
                    accessibilityRole="button"
                    accessibilityLabel={t('copyLink')}
                    onPress={() => void copyLink()}
                    testID="share-copy">
                    <LinkIcon color={colors.ink} size={21} />
                </Pressable>
                <Pressable
                    style={({ pressed }) => [styles.network, styles.outline, pressed && styles.pressed]}
                    accessibilityRole="button"
                    accessibilityLabel={t('shareMore')}
                    onPress={() => void shareLink({ title: deck.title, message, url })}
                    testID="share-native">
                    <ShareIcon color={colors.ink} size={21} />
                </Pressable>
            </View>
            {status ? (
                <AppText style={styles.status} accessibilityLiveRegion="polite" testID="share-status">
                    {status}
                </AppText>
            ) : null}
        </View>
    );
}

const styles = StyleSheet.create({
    // .session-share (narrow screens: one column, centred): track border, radius 16, primary-soft at 55 %.
    panel: {
        gap: 14,
        marginTop: 24,
        paddingVertical: 18,
        paddingHorizontal: 16,
        borderWidth: 1,
        borderColor: colors.track,
        borderRadius: 16,
        backgroundColor: '#ecf5ff',
        alignItems: 'center',
    },
    copy: { gap: 3, alignItems: 'center' },
    title: { fontFamily: fonts.heading, fontSize: 16, letterSpacing: -0.3, color: colors.ink, textAlign: 'center' },
    lead: { fontSize: fontSize.sm, lineHeight: 21, textAlign: 'center' },
    actions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 },
    network: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
    outline: { borderWidth: 1, borderColor: colors.controlBorder, backgroundColor: colors.surface },
    pressed: { transform: [{ scale: 0.94 }] },
    status: { fontFamily: fonts.bold, fontSize: fontSize.sm, color: colors.success, textAlign: 'center' },
});

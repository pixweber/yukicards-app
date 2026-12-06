import { Platform, Share } from 'react-native';

import { apiUrl } from '@/api/client';

import { deckShareUrl, leaderboardShareUrl, networkShareUrl, sessionShareUrl, shareLink } from '../share';

describe('share links', () => {
    it('uses the web app URLs, like ShareButton.vue and SessionSharePanel.vue', () => {
        expect(deckShareUrl(4)).toBe(`${apiUrl}/decks/4/practice`);
        expect(sessionShareUrl(4, 3, 5)).toBe(`${apiUrl}/decks/4/practice?s=3-5`);
    });

    it('keeps the leaderboard filters in the link, leaving the defaults out', () => {
        expect(leaderboardShareUrl({ board: 'points', period: 'week', language: '' })).toBe(`${apiUrl}/leaderboard`);
        expect(leaderboardShareUrl({ board: 'streak', period: 'all', language: 'fr-FR' })).toBe(
            `${apiUrl}/leaderboard?board=streak&period=all&language=fr-FR`,
        );
    });

    it('builds the networks’ share pages exactly as the web does', () => {
        const url = 'https://yuki.test/decks/4/practice?s=3-5';
        const message = 'I got 3/5 on “Bonjour” — can you beat me?';
        expect(networkShareUrl('facebook', url, message)).toBe(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`);
        expect(networkShareUrl('x', url, message)).toBe(
            `https://x.com/intent/post?text=${encodeURIComponent(message)}&url=${encodeURIComponent(url)}`,
        );
        expect(networkShareUrl('whatsapp', url, message)).toBe(`https://wa.me/?text=${encodeURIComponent(`${message} ${url}`)}`);
        expect(networkShareUrl('linkedin', url, message)).toBe(
            `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`,
        );
    });

    it('opens the share sheet with the link in the message on Android and separately on iOS', async () => {
        const share = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction', activityType: undefined });
        const os = Platform.OS;
        try {
            Platform.OS = 'android';
            await shareLink({ title: 'Bonjour', message: 'Practice it', url: 'https://yuki.test/x' });
            expect(share).toHaveBeenLastCalledWith(
                { title: 'Bonjour', message: 'Practice it https://yuki.test/x' },
                { dialogTitle: 'Bonjour' },
            );

            Platform.OS = 'ios';
            await shareLink({ title: 'Bonjour', message: 'Practice it', url: 'https://yuki.test/x' });
            expect(share).toHaveBeenLastCalledWith(
                { title: 'Bonjour', message: 'Practice it', url: 'https://yuki.test/x' },
                { dialogTitle: 'Bonjour' },
            );

            share.mockRejectedValueOnce(new Error('no sheet'));
            await expect(shareLink({ title: 'Bonjour', message: 'Practice it', url: 'https://yuki.test/x' })).resolves.toBeUndefined();
        } finally {
            Platform.OS = os;
            share.mockRestore();
        }
    });
});

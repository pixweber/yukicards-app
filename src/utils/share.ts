import { Platform, Share } from 'react-native';

import { absoluteUrl } from '@/api/client';

/**
 * Links to share use the web app's own URLs (the API and the web pages are the same Symfony site), so a
 * friend without the app gets the web page, and a phone with the app opens it (app links, M6).
 */
export function deckShareUrl(deckId: number): string {
    return absoluteUrl(`/decks/${deckId}/practice`);
}

/** A finished session as a challenge (SessionSharePanel.vue): ?s=correct-total gives the preview its score. */
export function sessionShareUrl(deckId: number, correct: number, total: number): string {
    return `${deckShareUrl(deckId)}?s=${correct}-${total}`;
}

/** The leaderboard with the same filters (LeaderboardPage.vue shareRank), defaults left out like the web. */
export function leaderboardShareUrl(filters: { board: string; period: string; language: string }): string {
    const query = new URLSearchParams();
    if (filters.board !== 'points') query.set('board', filters.board);
    if (filters.period !== 'week') query.set('period', filters.period);
    if (filters.language) query.set('language', filters.language);
    const search = query.toString();
    return absoluteUrl(`/leaderboard${search ? `?${search}` : ''}`);
}

export type ShareNetwork = 'facebook' | 'x' | 'whatsapp' | 'linkedin';

/** The networks' own share pages, exactly as on the web (Facebook and LinkedIn only take the link). */
export function networkShareUrl(network: ShareNetwork, url: string, message: string): string {
    const link = encodeURIComponent(url);
    const text = encodeURIComponent(message);
    switch (network) {
        case 'facebook':
            return `https://www.facebook.com/sharer/sharer.php?u=${link}`;
        case 'x':
            return `https://x.com/intent/post?text=${text}&url=${link}`;
        case 'whatsapp':
            return `https://wa.me/?text=${encodeURIComponent(`${message} ${url}`)}`;
        case 'linkedin':
            return `https://www.linkedin.com/sharing/share-offsite/?url=${link}`;
    }
}

/**
 * Opens the system share sheet (navigator.share on the web). iOS takes the link separately; Android only
 * shares text, so the link goes at the end of the message. Dismissing the sheet is not an error.
 */
export async function shareLink({ title, message, url }: { title: string; message: string; url: string }): Promise<void> {
    try {
        await Share.share(Platform.OS === 'ios' ? { title, message, url } : { title, message: `${message} ${url}` }, {
            dialogTitle: title,
        });
    } catch {
        // The sheet could not open (very rare); there is nothing useful to tell the learner.
    }
}

import { Fragment } from 'react';
import { type AccessibilityRole, StyleSheet, type StyleProp, Text, type TextStyle } from 'react-native';

import { colors, fonts, maxFontScale } from '@/theme/tokens';

// Some shared web strings carry inline markup that the web renders with v-html, e.g.
// landingTitle: 'Learn it.<br><span><em>Say it.</em> Own it.</span>'.
// This renders only <br>, <em>…</em> and <strong>…</strong>; every other tag is dropped and text is
// never interpreted as markup.
export type RichSegment = { text: string; emphasis: boolean; strong: boolean } | { lineBreak: true };

export function parseRichText(source: string): RichSegment[] {
    const segments: RichSegment[] = [];
    let emphasis = false;
    let strong = false;
    for (const part of source.split(/(<[^>]*>)/)) {
        if (!part) continue;
        const tag = /^<\s*(\/?)\s*([a-z]+)[^>]*>$/i.exec(part);
        if (tag) {
            const [, closing, rawName] = tag;
            const name = rawName.toLowerCase();
            if (name === 'br') segments.push({ lineBreak: true });
            else if (name === 'em') emphasis = closing === '';
            else if (name === 'strong') strong = closing === '';
            continue;
        }
        segments.push({ text: decodeEntities(part), emphasis, strong });
    }
    return segments;
}

const entities: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'", nbsp: ' ' };
const decodeEntities = (text: string) => text.replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (_, name: string) => entities[name]);

type Props = {
    source: string;
    style?: StyleProp<TextStyle>;
    emphasisStyle?: StyleProp<TextStyle>;
    strongStyle?: StyleProp<TextStyle>;
    /** Titles are headers for screen readers; pass undefined for running text. */
    accessibilityRole?: AccessibilityRole;
    numberOfLines?: number;
    /** With numberOfLines: shrink the text to fit instead of truncating it. */
    adjustsFontSizeToFit?: boolean;
    minimumFontScale?: number;
};

export function RichText({
    source,
    style,
    emphasisStyle,
    strongStyle,
    accessibilityRole = 'header',
    numberOfLines,
    adjustsFontSizeToFit,
    minimumFontScale,
}: Props) {
    return (
        <Text
            maxFontSizeMultiplier={maxFontScale}
            style={style}
            accessibilityRole={accessibilityRole}
            numberOfLines={numberOfLines}
            adjustsFontSizeToFit={adjustsFontSizeToFit}
            minimumFontScale={minimumFontScale}>
            {parseRichText(source).map((segment, index) => {
                if ('lineBreak' in segment) return <Fragment key={index}>{'\n'}</Fragment>;
                if (!segment.emphasis && !segment.strong) return <Fragment key={index}>{segment.text}</Fragment>;
                return (
                    <Text
                        maxFontSizeMultiplier={maxFontScale}
                        key={index}
                        style={[
                            segment.strong && styles.strong,
                            segment.strong && strongStyle,
                            segment.emphasis && styles.emphasis,
                            segment.emphasis && emphasisStyle,
                        ]}>
                        {segment.text}
                    </Text>
                );
            })}
        </Text>
    );
}

// base.css: em { color: primary-dark; font-weight: 400 } (italic by default); strong is bold.
const styles = StyleSheet.create({
    emphasis: { fontFamily: fonts.italic, color: colors.primaryDark },
    strong: { fontFamily: fonts.medium },
});

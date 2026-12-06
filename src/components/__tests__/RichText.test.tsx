import { render, screen } from '@testing-library/react-native';

import { parseRichText, RichText } from '../RichText';

describe('parseRichText', () => {
    it('turns the web hero title markup into line breaks and emphasis', () => {
        expect(parseRichText('Learn it.<br><span><em>Say it.</em> Own it.</span>')).toEqual([
            { text: 'Learn it.', emphasis: false, strong: false },
            { lineBreak: true },
            { text: 'Say it.', emphasis: true, strong: false },
            { text: ' Own it.', emphasis: false, strong: false },
        ]);
    });

    it('marks <strong> text, as in the landing proof line', () => {
        expect(parseRichText('Any language pair.<br><strong>Your words, your pace.</strong>')).toEqual([
            { text: 'Any language pair.', emphasis: false, strong: false },
            { lineBreak: true },
            { text: 'Your words, your pace.', emphasis: false, strong: true },
        ]);
    });

    it('drops unknown tags and never treats text as markup', () => {
        expect(parseRichText('<script>alert(1)</script>Hi &lt;b&gt; &amp; <a href="x">you</a>')).toEqual([
            { text: 'alert(1)', emphasis: false, strong: false },
            { text: 'Hi <b> & ', emphasis: false, strong: false },
            { text: 'you', emphasis: false, strong: false },
        ]);
    });
});

describe('RichText', () => {
    it('renders the text without the tags', async () => {
        await render(<RichText source="Learn it.<br><em>Say it.</em>" />);
        expect(screen.getByText(/Say it\./)).toBeTruthy();
        expect(screen.queryByText(/<em>/)).toBeNull();
    });
});

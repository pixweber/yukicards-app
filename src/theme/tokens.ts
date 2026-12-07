// Mirrors ../yuki-cards/assets/styles/tokens.css exactly. Add a colour to the web tokens first, then here.
export const colors = {
    ink: '#102c46',
    muted: '#52687d',
    canvas: '#edf5ff',
    learningCanvas: '#f5f7fb',
    surface: '#ffffff',
    primary: '#0071eb',
    primaryDark: '#005bc4',
    primarySoft: '#dcecff',
    line: '#d6e3f2',
    controlBorder: '#7c91a6',
    track: '#c0d7f2',
    disabled: '#aabdd0',
    onDark: '#ddebfc',
    mutedOnDark: '#aec8e5',
    accentOnDark: '#a9d5ff',
    darkSurface: '#173b5d',
    darkHover: '#214969',
    darkSelected: '#28577f',
    darkBorder: '#6688a8',
    success: '#176743',
    successSoft: '#e0f8ec',
    successMid: '#2e9e66',
    successLine: '#a8d9bf',
    warning: '#c2570c',
    warningDark: '#8a3d06',
    warningSoft: '#fff4e6',
    warningLine: '#f5c99b',
    danger: '#a12e46',
    dangerDark: '#7d2135',
    dangerSoft: '#fff0f3',
    dangerLine: '#edb6c2',
    dangerOnDark: '#ffd2dc',
    dangerDarkSurface: '#69374b',
} as const;

export const radius = { sm: 8, md: 10, lg: 15, pill: 999 } as const;

// Mobile type scale (owner's decision, 2026-12-06): a notch below the web's rem sizes (xs 13.6, body 16, lead 18),
// in line with native apps (iOS body 17 / footnote 13, Android body 14–16), because phones sit closer to the eye.
export const fontSize = { xs: 12.5, sm: 15, body: 15, lead: 17 } as const;

/** Largest system font scaling the app follows (Android font size / iOS Dynamic Type). Many apps cap it so that
 * screens keep their layout; every Text, AppText and TextInput uses it. */
export const maxFontScale = 1.15;

// --font-ui: "Plus Jakarta Sans". The web sets headings (h1–h3) and <strong> at 500, paragraphs at 200 and buttons at 600.
export const fonts = {
    light: 'PlusJakartaSans_200ExtraLight',
    regular: 'PlusJakartaSans_400Regular',
    italic: 'PlusJakartaSans_400Regular_Italic',
    medium: 'PlusJakartaSans_500Medium',
    semibold: 'PlusJakartaSans_600SemiBold',
    bold: 'PlusJakartaSans_700Bold',
    extrabold: 'PlusJakartaSans_800ExtraBold',
    extraboldItalic: 'PlusJakartaSans_800ExtraBold_Italic',
    /** h1, h2, h3 on the web (base.css). */
    heading: 'PlusJakartaSans_500Medium',
    /** p on the web (base.css). */
    paragraph: 'PlusJakartaSans_200ExtraLight',
} as const;

// --shadow: 0 24px 70px color-mix(ink 12%) → closest native equivalent.
export const shadow = {
    shadowColor: colors.ink,
    shadowOpacity: 0.12,
    shadowRadius: 35,
    shadowOffset: { width: 0, height: 24 },
    elevation: 6,
} as const;

// The primary button's soft blue glow (buttons.css: 0 10px 26px primary 22%).
export const primaryGlow = {
    shadowColor: colors.primary,
    shadowOpacity: 0.22,
    shadowRadius: 13,
    shadowOffset: { width: 0, height: 10 },
    elevation: 4,
} as const;

export const minTouchTarget = 44;

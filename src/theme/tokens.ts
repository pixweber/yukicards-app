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

// 1rem = 16px on the web; 16 is the minimum readable UI size.
export const fontSize = { xs: 13.6, sm: 16, body: 16, lead: 18 } as const;

export const fonts = {
    regular: 'DMSans_400Regular',
    italic: 'DMSans_400Regular_Italic',
    medium: 'DMSans_500Medium',
    semibold: 'DMSans_600SemiBold',
    bold: 'DMSans_700Bold',
    extrabold: 'DMSans_800ExtraBold',
    extraboldItalic: 'DMSans_800ExtraBold_Italic',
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

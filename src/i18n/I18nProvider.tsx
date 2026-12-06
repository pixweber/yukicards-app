import AsyncStorage from '@react-native-async-storage/async-storage';
import { getLocales } from 'expo-localization';
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { displayLanguageName, isLocale, type Locale, locales, matchLocale, translate } from './translate';

const storageKey = 'yuki-cards.locale';

type I18n = {
    locale: Locale;
    locales: typeof locales;
    setLocale: (locale: Locale) => void;
    t: (key: string, params?: Record<string, string | number>) => string;
    languageName: (languageCode: string) => string;
};

const I18nContext = createContext<I18n | null>(null);

// First launch follows the device; only an explicit choice is saved, so until then the device language keeps applying.
function deviceLocale(): Locale {
    return (
        getLocales()
            .map((item) => matchLocale(item.languageTag))
            .find((code) => code !== null) ?? 'en'
    );
}

export function I18nProvider({ children }: { children: ReactNode }) {
    const [locale, setLocaleState] = useState<Locale>(deviceLocale);

    useEffect(() => {
        AsyncStorage.getItem(storageKey)
            .then((saved) => {
                if (isLocale(saved)) setLocaleState(saved);
            })
            .catch(() => {});
    }, []);

    const setLocale = useCallback((value: Locale) => {
        setLocaleState(value);
        AsyncStorage.setItem(storageKey, value).catch(() => {});
    }, []);

    const value = useMemo<I18n>(
        () => ({
            locale,
            locales,
            setLocale,
            t: (key, params) => translate(locale, key, params),
            languageName: (code) => displayLanguageName(code, locale),
        }),
        [locale, setLocale],
    );

    return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18n {
    const context = useContext(I18nContext);
    if (!context) throw new Error('useI18n must be used inside <I18nProvider>');
    return context;
}

/**
 * i18n bootstrap.
 *
 * The language switch is available before login (brief 4), so this initialises
 * from the device locale at import time and is overridden by the stored
 * preference as soon as it loads. Kiswahili is the fallback for any Kenyan
 * locale we do not have an exact bundle for.
 *
 * Strings are structured so a third language is a new bundle plus one entry in
 * `resources` -- no code changes (brief 10).
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { Language } from '@bura/core';
import { getLocales } from 'expo-localization';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { en } from './locales/en';
import { sw } from './locales/sw';

const STORAGE_KEY = 'bura.language';

export const SUPPORTED_LANGUAGES = [
  { code: Language.EN, labelEn: 'English', labelNative: 'English' },
  { code: Language.SW, labelEn: 'Kiswahili', labelNative: 'Kiswahili' },
] as const;

function detectDeviceLanguage(): Language {
  try {
    const primary = getLocales()[0];
    return primary?.languageCode === 'sw' ? Language.SW : Language.EN;
  } catch {
    // getLocales can throw on a misconfigured emulator; English is a safe floor.
    return Language.EN;
  }
}

void i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    sw: { translation: sw },
  },
  lng: detectDeviceLanguage(),
  fallbackLng: Language.EN,
  // React already escapes everything it renders; escaping again would turn an
  // apostrophe in a farmer's name into `&#39;`.
  interpolation: { escapeValue: false },
  returnNull: false,
  compatibilityJSON: 'v4',
});

/** Apply the stored preference, if the user has set one. */
export async function restoreStoredLanguage(): Promise<void> {
  try {
    const stored = await AsyncStorage.getItem(STORAGE_KEY);
    if (stored === Language.EN || stored === Language.SW) {
      await i18n.changeLanguage(stored);
    }
  } catch {
    // Keep the detected language.
  }
}

export async function setLanguage(language: Language): Promise<void> {
  await i18n.changeLanguage(language);
  try {
    await AsyncStorage.setItem(STORAGE_KEY, language);
  } catch {
    // The change still applies for this session.
  }
}

export function currentLanguage(): Language {
  return i18n.language === Language.SW ? Language.SW : Language.EN;
}

export default i18n;

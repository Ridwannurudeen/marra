import { en } from './en';
import type { Locale } from './en';
import { ha } from './ha';
import { sw } from './sw';
import { hi } from './hi';
import { fr } from './fr';
import type { ReaderLanguage } from '../reader';

export const languageNames: Record<ReaderLanguage, string> = {
  en: 'English',
  ha: 'Hausa', // needs native check
  sw: 'Kiswahili', // needs native check
  hi: 'हिन्दी', // needs native check
  fr: 'Français', // needs native check
};
const locales = { en, ha, sw, hi, fr } satisfies Record<ReaderLanguage, Locale>;
export function locale(language: ReaderLanguage = 'en'): typeof en {
  const selected = locales[language];
  return { ui: { ...en.ui, ...selected.ui }, speech: { ...en.speech, ...selected.speech } };
}

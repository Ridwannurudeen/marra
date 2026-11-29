import { MONEY_PROFILES } from '../../../engine/ts/src/index';
import type { ReaderLanguage } from './index';

export const regions: Record<ReaderLanguage, string> = {
  en: 'en-NG', ha: 'ha-NG', sw: 'sw-KE', hi: 'hi-IN', fr: 'fr-SN',
};

export function displayMoneyParts(value: string, currency: string, language: ReaderLanguage = 'en'): Intl.NumberFormatPart[] {
  const profile = Object.values(MONEY_PROFILES).find(item => item.currency === currency);
  if (!profile || !/^-?(0|[1-9][0-9]*)$/.test(value)) throw new Error('Invalid display amount');
  const negative = value.startsWith('-');
  const digits = (negative ? value.slice(1) : value).padStart(profile.minorDigits + 1, '0');
  const fraction = profile.minorDigits ? digits.slice(-profile.minorDigits) : '';
  const whole = BigInt(profile.minorDigits ? digits.slice(0, -profile.minorDigits) : digits);
  const showFraction = fraction !== '' && /[1-9]/.test(fraction);
  const region = currency === 'TZS' && language === 'sw' ? 'sw-TZ' : regions[language];
  const formatter = new Intl.NumberFormat(region, {
    style: 'currency', currency, currencyDisplay: 'narrowSymbol', numberingSystem: 'latn',
    minimumFractionDigits: showFraction ? profile.minorDigits : 0,
    maximumFractionDigits: showFraction ? profile.minorDigits : 0,
  });
  return formatter.formatToParts(negative ? whole === 0n ? -0 : -whole : whole)
    .map(part => part.type === 'fraction' ? { ...part, value: fraction } : part);
}

export function displayMoney(value: string, currency: string, language: ReaderLanguage = 'en'): string {
  return displayMoneyParts(value, currency, language).map(part => part.value).join('');
}

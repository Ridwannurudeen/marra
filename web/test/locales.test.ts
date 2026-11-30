import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { en } from '../src/locales/en';
import { ha } from '../src/locales/ha';
import { sw } from '../src/locales/sw';
import { hi } from '../src/locales/hi';
import { fr } from '../src/locales/fr';
import { locale } from '../src/locales';

const required = 'audioFallback badQr balanceWarning errorTitle importSetup inputIntro invalidInput lastSync localReading neverSynced noLiveRevocation noMatch offlineStored online openReader pasteLabel playing practiceNotice privacyText privacyTitle privateResult qrIntro qrText qrTitle readerEmpty requestFailed reviewSetup setupSaved setupTitle shareFailed speechUnavailable startCamera stopCamera templateSelected templatesSelected'.split(' ');
const added = 'moneyIn moneyOut fee failed reversal repeat pasted hearIt hearAgain readySpeech repeatSpeech pasteCaveat usePracticeAlert shownLocally soundEnabled cannotSpeak privacyLocal privacyShared privacyOffline showFullscreen fullscreenQrHint scanTitle previewTitle previewLanguage previewTemplates previewTest setupStepLanguage setupStepTemplates setupStepScan scanSetupHelp previewIntro modelPresent modelAbsent readHere modelCallsHere noLineage proof close privacyNever fullPolicy generateQr moreLanguages chooseLanguage englishIncluded savedCount balanceCaution setupIntro setupQr qrHint scanSetup qrTooLarge noTemplates chooseTemplates refresh openThisSetup moreTemplates connectionError devConnectionError sampleUnavailable emulatorEvidence resyncRequired templatesSuspended templatesQuarantined templatesUnchecked readingSuspended storageBlockedTitle storageBlocked'.split(' ');

describe('reader locale coverage', () => {
  it.each(['en', 'fr', 'ha', 'hi', 'sw'] as const)('%s plainly discloses observed public cloud calls with the existing fallback', language => {
    expect(locale(language).ui.publicInCloud).toBe('Public sample sent to the cloud model');
  });
  it.each(Object.entries({ en, fr, ha, hi, sw }))('%s supplies the app download and explanation directly', (language, translation) => {
    for (const key of ['getAndroidApp', 'downloadAndroid', 'androidInstallNote', 'releaseDetails', 'howItWorks', 'howTeach', 'howConfirm', 'howRead', 'sourceCode'] as const) {
      expect(Object.hasOwn(translation.ui, key), key).toBe(true);
      expect(translation.ui[key].trim(), key).not.toBe('');
      expect(translation.ui[key], key).not.toMatch(/[\u2014\ufffd?]/);
      if (language !== 'en') expect(translation.ui[key], key).not.toBe(en.ui[key]);
    }
  });
  it('explains client retirement and Admin restoration separately', () => {
    expect(en.ui).toMatchObject({
      templateRetired: 'Retired; needs Admin or quorum re-trust',
      adminRetired: 'Retired by an Admin. An Admin must restore it before you can join.',
      startRetiredQuorum: 'Start a new quorum',
    });
  });
  it('provides clear rescan and cached-template status labels', () => {
    expect(en.ui).toMatchObject({
      resyncRequired: "Scan the helper's setup code again. This saved setup cannot be used.",
      templatesSuspended: 'Paused', templatesQuarantined: 'Inactive', templatesUnchecked: 'Unchecked',
      readingSuspended: 'Reading suspended', storageBlockedTitle: 'Storage blocked',
      storageBlocked: 'Storage is blocked. Allow site storage, then try again.',
    });
  });
  it.each([
    { language: 'ha' as const, labels: ['An dakatar', 'Ba sa aiki', 'Ba a duba ba'] },
    { language: 'sw' as const, labels: ['Vimesitishwa', 'Havitumiki', 'Havijakaguliwa'] },
    { language: 'hi' as const, labels: ['रोके गए', 'निष्क्रिय', 'बिना जाँच'] },
    { language: 'fr' as const, labels: ['En pause', 'Inactifs', 'Non contrôlés'] },
  ])('$language uses compact health labels beside counts', ({ language, labels }) => {
    const ui = locale(language).ui;
    expect([ui.templatesSuspended, ui.templatesQuarantined, ui.templatesUnchecked]).toEqual(labels);
  });
  it('marks non-English language names for native checking too', () => {
    const source = readFileSync(new URL('../src/locales/index.ts', import.meta.url), 'utf8');
    for (const language of ['ha', 'sw', 'hi', 'fr']) {
      expect(source.split('\n').find(line => new RegExp(`^\\s+${language}:`).test(line))).toContain('// needs native check');
    }
  });
  for (const [language, translation] of Object.entries({ ha, sw, hi, fr })) {
    it(`${language} supplies every unknown-alert prompt, result, field and control directly`, () => {
      const keys = Object.keys(en.ui).filter(key => key.startsWith('unknown') || key.startsWith('slot') && key !== 'slotDirection');
      expect(keys).toContain('unknownConsent');
      expect(keys).toContain('unknownUnconfirmed');
      for (const key of [...keys, 'cancel', 'close']) expect(Object.hasOwn(translation.ui, key), key).toBe(true);
      expect(translation.ui.unknownConsent).not.toBe(en.ui.unknownConsent);
      expect(translation.ui.unknownUnconfirmed).not.toBe(en.ui.unknownUnconfirmed);
    });
    it(`${language} supplies retirement warnings and the quorum action without an English fallback`, () => {
      for (const key of ['templateRetired', 'adminRetired', 'startRetiredQuorum']) {
        const value = translation.ui[key as keyof typeof translation.ui];
        expect(value, key).toBeTruthy();
        expect(value, key).not.toBe(en.ui[key as keyof typeof en.ui]);
        expect(locale(language as 'ha' | 'sw' | 'hi' | 'fr').ui[key as keyof typeof en.ui]).toBe(value);
      }
    });
    it(`${language} supplies local pasted-message speech without an English fallback`, () => {
      const phrases: Readonly<Record<string, string>> = translation.speech;
      expect(phrases['pasted-message']).toBeTruthy();
      expect(phrases['pasted-message']).not.toBe('This message was pasted. Its sender cannot be checked.');
    });
    it(`${language} translates all 35 previously missing reader keys without fallback`, () => {
      for (const key of required) {
        const value = translation.ui[key as keyof typeof translation.ui];
        expect(value, key).toBeTruthy();
        expect(value, key).not.toBe(en.ui[key as keyof typeof en.ui]);
        expect(locale(language as 'ha' | 'sw' | 'hi' | 'fr').ui[key as keyof typeof en.ui]).toBe(value);
      }
    });
    it(`${language} marks every translated UI and speech string for native checking`, () => {
      const source = readFileSync(new URL(`../src/locales/${language}.ts`, import.meta.url), 'utf8');
      const entries = source.split('\n').filter(line => /^\s+(?:"[^"]+"|\w+):\s*"/.test(line));
      expect(entries.length).toBe(Object.keys(translation.ui).length + Object.keys(translation.speech).length);
      for (const entry of entries) expect(entry).toContain('// needs native check');
    });
    it(`${language} translates the new reader states, playback, privacy and setup copy`, () => {
      for (const key of added) {
        const value = translation.ui[key as keyof typeof translation.ui];
        expect(value, key).toBeTruthy();
        expect(value, key).not.toBe(en.ui[key as keyof typeof en.ui]);
        expect(locale(language as 'ha' | 'sw' | 'hi' | 'fr').ui[key as keyof typeof en.ui]).toBe(value);
      }
    });
  }
});

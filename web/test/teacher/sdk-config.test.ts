import { deleteApp, initializeApp } from 'firebase/app';
import { GenerativeModel, getAI, getGenerativeModel, InferenceMode } from 'firebase/ai';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TEXT_OPTIONS } from '../../src/teacher/nano';
import { createFirebaseTeacher } from '../../src/teacher/firebase';

const config = { projectId: 'demo-marra-web', apiKey: 'demo-marra-web-placeholder', authDomain: 'demo-marra-web.firebaseapp.com' };
afterEach(() => vi.unstubAllGlobals());

describe('real pinned Firebase SDK model construction', () => {
  it('blocks the real adapterless model before generateContent when the browser API disappears', async () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    const page: { top: unknown; LanguageModel?: { availability(): Promise<string> } } = { top: undefined };
    page.top = page;
    page.LanguageModel = { availability: async () => { delete page.LanguageModel; return 'available'; } };
    vi.stubGlobal('window', page);
    const generate = vi.spyOn(GenerativeModel.prototype, 'generateContent');
    const initialize = vi.spyOn(GenerativeModel.prototype, 'initializeDeviceModel');
    const app = initializeApp({ ...config, appId: '1:000000000000:web:demo-marra-web' }, 'teacher-config-adapterless-private');
    try {
      await expect(createFirebaseTeacher(app).complete('Private pasted alert', {})).rejects.toMatchObject({ reason: 'unavailable' });
      expect(page.LanguageModel).toBeUndefined();
      expect(initialize).not.toHaveBeenCalled();
      expect(generate).not.toHaveBeenCalled();
      expect(fetch).not.toHaveBeenCalled();
    } finally { generate.mockRestore(); initialize.mockRestore(); await deleteApp(app); }
  });
  it('requires appId even for ONLY_ON_DEVICE and performs no request while rejecting', async () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    const app = initializeApp(config, 'teacher-config-missing-app-id');
    try {
      expect(() => getGenerativeModel(getAI(app), { mode: InferenceMode.ONLY_ON_DEVICE, onDeviceParams: { createOptions: TEXT_OPTIONS } })).toThrow('appId');
      expect(fetch).not.toHaveBeenCalled();
    } finally { await deleteApp(app); }
  });
  it('accepts a nonsecret emulator placeholder appId without creating a native session or requesting the network', async () => {
    const fetch = vi.fn();
    const create = vi.fn();
    vi.stubGlobal('fetch', fetch);
    vi.stubGlobal('window', { LanguageModel: { create, availability: async () => 'available' } });
    const app = initializeApp({ ...config, appId: '1:000000000000:web:demo-marra-web' }, 'teacher-config-placeholder-app-id');
    try {
      expect(() => getGenerativeModel(getAI(app), { mode: InferenceMode.ONLY_ON_DEVICE, onDeviceParams: { createOptions: TEXT_OPTIONS } })).not.toThrow();
      expect(create).not.toHaveBeenCalled();
      expect(fetch).not.toHaveBeenCalled();
    } finally { await deleteApp(app); }
  });
});

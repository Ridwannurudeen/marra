import { deleteApp, initializeApp } from 'firebase/app';
import { getAI, getGenerativeModel, InferenceMode } from 'firebase/ai';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TEXT_OPTIONS } from '../../src/teacher/nano';

const config = { projectId: 'demo-marra-web', apiKey: 'demo-marra-web-placeholder', authDomain: 'demo-marra-web.firebaseapp.com' };
afterEach(() => vi.unstubAllGlobals());

describe('real pinned Firebase SDK model construction', () => {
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

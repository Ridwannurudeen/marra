import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { senderDigest } from '../../engine/ts/src/index';
import type { SenderPlan } from '../../engine/ts/src/index';
import type { LibraryItem } from '../src/data';
import type { ProofSheet } from '../src/data/proof';
import type { TemplateDocument } from '../src/data/protocol';
import { locale } from '../src/locales';
import { syntheticSnapshot } from './reader/fixture';

const source = vi.hoisted(() => ({
  listLibrary: vi.fn(), getContracts: vi.fn(), getProofSheet: vi.fn(), loadSetup: vi.fn(),
  getTemplate: vi.fn(), inspectContribution: vi.fn(), teacherAvailability: vi.fn(), prepareContribution: vi.fn(),
}));
vi.mock('../src/data', async () => ({
  ...await import('../src/data/errors'),
  initializeDataFirebase: () => ({ auth: {}, client: source }),
  signInGoogle: vi.fn(), signInReader: vi.fn(), createPracticeSession: vi.fn(),
}));
vi.mock('firebase/auth', () => ({ onAuthStateChanged: vi.fn(), signOut: vi.fn() }));
vi.mock('../src/storage', () => ({ loadSetup: source.loadSetup }));
vi.mock('../src/evidence', () => ({ readCalls: () => [], recordCall: vi.fn() }));
vi.mock('../src/teacher/nano', async original => ({
  ...await original<typeof import('../src/teacher/nano')>(), getTeacherAvailability: source.teacherAvailability,
}));
vi.mock('../src/teacher/firebase', () => ({ createFirebaseTeacher: vi.fn(), initializeTeacherDownload: vi.fn() }));
vi.mock('../src/teacher/contribution', () => ({ prepareTeacherContribution: source.prepareContribution }));

class DeskElement extends EventTarget {
  innerHTML = '';
  textContent = '';
  value = '';
  hidden = false;
  disabled = false;
  isConnected = true;
  insertAdjacentHTML(_position: string, html: string): void { this.innerHTML += html; }
  click(): void { this.dispatchEvent(new Event('click')); }
}

const ui = locale().ui;
const senderHash = await senderDigest('app:com.kite.bank');
const otherHash = await senderDigest('app:com.other.bank');
const digest = 'A'.repeat(64), rivalDigest = 'B'.repeat(64), hash = 'C'.repeat(64);
const pair = `${senderHash}:${digest}`, rivalPair = `${senderHash}:${rivalDigest}`, otherPair = `${otherHash}:${digest}`;
const credit: SenderPlan = { readingDigest: digest, typingDigest: 'D'.repeat(64), kind: 'credit', effect: 'credit', feeMode: 'none' };
const debit: SenderPlan = { ...credit, readingDigest: rivalDigest, kind: 'debit', effect: 'debit' };
const cases: { state: string; support: Record<string, number>; plans: Record<string, SenderPlan>; name: string; kind: string; verifiedNames?: Record<string, string[]> }[] = [
  { state: 'active with pending rivals', support: { [pair]: 2, [rivalPair]: 1, [otherPair]: 1 }, plans: { [pair]: credit, [rivalPair]: debit, [otherPair]: credit }, name: 'Kite Bank', kind: ui.moneyIn },
  { state: 'pending', support: { [pair]: 1 }, plans: { [pair]: credit }, name: ui.pending, kind: ui.pending },
  { state: 'conflicted', support: { [pair]: 2, [rivalPair]: 2 }, plans: { [pair]: credit, [rivalPair]: debit }, name: ui.pending, kind: ui.pending },
  { state: 'another sender active beside conflict', support: { [pair]: 2, [rivalPair]: 2, [otherPair]: 2 }, plans: { [pair]: credit, [rivalPair]: debit, [otherPair]: credit }, name: 'Other Bank', kind: ui.moneyIn },
  { state: 'active without a verified name', support: { [pair]: 2 }, plans: { [pair]: credit }, name: ui.pending, kind: ui.moneyIn, verifiedNames: {} },
];

beforeEach(() => { vi.resetModules(); vi.clearAllMocks(); source.loadSetup.mockResolvedValue(null); });
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

function mockDeskNodes(): (selector: string) => DeskElement {
  const nodes = new Map<string, DeskElement>();
  const node = (selector: string): DeskElement => {
    if (!nodes.has(selector)) nodes.set(selector, new DeskElement());
    return nodes.get(selector)!;
  };
  vi.stubGlobal('document', { querySelector: node, querySelectorAll: () => [] });
  return node;
}

describe.each([
  { route: '/library', input: '#known-hash', control: '#hash-lookup', event: 'submit', request: source.getTemplate },
  { route: '/proof', input: '#proof-hash', control: '#proof-form', event: 'submit', request: source.getProofSheet },
  { route: '/teacher', input: '#teacher-existing-hash', control: '#select-existing', event: 'click', request: source.inspectContribution },
])('entered template hashes on $route', ({ route, input, control, event, request }) => {
  it('accepts either ASCII case, shows uppercase, and refuses malformed hashes before lookup', async () => {
    const node = mockDeskNodes();
    source.teacherAvailability.mockResolvedValue('available');
    source.listLibrary.mockResolvedValue({ items: [], cursor: null });
    source.getContracts.mockResolvedValue({ languages: ['en'] });
    if (route === '/teacher') request.mockResolvedValue({ parent: { teacherCount: 1 }, retirement: 'active' });
    else request.mockRejectedValue(new Error('Fixture lookup'));
    vi.stubGlobal('window', { addEventListener: vi.fn() });
    vi.stubGlobal('location', { pathname: route, search: '' });
    const { showDesk } = await import('../src/desk');
    await showDesk(new DeskElement() as unknown as HTMLElement);
    const markup = node(route === '/teacher' ? '#teacher-body' : '#main').innerHTML;
    const pattern = markup.match(/<input[^>]*pattern="([^"]+)"/)?.[1];
    expect(pattern).toBeDefined();
    const htmlPattern = new RegExp('^(?:' + pattern + ')$');
    for (const invalid of ['a'.repeat(63), 'a'.repeat(65), 'g' + 'a'.repeat(63), '\uFB00' + 'a'.repeat(62)]) {
      expect(htmlPattern.test(invalid)).toBe(false);
      node(input).value = invalid;
      node(control).dispatchEvent(new Event(event));
    }
    const entered = ['0123abcdef'.repeat(6) + 'abcd', 'aB12'.repeat(16), '0F'.repeat(32)];
    for (const value of entered) {
      expect(htmlPattern.test(value)).toBe(true);
      node(input).value = value;
      node(control).dispatchEvent(new Event(event));
      await vi.waitFor(() => expect(request).toHaveBeenCalledWith(value.toUpperCase()));
      expect(node(input).value).toBe(value.toUpperCase());
    }
    expect(request.mock.calls).toEqual(entered.map(value => [value.toUpperCase()]));
    if (route === '/teacher') {
      for (const digit of ['d', 'e']) {
        let finish!: () => void;
        source.inspectContribution.mockImplementationOnce(() => new Promise((resolve, reject) => {
          finish = () => digit === 'd' ? resolve({ parent: { teacherCount: 1 }, retirement: 'active' }) : reject(new Error('Stale lookup'));
        }));
        node(input).value = digit.repeat(64);
        node(control).dispatchEvent(new Event(event));
        await vi.waitFor(() => expect(source.inspectContribution).toHaveBeenCalledWith(digit.toUpperCase().repeat(64)));
        node(input).value = 'f'.repeat(64);
        node(input).dispatchEvent(new Event('input'));
        node(input).value = digit.toUpperCase().repeat(64);
        node(input).dispatchEvent(new Event('input'));
        finish();
        await new Promise(resolve => setTimeout(resolve, 0));
        expect(node('#existing-status').textContent).toBe(ui.pasteNeedsListener);
        expect(node('#existing-status').innerHTML).toBe('');
      }
    }
  });
});

describe.each([
  { route: '/library', input: '#known-hash', control: '#hash-lookup', output: '#library-list', request: source.getTemplate },
  { route: '/proof', input: '#proof-hash', control: '#proof-form', output: '#proof-data', request: source.getProofSheet },
])('overlapping lookups on $route', ({ route, input, control, output, request }) => {
  it('clears a pending lookup on edit and cannot revive it by retyping the original hash', async () => {
    const node = mockDeskNodes();
    vi.stubGlobal('location', { pathname: route, search: '' });
    source.listLibrary.mockResolvedValue({ items: [], cursor: null });
    source.getContracts.mockResolvedValue({ languages: ['en'] });
    let fail!: () => void;
    request.mockImplementationOnce(() => new Promise((_resolve, reject) => { fail = () => reject(new Error('Edited lookup')); }));
    const { showDesk } = await import('../src/desk');
    await showDesk(new DeskElement() as unknown as HTMLElement);
    if (route === '/library') await vi.waitFor(() => expect(node(output).innerHTML).toContain(ui.emptyLibrary));
    const status = node(route === '/library' ? '#library-status' : output);
    node(input).value = hash;
    node(control).dispatchEvent(new Event('submit'));
    await vi.waitFor(() => expect(request).toHaveBeenCalledWith(hash));
    expect(status.innerHTML).toContain(ui.checking);
    for (const value of ['b'.repeat(64), hash]) {
      node(input).value = value;
      node(input).dispatchEvent(new Event('input'));
    }
    const afterEdit = status.innerHTML;
    fail();
    await new Promise(resolve => setTimeout(resolve, 0));
    expect(afterEdit).not.toContain(ui.checking);
    expect(status.innerHTML).toBe(afterEdit);
  });

  it.each(['success', 'error'])('keeps the newer result after an older timeout or %s', async settlement => {
    const node = mockDeskNodes();
    vi.stubGlobal('location', { pathname: route, search: '' });
    source.listLibrary.mockResolvedValue({ items: [], cursor: null });
    source.getContracts.mockResolvedValue({ languages: ['en'] });
    const timers = vi.spyOn(globalThis, 'setTimeout');
    const { showDesk } = await import('../src/desk');
    await showDesk(new DeskElement() as unknown as HTMLElement);
    if (route === '/library') await vi.waitFor(() => expect(node('#library-list').innerHTML).toContain(ui.emptyLibrary));
    timers.mockClear();
    const template: TemplateDocument = { revealed: true, trusted: true, teacherCount: 2, senderSupport: {}, senderPlans: {} };
    const result = (hash: string) => route === '/library' ? template : { hash, template, canonical: null, structuralAccounts: 2,
      teacherTrail: null, teacherTrailVisibility: 'owner-only', readings: [], hybrid: [] } satisfies ProofSheet;
    const first = 'A'.repeat(64), second = 'B'.repeat(64);
    let settle!: () => void;
    request.mockImplementationOnce(() => new Promise((resolve, reject) => {
      settle = () => settlement === 'success' ? resolve(result(first)) : reject(new Error('Earlier lookup failed'));
    })).mockResolvedValueOnce(result(second));
    node(input).value = first.toLowerCase();
    node(control).dispatchEvent(new Event('submit'));
    await vi.waitFor(() => expect(request).toHaveBeenCalledWith(first));
    const timeout = timers.mock.calls.find(([, ms]) => ms === 8000)?.[0];
    node(input).value = second.toLowerCase();
    node(input).dispatchEvent(new Event('input'));
    node(control).dispatchEvent(new Event('submit'));
    await vi.waitFor(() => expect(node(output).innerHTML).toContain(second));
    const latest = node(output).innerHTML;
    if (route === '/proof') {
      expect(timeout).toBeTypeOf('function');
      (timeout as () => void)();
    }
    settle();
    await new Promise(resolve => setTimeout(resolve, 0));
    expect(node(output).innerHTML).toBe(latest);
    expect(node('#library-status').innerHTML).not.toContain(ui.requestFailed);
    timers.mockRestore();
  });
});

it.each(['%0D', '%0A'])('rejects the decoded proof query containing %s before a lookup', async separator => {
  const node = mockDeskNodes();
  node('#proof-hash').value = hash;
  vi.stubGlobal('location', { pathname: '/proof', search: '?hash=' + hash.slice(0, 16) + separator + hash.slice(16) });
  const { showDesk } = await import('../src/desk');
  await showDesk(new DeskElement() as unknown as HTMLElement);
  expect(node('#proof-data').innerHTML).toContain(ui.invalidInput);
  expect(source.getProofSheet).not.toHaveBeenCalled();
});

it('shows released-template reading generation as Android only without browser inference evidence', async () => {
  const node = mockDeskNodes();
  node('#proof-hash').value = hash;
  vi.stubGlobal('location', { pathname: '/proof', search: `?hash=${hash}` });
  source.getProofSheet.mockResolvedValue({ hash, template: { revealed: true, trusted: true, teacherCount: 2,
    senderSupport: {}, senderPlans: {} }, canonical: null, structuralAccounts: 2, teacherTrail: null,
    teacherTrailVisibility: 'owner-only', readings: [], hybrid: [] } satisfies ProofSheet);
  source.getContracts.mockResolvedValue({ languages: ['en'] });
  const { showDesk } = await import('../src/desk');
  await showDesk(new DeskElement() as unknown as HTMLElement);
  await vi.waitFor(() => expect(node('#proof-data').innerHTML).toContain('<section class="hybrid">'));
  const row = node('#proof-data').innerHTML.match(new RegExp(`<tr><td>${ui.jobExplain}</td>[\\s\\S]*?</tr>`))?.[0];
  expect(row).toBeDefined();
  expect.soft(row).toContain('ONLY_ON_DEVICE');
  expect.soft(row).toContain('generated on Android only.');
  expect(row).toContain(`○ ${ui.notRecorded}`);
});

it('keeps a library hash result when the initial refresh times out and finishes late', async () => {
  const node = mockDeskNodes();
  vi.stubGlobal('location', { pathname: '/library', search: '' });
  const timers = vi.spyOn(globalThis, 'setTimeout');
  let finish!: () => void;
  source.listLibrary.mockImplementationOnce(() => new Promise(resolve => { finish = () => resolve({ items: [], cursor: null }); }));
  source.getContracts.mockResolvedValue({ languages: ['en'] });
  source.getTemplate.mockResolvedValue({ revealed: true, trusted: true, teacherCount: 2, senderSupport: {}, senderPlans: {} });
  const { showDesk } = await import('../src/desk');
  await showDesk(new DeskElement() as unknown as HTMLElement);
  await vi.waitFor(() => expect(source.listLibrary).toHaveBeenCalledOnce());
  const timeout = timers.mock.calls.find(([, ms]) => ms === 8000)?.[0];
  expect(timeout).toBeTypeOf('function');
  node('#known-hash').value = hash.toLowerCase();
  node('#hash-lookup').dispatchEvent(new Event('submit'));
  await vi.waitFor(() => expect(node('#library-list').innerHTML).toContain(hash));
  (timeout as () => void)();
  expect(node('#library-status').innerHTML).toBe('');
  finish();
  await new Promise(resolve => setTimeout(resolve, 0));
  expect(node('#library-list').innerHTML).toContain(hash);
  timers.mockRestore();
});

it.each([
  { mode: 'dev', dev: true, visible: true, project: undefined, footer: 'marra-dev-r80' },
  { mode: 'production', dev: true, visible: false, project: undefined, footer: 'marra-dev-r80' },
  { mode: 'emulator', dev: true, visible: false, project: 'marra-aad9c', footer: ui.local },
  { mode: 'dev', dev: false, visible: false, project: undefined, footer: 'marra-dev-r80' },
  { mode: 'production', dev: false, visible: false, project: 'marra-aad9c', footer: 'marra-aad9c' },
])('shows the selected project $footer and the dev badge only in development', async ({ mode, dev, visible, project, footer }) => {
  vi.stubEnv('VITE_FIREBASE_MODE', mode);
  vi.stubEnv('VITE_FIREBASE_PROJECT_ID', project);
  vi.stubEnv('DEV', dev);
  const nodes = new Map<string, DeskElement>([
    '#main', '#sign-in', '#account-chip', '#sign-out', '#teacher-body',
  ].map(selector => [selector, new DeskElement()]));
  source.teacherAvailability.mockResolvedValue('unavailable');
  vi.stubGlobal('document', { querySelector: (selector: string) => nodes.get(selector) ?? null, querySelectorAll: () => [] });
  vi.stubGlobal('location', { pathname: '/teacher', search: '' });
  const { showDesk } = await import('../src/desk');
  const app = new DeskElement();
  await showDesk(app as unknown as HTMLElement);
  const header = app.innerHTML.match(/<header class="desk-header">[\s\S]*?<\/header>/)?.[0];
  expect(header).toBeDefined();
  expect(header!.includes('<span class="badge">DEV project</span>')).toBe(visible);
  expect(app.innerHTML).toContain(`<footer class="desk-footer"><span>${footer}</span>`);
});

describe.each([
  { route: '/library', output: '#library-list', loaded: '<bdi', showsKind: true },
  { route: '/proof', output: '#proof-data', loaded: '<section class="hybrid">', showsKind: true },
  { route: '/setup', output: '#template-options', loaded: '<bdi', showsKind: false },
])('desk sender status on $route', ({ route, output, loaded, showsKind }) => {
  it.each(cases)('shows only $state', async ({ support, plans, name, kind, verifiedNames }) => {
    const nodes = new Map<string, DeskElement>([
      '#main', '#sign-in', '#account-chip', '#sign-out', '#refresh', '#more-library', '#hash-lookup', '#known-hash',
      '#library-status', '#library-updated', '#library-list', '#proof-hash', '#proof-form', '#proof-data',
      '#refresh-setup', '#more-setup', '#reader-language', '#setup-form', '#setup-status', '#template-options',
    ].map(selector => [selector, new DeskElement()]));
    nodes.get('#proof-hash')!.value = hash;
    vi.stubGlobal('document', { querySelector: (selector: string) => nodes.get(selector) ?? null, querySelectorAll: () => [] });
    vi.stubGlobal('location', { pathname: route, search: route === '/proof' ? `?hash=${hash}` : '' });
    const template: TemplateDocument = { revealed: true, trusted: true, teacherCount: 6, senderSupport: support, senderPlans: plans };
    const item: LibraryItem = { hash, template };
    const sheet: ProofSheet = { hash, template, canonical: null, structuralAccounts: 6, teacherTrail: null,
      teacherTrailVisibility: 'owner-only', readings: [], hybrid: [] };
    source.listLibrary.mockResolvedValue({ items: [item], cursor: null });
    source.getProofSheet.mockResolvedValue(sheet);
    source.getContracts.mockResolvedValue({ languages: ['en'], verifiedSenderNames: verifiedNames ?? { 'app:com.kite.bank': ['Kite Bank'], 'app:com.other.bank': ['Other Bank'] } });
    const { showDesk } = await import('../src/desk');
    await showDesk(new DeskElement() as unknown as HTMLElement);
    await vi.waitFor(() => expect(nodes.get(output)!.innerHTML).toContain(loaded));
    const html = nodes.get(output)!.innerHTML;
    if (route === '/proof') expect(html).toContain(`<p>${name} · ${kind} · 6 ${ui.accountsAgreed}</p>`);
    else expect(html).toContain(`<bdi${route === '/library' ? ' dir="auto"' : ''}>${name}</bdi>`);
    if (showsKind) expect(html).toContain(route === '/library' ? `</svg>${kind}</p>` : kind);
    expect(html).not.toContain(ui.moneyOut);
    if (name !== 'Kite Bank') expect(html).not.toContain('Kite Bank');
    if (name !== 'Other Bank') expect(html).not.toContain('Other Bank');
    if (kind === ui.pending) expect(html).not.toContain(ui.moneyIn);
    if (route === '/library' && kind === ui.pending) expect(html).not.toContain('coin-arrow');
    expect(html).not.toContain('app:com.kite.bank');
    expect(html).not.toContain(pair);
  });
});

it('labels library language chips without inventing a per-language state', async () => {
  const nodes = new Map<string, DeskElement>([
    '#main', '#sign-in', '#account-chip', '#sign-out', '#refresh', '#more-library', '#hash-lookup', '#known-hash',
    '#library-status', '#library-updated', '#library-list',
  ].map(selector => [selector, new DeskElement()]));
  vi.stubGlobal('document', { querySelector: (selector: string) => nodes.get(selector) ?? null, querySelectorAll: () => [] });
  vi.stubGlobal('location', { pathname: '/library', search: '' });
  const template: TemplateDocument = { revealed: true, trusted: true, teacherCount: 6, senderSupport: { [pair]: 2 }, senderPlans: { [pair]: credit } };
  source.listLibrary.mockResolvedValue({ items: [{ hash, template }], cursor: null });
  source.getContracts.mockResolvedValue({ languages: ['en', 'fr', 'hi'], verifiedSenderNames: { 'app:com.kite.bank': ['Kite Bank'] } });
  const { showDesk } = await import('../src/desk');
  const { languageNames } = await import('../src/locales');
  await showDesk(new DeskElement() as unknown as HTMLElement);
  await vi.waitFor(() => expect(nodes.get('#library-list')!.innerHTML).toContain('language-chip'));
  const chips = nodes.get('#library-list')!.innerHTML.match(/<button type="button" class="plain language-chip"[\s\S]*?<\/button>/g)!;
  expect(chips.map(chip => chip.match(/data-sample-language="(\w+)"/)![1])).toEqual(['en', 'hi', 'fr']);
  for (const [index, language] of (['en', 'hi', 'fr'] as const).entries()) {
    expect(chips[index].endsWith(`</svg>${languageNames[language]}</button>`)).toBe(true);
    expect(chips[index]).not.toContain('<small>');
    expect(chips[index]).not.toContain(ui.pending);
  }
});

it('labels suspended cached templates while keeping active cached kinds', async () => {
  const snapshot = await syntheticSnapshot();
  const other = await syntheticSnapshot(true);
  snapshot.templates.push(...other.templates);
  snapshot.bindings.push(...other.bindings);
  const nodes = new Map<string, DeskElement>([
    '#main', '#sign-in', '#account-chip', '#sign-out', '#refresh', '#more-library', '#hash-lookup', '#known-hash',
    '#library-status', '#library-updated', '#library-list',
  ].map(selector => [selector, new DeskElement()]));
  source.loadSetup.mockResolvedValue({ setup: { version: 'MARRA-SETUP-B', namespace: 'production', language: 'en', snapshot },
    savedAt: snapshot.generatedAt, health: { quarantined: [], suspended: [{ hash: snapshot.templates[0].hash, reason: 'not-ready' }], unchecked: [] } });
  source.listLibrary.mockRejectedValue(new Error('Offline'));
  vi.stubGlobal('document', { querySelector: (selector: string) => nodes.get(selector) ?? null, querySelectorAll: () => [] });
  vi.stubGlobal('location', { pathname: '/library', search: '' });
  const { showDesk } = await import('../src/desk');
  await showDesk(new DeskElement() as unknown as HTMLElement);
  await vi.waitFor(() => expect(nodes.get('#library-status')!.innerHTML).toContain(ui.requestFailed));
  const rows = nodes.get('#library-list')!.innerHTML.match(/<li class="template-row">[\s\S]*?<\/li>/g)!;
  expect(rows).toHaveLength(2);
  expect(rows[0]).toContain('<p>Reading suspended</p>');
  expect(rows[0]).not.toContain('<p>debit</p>');
  expect(rows[1]).toContain('<p>debit</p>');
});

it.each([
  { admin: false, warning: ui.templateRetired },
  { admin: true, warning: ui.adminRetired },
])('shows the retirement recovery warning for Admin marker $admin', async ({ admin, warning }) => {
  const nodes = new Map<string, DeskElement>([
    '#main', '#sign-in', '#account-chip', '#sign-out', '#proof-hash', '#proof-form', '#proof-data',
  ].map(selector => [selector, new DeskElement()]));
  nodes.get('#proof-hash')!.value = hash.toLowerCase();
  vi.stubGlobal('document', { querySelector: (selector: string) => nodes.get(selector) ?? null, querySelectorAll: () => [] });
  vi.stubGlobal('location', { pathname: '/proof', search: `?hash=${hash.toLowerCase()}` });
  const { TemplateRetiredError } = await import('../src/data');
  const error = new TemplateRetiredError(admin);
  error.message = 'Unlocalized retirement error';
  source.getProofSheet.mockRejectedValue(error);
  source.getContracts.mockResolvedValue({ languages: ['en'] });
  const { showDesk } = await import('../src/desk');
  await showDesk(new DeskElement() as unknown as HTMLElement);
  await vi.waitFor(() => expect(nodes.get('#proof-data')!.innerHTML).toContain(warning));
  expect(source.getProofSheet).toHaveBeenCalledWith(hash);
  expect(nodes.get('#proof-data')!.innerHTML).toContain('role="status"');
  expect(nodes.get('#proof-data')!.innerHTML).toContain('class="status warning"');
  expect(nodes.get('#proof-data')!.innerHTML).not.toContain(ui.requestFailed);
  expect(nodes.get('#proof-data')!.innerHTML).not.toContain(error.message);
});

it.each([
  { label: 'fresh client retirement', admin: false, phase: 'retired', canCommit: true },
  { label: 'existing retired membership', admin: false, phase: 'retired', canCommit: false },
  { label: 'pending commitment', admin: false, phase: 'waiting', canCommit: true },
  { label: 'revealed commitment', admin: false, phase: 'revealed', canCommit: true },
  { label: 'Admin retirement', admin: true, phase: 'retired', canCommit: false },
])('$label exposes only its eligible contribution actions', async ({ admin, phase, canCommit }) => {
  const nodes = new Map<string, DeskElement>([
    '#main', '#sign-in', '#account-chip', '#sign-out', '#teacher-body', '#teacher-samples', '#teacher-existing-hash',
    '#select-existing', '#existing-status', '#cancel-nano', '#teacher-form', '#prepare', '#teacher-result',
    '#kept-alerts', '#kept-values', '#contribute', '#contribution-status', '#start-retired-quorum',
  ].map(selector => [selector, new DeskElement()]));
  nodes.get('#teacher-existing-hash')!.value = hash;
  source.teacherAvailability.mockResolvedValue('available');
  const { TemplateRetiredError } = await import('../src/data');
  if (admin) source.inspectContribution.mockRejectedValue(new TemplateRetiredError(true));
  else source.inspectContribution.mockResolvedValue({ parent: null, teacher: null, retirement: 'unreadable' });
  source.getTemplate.mockRejectedValue(new Error('Parent is unreadable'));
  const inspect = vi.fn(async () => ({ phase, count: phase === 'retired' ? null : 1, canCommit, canVote: false }));
  const commit = vi.fn(async () => ({ phase: 'committed', count: 1, canCommit: false, canVote: true }));
  source.prepareContribution.mockResolvedValue({
    prepared: { hash, canonical: 'public template', anchors: ['public ', ' template'], typing: { slots: ['amount'] } },
    copiedValueCount: 0, inferenceSource: 'on_device', inspect, commit,
  });
  vi.stubGlobal('window', { addEventListener: vi.fn() });
  vi.stubGlobal('document', { querySelector: (selector: string) => nodes.get(selector) ?? null, querySelectorAll: () => [] });
  vi.stubGlobal('location', { pathname: '/teacher', search: '' });
  const { showDesk } = await import('../src/desk');
  await showDesk(new DeskElement() as unknown as HTMLElement);
  nodes.get('#select-existing')!.click();
  if (admin) {
    await vi.waitFor(() => expect(nodes.get('#existing-status')!.innerHTML).toContain(ui.adminRetired));
    expect(source.prepareContribution).not.toHaveBeenCalled();
  } else {
    await vi.waitFor(() => expect(nodes.get('#existing-status')!.textContent).toBe(ui.templateRetired));
    nodes.get('#prepare')!.click();
    await vi.waitFor(() => expect(nodes.get('#teacher-result')!.innerHTML).toContain(ui.reviewLookup));
    expect(source.prepareContribution.mock.calls[0][3]).toBe(hash);
    nodes.get('#contribute')!.click();
    await vi.waitFor(() => expect(nodes.get('#teacher-result')!.innerHTML).toContain(phase === 'retired' ? ui.templateRetired : phase === 'waiting' ? ui.waiting : ui.reveal));
    expect(nodes.get('#teacher-result')!.innerHTML).toContain(canCommit ? ui.commitPrepared : ui.reviewLookup);
    expect(nodes.get('#teacher-result')!.innerHTML).not.toContain('null');
    expect(nodes.get('#contribute')!.disabled).toBe(false);
    expect(inspect).toHaveBeenCalledOnce();
    const canStart = phase === 'retired' && canCommit;
    expect(nodes.get('#teacher-result')!.innerHTML.includes('id="start-retired-quorum"')).toBe(canStart);
    if (canStart) {
      expect(nodes.get('#teacher-result')!.innerHTML).toContain(ui.startRetiredQuorum);
      nodes.get('#start-retired-quorum')!.click();
      await vi.waitFor(() => expect(commit).toHaveBeenCalledWith(true));
      expect(commit).toHaveBeenCalledOnce();
      await vi.waitFor(() => expect(nodes.get('#teacher-result')!.innerHTML).toContain(ui.committedShape));
      expect(nodes.get('#teacher-result')!.innerHTML).not.toContain('id="start-retired-quorum"');
    } else expect(commit).not.toHaveBeenCalled();
  }
  expect(source.inspectContribution).toHaveBeenCalledWith(hash);
  expect(source.getTemplate).not.toHaveBeenCalled();
});

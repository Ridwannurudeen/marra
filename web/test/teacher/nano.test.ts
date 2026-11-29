import { afterEach, describe, expect, it, vi } from 'vitest';
import { getTeacherAvailability, NanoTeacher, TeacherError, TEXT_OPTIONS } from '../../src/teacher/nano';
import type { NanoSession, TeacherHost, TeacherStage } from '../../src/teacher/nano';

const host = (state = 'available'): TeacherHost => ({ topLevel: true, LanguageModel: { availability: vi.fn().mockResolvedValue(state) } });
const session = (source = 'on_device'): NanoSession => ({ initialize: vi.fn().mockResolvedValue(undefined), generate: vi.fn().mockResolvedValue({ text: '{}', inferenceSource: source }), destroy: vi.fn() });
afterEach(() => vi.useRealTimers());

describe('safe teacher diagnostics', () => {
  const stages: TeacherStage[] = ['OTP', 'SOURCE', 'CATEGORY', 'TYPING', 'EXTRACTION', 'VALIDATION', 'ENGINE'];
  const reasons = ['unavailable', 'timeout', 'source', 'response', 'cancelled', 'download'] as const;

  it.each(stages)('adds the %s stage and check only in dev mode', stage => {
    const error = new TeacherError('response', undefined, stage, 'response-keys');
    expect(error.statusMessage('Existing localized text.', true)).toBe(`Existing localized text. (${stage} / response-keys)`);
    expect(error.statusMessage('Existing localized text.', false)).toBe('Existing localized text.');
  });

  it.each(stages)('shows %s without a check when no check is supplied', stage => {
    const error = new TeacherError('response', undefined, stage);
    expect(error.statusMessage('Existing localized text.', true)).toBe(`Existing localized text. (${stage})`);
  });

  it.each(reasons)('preserves %s text with no stage metadata', reason => {
    const error = new TeacherError(reason);
    expect(error.statusMessage('Existing localized text.', true)).toBe('Existing localized text.');
    expect(error.statusMessage('Existing localized text.', false)).toBe('Existing localized text.');
    expect(error.reason).toBe(reason);
    expect(error.message).toBe(reason);
  });

  it('never shows a check without a stage', () => {
    const error = new TeacherError('response', undefined, undefined, 'response-keys');
    expect(error.statusMessage('Existing localized text.', true)).toBe('Existing localized text.');
  });

  it.each([true, false])('keeps inference source and nested cause private with debug=%s', debug => {
    const cause = new Error('Fictional private response containing FictionalToken');
    const error = new TeacherError('source', 'FictionalPrivateSource', 'TYPING', 'typing', { cause });
    expect(error.cause).toBe(cause);
    expect(error.inferenceSource).toBe('FictionalPrivateSource');
    expect(error.statusMessage('Existing localized text.', debug)).toBe(debug
      ? 'Existing localized text. (TYPING / typing)' : 'Existing localized text.');
  });
});

describe('B1 fail-closed Nano transport', () => {
  it('preserves a download already in progress for the UI', async () => {
    expect(await getTeacherAvailability(host('downloading'))).toBe('downloading');
  });
  it('creates no AI Logic model when LanguageModel is absent', async () => {
    const factory = vi.fn(() => session());
    await expect(new NanoTeacher(factory, () => ({ topLevel: true })).complete('private', {})).rejects.toMatchObject({ reason: 'unavailable' });
    expect(factory).not.toHaveBeenCalled();
  });
  it.each(['unavailable', 'downloading', 'downloadable'])('creates no model when availability is %s', async state => {
    const factory = vi.fn(() => session());
    await expect(new NanoTeacher(factory, () => host(state)).complete('private', {})).rejects.toMatchObject({ reason: 'unavailable' });
    expect(factory).not.toHaveBeenCalled();
  });
  it('refuses frames and workers', async () => {
    expect(await getTeacherAvailability({ ...host(), topLevel: false })).toBe('unavailable');
  });
  it('checks exact text-only options before creating the model', async () => {
    const capability = host();
    const current = session();
    const factory = vi.fn(() => {
      expect(capability.LanguageModel!.availability).toHaveBeenCalledWith(TEXT_OPTIONS);
      return current;
    });
    expect((await new NanoTeacher(factory, () => capability).complete('private', {})).inferenceSource).toBe('on_device');
    expect(current.destroy).toHaveBeenCalledOnce();
  });
  it.each(['in_cloud', 'ON_DEVICE', '', 'unknown'])('discards inferenceSource %s without retry', async source => {
    const factory = vi.fn(() => session(source));
    await expect(new NanoTeacher(factory, () => host()).complete('private', {})).rejects.toMatchObject({ reason: 'source', inferenceSource: source });
    expect(factory).toHaveBeenCalledOnce();
  });
  it('retries one stalled call after 60 s on a fresh session', async () => {
    vi.useFakeTimers();
    const first = session();
    first.generate = vi.fn(() => new Promise<never>(() => {}));
    const second = session();
    const factory = vi.fn().mockReturnValueOnce(first).mockReturnValueOnce(second);
    const result = new NanoTeacher(factory, () => host()).complete('private', {});
    await vi.advanceTimersByTimeAsync(60_000);
    expect((await result).inferenceSource).toBe('on_device');
    expect(factory).toHaveBeenCalledTimes(2);
    expect(first.destroy).toHaveBeenCalledOnce();
    expect(second.destroy).toHaveBeenCalledOnce();
  });
  it('shares each attempt deadline between availability and generation', async () => {
    vi.useFakeTimers();
    const first = session();
    first.generate = vi.fn(() => new Promise<never>(() => {}));
    const capability = host();
    capability.LanguageModel!.availability = vi.fn().mockImplementationOnce(() => new Promise(resolve => setTimeout(() => resolve('available'), 40_000))).mockResolvedValue('available');
    const factory = vi.fn().mockReturnValueOnce(first).mockReturnValueOnce(session());
    const result = new NanoTeacher(factory, () => capability).complete('private', {});
    await vi.advanceTimersByTimeAsync(60_000);
    expect(factory).toHaveBeenCalledTimes(2);
    expect((await result).inferenceSource).toBe('on_device');
    expect(first.destroy).toHaveBeenCalledOnce();
  });
  it('bounds initialization stalls and never prompts on the timed-out session later', async () => {
    vi.useFakeTimers();
    let release: (() => void) | undefined;
    const first = session();
    first.initialize = vi.fn(() => new Promise<void>(resolve => { release = resolve; }));
    const result = new NanoTeacher(vi.fn().mockReturnValueOnce(first).mockReturnValueOnce(session()), () => host()).complete('private', {});
    await vi.advanceTimersByTimeAsync(60_000);
    await result;
    release?.();
    await vi.advanceTimersByTimeAsync(0);
    expect(first.generate).not.toHaveBeenCalled();
    expect(first.destroy).toHaveBeenCalledOnce();
  });
  it('stops after exactly two timed-out calls', async () => {
    vi.useFakeTimers();
    const factory = vi.fn(() => ({ ...session(), generate: () => new Promise<never>(() => {}) }));
    const assertion = expect(new NanoTeacher(factory, () => host()).complete('private', {})).rejects.toMatchObject({ reason: 'timeout' });
    await vi.advanceTimersByTimeAsync(120_000);
    await assertion;
    expect(factory).toHaveBeenCalledTimes(2);
  });
  it('cancels immediately and does not retry', async () => {
    const controller = new AbortController();
    const current = session();
    current.generate = vi.fn(() => new Promise<never>(() => {}));
    const result = new NanoTeacher(() => current, () => host()).complete('private', {}, controller.signal);
    const assertion = expect(result).rejects.toMatchObject({ reason: 'cancelled' });
    controller.abort();
    await assertion;
  });
});

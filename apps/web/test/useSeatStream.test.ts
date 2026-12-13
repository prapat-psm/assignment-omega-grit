import type { SeatChangeEvent } from '@omega/shared';
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { POLL_EVERY_MS, useSeatStream } from '@/hooks/useSeatStream';

/** Just enough of EventSource to drive the hook by hand. */
class FakeEventSource {
  static readonly CONNECTING = 0;
  static readonly OPEN = 1;
  static readonly CLOSED = 2;
  static last: FakeEventSource;
  readyState = FakeEventSource.CONNECTING;
  closed = false;
  private listeners = new Map<string, Set<(e: MessageEvent | Event) => void>>();

  constructor(readonly url: string) {
    FakeEventSource.last = this;
  }
  addEventListener(type: string, fn: (e: MessageEvent | Event) => void) {
    const set = this.listeners.get(type) ?? new Set();
    set.add(fn);
    this.listeners.set(type, set);
  }
  close() {
    this.closed = true;
    this.readyState = FakeEventSource.CLOSED;
  }
  emit(type: string, data?: string) {
    if (type === 'open') this.readyState = FakeEventSource.OPEN;
    const event = data === undefined ? new Event(type) : new MessageEvent(type, { data });
    act(() => this.listeners.get(type)?.forEach((fn) => fn(event)));
  }
  /** Network blip: the browser keeps the source and retries by itself. */
  drop() {
    this.readyState = FakeEventSource.CONNECTING;
    this.emit('error');
  }
  /** Non-200 answer (e.g. 500 when realtime is down): the browser gives up for good. */
  fail() {
    this.readyState = FakeEventSource.CLOSED;
    this.emit('error');
  }
}

const CHANGE: SeatChangeEvent = {
  eventId: '00000000-0000-4000-8000-0000000000e1',
  seatIds: ['00000000-0000-4000-8000-00000000a001'],
  status: 'held',
};

function setup() {
  const onChange = vi.fn();
  const refetch = vi.fn();
  const hook = renderHook(() => useSeatStream('neon-tide', onChange, refetch));
  return { onChange, refetch, hook, source: FakeEventSource.last };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('EventSource', FakeEventSource);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('useSeatStream', () => {
  it('listens to the event stream through the /api proxy and passes seat changes on', () => {
    const { onChange, hook, source } = setup();
    expect(source.url).toBe('/api/events/neon-tide/stream');

    source.emit('open');
    source.emit('seat', JSON.stringify(CHANGE));

    expect(onChange).toHaveBeenCalledWith(CHANGE);
    expect(hook.result.current.live).toBe(true);
  });

  it('ignores a seat message that is not a seat change', () => {
    const { onChange, source } = setup();
    source.emit('seat', '{not json');
    source.emit('seat', JSON.stringify({ eventId: 'x' }));
    expect(onChange).not.toHaveBeenCalled();
  });

  it('falls back to refetching every 5 s when the stream fails (e.g. 500)', () => {
    const { refetch, hook, source } = setup();

    source.fail();
    expect(hook.result.current.live).toBe(false);
    act(() => vi.advanceTimersByTime(POLL_EVERY_MS - 1));
    expect(refetch).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(1));
    expect(refetch).toHaveBeenCalledTimes(1);
    act(() => vi.advanceTimersByTime(POLL_EVERY_MS));
    expect(refetch).toHaveBeenCalledTimes(2);
    expect(source.closed).toBe(true);
  });

  it('reloads the seats on the first open: the server-rendered seats may already be old', () => {
    const { refetch, source } = setup();
    source.emit('open');
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it('reloads the seats again when the stream reconnects, then stops polling', () => {
    const { refetch, hook, source } = setup();
    source.emit('open');

    source.drop();
    source.emit('open');

    expect(refetch).toHaveBeenCalledTimes(2);
    expect(hook.result.current.live).toBe(true);
    act(() => vi.advanceTimersByTime(POLL_EVERY_MS * 3));
    expect(refetch).toHaveBeenCalledTimes(2);
  });

  it('reloads the seats when the demo data is reset', () => {
    const { refetch, source } = setup();
    source.emit('open');
    refetch.mockClear();
    source.emit('reset', '{}');
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it('closes the stream and stops polling on unmount', () => {
    const { refetch, hook, source } = setup();
    source.fail();
    hook.unmount();
    act(() => vi.advanceTimersByTime(POLL_EVERY_MS * 2));
    expect(refetch).not.toHaveBeenCalled();
    expect(source.closed).toBe(true);
  });
});

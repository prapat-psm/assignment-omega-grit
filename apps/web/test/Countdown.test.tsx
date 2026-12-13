import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Countdown } from '@/components/Countdown';

// Client clock: 12:00:00Z. Server clock in the hold response may differ.
const CLIENT_NOW = new Date('2027-01-01T12:00:00.000Z');
const timer = () => screen.getByRole('timer');

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(CLIENT_NOW);
});
afterEach(() => vi.useRealTimers());

describe('Countdown', () => {
  it('shows 10:00 for a fresh hold even when the client clock is 2 minutes behind', () => {
    // Server says "now" is 12:02 and the hold ends at 12:12: 10 minutes left, not 12.
    render(
      <Countdown
        serverNow="2027-01-01T12:02:00.000Z"
        expiresAt="2027-01-01T12:12:00.000Z"
        onExpire={vi.fn()}
      />,
    );
    expect(timer()).toHaveTextContent('10:00');
  });

  it('counts down every second', () => {
    render(
      <Countdown
        serverNow="2027-01-01T12:00:00.000Z"
        expiresAt="2027-01-01T12:10:00.000Z"
        onExpire={vi.fn()}
      />,
    );
    act(() => vi.advanceTimersByTime(18_000));
    expect(timer()).toHaveTextContent('09:42');
  });

  it('calls onExpire exactly once when time runs out', () => {
    const onExpire = vi.fn();
    render(
      <Countdown
        serverNow="2027-01-01T12:00:00.000Z"
        expiresAt="2027-01-01T12:10:00.000Z"
        onExpire={onExpire}
      />,
    );
    act(() => vi.advanceTimersByTime(599_000));
    expect(onExpire).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(30_000));
    expect(onExpire).toHaveBeenCalledTimes(1);
    expect(timer()).toHaveTextContent('00:00');
    expect(timer()).toHaveAttribute('data-tone', 'expired');
  });

  it('switches to the warning tone under 60 seconds', () => {
    render(
      <Countdown
        serverNow="2027-01-01T12:00:00.000Z"
        expiresAt="2027-01-01T12:01:01.000Z"
        onExpire={vi.fn()}
      />,
    );
    expect(timer()).toHaveAttribute('data-tone', 'normal');
    act(() => vi.advanceTimersByTime(2_000));
    expect(timer()).toHaveAttribute('data-tone', 'warning');
  });

  it('expires on mount when the hold is already over', () => {
    const onExpire = vi.fn();
    render(
      <Countdown
        serverNow="2027-01-01T12:10:00.000Z"
        expiresAt="2027-01-01T12:10:00.000Z"
        onExpire={onExpire}
      />,
    );
    act(() => vi.advanceTimersByTime(0));
    expect(onExpire).toHaveBeenCalledTimes(1);
  });

  it('announces minutes left, not every second, to screen readers', () => {
    render(
      <Countdown
        serverNow="2027-01-01T12:00:00.000Z"
        expiresAt="2027-01-01T12:10:00.000Z"
        onExpire={vi.fn()}
      />,
    );
    const live = screen.getByText('เหลือเวลา 10 นาที');
    expect(live).toHaveAttribute('aria-live', 'polite');
    act(() => vi.advanceTimersByTime(30_000));
    expect(live).toHaveTextContent('เหลือเวลา 10 นาที');
    act(() => vi.advanceTimersByTime(31_000));
    expect(live).toHaveTextContent('เหลือเวลา 9 นาที');
  });
});

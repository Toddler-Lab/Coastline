import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { ProgressLine, navigationProgress } from './progress-line';

afterEach(() => {
  cleanup();
  navigationProgress.reset();
});

describe('ProgressLine', () => {
  it('is hidden and silent while nothing is pending', () => {
    render(<ProgressLine />);
    expect(screen.getByTestId('progress-line').getAttribute('data-state')).toBe('idle');
    expect(screen.getByRole('status').textContent).toBe('');
  });

  it('runs and announces loading while a navigation is pending', () => {
    render(<ProgressLine />);
    act(() => navigationProgress.start());
    expect(screen.getByTestId('progress-line').getAttribute('data-state')).toBe('loading');
    expect(screen.getByRole('status').textContent).toMatch(/Loading/);
  });

  it('finishes only when every pending source has stopped', () => {
    render(<ProgressLine />);
    act(() => {
      navigationProgress.start();
      navigationProgress.start();
      navigationProgress.stop();
    });
    expect(screen.getByTestId('progress-line').getAttribute('data-state')).toBe('loading');
    act(() => navigationProgress.stop());
    expect(screen.getByTestId('progress-line').getAttribute('data-state')).toBe('done');
  });

  it('never counts below zero', () => {
    act(() => navigationProgress.stop());
    expect(navigationProgress.pending()).toBe(0);
  });
});

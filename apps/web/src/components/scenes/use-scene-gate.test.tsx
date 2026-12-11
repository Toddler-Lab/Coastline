import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { useRef } from 'react';
import { useSceneGate } from './use-scene-gate';

function Probe() {
  const ref = useRef<HTMLDivElement | null>(null);
  const state = useSceneGate(ref);
  return (
    <div ref={ref} data-testid="scene">
      {state}
    </div>
  );
}

let intersect: ((visible: boolean) => void) | null = null;

class FakeObserver {
  constructor(private cb: IntersectionObserverCallback) {
    intersect = (visible) =>
      this.cb(
        [{ isIntersecting: visible } as IntersectionObserverEntry],
        this as unknown as IntersectionObserver,
      );
  }
  observe() {}
  disconnect() {}
}

function stubWebgl(available: boolean) {
  vi.stubGlobal('WebGLRenderingContext', class {});
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
    () => (available ? ({} as RenderingContext) : null) as never,
  );
}

/** Lets the after-first-paint callbacks (frame, then idle or timeout) run. */
async function afterPaint() {
  await act(async () => {
    vi.runAllTimers();
  });
}

describe('useSceneGate', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('IntersectionObserver', FakeObserver);
    intersect = null;
    document.documentElement.classList.remove('lite');
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    document.documentElement.classList.remove('lite');
  });

  it('is off in lite mode and never creates a scene', async () => {
    stubWebgl(true);
    document.documentElement.classList.add('lite');
    render(<Probe />);
    await afterPaint();
    expect(screen.getByTestId('scene').textContent).toContain('off');
    expect(intersect).toBeNull();
  });

  it('is off without WebGL', async () => {
    stubWebgl(false);
    render(<Probe />);
    await afterPaint();
    expect(screen.getByTestId('scene').textContent).toContain('off');
  });

  it('waits for first paint and the viewport, then stays ready', async () => {
    stubWebgl(true);
    render(<Probe />);
    expect(screen.getByTestId('scene').textContent).toContain('waiting');
    // Nothing observes the viewport before the first paint.
    expect(intersect).toBeNull();

    await afterPaint();
    expect(intersect).not.toBeNull();
    act(() => intersect!(false));
    expect(screen.getByTestId('scene').textContent).toContain('waiting');

    act(() => intersect!(true));
    expect(screen.getByTestId('scene').textContent).toContain('ready');
    act(() => intersect!(false));
    expect(screen.getByTestId('scene').textContent).toContain('ready');
  });
});

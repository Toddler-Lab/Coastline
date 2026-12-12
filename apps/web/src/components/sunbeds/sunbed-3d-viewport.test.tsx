import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Sunbed3DItem } from './sunbed-3d-layout';
import type { SceneState } from '@/components/scenes/use-scene-gate';
import Sunbed3DViewport from './sunbed-3d-viewport';

const updateBedsMock = vi.fn();
const setHourMock = vi.fn();
const setPresetMock = vi.fn();
const setOverlayVisibleMock = vi.fn();
const disposeMock = vi.fn();
const mountSceneMock = vi.fn((_opts: unknown) => ({
  updateBeds: updateBedsMock,
  setHour: setHourMock,
  setPreset: setPresetMock,
  setOverlayVisible: setOverlayVisibleMock,
  dispose: disposeMock,
}));

let mockSceneState: SceneState = 'ready';

vi.mock('./sunbed-3d-scene', () => ({
  mountSunbed3DScene: (opts: unknown) => mountSceneMock(opts),
}));

vi.mock('@/components/scenes/use-scene-gate', () => ({
  useSceneGate: () => mockSceneState,
}));

vi.mock('@/lib/use-motion', () => ({
  useReducedMotion: () => false,
}));

const BEDS: Sunbed3DItem[] = [
  {
    id: 'bed-1',
    code: 'S-01',
    seq: 1,
    hourlyPriceMinor: 10000,
    currency: 'BDT',
    state: 'free',
  },
  {
    id: 'bed-2',
    code: 'S-02',
    seq: 2,
    hourlyPriceMinor: 10000,
    currency: 'BDT',
    state: 'booked',
  },
];

describe('Sunbed3DViewport', () => {
  beforeEach(() => {
    mockSceneState = 'ready';
    mountSceneMock.mockClear();
    updateBedsMock.mockClear();
    setHourMock.mockClear();
    setPresetMock.mockClear();
    setOverlayVisibleMock.mockClear();
    disposeMock.mockClear();
  });

  afterEach(() => {
    cleanup();
  });

  it('renders an accessible fallback notice when WebGL/3D is off', () => {
    mockSceneState = 'off';
    render(
      <Sunbed3DViewport
        pointName="Sugandha Beach"
        beds={BEDS}
        hour={16}
        lang="en"
        onToggleBed={vi.fn()}
      />,
    );

    expect(mountSceneMock).not.toHaveBeenCalled();
    expect(screen.getByText(/3D beach view is unavailable/i)).toBeTruthy();
  });

  it('mounts 3D scene when ready, wires camera presets and availability toggle, and updates in place', () => {
    const { rerender, unmount } = render(
      <Sunbed3DViewport
        pointName="Sugandha Beach"
        beds={BEDS}
        hour={16}
        lang="en"
        onToggleBed={vi.fn()}
      />,
    );

    expect(mountSceneMock).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: /Waterline/i }));
    expect(setPresetMock).toHaveBeenCalledWith('waterline');

    fireEvent.click(screen.getByRole('button', { name: /Availability/i }));
    expect(setOverlayVisibleMock).toHaveBeenCalledWith(false);

    const updatedBeds: Sunbed3DItem[] = [{ ...BEDS[0], state: 'selected' }, BEDS[1]];
    rerender(
      <Sunbed3DViewport
        pointName="Sugandha Beach"
        beds={updatedBeds}
        hour={17}
        lang="en"
        onToggleBed={vi.fn()}
      />,
    );

    expect(mountSceneMock).toHaveBeenCalledTimes(1);
    expect(updateBedsMock).toHaveBeenCalledWith(updatedBeds);
    expect(setHourMock).toHaveBeenCalledWith(17);

    unmount();
    expect(disposeMock).toHaveBeenCalledTimes(1);
  });
});

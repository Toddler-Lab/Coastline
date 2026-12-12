import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DiningTable3DItem } from './dining-3d-layout';
import type { SceneState } from '@/components/scenes/use-scene-gate';
import Dining3DViewport from './dining-3d-viewport';

const updateTablesMock = vi.fn();
const setHourMock = vi.fn();
const setPresetMock = vi.fn();
const setOverlayVisibleMock = vi.fn();
const disposeMock = vi.fn();
const mountSceneMock = vi.fn((_opts: unknown) => ({
  updateTables: updateTablesMock,
  setHour: setHourMock,
  setPreset: setPresetMock,
  setOverlayVisible: setOverlayVisibleMock,
  dispose: disposeMock,
}));

let mockSceneState: SceneState = 'ready';

vi.mock('./dining-3d-scene', () => ({
  mountDining3DScene: (opts: unknown) => mountSceneMock(opts),
}));

vi.mock('@/components/scenes/use-scene-gate', () => ({
  useSceneGate: () => mockSceneState,
}));

vi.mock('@/lib/use-motion', () => ({
  useReducedMotion: () => false,
}));

const TABLES: DiningTable3DItem[] = [
  { id: 't1', code: 'T1', seats: 2, state: 'selected' },
  { id: 't2', code: 'T2', seats: 4, state: 'free' },
];

describe('Dining3DViewport', () => {
  beforeEach(() => {
    mockSceneState = 'ready';
    mountSceneMock.mockClear();
    updateTablesMock.mockClear();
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
      <Dining3DViewport
        venueName="Sugandha Seafood Kitchen"
        tables={TABLES}
        hour={18}
        party={2}
        lang="en"
        onSelectTable={vi.fn()}
      />,
    );

    expect(mountSceneMock).not.toHaveBeenCalled();
    expect(screen.getByText(/3D dining view is unavailable/i)).toBeTruthy();
  });

  it('mounts 3D scene when ready, wires camera presets and availability toggle, and updates in place', () => {
    const { rerender, unmount } = render(
      <Dining3DViewport
        venueName="Sugandha Seafood Kitchen"
        tables={TABLES}
        hour={18}
        party={2}
        lang="en"
        onSelectTable={vi.fn()}
      />,
    );

    expect(mountSceneMock).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: /Floor/i }));
    expect(setPresetMock).toHaveBeenCalledWith('floor');

    fireEvent.click(screen.getByRole('button', { name: /Availability/i }));
    expect(setOverlayVisibleMock).toHaveBeenCalledWith(false);

    const updatedTables: DiningTable3DItem[] = [
      { id: 't1', code: 'T1', seats: 2, state: 'free' },
      { id: 't2', code: 'T2', seats: 4, state: 'selected' },
    ];
    rerender(
      <Dining3DViewport
        venueName="Sugandha Seafood Kitchen"
        tables={updatedTables}
        hour={20}
        party={2}
        lang="en"
        onSelectTable={vi.fn()}
      />,
    );

    expect(mountSceneMock).toHaveBeenCalledTimes(1);
    expect(updateTablesMock).toHaveBeenCalledWith(updatedTables);
    expect(setHourMock).toHaveBeenCalledWith(20);

    unmount();
    expect(disposeMock).toHaveBeenCalledTimes(1);
  });
});

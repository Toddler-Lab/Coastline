import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { LanguageProvider } from '@/components/patterns/language';
import { TourPlannerMap } from './tour-planner-map';
import { computeFitBoundsPadding } from './tour-planner-map-inner';

vi.mock('@/components/scenes/use-scene-gate', () => ({
  useSceneGate: () => 'off',
}));

describe('TourPlannerMap', () => {
  it('renders accessible fallback copy in lite/off mode without mentioning 3D map', () => {
    render(
      <LanguageProvider initial="en">
        <TourPlannerMap
          origin={null}
          checkpoints={[]}
          destination={null}
          geometry={null}
          isDemoGeometry={false}
        />
      </LanguageProvider>,
    );

    const statusText = screen.getByText(/ordered stop list shows the whole route/i);
    expect(statusText).toBeTruthy();
    expect(statusText.textContent).not.toMatch(/3D map/i);
  });
});

describe('computeFitBoundsPadding', () => {
  it('reserves clearance for open desktop sidebar, Guide drawer, and mobile bottom sheet', () => {
    const padding = computeFitBoundsPadding({
      leftInsetPx: 396,
      rightInsetPx: 396,
      bottomInsetPx: 140,
    });

    expect(padding.left).toBeGreaterThan(396);
    expect(padding.right).toBeGreaterThan(396);
    expect(padding.bottom).toBeGreaterThan(140);
    expect(padding.top).toBeGreaterThanOrEqual(72);
  });

  it('returns sensible base padding when all insets are zero', () => {
    const padding = computeFitBoundsPadding({
      leftInsetPx: 0,
      rightInsetPx: 0,
      bottomInsetPx: 0,
    });

    expect(padding.top).toBeGreaterThanOrEqual(48);
    expect(padding.right).toBeGreaterThanOrEqual(48);
    expect(padding.bottom).toBeGreaterThanOrEqual(48);
    expect(padding.left).toBeGreaterThanOrEqual(48);
  });
});

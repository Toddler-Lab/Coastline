'use client';

import dynamic from 'next/dynamic';
import type { Dining3DCanvasProps } from './dining-3d-viewport';

export type { Dining3DCanvasProps };

const Dining3DViewport = dynamic(() => import('./dining-3d-viewport'), {
  ssr: false,
  loading: () => (
    <div className="grid h-full w-full place-items-center bg-surface-alt">
      <div className="flex flex-col items-center gap-3">
        <span
          aria-hidden
          className="h-7 w-7 animate-spin rounded-full border-2 border-primary border-t-transparent"
        />
        <p className="text-body-sm text-muted">Loading 3D dining room</p>
      </div>
    </div>
  ),
});

export default Dining3DViewport;

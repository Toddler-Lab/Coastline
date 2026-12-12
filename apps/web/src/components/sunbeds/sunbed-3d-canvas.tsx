'use client';

import dynamic from 'next/dynamic';
import type { Sunbed3DCanvasProps } from './sunbed-3d-viewport';

export type { Sunbed3DCanvasProps };

const Sunbed3DViewport = dynamic(() => import('./sunbed-3d-viewport'), {
  ssr: false,
  loading: () => (
    <div className="grid h-full w-full place-items-center bg-surface-alt">
      <div className="flex flex-col items-center gap-3">
        <span
          aria-hidden
          className="h-7 w-7 animate-spin rounded-full border-2 border-primary border-t-transparent"
        />
        <p className="text-body-sm text-muted">Loading 3D beach view</p>
      </div>
    </div>
  ),
});

export default Sunbed3DViewport;

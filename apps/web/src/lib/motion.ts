interface NetworkHints {
  saveData?: boolean;
  effectiveType?: string;
}

/**
 * Lite mode (design.md §3.7 adaptive): Save-Data, a 2G/3G effective connection, or 2 GB of
 * device memory or less. Lite keeps press feedback, the progress line and skeletons, and drops
 * blur, tilt, WebGL and morphs.
 */
export function isLite(nav: Navigator | undefined = globalThis.navigator): boolean {
  if (!nav) return false;
  const conn = (nav as Navigator & { connection?: NetworkHints }).connection;
  const memory = (nav as Navigator & { deviceMemory?: number }).deviceMemory;
  if (conn?.saveData) return true;
  if (conn?.effectiveType && /(^|-)(2g|3g)$/.test(conn.effectiveType)) return true;
  return typeof memory === 'number' && memory <= 2;
}

/**
 * Runs before first paint (inlined in the root layout) so `html.lite` styles apply without a
 * flash. Keep it in step with `isLite`.
 */
export const LITE_BOOT_SCRIPT = `(function(){try{var n=navigator,c=n.connection||{},m=n.deviceMemory;if(c.saveData||/(^|-)(2g|3g)$/.test(c.effectiveType||'')||(typeof m==='number'&&m<=2))document.documentElement.classList.add('lite')}catch(e){}})();`;

/* Hooks that read these at runtime live in `use-motion.ts` (client only). */

import localFont from 'next/font/local';

/*
 * Self-hosted v3 type (DESIGN.md typography). `next/font/local` has no per-file unicode-range,
 * so each subset is its own declaration that shares one family name. The CSS stacks in
 * globals.css name those families literally; the generated variables only load the faces.
 */

const figtreeLatin = localFont({
  src: './fonts/figtree-latin.woff2',
  weight: '300 900',
  display: 'swap',
  adjustFontFallback: false,
  variable: '--font-figtree',
  declarations: [
    { prop: 'font-family', value: 'Figtree' },
    {
      prop: 'unicode-range',
      value:
        'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD',
    },
  ],
});

const figtreeLatinExt = localFont({
  src: './fonts/figtree-latin-ext.woff2',
  weight: '300 900',
  display: 'swap',
  adjustFontFallback: false,
  preload: false,
  variable: '--font-figtree-ext',
  declarations: [
    { prop: 'font-family', value: 'Figtree' },
    {
      prop: 'unicode-range',
      value:
        'U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C0, U+2113, U+2C60-2C7F, U+A720-A7FF',
    },
  ],
});

const balooDa2 = localFont({
  src: './fonts/baloo-da-2-bengali.woff2',
  weight: '400 800',
  display: 'swap',
  adjustFontFallback: false,
  preload: false,
  variable: '--font-baloo',
  declarations: [
    { prop: 'font-family', value: "'Baloo Da 2'" },
    {
      prop: 'unicode-range',
      value:
        'U+0951-0952, U+0964-0965, U+0980-09FE, U+1CD0, U+1CD2, U+1CD5-1CD6, U+1CD8, U+1CE1, U+1CEA, U+1CED, U+1CF2, U+1CF5-1CF7, U+200C-200D, U+20B9, U+25CC, U+A8F1',
    },
  ],
});

const notoSansBengali = localFont({
  src: './fonts/noto-sans-bengali-bengali.woff2',
  weight: '400 700',
  display: 'swap',
  adjustFontFallback: false,
  preload: false,
  variable: '--font-noto-bn',
  declarations: [
    { prop: 'font-family', value: "'Noto Sans Bengali'" },
    {
      prop: 'unicode-range',
      value:
        'U+0951-0952, U+0964-0965, U+0980-09FE, U+1CD0, U+1CD2, U+1CD5-1CD6, U+1CD8, U+1CE1, U+1CEA, U+1CED, U+1CF2, U+1CF5-1CF7, U+200C-200D, U+20B9, U+25CC, U+A8F1',
    },
  ],
});

/** Class names that declare every font face and the `--font-*` variables on <html>. */
export const fontClassNames = [figtreeLatin, figtreeLatinExt, balooDa2, notoSansBengali]
  .map((font) => font.variable)
  .join(' ');

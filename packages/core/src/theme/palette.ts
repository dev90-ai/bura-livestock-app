/**
 * "Tana Savanna" -- the raw colour palette (brief 5).
 *
 * Nothing outside this file and `tokens.ts` may reference a hex literal.
 * Components consume semantic tokens (`colors.textPrimary`), never palette
 * entries (`palette.green700`), so that the dark theme is a token remap rather
 * than a hunt through the component tree.
 *
 * Drawn from acacia foliage, dry-season grassland, river silt and the ochre of
 * the Tana basin -- agricultural and institutional, not generic SaaS.
 */

export const palette = {
  /* Acacia green -- the interface spine */
  green900: '#0A3520',
  green800: '#0E4A2D',
  green700: '#14663F',
  green600: '#1B8151',
  green500: '#2E9E5B',
  green200: '#A9CFBA',
  green100: '#E6F1EA',
  green050: '#F2F8F4',

  /* Tana ochre -- the single accent */
  ochre700: '#9A6B14',
  ochre600: '#C58B21',
  ochre500: '#D9A445',
  ochre100: '#FBF2DE',

  /* Hide brown -- the processing stage */
  earth800: '#5C3B1B',
  earth700: '#6E4721',
  earth600: '#8A5A2B',
  earth300: '#C4A184',
  earth100: '#F2E7DC',

  /* Neutrals: millet, silt and ink */
  ink900: '#0D1712',
  ink800: '#16241D',
  ink700: '#26372E',
  slate600: '#3E4F45',
  slate500: '#5C6B62',
  slate400: '#84948B',
  slate300: '#B4BDB6',
  border200: '#E2E6DD',
  surface100: '#F6F7F3',
  white: '#FFFFFF',

  /* Semantic bases */
  success600: '#2E9E5B',
  success100: '#E4F4EA',
  warning600: '#E0A500',
  warning700: '#A87C00',
  warning100: '#FDF3D6',
  danger600: '#C2412D',
  danger700: '#98311F',
  danger100: '#FAE6E2',
  info600: '#2E6FA7',
  info700: '#22557F',
  info100: '#E3EEF7',

  /* Dark-theme grounds */
  darkBg: '#0B120E',
  darkSurface: '#121C16',
  darkCard: '#18251E',
  darkElevated: '#203027',
  darkBorder: '#2C3B33',
} as const;

export type Palette = typeof palette;

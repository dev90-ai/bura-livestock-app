/**
 * Semantic design tokens (brief 5 and 16).
 *
 * Components reference roles -- `colors.textPrimary`, `colors.actionPrimary` --
 * never palette entries. Dark mode is therefore a remap of this one file, and
 * a component written today works in both themes without modification.
 */

import { palette } from './palette';

/* ------------------------------------------------------------------ *
 * Colour roles
 * ------------------------------------------------------------------ */

export interface ColorTokens {
  /** App background behind all scrollable content. */
  background: string;
  /** Card, sheet and input surfaces. */
  surface: string;
  /** A surface raised above `surface`, e.g. a bottom sheet over a card. */
  surfaceRaised: string;
  /** Subtle fill for selected rows and chips. */
  surfaceSelected: string;

  textPrimary: string;
  textSecondary: string;
  /** Placeholders and disabled labels. Never used for meaningful content. */
  textMuted: string;
  /** Text drawn on top of `actionPrimary`. */
  textOnAction: string;
  /** Text drawn on the deep green header block. */
  textOnBrand: string;

  border: string;
  borderStrong: string;
  /** Focus ring, meets 3:1 against both adjacent surfaces. */
  focusRing: string;

  actionPrimary: string;
  actionPrimaryPressed: string;
  actionPrimaryDisabled: string;
  /** Tint behind a selected primary option. */
  actionPrimaryTint: string;

  /** Brand block used for auth headers and the dashboard hero. */
  brandSurface: string;
  brandSurfaceDeep: string;

  /**
   * The single accent. Used roughly once per screen -- most memorably the QR
   * scanner frame and the verified badge.
   */
  accent: string;
  /** Accent darkened for text use; raw `accent` on white fails AA. */
  accentText: string;
  accentTint: string;

  /** Processing / slaughter stage, which shifts the UI toward earth. */
  processing: string;
  processingDeep: string;
  processingTint: string;

  success: string;
  successTint: string;
  warning: string;
  /** Warning darkened for text; raw `warning` on white fails AA. */
  warningText: string;
  warningTint: string;
  danger: string;
  dangerText: string;
  dangerTint: string;
  info: string;
  infoText: string;
  infoTint: string;

  /** Scrim behind modals and bottom sheets. */
  scrim: string;
  /** Skeleton loader base and shimmer highlight. */
  skeleton: string;
  skeletonHighlight: string;
}

export const lightColors: ColorTokens = {
  background: palette.surface100,
  surface: palette.white,
  surfaceRaised: palette.white,
  surfaceSelected: palette.green100,

  textPrimary: palette.ink800,
  textSecondary: palette.slate500,
  textMuted: palette.slate400,
  textOnAction: palette.white,
  textOnBrand: palette.white,

  border: palette.border200,
  borderStrong: palette.slate300,
  focusRing: palette.green600,

  actionPrimary: palette.green700,
  actionPrimaryPressed: palette.green800,
  actionPrimaryDisabled: palette.green200,
  actionPrimaryTint: palette.green100,

  brandSurface: palette.green700,
  brandSurfaceDeep: palette.green800,

  accent: palette.ochre600,
  accentText: palette.ochre700,
  accentTint: palette.ochre100,

  processing: palette.earth600,
  processingDeep: palette.earth800,
  processingTint: palette.earth100,

  success: palette.success600,
  successTint: palette.success100,
  warning: palette.warning600,
  warningText: palette.warning700,
  warningTint: palette.warning100,
  danger: palette.danger600,
  dangerText: palette.danger700,
  dangerTint: palette.danger100,
  info: palette.info600,
  infoText: palette.info700,
  infoTint: palette.info100,

  scrim: 'rgba(13, 23, 18, 0.55)',
  skeleton: palette.border200,
  skeletonHighlight: palette.surface100,
};

export const darkColors: ColorTokens = {
  background: palette.darkBg,
  surface: palette.darkCard,
  surfaceRaised: palette.darkElevated,
  surfaceSelected: palette.green900,

  textPrimary: '#EAF1EC',
  textSecondary: '#A8B8AE',
  textMuted: '#75857B',
  textOnAction: palette.white,
  textOnBrand: palette.white,

  border: palette.darkBorder,
  borderStrong: '#3C4E44',
  focusRing: palette.green500,

  // Lifted from green700: the deep brand green lacks contrast on a dark ground.
  actionPrimary: palette.green600,
  actionPrimaryPressed: palette.green700,
  actionPrimaryDisabled: '#2A4436',
  actionPrimaryTint: '#14291E',

  brandSurface: palette.green800,
  brandSurfaceDeep: palette.green900,

  accent: palette.ochre500,
  accentText: palette.ochre500,
  accentTint: '#2E2413',

  processing: palette.earth300,
  processingDeep: palette.earth600,
  processingTint: '#2B211A',

  success: '#4FBB79',
  successTint: '#15291D',
  warning: '#F0BE3A',
  warningText: '#F0BE3A',
  warningTint: '#2E2611',
  danger: '#E0705C',
  dangerText: '#E0705C',
  dangerTint: '#301A16',
  info: '#5C9BD1',
  infoText: '#5C9BD1',
  infoTint: '#14232F',

  scrim: 'rgba(0, 0, 0, 0.68)',
  skeleton: '#1E2C24',
  skeletonHighlight: '#26362C',
};

/* ------------------------------------------------------------------ *
 * Typography
 * ------------------------------------------------------------------ */

/**
 * Sora for headings (modern, slightly technical), Inter for body and data
 * (legible at small sizes). Numeric columns use tabular figures so weights and
 * prices align down a list.
 */
export const fontFamily = {
  headingBold: 'Sora_700Bold',
  headingSemibold: 'Sora_600SemiBold',
  bodyRegular: 'Inter_400Regular',
  bodyMedium: 'Inter_500Medium',
  bodySemibold: 'Inter_600SemiBold',
} as const;

export interface TextStyleToken {
  fontFamily: string;
  fontSize: number;
  lineHeight: number;
  letterSpacing: number;
}

/**
 * Scale: 26 / 20 / 17 / 15 / 14 / 12 / 11.
 *
 * Compact and data-dense. This is an operational tool -- a farmer scanning a
 * herd list, a processor working through arrivals -- so more rows on screen
 * beats generous whitespace. Body sits at 14px with 11px reserved for metadata
 * that never carries a decision.
 *
 * Outdoor legibility is protected by contrast and weight rather than raw size,
 * and OS font scaling is respected up to 1.4x for users who need larger text.
 */
export const typography = {
  display: {
    fontFamily: fontFamily.headingBold,
    fontSize: 26,
    lineHeight: 32,
    letterSpacing: -0.5,
  },
  h1: {
    fontFamily: fontFamily.headingBold,
    fontSize: 20,
    lineHeight: 26,
    letterSpacing: -0.3,
  },
  h2: {
    fontFamily: fontFamily.headingSemibold,
    fontSize: 17,
    lineHeight: 23,
    letterSpacing: -0.2,
  },
  h3: {
    fontFamily: fontFamily.headingSemibold,
    fontSize: 15,
    lineHeight: 20,
    letterSpacing: -0.1,
  },
  bodyLarge: {
    fontFamily: fontFamily.bodyRegular,
    fontSize: 15,
    lineHeight: 22,
    letterSpacing: 0,
  },
  body: {
    fontFamily: fontFamily.bodyRegular,
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0,
  },
  bodyMedium: {
    fontFamily: fontFamily.bodyMedium,
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0,
  },
  label: {
    fontFamily: fontFamily.bodySemibold,
    fontSize: 14,
    lineHeight: 18,
    letterSpacing: 0,
  },
  caption: {
    fontFamily: fontFamily.bodyRegular,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0,
  },
  captionMedium: {
    fontFamily: fontFamily.bodyMedium,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0,
  },
  /** Tab labels, chip text, table headers. */
  micro: {
    fontFamily: fontFamily.bodyMedium,
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 0.1,
  },
  /** Prices, weights, counts. Pair with `fontVariant: ['tabular-nums']`. */
  numeric: {
    fontFamily: fontFamily.bodySemibold,
    fontSize: 15,
    lineHeight: 20,
    letterSpacing: 0,
  },
  /** Dashboard stat values. */
  numericLarge: {
    fontFamily: fontFamily.headingBold,
    fontSize: 22,
    lineHeight: 26,
    letterSpacing: -0.4,
  },
} as const satisfies Record<string, TextStyleToken>;

export type TypographyToken = keyof typeof typography;

/* ------------------------------------------------------------------ *
 * Spacing, radii, elevation
 * ------------------------------------------------------------------ */

/** 8px scale. `xs` and `xxs` are the only sub-8 steps, for icon gaps. */
export const spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  huge: 40,
  giant: 56,
} as const;

/** Standard horizontal padding for a screen. */
export const screenPadding = spacing.lg;

export const radius = {
  sm: 4,
  md: 8,
  /** Cards, inputs and buttons. */
  lg: 10,
  xl: 14,
  xxl: 20,
  pill: 999,
} as const;

/**
 * Minimum interactive target.
 *
 * 44px rather than 48: dense list rows need the extra vertical room, and 44 is
 * still at or above both platform accessibility floors. Small icon-only
 * controls make up the difference with `hitSlop` instead of visual bulk.
 */
export const minTouchTarget = 44;

/** Restrained elevation -- hierarchy comes from spacing and weight. */
export const elevation = {
  none: {
    shadowColor: 'transparent',
    shadowOpacity: 0,
    shadowRadius: 0,
    shadowOffset: { width: 0, height: 0 },
    elevation: 0,
  },
  card: {
    shadowColor: palette.ink900,
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  raised: {
    shadowColor: palette.ink900,
    shadowOpacity: 0.1,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  /** The centre scan button, which must read as the primary interaction. */
  floating: {
    shadowColor: palette.green900,
    shadowOpacity: 0.24,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 10,
  },
} as const;

/** Motion durations. Respect `prefers-reduced-motion` by collapsing to 0. */
export const duration = {
  instant: 0,
  fast: 120,
  normal: 220,
  slow: 320,
} as const;

/* ------------------------------------------------------------------ *
 * Assembled theme
 * ------------------------------------------------------------------ */

export interface Theme {
  readonly scheme: 'light' | 'dark';
  readonly colors: ColorTokens;
  readonly typography: typeof typography;
  readonly spacing: typeof spacing;
  readonly radius: typeof radius;
  readonly elevation: typeof elevation;
  readonly duration: typeof duration;
  readonly screenPadding: number;
  readonly minTouchTarget: number;
}

export const lightTheme: Theme = {
  scheme: 'light',
  colors: lightColors,
  typography,
  spacing,
  radius,
  elevation,
  duration,
  screenPadding,
  minTouchTarget,
};

export const darkTheme: Theme = {
  scheme: 'dark',
  colors: darkColors,
  typography,
  spacing,
  radius,
  elevation,
  duration,
  screenPadding,
  minTouchTarget,
};

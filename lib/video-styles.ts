import type { BackgroundTint, HighlightChipColor, VideoStyleId } from './types';

export interface VideoStyleTheme {
  id: VideoStyleId;
  name: string;
  tagline: string;
  fontLabel: string;
  cssFontVar: string;
  fallbackFont: string;
  fontWeight: number;
  fontScale: number;
  swatches: [string, string, string];
  bgBase: string;
  gridType: 'lines' | 'cyber' | 'none' | 'dots';
  gridColor: string;
  glows: Record<BackgroundTint, { primary: string; secondary: string }>;
  cardBg: string;
  cardHeaderBg: string;
  cardInnerBg: string;
  cardBorder: string;
  cardBorderWidth: number;
  sketchyBorders: boolean;
  accentPrimary: string;
  accentSecondary: string;
  pillBg: string;
  pillFg: string;
  cursorFill: string;
  cursorStroke: string;
  chips: Record<HighlightChipColor, { bg: string; fg: string; glow: string }>;
}

export const VIDEO_STYLES: VideoStyleTheme[] = [
  {
    id: 'twindesk',
    name: 'TwinDesk Studio',
    tagline: 'Deep navy, crisp UI glass & bright payoff chips',
    fontLabel: 'Plus Jakarta Sans',
    cssFontVar: '--font-display',
    fallbackFont: '"Plus Jakarta Sans", system-ui, sans-serif',
    fontWeight: 800,
    fontScale: 1.0,
    swatches: ['#080B16', '#8EB8FF', '#FFD66B'],
    bgBase: '#080B16',
    gridType: 'lines',
    gridColor: 'rgba(255, 255, 255, 0.032)',
    glows: {
      navy: { primary: 'rgba(24, 62, 148, 0.34)', secondary: 'rgba(14, 34, 88, 0.25)' },
      indigo: { primary: 'rgba(104, 72, 224, 0.34)', secondary: 'rgba(62, 38, 152, 0.22)' },
      maroon: { primary: 'rgba(168, 22, 48, 0.52)', secondary: 'rgba(98, 14, 32, 0.38)' },
      teal: { primary: 'rgba(24, 154, 132, 0.32)', secondary: 'rgba(16, 86, 112, 0.24)' },
    },
    cardBg: '#0E121D',
    cardHeaderBg: '#161B29',
    cardInnerBg: '#131826',
    cardBorder: 'rgba(255, 255, 255, 0.14)',
    cardBorderWidth: 2.5,
    sketchyBorders: false,
    accentPrimary: '#70A8FF',
    accentSecondary: '#3DDC97',
    pillBg: '#F8FAFC',
    pillFg: '#090B10',
    cursorFill: '#FFFFFF',
    cursorStroke: '#090B10',
    chips: {
      yellow: { bg: '#FFD66B', fg: '#090B10', glow: 'rgba(255, 214, 107, 0.45)' },
      blue: { bg: '#8EB8FF', fg: '#090B10', glow: 'rgba(142, 184, 255, 0.45)' },
      green: { bg: '#3DDC97', fg: '#090B10', glow: 'rgba(61, 220, 151, 0.45)' },
      purple: { bg: '#9B8CFF', fg: '#090B10', glow: 'rgba(155, 140, 255, 0.45)' },
      red: { bg: '#FF5A6A', fg: '#FFFFFF', glow: 'rgba(255, 90, 106, 0.5)' },
    },
  },
  {
    id: 'cyberpunk',
    name: 'Cyberpunk',
    tagline: 'Neon cyan & magenta glows, synth grid & sharp display type',
    fontLabel: 'Chakra Petch',
    cssFontVar: '--font-cyber',
    fallbackFont: '"Chakra Petch", "JetBrains Mono", monospace',
    fontWeight: 700,
    fontScale: 0.98,
    swatches: ['#090414', '#22D3EE', '#F43F5E'],
    bgBase: '#070312',
    gridType: 'cyber',
    gridColor: 'rgba(34, 211, 238, 0.085)',
    glows: {
      navy: { primary: 'rgba(34, 211, 238, 0.28)', secondary: 'rgba(168, 85, 247, 0.26)' },
      indigo: { primary: 'rgba(217, 70, 239, 0.34)', secondary: 'rgba(56, 189, 248, 0.24)' },
      maroon: { primary: 'rgba(244, 63, 94, 0.5)', secondary: 'rgba(136, 19, 55, 0.38)' },
      teal: { primary: 'rgba(16, 185, 129, 0.34)', secondary: 'rgba(34, 211, 238, 0.24)' },
    },
    cardBg: '#0D081D',
    cardHeaderBg: '#160E2E',
    cardInnerBg: '#110B24',
    cardBorder: 'rgba(34, 211, 238, 0.42)',
    cardBorderWidth: 2.5,
    sketchyBorders: false,
    accentPrimary: '#22D3EE',
    accentSecondary: '#A3E635',
    pillBg: '#22D3EE',
    pillFg: '#070312',
    cursorFill: '#22D3EE',
    cursorStroke: '#070312',
    chips: {
      yellow: { bg: '#FACC15', fg: '#070312', glow: 'rgba(250, 204, 21, 0.55)' },
      blue: { bg: '#22D3EE', fg: '#070312', glow: 'rgba(34, 211, 238, 0.55)' },
      green: { bg: '#A3E635', fg: '#070312', glow: 'rgba(163, 230, 53, 0.55)' },
      purple: { bg: '#E879F9', fg: '#070312', glow: 'rgba(232, 121, 249, 0.55)' },
      red: { bg: '#F43F5E', fg: '#FFFFFF', glow: 'rgba(244, 63, 94, 0.6)' },
    },
  },
  {
    id: 'minimalist',
    name: 'Minimalist',
    tagline: 'Matte obsidian, hairline borders & clean editorial sans',
    fontLabel: 'DM Sans',
    cssFontVar: '--font-sans',
    fallbackFont: '"DM Sans", system-ui, sans-serif',
    fontWeight: 700,
    fontScale: 0.98,
    swatches: ['#0E0F12', '#E2E8F0', '#F59E0B'],
    bgBase: '#0C0D10',
    gridType: 'none',
    gridColor: 'rgba(255, 255, 255, 0)',
    glows: {
      navy: { primary: 'rgba(255, 255, 255, 0.06)', secondary: 'rgba(148, 163, 184, 0.04)' },
      indigo: { primary: 'rgba(226, 232, 240, 0.07)', secondary: 'rgba(100, 116, 139, 0.04)' },
      maroon: { primary: 'rgba(220, 38, 38, 0.28)', secondary: 'rgba(127, 29, 29, 0.18)' },
      teal: { primary: 'rgba(245, 158, 11, 0.14)', secondary: 'rgba(255, 255, 255, 0.04)' },
    },
    cardBg: '#131419',
    cardHeaderBg: '#181A20',
    cardInnerBg: '#101115',
    cardBorder: 'rgba(255, 255, 255, 0.12)',
    cardBorderWidth: 1.5,
    sketchyBorders: false,
    accentPrimary: '#F8FAFC',
    accentSecondary: '#F59E0B',
    pillBg: '#FFFFFF',
    pillFg: '#0C0D10',
    cursorFill: '#FFFFFF',
    cursorStroke: '#0C0D10',
    chips: {
      yellow: { bg: '#FBBF24', fg: '#0C0D10', glow: 'rgba(251, 191, 36, 0.25)' },
      blue: { bg: '#E2E8F0', fg: '#0C0D10', glow: 'rgba(226, 232, 240, 0.25)' },
      green: { bg: '#FFFFFF', fg: '#0C0D10', glow: 'rgba(255, 255, 255, 0.25)' },
      purple: { bg: '#CBD5E1', fg: '#0C0D10', glow: 'rgba(203, 213, 225, 0.25)' },
      red: { bg: '#EF4444', fg: '#FFFFFF', glow: 'rgba(239, 68, 68, 0.35)' },
    },
  },
  {
    id: 'handdrawn',
    name: 'Hand-drawn',
    tagline: 'Warm sketchbook charcoal, chalk strokes & marker highlights',
    fontLabel: 'Patrick Hand',
    cssFontVar: '--font-hand',
    fallbackFont: '"Patrick Hand", cursive, sans-serif',
    fontWeight: 400,
    fontScale: 1.14,
    swatches: ['#151412', '#FDE047', '#86EFAC'],
    bgBase: '#141311',
    gridType: 'dots',
    gridColor: 'rgba(250, 244, 230, 0.08)',
    glows: {
      navy: { primary: 'rgba(245, 196, 81, 0.14)', secondary: 'rgba(168, 130, 74, 0.08)' },
      indigo: { primary: 'rgba(147, 197, 253, 0.15)', secondary: 'rgba(167, 139, 250, 0.08)' },
      maroon: { primary: 'rgba(244, 63, 94, 0.32)', secondary: 'rgba(159, 18, 57, 0.22)' },
      teal: { primary: 'rgba(134, 239, 172, 0.16)', secondary: 'rgba(94, 234, 212, 0.08)' },
    },
    cardBg: '#1C1B18',
    cardHeaderBg: '#25231F',
    cardInnerBg: '#171613',
    cardBorder: 'rgba(250, 244, 230, 0.45)',
    cardBorderWidth: 3,
    sketchyBorders: true,
    accentPrimary: '#93C5FD',
    accentSecondary: '#86EFAC',
    pillBg: '#FAF4E6',
    pillFg: '#141311',
    cursorFill: '#FAF4E6',
    cursorStroke: '#141311',
    chips: {
      yellow: { bg: '#FDE047', fg: '#141311', glow: 'rgba(253, 224, 71, 0.3)' },
      blue: { bg: '#93C5FD', fg: '#141311', glow: 'rgba(147, 197, 253, 0.3)' },
      green: { bg: '#86EFAC', fg: '#141311', glow: 'rgba(134, 239, 172, 0.3)' },
      purple: { bg: '#C4B5FD', fg: '#141311', glow: 'rgba(196, 181, 253, 0.3)' },
      red: { bg: '#FB7185', fg: '#FFFFFF', glow: 'rgba(251, 113, 133, 0.4)' },
    },
  },
];

export function getVideoStyleTheme(styleId?: VideoStyleId): VideoStyleTheme {
  return (
    VIDEO_STYLES.find((s) => s.id === styleId) ?? VIDEO_STYLES[0]
  );
}

/**
 * Resolves the actual loaded CSS font-family name from next/font CSS variables
 * so HTML5 <canvas> renders the exact loaded webfont.
 */
export function resolveCanvasFontFamily(theme: VideoStyleTheme): string {
  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    const val = getComputedStyle(document.documentElement)
      .getPropertyValue(theme.cssFontVar)
      .trim();
    if (val) {
      return `${val}, ${theme.fallbackFont}`;
    }
  }
  return theme.fallbackFont;
}

export function formatCanvasFont(
  theme: VideoStyleTheme,
  baseSizePx: number,
  overrideWeight?: number
): string {
  const family = resolveCanvasFontFamily(theme);
  let weight = overrideWeight ?? theme.fontWeight;
  if (theme.id === 'handdrawn') {
    weight = 400;
  } else if (theme.id === 'cyberpunk') {
    weight = weight >= 650 ? 700 : 600;
  } else if (theme.id === 'minimalist') {
    weight = Math.max(400, Math.min(700, weight));
  } else {
    weight = Math.max(500, Math.min(800, weight));
  }
  const size = Math.round(baseSizePx * theme.fontScale);
  return `${weight} ${size}px ${family}`;
}

import { formatRepoUpdatedDate } from './github';
import type {
  BackgroundTint,
  ReelScene,
  ReelScript,
  RepoFacts,
  VideoStyleId,
  WordCue,
} from './types';
import {
  formatCanvasFont,
  getVideoStyleTheme,
  type VideoStyleTheme,
} from './video-styles';

export const REEL_WIDTH = 1080;
export const REEL_HEIGHT = 1920;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function easeOutCubic(t: number): number {
  const x = clamp(t, 0, 1);
  return 1 - Math.pow(1 - x, 3);
}

function easeInOutCubic(t: number): number {
  const x = clamp(t, 0, 1);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function strokeThemedBox(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  theme: VideoStyleTheme,
  overrideColor?: string,
  overrideWidth?: number
) {
  const radius = theme.id === 'cyberpunk' ? Math.min(r, 12) : r;
  ctx.strokeStyle = overrideColor ?? theme.cardBorder;
  ctx.lineWidth = overrideWidth ?? theme.cardBorderWidth;
  roundRect(ctx, x, y, w, h, radius);
  ctx.stroke();

  if (theme.sketchyBorders) {
    ctx.save();
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = Math.max(1.5, (overrideWidth ?? theme.cardBorderWidth) * 0.65);
    roundRect(ctx, x + 3, y - 2, w - 3, h + 3, radius);
    ctx.stroke();
    ctx.restore();
  }
}

function fillThemedBox(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  theme: VideoStyleTheme
) {
  const radius = theme.id === 'cyberpunk' ? Math.min(r, 12) : r;
  roundRect(ctx, x, y, w, h, radius);
  ctx.fill();
}

function drawBackground(
  ctx: CanvasRenderingContext2D,
  tint: BackgroundTint,
  localTime: number,
  theme: VideoStyleTheme
) {
  ctx.fillStyle = theme.bgBase;
  ctx.fillRect(0, 0, REEL_WIDTH, REEL_HEIGHT);

  const glowSet = theme.glows[tint] ?? theme.glows.navy;
  const shiftY = Math.sin(localTime * 0.9) * 30;
  const g1 = ctx.createRadialGradient(
    REEL_WIDTH * 0.5,
    REEL_HEIGHT * 0.56 + shiftY,
    60,
    REEL_WIDTH * 0.5,
    REEL_HEIGHT * 0.56 + shiftY,
    780
  );
  g1.addColorStop(0, glowSet.primary);
  g1.addColorStop(0.55, glowSet.secondary);
  g1.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = g1;
  ctx.fillRect(0, 0, REEL_WIDTH, REEL_HEIGHT);

  if (theme.gridType === 'lines') {
    ctx.save();
    ctx.strokeStyle = theme.gridColor;
    ctx.lineWidth = 1;
    const step = 54;
    for (let x = 0; x <= REEL_WIDTH; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, REEL_HEIGHT);
      ctx.stroke();
    }
    for (let y = 0; y <= REEL_HEIGHT; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(REEL_WIDTH, y);
      ctx.stroke();
    }
    ctx.restore();
  } else if (theme.gridType === 'cyber') {
    ctx.save();
    ctx.strokeStyle = theme.gridColor;
    ctx.lineWidth = 1.5;
    const step = 64;
    for (let x = 0; x <= REEL_WIDTH; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, REEL_HEIGHT);
      ctx.stroke();
    }
    for (let y = 0; y <= REEL_HEIGHT; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(REEL_WIDTH, y);
      ctx.stroke();
    }
    // Subtle CRT scanlines
    ctx.fillStyle = 'rgba(34, 211, 238, 0.024)';
    for (let y = 0; y < REEL_HEIGHT; y += 8) {
      ctx.fillRect(0, y, REEL_WIDTH, 2);
    }
    // Corner cyber HUD brackets
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.35)';
    ctx.lineWidth = 3;
    const m = 34;
    const len = 42;
    ctx.beginPath();
    ctx.moveTo(m, m + len);
    ctx.lineTo(m, m);
    ctx.lineTo(m + len, m);
    ctx.moveTo(REEL_WIDTH - m - len, m);
    ctx.lineTo(REEL_WIDTH - m, m);
    ctx.lineTo(REEL_WIDTH - m, m + len);
    ctx.moveTo(m, REEL_HEIGHT - m - len);
    ctx.lineTo(m, REEL_HEIGHT - m);
    ctx.lineTo(m + len, REEL_HEIGHT - m);
    ctx.moveTo(REEL_WIDTH - m - len, REEL_HEIGHT - m);
    ctx.lineTo(REEL_WIDTH - m, REEL_HEIGHT - m);
    ctx.lineTo(REEL_WIDTH - m, REEL_HEIGHT - m - len);
    ctx.stroke();
    ctx.restore();
  } else if (theme.gridType === 'dots') {
    ctx.save();
    ctx.fillStyle = theme.gridColor;
    const step = 44;
    for (let x = 22; x < REEL_WIDTH; x += step) {
      for (let y = 22; y < REEL_HEIGHT; y += step) {
        ctx.beginPath();
        ctx.arc(x, y, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Subtle chalk sketchbook margin frame
    ctx.strokeStyle = 'rgba(250, 244, 230, 0.14)';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([18, 12]);
    roundRect(ctx, 26, 26, REEL_WIDTH - 52, REEL_HEIGHT - 52, 24);
    ctx.stroke();
    ctx.restore();
  }
}

function drawCursor(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale = 1,
  clickPulse = 0,
  theme: VideoStyleTheme
) {
  ctx.save();
  ctx.translate(x, y);

  // Expanding click ripple if active (0 < clickPulse < 1)
  if (clickPulse > 0 && clickPulse < 1) {
    const r = 18 + clickPulse * 64;
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.strokeStyle = theme.accentPrimary;
    ctx.globalAlpha = (1 - clickPulse) * 0.85;
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, r * 0.55, 0, Math.PI * 2);
    ctx.fillStyle = theme.accentPrimary;
    ctx.globalAlpha = (1 - clickPulse) * 0.25;
    ctx.fill();
    ctx.restore();
  }

  // Click press scale bounce
  const pressScale =
    clickPulse > 0 && clickPulse < 0.28
      ? 1 - Math.sin((clickPulse / 0.28) * Math.PI) * 0.14
      : 1;
  ctx.scale(scale * pressScale, scale * pressScale);

  // Soft shadow
  ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetX = 4;
  ctx.shadowOffsetY = 10;

  // Classic crisp large pointer arrow (~96px tall)
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, 84);
  ctx.lineTo(22, 65);
  ctx.lineTo(38, 98);
  ctx.lineTo(52, 91);
  ctx.lineTo(36, 58);
  ctx.lineTo(64, 56);
  ctx.closePath();

  ctx.fillStyle = theme.cursorFill;
  ctx.fill();

  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = theme.cursorStroke;
  ctx.lineWidth = 4;
  ctx.lineJoin = 'round';
  ctx.stroke();

  ctx.restore();
}

function drawPillBadge(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  label: string,
  dotColor: string | undefined,
  theme: VideoStyleTheme
) {
  ctx.save();
  ctx.font = formatCanvasFont(theme, 28, 700);
  const textWidth = ctx.measureText(label).width;
  const padX = 28;
  const dotSpace = dotColor ? 24 : 0;
  const w = textWidth + padX * 2 + dotSpace;
  const h = 58;
  const x = cx - w / 2;
  const y = cy - h / 2;
  const radius = theme.id === 'cyberpunk' ? 10 : h / 2;

  ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 6;
  ctx.fillStyle = theme.pillBg;
  roundRect(ctx, x, y, w, h, radius);
  ctx.fill();

  ctx.shadowColor = 'transparent';
  if (theme.sketchyBorders) {
    strokeThemedBox(ctx, x, y, w, h, radius, theme, theme.pillFg, 2.5);
  }

  if (dotColor) {
    ctx.beginPath();
    ctx.arc(x + padX + 6, cy, 7, 0, Math.PI * 2);
    ctx.fillStyle = dotColor;
    ctx.fill();
  }

  ctx.fillStyle = theme.pillFg;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(label, x + padX + dotSpace, cy + 1);
  ctx.restore();
}

function drawDottedPath(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  cx: number,
  cy: number,
  x2: number,
  y2: number,
  phase: number,
  color = 'rgba(255, 255, 255, 0.65)'
) {
  ctx.save();
  ctx.setLineDash([12, 14]);
  ctx.lineDashOffset = -phase * 48;
  ctx.strokeStyle = color;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.quadraticCurveTo(cx, cy, x2, y2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Travelling glowing dot along quadratic curve
  const t = (phase % 1 + 1) % 1;
  const px = (1 - t) * (1 - t) * x1 + 2 * (1 - t) * t * cx + t * t * x2;
  const py = (1 - t) * (1 - t) * y1 + 2 * (1 - t) * t * cy + t * t * y2;

  ctx.shadowColor = '#8EB8FF';
  ctx.shadowBlur = 16;
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(px, py, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawAppIconSquare(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  appName: string,
  glowColor: string,
  theme: VideoStyleTheme
) {
  ctx.save();
  const x = cx - size / 2;
  const y = cy - size / 2;
  const radius = theme.id === 'cyberpunk' ? size * 0.1 : size * 0.22;

  // Ambient glow behind icon
  const glow = ctx.createRadialGradient(cx, cy, size * 0.2, cx, cy, size * 0.85);
  glow.addColorStop(0, glowColor);
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.85, 0, Math.PI * 2);
  ctx.fill();

  // Dark rounded-square tile
  ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
  ctx.shadowBlur = 32;
  ctx.shadowOffsetY = 14;
  const grad = ctx.createLinearGradient(x, y, x + size, y + size);
  grad.addColorStop(0, theme.cardHeaderBg);
  grad.addColorStop(1, theme.bgBase);
  ctx.fillStyle = grad;
  roundRect(ctx, x, y, size, size, radius);
  ctx.fill();

  ctx.shadowColor = 'transparent';
  strokeThemedBox(ctx, x, y, size, size, radius, theme, theme.cardBorder, 3);

  // Overlapping studio emblem + monogram
  const innerW = size * 0.42;
  const innerH = size * 0.32;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.lineWidth = 2.5;
  roundRect(ctx, cx - innerW * 0.68, cy - innerH * 0.72, innerW, innerH, 12);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = 'rgba(142, 184, 255, 0.18)';
  ctx.strokeStyle = theme.accentPrimary;
  roundRect(ctx, cx - innerW * 0.28, cy - innerH * 0.28, innerW, innerH, 12);
  ctx.fill();
  ctx.stroke();

  const initial = (appName.trim()[0] || 'R').toUpperCase();
  ctx.font = formatCanvasFont(theme, Math.round(size * 0.22), 800);
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(initial, cx + innerW * 0.22, cy + innerH * 0.24);

  ctx.restore();
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 3
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';

  for (const w of words) {
    const test = current ? `${current} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = w;
      if (lines.length >= maxLines) break;
    } else {
      current = test;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines;
}

/**
 * Renders TwinDesk-style accumulating blur-in karaoke captions in the top 5-17% band.
 */
function drawKaraokeCaptions(
  ctx: CanvasRenderingContext2D,
  cues: WordCue[],
  localTime: number,
  theme: VideoStyleTheme
) {
  if (!cues.length) return;

  ctx.save();
  ctx.font = formatCanvasFont(theme, 58);
  ctx.textBaseline = 'middle';

  // Group cues into clean 4-5 word chunks that fit width <= 860px
  const chunks: WordCue[][] = [];
  let currentChunk: WordCue[] = [];
  let currentWidth = 0;

  for (const cue of cues) {
    const label = cue.emoji ? `${cue.raw} ${cue.emoji}` : cue.raw;
    const wordWidth = ctx.measureText(label).width + (cue.chipColor ? 36 : 18);

    if (
      currentChunk.length >= 5 ||
      (currentChunk.length >= 3 && currentWidth + wordWidth > 860)
    ) {
      chunks.push(currentChunk);
      currentChunk = [cue];
      currentWidth = wordWidth;
    } else {
      currentChunk.push(cue);
      currentWidth += wordWidth;
    }
  }
  if (currentChunk.length) chunks.push(currentChunk);

  // Pick active chunk
  let activeChunk = chunks[0];
  for (const chunk of chunks) {
    if (localTime >= chunk[0].start - 0.04) {
      activeChunk = chunk;
    }
  }

  // Only show words spoken up to localTime
  const visibleWords = activeChunk.filter((w) => localTime >= w.start - 0.03);
  if (visibleWords.length === 0) {
    ctx.restore();
    return;
  }

  // Split activeChunk into 1 or 2 centered lines based on full chunk width (prevents jumping!)
  const lines: WordCue[][] = [[]];
  let lineWidth = 0;
  for (const cue of activeChunk) {
    const label = cue.emoji ? `${cue.raw} ${cue.emoji}` : cue.raw;
    const w = ctx.measureText(label).width + (cue.chipColor ? 38 : 20);
    if (lines[lines.length - 1].length > 0 && lineWidth + w > 840 && lines.length < 2) {
      lines.push([cue]);
      lineWidth = w;
    } else {
      lines[lines.length - 1].push(cue);
      lineWidth += w;
    }
  }

  const startY = lines.length === 1 ? 185 : 145;
  const lineGap = 86;

  lines.forEach((lineWords, lineIdx) => {
    const visibleInLine = lineWords.filter((w) => localTime >= w.start - 0.03);
    if (!visibleInLine.length) return;

    const measured = visibleInLine.map((cue) => {
      const label = cue.emoji ? `${cue.raw} ${cue.emoji}` : cue.raw;
      const textW = ctx.measureText(label).width;
      const boxW = cue.chipColor ? textW + 34 : textW;
      return { cue, label, textW, boxW };
    });

    const spaceGap = 20;
    const totalLineW =
      measured.reduce((acc, m) => acc + m.boxW, 0) +
      Math.max(0, measured.length - 1) * spaceGap;

    let drawX = REEL_WIDTH / 2 - totalLineW / 2;
    const drawY = startY + lineIdx * lineGap;

    for (const item of measured) {
      const { cue, label, boxW } = item;
      const elapsed = localTime - cue.start;
      const appear = clamp(elapsed / 0.16, 0, 1);
      const alpha = easeOutCubic(appear);

      ctx.save();
      ctx.globalAlpha = alpha;
      if (appear < 0.98 && 'filter' in ctx) {
        const blurPx = ((1 - appear) * 5).toFixed(1);
        ctx.filter = `blur(${blurPx}px)`;
      }

      if (cue.chipColor) {
        const palette = theme.chips[cue.chipColor];
        const chipH = 74;
        const chipY = drawY - chipH / 2;
        const chipRadius = theme.id === 'cyberpunk' ? 8 : theme.id === 'minimalist' ? 10 : 16;

        ctx.shadowColor = palette.glow;
        ctx.shadowBlur = 22;
        ctx.shadowOffsetY = 4;
        ctx.fillStyle = palette.bg;
        roundRect(ctx, drawX, chipY, boxW, chipH, chipRadius);
        ctx.fill();

        if (theme.sketchyBorders) {
          ctx.shadowColor = 'transparent';
          strokeThemedBox(ctx, drawX, chipY, boxW, chipH, chipRadius, theme, '#141311', 2.5);
        }

        ctx.shadowColor = 'transparent';
        ctx.fillStyle = palette.fg;
        ctx.textAlign = 'center';
        ctx.fillText(label, drawX + boxW / 2, drawY + 2);
      } else {
        ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
        ctx.shadowBlur = 14;
        ctx.shadowOffsetY = 4;
        ctx.fillStyle = '#FFFFFF';
        ctx.textAlign = 'left';
        ctx.fillText(label, drawX, drawY + 2);
      }

      ctx.restore();
      drawX += boxW + spaceGap;
    }
  });

  ctx.restore();
}

/**
 * Scene 1: GitHub Proof Browser Window Mockup
 */
function drawHookGitHubScene(
  ctx: CanvasRenderingContext2D,
  facts: RepoFacts,
  progress: number,
  theme: VideoStyleTheme
) {
  const enter = easeOutCubic(clamp(progress / 0.14, 0, 1));
  const scale = 0.94 + 0.06 * enter;

  // Start-of-video kinetic text overlays: Star count, Primary language, Last updated date
  const overlayItems = [
    {
      label: `★ ${facts.stars.toLocaleString()} Stars`,
      color: theme.chips.yellow.bg,
      delay: 0.0,
    },
    {
      label: facts.language || 'Open Source',
      color: theme.accentPrimary,
      delay: 0.05,
    },
    {
      label: `Updated ${formatRepoUpdatedDate(facts.updatedAt)}`,
      color: theme.accentSecondary,
      delay: 0.1,
    },
  ];

  ctx.save();
  ctx.font = formatCanvasFont(theme, 25, 700);
  const ovWidths = overlayItems.map((item) => ctx.measureText(item.label).width + 54);
  const ovGap = 16;
  const totalOvW =
    ovWidths.reduce((sum, w) => sum + w, 0) + (overlayItems.length - 1) * ovGap;
  const fitScale = Math.min(1, 952 / Math.max(1, totalOvW));
  const ovY = 352;
  const ovH = 54;

  ctx.translate(REEL_WIDTH / 2, ovY);
  ctx.scale(fitScale, fitScale);
  let ox = -totalOvW / 2;

  overlayItems.forEach((item, idx) => {
    const itemT = easeOutCubic(clamp((progress + 0.12 - item.delay * 0.5) / 0.18, 0, 1));
    const itemW = ovWidths[idx];
    const slideY = (1 - itemT) * 14;

    ctx.save();
    ctx.globalAlpha = 0.25 + 0.75 * itemT;
    ctx.translate(0, slideY);

    ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 6;
    ctx.fillStyle = theme.cardHeaderBg;
    fillThemedBox(ctx, ox, -ovH / 2, itemW, ovH, 14, theme);
    ctx.shadowColor = 'transparent';
    strokeThemedBox(
      ctx,
      ox,
      -ovH / 2,
      itemW,
      ovH,
      14,
      theme,
      item.color,
      theme.sketchyBorders ? 2.5 : 2
    );

    ctx.fillStyle = item.color;
    ctx.beginPath();
    ctx.arc(ox + 20, 0, 5.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#F8FAFC';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(item.label, ox + 34, 1);
    ctx.restore();

    ox += itemW + ovGap;
  });
  ctx.restore();

  ctx.save();
  ctx.translate(REEL_WIDTH / 2, 1100);
  ctx.scale(scale, scale);
  ctx.translate(-REEL_WIDTH / 2, -1100);
  ctx.globalAlpha = enter;

  const winX = 64;
  const winY = 435;
  const winW = 952;
  const winH = 1285;
  const r = theme.id === 'cyberpunk' ? 12 : 32;

  // Browser shell
  ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
  ctx.shadowBlur = 45;
  ctx.shadowOffsetY = 20;
  ctx.fillStyle = theme.cardBg;
  fillThemedBox(ctx, winX, winY, winW, winH, r, theme);

  ctx.shadowColor = 'transparent';
  strokeThemedBox(ctx, winX, winY, winW, winH, r, theme);

  // Top browser chrome
  ctx.fillStyle = theme.cardHeaderBg;
  fillThemedBox(ctx, winX, winY, winW, 92, r, theme);
  ctx.fillRect(winX, winY + 56, winW, 36);

  // Traffic lights
  const dots = ['#FF5F56', '#FFBD2E', '#27C93F'];
  dots.forEach((c, i) => {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.arc(winX + 46 + i * 32, winY + 46, 11, 0, Math.PI * 2);
    ctx.fill();
  });

  // Address bar
  ctx.fillStyle = theme.bgBase;
  roundRect(ctx, winX + 170, winY + 20, winW - 220, 52, theme.id === 'cyberpunk' ? 8 : 26);
  ctx.fill();
  ctx.strokeStyle = theme.cardBorder;
  ctx.lineWidth = 1.5;
  roundRect(ctx, winX + 170, winY + 20, winW - 220, 52, theme.id === 'cyberpunk' ? 8 : 26);
  ctx.stroke();

  ctx.font = '500 24px "JetBrains Mono", monospace';
  ctx.fillStyle = '#CBD5E1';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const urlText = `github.com/${facts.fullName}`;
  ctx.fillText(
    urlText.length > 38 ? `${urlText.slice(0, 35)}...` : urlText,
    winX + 170 + (winW - 220) / 2,
    winY + 47
  );

  // Repo icon + themed title inside page
  drawAppIconSquare(
    ctx,
    REEL_WIDTH / 2,
    winY + 185,
    116,
    facts.displayName,
    theme.glows.navy.primary,
    theme
  );

  ctx.font = formatCanvasFont(theme, 54, 800);
  ctx.fillStyle = theme.accentPrimary;
  ctx.textAlign = 'center';
  ctx.fillText(facts.displayName, REEL_WIDTH / 2, winY + 292);

  // Description lines
  ctx.font = formatCanvasFont(theme, 28, 500);
  ctx.fillStyle = '#CBD5E1';
  const desc = facts.description || `Open-source repository by ${facts.owner}`;
  const descLines = wrapLines(ctx, desc, 820, 3);
  descLines.forEach((line, idx) => {
    ctx.fillText(line, REEL_WIDTH / 2, winY + 356 + idx * 40);
  });

  // Real GitHub metadata chips row (Stars, Forks, License, Language)
  const metaItems: string[] = [
    `★ ${facts.stars.toLocaleString()} stars`,
    `${facts.forks.toLocaleString()} forks`,
  ];
  if (facts.license) metaItems.push(facts.license);
  if (facts.language) metaItems.push(facts.language);

  const metaY = winY + 356 + descLines.length * 40 + 36;
  ctx.font = '600 23px "JetBrains Mono", monospace';
  const chipWidths = metaItems.map((m) => ctx.measureText(m).width + 34);
  const totalMetaW =
    chipWidths.reduce((a, b) => a + b, 0) + (metaItems.length - 1) * 14;
  let mx = REEL_WIDTH / 2 - totalMetaW / 2;

  metaItems.forEach((m, i) => {
    const cw = chipWidths[i];
    ctx.fillStyle = theme.cardInnerBg;
    fillThemedBox(ctx, mx, metaY - 22, cw, 44, 12, theme);
    strokeThemedBox(ctx, mx, metaY - 22, cw, 44, 12, theme, theme.cardBorder, 1.5);

    ctx.fillStyle = i === 0 ? theme.chips.yellow.bg : '#E2E8F0';
    ctx.textAlign = 'center';
    ctx.fillText(m, mx + cw / 2, metaY + 1);
    mx += cw + 14;
  });

  // Real File List Card from repo
  const filesY = metaY + 62;
  const files =
    facts.topFiles.length > 0
      ? facts.topFiles
      : [
          { name: 'src', type: 'dir' as const },
          { name: 'README.md', type: 'file' as const },
          { name: 'package.json', type: 'file' as const },
        ];

  ctx.fillStyle = theme.cardInnerBg;
  fillThemedBox(ctx, winX + 44, filesY, winW - 88, 360, 20, theme);
  strokeThemedBox(ctx, winX + 44, filesY, winW - 88, 360, 20, theme);

  // Branch header bar
  ctx.fillStyle = theme.cardHeaderBg;
  fillThemedBox(ctx, winX + 44, filesY, winW - 88, 56, 20, theme);
  ctx.fillRect(winX + 44, filesY + 34, winW - 88, 22);

  ctx.font = '600 22px "JetBrains Mono", monospace';
  ctx.fillStyle = '#94A3B8';
  ctx.textAlign = 'left';
  ctx.fillText(`⎇ ${facts.defaultBranch}  ·  ${facts.fullName}`, winX + 74, filesY + 29);

  files.slice(0, 5).forEach((file, idx) => {
    const rowY = filesY + 60 + idx * 58;
    if (idx > 0) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
      ctx.beginPath();
      ctx.moveTo(winX + 44, rowY);
      ctx.lineTo(winX + winW - 44, rowY);
      ctx.stroke();
    }
    ctx.fillStyle = file.type === 'dir' ? theme.accentPrimary : '#94A3B8';
    ctx.font = '600 24px "JetBrains Mono", monospace';
    ctx.fillText(file.type === 'dir' ? `📁  ${file.name}` : `📄  ${file.name}`, winX + 74, rowY + 31);
  });

  // Real platform cards strip at bottom of mockup
  const platY = filesY + 392;
  const platforms = facts.platforms.slice(0, 3);
  const cardW = 264;
  const gap = 24;
  const stripW = platforms.length * cardW + (platforms.length - 1) * gap;
  let px = REEL_WIDTH / 2 - stripW / 2;

  platforms.forEach((plat) => {
    ctx.fillStyle = theme.cardInnerBg;
    fillThemedBox(ctx, px, platY, cardW, 118, 18, theme);
    strokeThemedBox(ctx, px, platY, cardW, 118, 18, theme);

    ctx.font = formatCanvasFont(theme, 20, 500);
    ctx.fillStyle = '#94A3B8';
    ctx.textAlign = 'center';
    ctx.fillText('SUPPORTED', px + cardW / 2, platY + 38);

    ctx.font = formatCanvasFont(theme, 32, 700);
    ctx.fillStyle = '#F8FAFC';
    ctx.fillText(plat, px + cardW / 2, platY + 80);

    px += cardW + gap;
  });

  // Tilted FREE sticker
  const stickerPop = easeOutCubic(clamp((progress - 0.18) / 0.18, 0, 1));
  if (stickerPop > 0) {
    ctx.save();
    ctx.translate(winX + winW - 140, winY + 315);
    ctx.rotate(-0.14);
    ctx.scale(stickerPop, stickerPop);
    ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
    ctx.shadowBlur = 22;
    ctx.fillStyle = theme.chips.yellow.bg;
    fillThemedBox(ctx, -104, -46, 208, 92, 20, theme);
    ctx.shadowColor = 'transparent';
    strokeThemedBox(ctx, -104, -46, 208, 92, 20, theme, theme.chips.yellow.fg, 4);

    ctx.font = formatCanvasFont(theme, 44, 800);
    ctx.fillStyle = theme.chips.yellow.fg;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('FREE', 0, 2);
    ctx.restore();
  }

  // Animated cursor gliding onto the repo title & clicking
  const moveT = easeInOutCubic(clamp((progress - 0.08) / 0.55, 0, 1));
  const curX = 830 + (540 - 830) * moveT;
  const curY = 1480 + (winY + 265 - 1480) * moveT;
  const clickPulse = progress > 0.65 ? clamp((progress - 0.65) / 0.25, 0, 1) : 0;
  drawCursor(ctx, curX, curY, 1.0, clickPulse, theme);

  ctx.restore();
}

/**
 * Scene 2: Name Reveal
 */
function drawNameRevealScene(
  ctx: CanvasRenderingContext2D,
  facts: RepoFacts,
  progress: number,
  theme: VideoStyleTheme
) {
  const enter = easeOutCubic(clamp(progress / 0.25, 0, 1));
  const scale = 0.85 + 0.15 * enter;

  ctx.save();
  ctx.globalAlpha = enter;

  // Center icon
  const iconY = 860 - (1 - enter) * 40;
  ctx.save();
  ctx.translate(REEL_WIDTH / 2, iconY);
  ctx.scale(scale, scale);
  ctx.translate(-REEL_WIDTH / 2, -iconY);
  drawAppIconSquare(
    ctx,
    REEL_WIDTH / 2,
    iconY,
    310,
    facts.displayName,
    theme.glows.indigo.primary,
    theme
  );
  ctx.restore();

  // Huge white app name
  const nameEnter = easeOutCubic(clamp((progress - 0.15) / 0.3, 0, 1));
  ctx.save();
  ctx.globalAlpha = nameEnter;
  ctx.font = formatCanvasFont(theme, 84, 800);
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
  ctx.shadowBlur = 24;
  const nameLines = wrapLines(ctx, facts.displayName, 900, 2);
  nameLines.forEach((l, idx) => {
    ctx.fillText(l, REEL_WIDTH / 2, 1110 + idx * 96);
  });
  ctx.restore();

  // Platform pills underneath
  const platEnter = easeOutCubic(clamp((progress - 0.3) / 0.3, 0, 1));
  const platforms = facts.platforms.slice(0, 3);
  const pillSpacing = 220;
  const startX = REEL_WIDTH / 2 - ((platforms.length - 1) * pillSpacing) / 2;
  const pillY = 1280 + (nameLines.length - 1) * 70 + (1 - platEnter) * 26;

  ctx.save();
  ctx.globalAlpha = platEnter;
  platforms.forEach((p, idx) => {
    drawPillBadge(ctx, startX + idx * pillSpacing, pillY, p, theme.accentPrimary, theme);
  });
  ctx.restore();

  // Cursor hovering & clicking icon
  const curT = easeInOutCubic(clamp(progress / 0.65, 0, 1));
  const curX = 760 + (548 - 760) * curT;
  const curY = 1320 + (iconY + 24 - 1320) * curT;
  const clickPulse = progress > 0.66 ? clamp((progress - 0.66) / 0.3, 0, 1) : 0;
  drawCursor(ctx, curX, curY, 1.05, clickPulse, theme);

  ctx.restore();
}

/**
 * Scene 3..N: Feature Beats (5 distinct procedural flat/3D UI composites)
 */
function drawFeatureScene(
  ctx: CanvasRenderingContext2D,
  scene: ReelScene,
  facts: RepoFacts,
  progress: number,
  localTime: number,
  theme: VideoStyleTheme
) {
  const enter = easeOutCubic(clamp(progress / 0.16, 0, 1));
  const scale = 0.92 + 0.08 * enter;

  ctx.save();
  ctx.translate(REEL_WIDTH / 2, 1080);
  ctx.scale(scale, scale);
  ctx.translate(-REEL_WIDTH / 2, -1080);
  ctx.globalAlpha = enter;

  const template = scene.visualTemplate;
  const mainPill = scene.pillLabel || facts.platforms[0] || facts.displayName;
  const secPill = scene.secondaryPillLabel || facts.platforms[1] || 'Ready';

  if (template === 'timeline_editor') {
    // Sleek dark editor monitor + colorful timeline tracks + moving playhead
    drawPillBadge(ctx, REEL_WIDTH / 2, 465, mainPill, theme.accentPrimary, theme);

    const winX = 88;
    const winY = 530;
    const winW = 904;
    const winH = 920;

    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 40;
    ctx.fillStyle = theme.cardBg;
    fillThemedBox(ctx, winX, winY, winW, winH, 28, theme);
    ctx.shadowColor = 'transparent';
    strokeThemedBox(ctx, winX, winY, winW, winH, 28, theme);

    // Window header
    ctx.fillStyle = theme.cardHeaderBg;
    fillThemedBox(ctx, winX, winY, winW, 68, 28, theme);
    ctx.fillRect(winX, winY + 40, winW, 28);
    ctx.font = formatCanvasFont(theme, 26, 700);
    ctx.fillStyle = '#E2E8F0';
    ctx.textAlign = 'left';
    ctx.fillText(facts.displayName, winX + 36, winY + 38);

    // Stage preview area
    const stageX = winX + 36;
    const stageY = winY + 94;
    const stageW = winW - 72;
    const stageH = 420;
    const stageGrad = ctx.createLinearGradient(stageX, stageY, stageX + stageW, stageY + stageH);
    stageGrad.addColorStop(0, theme.cardInnerBg);
    stageGrad.addColorStop(0.5, theme.cardHeaderBg);
    stageGrad.addColorStop(1, theme.bgBase);
    ctx.fillStyle = stageGrad;
    fillThemedBox(ctx, stageX, stageY, stageW, stageH, 20, theme);
    strokeThemedBox(ctx, stageX, stageY, stageW, stageH, 20, theme, theme.cardBorder, 1.5);

    // Animated waveform / visual bars inside stage
    const bars = 24;
    for (let i = 0; i < bars; i++) {
      const bw = 18;
      const gap = 12;
      const bx = stageX + 64 + i * (bw + gap);
      const wave = 0.45 + 0.45 * Math.sin(localTime * 4.5 + i * 0.55);
      const bh = 50 + wave * 160;
      ctx.fillStyle =
        i % 3 === 0
          ? theme.chips.yellow.bg
          : i % 2 === 0
          ? theme.chips.blue.bg
          : theme.chips.green.bg;
      roundRect(ctx, bx, stageY + stageH / 2 - bh / 2, bw, bh, 9);
      ctx.fill();
    }

    // Timeline tracks below
    const trackY = stageY + stageH + 34;
    const colors = [
      theme.chips.purple.bg,
      theme.chips.green.bg,
      theme.chips.yellow.bg,
      theme.chips.blue.bg,
    ];
    for (let r = 0; r < 3; r++) {
      const ry = trackY + r * 92;
      ctx.fillStyle = theme.bgBase;
      fillThemedBox(ctx, stageX, ry, stageW, 70, 14, theme);

      const blockStart = r === 1 ? 140 : r === 2 ? 60 : 24;
      const blockW = r === 0 ? 340 : r === 1 ? 460 : 520;
      const slide = r === 1 ? easeInOutCubic(clamp((progress - 0.25) / 0.45, 0, 1)) * 120 : 0;

      ctx.fillStyle = colors[r];
      fillThemedBox(ctx, stageX + blockStart + slide, ry + 10, blockW, 50, 12, theme);

      ctx.fillStyle = colors[(r + 1) % colors.length];
      fillThemedBox(ctx, stageX + blockStart + blockW + 24 + slide * 0.4, ry + 10, 170, 50, 12, theme);
    }

    // Scrubbing playhead
    const playheadX = stageX + 80 + progress * (stageW - 160);
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(playheadX, trackY - 12);
    ctx.lineTo(playheadX, trackY + 275);
    ctx.stroke();

    // Cursor dragging middle clip
    const curX = stageX + 280 + easeInOutCubic(clamp((progress - 0.25) / 0.45, 0, 1)) * 120;
    const curY = trackY + 125;
    const clickPulse = progress > 0.72 ? clamp((progress - 0.72) / 0.22, 0, 1) : 0;
    drawCursor(ctx, curX, curY, 1.0, clickPulse, theme);
  } else if (template === 'split_transfer') {
    // Two sleek windows connected by dotted curve + dragged file/card + green Saved badge
    drawPillBadge(ctx, 290, 475, mainPill, theme.accentPrimary, theme);
    drawPillBadge(ctx, 790, 1020, secPill, theme.accentSecondary, theme);

    // Window A (top left)
    ctx.shadowColor = 'rgba(0,0,0,0.55)';
    ctx.shadowBlur = 32;
    ctx.fillStyle = theme.cardBg;
    fillThemedBox(ctx, 84, 535, 620, 340, 24, theme);
    ctx.shadowColor = 'transparent';
    strokeThemedBox(ctx, 84, 535, 620, 340, 24, theme, theme.accentPrimary);

    ctx.font = formatCanvasFont(theme, 28, 600);
    ctx.fillStyle = '#94A3B8';
    ctx.textAlign = 'left';
    ctx.fillText('Input & Source', 124, 595);

    ctx.fillStyle = theme.chips.blue.bg;
    fillThemedBox(ctx, 124, 640, 540, 110, 18, theme);
    ctx.fillStyle = theme.chips.blue.fg;
    ctx.font = formatCanvasFont(theme, 32, 700);
    const snippet = wrapLines(ctx, scene.text, 480, 1)[0] || facts.displayName;
    ctx.fillText(snippet, 152, 704);

    // Dotted curve from Window A to Window B
    drawDottedPath(ctx, 420, 885, 360, 1060, 540, 1140, localTime * 0.9);

    // Window B (bottom right)
    ctx.shadowColor = 'rgba(0,0,0,0.55)';
    ctx.shadowBlur = 32;
    ctx.fillStyle = theme.cardBg;
    fillThemedBox(ctx, 356, 1085, 640, 380, 24, theme);
    ctx.shadowColor = 'transparent';
    const arrived = progress > 0.72;
    strokeThemedBox(
      ctx,
      356,
      1085,
      640,
      380,
      24,
      theme,
      arrived ? theme.accentSecondary : theme.cardBorder,
      arrived ? 3.5 : theme.cardBorderWidth
    );

    ctx.font = formatCanvasFont(theme, 28, 600);
    ctx.fillStyle = '#94A3B8';
    ctx.fillText('Output Result', 396, 1145);

    // Destination slot
    ctx.fillStyle = theme.bgBase;
    fillThemedBox(ctx, 396, 1190, 560, 150, 18, theme);

    if (arrived) {
      drawPillBadge(ctx, 830, 1410, 'Done ✓', theme.accentSecondary, theme);
    }

    // Dragged file/action card moving along path
    const dragT = easeInOutCubic(clamp((progress - 0.18) / 0.56, 0, 1));
    const cardX = 320 + (620 - 320) * dragT;
    const cardY = 740 + (1265 - 740) * dragT;

    ctx.save();
    ctx.translate(cardX, cardY);
    ctx.shadowColor = 'rgba(0,0,0,0.5)';
    ctx.shadowBlur = 24;
    ctx.fillStyle = theme.pillBg;
    fillThemedBox(ctx, -78, -56, 156, 112, 18, theme);
    ctx.fillStyle = theme.accentSecondary;
    fillThemedBox(ctx, -56, -34, 112, 34, 8, theme);
    ctx.font = '800 24px "JetBrains Mono", monospace';
    ctx.fillStyle = theme.pillFg;
    ctx.textAlign = 'center';
    ctx.fillText('FILE', 0, -10);
    ctx.fillStyle = '#475569';
    ctx.font = formatCanvasFont(theme, 20, 600);
    ctx.fillText(facts.language || 'Asset', 0, 32);
    ctx.restore();

    const clickPulse = progress > 0.74 ? clamp((progress - 0.74) / 0.22, 0, 1) : 0;
    drawCursor(ctx, cardX + 26, cardY + 24, 1.0, clickPulse, theme);
  } else if (template === 'mobile_companion') {
    // Desktop window on top + Smartphone below connected via dotted beam
    drawPillBadge(ctx, REEL_WIDTH / 2, 465, mainPill, theme.accentPrimary, theme);

    // Desktop frame
    ctx.shadowColor = 'rgba(0,0,0,0.55)';
    ctx.shadowBlur = 36;
    ctx.fillStyle = theme.cardBg;
    fillThemedBox(ctx, 110, 525, 860, 440, 26, theme);
    ctx.shadowColor = 'transparent';
    strokeThemedBox(ctx, 110, 525, 860, 440, 26, theme);

    // Inner action bar inside desktop
    ctx.fillStyle = theme.cardInnerBg;
    fillThemedBox(ctx, 160, 595, 760, 180, 20, theme);
    ctx.font = formatCanvasFont(theme, 34, 700);
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.fillText(facts.displayName, REEL_WIDTH / 2, 665);

    const active = progress > 0.55;
    ctx.fillStyle = active ? theme.accentSecondary : theme.accentPrimary;
    fillThemedBox(ctx, 290, 815, 500, 92, 46, theme);
    ctx.font = formatCanvasFont(theme, 32, 800);
    ctx.fillStyle = theme.bgBase;
    ctx.fillText(active ? 'Active & Synced' : 'Run Action', REEL_WIDTH / 2, 863);

    // Dotted beam down to phone
    drawDottedPath(ctx, REEL_WIDTH / 2, 975, REEL_WIDTH / 2 + 40, 1045, REEL_WIDTH / 2, 1105, localTime * 1.1);

    // Smartphone frame
    ctx.shadowColor = 'rgba(0,0,0,0.65)';
    ctx.shadowBlur = 36;
    ctx.fillStyle = theme.cardBg;
    fillThemedBox(ctx, 355, 1110, 370, 520, 44, theme);
    ctx.shadowColor = 'transparent';
    strokeThemedBox(
      ctx,
      355,
      1110,
      370,
      520,
      44,
      theme,
      active ? theme.accentSecondary : theme.cardBorder,
      4
    );

    // Phone screen pulse circle
    const ringR = 64 + Math.sin(localTime * 4) * 8;
    ctx.fillStyle = theme.chips.green.glow;
    ctx.beginPath();
    ctx.arc(REEL_WIDTH / 2, 1365, ringR + 28, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = theme.accentSecondary;
    ctx.beginPath();
    ctx.arc(REEL_WIDTH / 2, 1365, 56, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = formatCanvasFont(theme, 32, 800);
    ctx.fillStyle = theme.bgBase;
    ctx.fillText('✓', REEL_WIDTH / 2, 1368);

    const curT = easeInOutCubic(clamp(progress / 0.5, 0, 1));
    const curX = 760 + (540 - 760) * curT;
    const curY = 1040 + (865 - 1040) * curT;
    const clickPulse = progress > 0.52 ? clamp((progress - 0.52) / 0.25, 0, 1) : 0;
    drawCursor(ctx, curX, curY, 1.0, clickPulse, theme);
  } else if (template === 'power_twist') {
    // Dramatic "And it gets crazier" floating multi-window breakout
    drawPillBadge(ctx, 790, 475, mainPill, theme.chips.red.bg, theme);

    // Back window
    ctx.fillStyle = theme.cardInnerBg;
    fillThemedBox(ctx, 90, 525, 820, 520, 24, theme);
    strokeThemedBox(ctx, 90, 525, 820, 520, 24, theme);

    // Foreground glowing breakout window popping forward
    const pop = easeOutCubic(clamp((progress - 0.12) / 0.35, 0, 1));
    const fgX = 135;
    const fgY = 670 + (1 - pop) * 70;
    const fgW = 850;
    const fgH = 720;

    ctx.shadowColor = theme.chips.red.glow;
    ctx.shadowBlur = 46;
    ctx.fillStyle = theme.cardBg;
    fillThemedBox(ctx, fgX, fgY, fgW, fgH, 28, theme);
    ctx.shadowColor = 'transparent';
    strokeThemedBox(ctx, fgX, fgY, fgW, fgH, 28, theme, theme.chips.red.bg, 3.5);

    // Header inside popped window
    ctx.fillStyle = theme.cardHeaderBg;
    fillThemedBox(ctx, fgX, fgY, fgW, 74, 28, theme);
    ctx.fillRect(fgX, fgY + 42, fgW, 32);

    ctx.font = formatCanvasFont(theme, 28, 700);
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'left';
    ctx.fillText(`${facts.displayName} · Power Mode`, fgX + 36, fgY + 40);

    // 3 interactive capability tiles inside
    const tiles = [
      { label: 'Instant Preview', color: theme.chips.yellow.bg },
      { label: 'Custom Styling', color: theme.chips.blue.bg },
      { label: '1-Click Export', color: theme.chips.green.bg },
    ];
    tiles.forEach((t, idx) => {
      const ty = fgY + 122 + idx * 176;
      const active = progress > 0.35 + idx * 0.15;
      ctx.fillStyle = active ? theme.cardHeaderBg : theme.cardInnerBg;
      fillThemedBox(ctx, fgX + 42, ty, fgW - 84, 140, 20, theme);
      strokeThemedBox(
        ctx,
        fgX + 42,
        ty,
        fgW - 84,
        140,
        20,
        theme,
        active ? t.color : theme.cardBorder,
        2.5
      );

      ctx.fillStyle = t.color;
      fillThemedBox(ctx, fgX + 74, ty + 38, 64, 64, 16, theme);

      ctx.font = formatCanvasFont(theme, 32, 700);
      ctx.fillStyle = '#F8FAFC';
      ctx.fillText(t.label, fgX + 166, ty + 74);
    });

    const curT = easeInOutCubic(clamp(progress / 0.65, 0, 1));
    const curX = 820 + (620 - 820) * curT;
    const curY = 1520 + (fgY + 340 - 1520) * curT;
    const clickPulse = progress > 0.68 ? clamp((progress - 0.68) / 0.25, 0, 1) : 0;
    drawCursor(ctx, curX, curY, 1.05, clickPulse, theme);
  } else {
    // workspace_panels (default crisp app workspace with sidebar + interactive canvas)
    drawPillBadge(ctx, REEL_WIDTH / 2, 470, mainPill, theme.chips.yellow.bg, theme);

    const winX = 88;
    const winY = 540;
    const winW = 904;
    const winH = 920;

    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 40;
    ctx.fillStyle = theme.cardBg;
    fillThemedBox(ctx, winX, winY, winW, winH, 28, theme);
    ctx.shadowColor = 'transparent';
    strokeThemedBox(ctx, winX, winY, winW, winH, 28, theme);

    // Sidebar
    ctx.fillStyle = theme.bgBase;
    fillThemedBox(ctx, winX + 24, winY + 24, 240, winH - 48, 20, theme);

    for (let i = 0; i < 5; i++) {
      const sy = winY + 64 + i * 94;
      const isSelected = (progress < 0.5 && i === 1) || (progress >= 0.5 && i === 2);
      ctx.fillStyle = isSelected ? theme.accentPrimary : theme.cardInnerBg;
      fillThemedBox(ctx, winX + 44, sy, 200, 64, 14, theme);
      ctx.fillStyle = isSelected ? theme.bgBase : '#94A3B8';
      ctx.fillRect(winX + 66, sy + 24, 128, 16);
    }

    // Main content workspace panel
    const mainX = winX + 292;
    const mainW = winW - 316;
    ctx.fillStyle = theme.cardInnerBg;
    fillThemedBox(ctx, mainX, winY + 24, mainW, 560, 20, theme);

    // Clean feature lines inside workspace
    ctx.font = formatCanvasFont(theme, 34, 700);
    const lines = wrapLines(ctx, scene.illustration || scene.text, mainW - 80, 3);
    ctx.fillStyle = '#F8FAFC';
    ctx.textAlign = 'left';
    lines.forEach((l, idx) => {
      ctx.fillText(l, mainX + 40, winY + 120 + idx * 52);
    });

    // Interactive action button inside workspace
    const btnActive = progress > 0.62;
    ctx.fillStyle = btnActive ? theme.accentSecondary : theme.chips.yellow.bg;
    fillThemedBox(ctx, mainX + 40, winY + 460, 320, 76, 18, theme);
    ctx.font = formatCanvasFont(theme, 28, 800);
    ctx.fillStyle = theme.bgBase;
    ctx.textAlign = 'center';
    ctx.fillText(btnActive ? 'Applied ✓' : 'Apply Action', mainX + 200, winY + 500);

    // Bottom status cards
    for (let c = 0; c < 2; c++) {
      ctx.fillStyle = theme.bgBase;
      fillThemedBox(ctx, mainX + c * 298, winY + 616, 278, 280, 20, theme);
      strokeThemedBox(ctx, mainX + c * 298, winY + 616, 278, 280, 20, theme, theme.cardBorder, 1.5);

      ctx.fillStyle = c === 0 ? theme.accentPrimary : theme.chips.yellow.bg;
      roundRect(ctx, mainX + c * 298 + 32, winY + 654, 72, 16, 8);
      ctx.fill();
      ctx.fillStyle = '#334155';
      roundRect(ctx, mainX + c * 298 + 32, winY + 698, 200, 22, 8);
      ctx.fill();
      roundRect(ctx, mainX + c * 298 + 32, winY + 738, 160, 22, 8);
      ctx.fill();
    }

    const curT = easeInOutCubic(clamp(progress / 0.6, 0, 1));
    const curX = winX + 140 + (mainX + 200 - (winX + 140)) * curT;
    const curY = winY + 260 + (winY + 500 - (winY + 260)) * curT;
    const clickPulse = progress > 0.62 ? clamp((progress - 0.62) / 0.25, 0, 1) : 0;
    drawCursor(ctx, curX, curY, 1.0, clickPulse, theme);
  }

  ctx.restore();
}

/**
 * Scene: Privacy / Trust Beat (NO ACCOUNT / NO CLOUD slashed with red X -> gold padlock + dotted loop)
 */
function drawPrivacyScene(
  ctx: CanvasRenderingContext2D,
  scene: ReelScene,
  facts: RepoFacts,
  progress: number,
  localTime: number,
  theme: VideoStyleTheme
) {
  ctx.save();

  const label1 = scene.pillLabel || 'NO ACCOUNT';
  const label2 = scene.secondaryPillLabel || 'NO CLOUD';

  if (progress < 0.5) {
    // Phase 1: Account card & cloud slashed by red X
    const p = progress / 0.5;
    const enter = easeOutCubic(clamp(p / 0.25, 0, 1));
    const slash = easeOutCubic(clamp((p - 0.35) / 0.35, 0, 1));
    const splitOut = easeInOutCubic(clamp((p - 0.72) / 0.28, 0, 1));

    ctx.globalAlpha = enter * (1 - splitOut * 0.85);

    const cardW = 620;
    const cardH = 480;
    const cardX = REEL_WIDTH / 2 - cardW / 2;
    const cardY = 820;

    // Account form card
    ctx.fillStyle = theme.cardBg;
    fillThemedBox(ctx, cardX - splitOut * 90, cardY, cardW, cardH, 30, theme);
    strokeThemedBox(ctx, cardX - splitOut * 90, cardY, cardW, cardH, 30, theme);

    ctx.font = formatCanvasFont(theme, 44, 800);
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.fillText('Create account', REEL_WIDTH / 2 - splitOut * 90, cardY + 86);

    ctx.fillStyle = theme.bgBase;
    fillThemedBox(ctx, cardX + 56 - splitOut * 90, cardY + 145, cardW - 112, 74, 16, theme);
    fillThemedBox(ctx, cardX + 56 - splitOut * 90, cardY + 242, cardW - 112, 74, 16, theme);

    ctx.fillStyle = theme.accentPrimary;
    fillThemedBox(ctx, cardX + 56 - splitOut * 90, cardY + 350, cardW - 112, 78, 39, theme);

    ctx.font = formatCanvasFont(theme, 26, 600);
    ctx.fillStyle = '#64748B';
    ctx.textAlign = 'left';
    ctx.fillText('email', cardX + 84 - splitOut * 90, cardY + 190);
    ctx.fillText('password', cardX + 84 - splitOut * 90, cardY + 287);
    ctx.fillStyle = theme.bgBase;
    ctx.textAlign = 'center';
    ctx.font = formatCanvasFont(theme, 30, 700);
    ctx.fillText('Sign up', REEL_WIDTH / 2 - splitOut * 90, cardY + 398);

    // Cloud graphic above card
    ctx.fillStyle = '#CBD5E1';
    const cy = 620;
    ctx.beginPath();
    ctx.arc(REEL_WIDTH / 2, cy, 82, 0, Math.PI * 2);
    ctx.arc(REEL_WIDTH / 2 - 86, cy + 28, 62, 0, Math.PI * 2);
    ctx.arc(REEL_WIDTH / 2 + 86, cy + 28, 62, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(REEL_WIDTH / 2 - 90, cy + 20, 180, 70);

    // Big Red X slash + NO ACCOUNT / NO CLOUD lines
    if (slash > 0) {
      ctx.strokeStyle = theme.chips.red.bg;
      ctx.lineWidth = 22;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(260, 540);
      ctx.lineTo(260 + 560 * slash, 540 + 780 * slash);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(820, 540);
      ctx.lineTo(820 - 560 * slash, 540 + 780 * slash);
      ctx.stroke();

      ctx.font = formatCanvasFont(theme, 54, 800);
      ctx.fillStyle = theme.chips.red.bg;
      ctx.textAlign = 'center';
      ctx.fillText(`✕  ${label1}`, REEL_WIDTH / 2, 1410);
      ctx.fillText(`✕  ${label2}`, REEL_WIDTH / 2, 1490);
    }
  } else {
    // Phase 2: Devices linked by dotted loop around huge gold padlock
    const p = (progress - 0.5) / 0.5;
    const enter = easeOutCubic(clamp(p / 0.3, 0, 1));
    ctx.globalAlpha = enter;

    const cx = REEL_WIDTH / 2;
    const cy = 1040;

    // Dotted circular loop connecting nodes
    ctx.save();
    ctx.setLineDash([14, 16]);
    ctx.lineDashOffset = -localTime * 60;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(cx, cy, 340, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Device / App nodes around the loop
    const nodes = [
      { x: cx - 250, y: cy - 240, label: facts.platforms[0] || 'Device' },
      { x: cx + 250, y: cy - 240, label: facts.displayName },
      { x: cx, y: cy + 340, label: 'Local Storage' },
    ];
    nodes.forEach((n) => {
      ctx.fillStyle = theme.cardBg;
      fillThemedBox(ctx, n.x - 120, n.y - 54, 240, 108, 22, theme);
      strokeThemedBox(ctx, n.x - 120, n.y - 54, 240, 108, 22, theme, theme.accentPrimary);

      ctx.font = formatCanvasFont(theme, 26, 700);
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(n.label.slice(0, 14), n.x, n.y);
    });

    // Huge Gold Padlock in center
    const lockScale = 0.8 + 0.2 * enter;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(lockScale, lockScale);

    const g = ctx.createRadialGradient(0, 0, 30, 0, 0, 260);
    g.addColorStop(0, 'rgba(245, 158, 11, 0.48)');
    g.addColorStop(1, 'rgba(245, 158, 11, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 260, 0, Math.PI * 2);
    ctx.fill();

    // Shackle
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 34;
    ctx.beginPath();
    ctx.arc(0, -82, 86, Math.PI, 0);
    ctx.lineTo(86, -24);
    ctx.moveTo(-86, -82);
    ctx.lineTo(-86, -24);
    ctx.stroke();

    // Padlock body
    const lockGrad = ctx.createLinearGradient(-130, -30, 130, 190);
    lockGrad.addColorStop(0, '#FDE047');
    lockGrad.addColorStop(0.5, '#F59E0B');
    lockGrad.addColorStop(1, '#B45309');
    ctx.fillStyle = lockGrad;
    fillThemedBox(ctx, -135, -36, 270, 225, 34, theme);

    // Keyhole
    ctx.fillStyle = theme.bgBase;
    ctx.beginPath();
    ctx.arc(0, 56, 26, 0, Math.PI * 2);
    ctx.fill();
    roundRect(ctx, -12, 66, 24, 54, 8);
    ctx.fill();

    ctx.restore();
  }

  ctx.restore();
}

/**
 * Scene: Comment-DM End Card (typing comment word, creator DM bubble with app icon)
 */
function drawCtaEndCardScene(
  ctx: CanvasRenderingContext2D,
  script: ReelScript,
  progress: number,
  theme: VideoStyleTheme
) {
  ctx.save();

  const cardW = 880;
  const cardX = REEL_WIDTH / 2 - cardW / 2;

  // Top card: Viewer commenting the trigger word
  const topY = 580;
  const topH = 210;

  ctx.shadowColor = theme.chips.green.glow;
  ctx.shadowBlur = 40;
  ctx.fillStyle = theme.cardBg;
  fillThemedBox(ctx, cardX, topY, cardW, topH, 32, theme);
  ctx.shadowColor = 'transparent';
  strokeThemedBox(ctx, cardX, topY, cardW, topH, 32, theme, theme.accentSecondary);

  // Avatar circle
  ctx.fillStyle = theme.cardHeaderBg;
  ctx.beginPath();
  ctx.arc(cardX + 94, topY + 105, 52, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = formatCanvasFont(theme, 38, 700);
  ctx.fillStyle = '#94A3B8';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('Y', cardX + 94, topY + 107);

  ctx.font = formatCanvasFont(theme, 26, 500);
  ctx.fillStyle = '#94A3B8';
  ctx.textAlign = 'left';
  ctx.fillText('you', cardX + 174, topY + 64);

  // Typewriter word
  const word = script.commentWord.toLowerCase();
  const typeProgress = clamp(progress / 0.38, 0, 1);
  const chars = Math.max(1, Math.round(word.length * typeProgress));
  const typedWord = word.slice(0, chars);

  ctx.font = formatCanvasFont(theme, 58, 800);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(typedWord, cardX + 174, topY + 124);

  // Heart icon popping in after typing finishes
  if (progress > 0.36) {
    const heartPop = easeOutCubic(clamp((progress - 0.36) / 0.14, 0, 1));
    ctx.save();
    ctx.translate(cardX + cardW - 84, topY + 105);
    ctx.scale(heartPop, heartPop);
    ctx.font = '700 48px system-ui, sans-serif';
    ctx.fillStyle = '#FF4D6D';
    ctx.textAlign = 'center';
    ctx.fillText('♥', 0, 4);
    ctx.restore();
  }

  // Bottom DM Box
  const dmY = 850;
  const dmH = 520;

  if (progress < 0.44) {
    ctx.save();
    ctx.setLineDash([12, 12]);
    ctx.strokeStyle = theme.cardBorder;
    ctx.lineWidth = 3;
    ctx.fillStyle = theme.cardInnerBg;
    fillThemedBox(ctx, cardX, dmY, cardW, dmH, 32, theme);
    ctx.stroke();
    ctx.restore();

    ctx.font = formatCanvasFont(theme, 34, 600);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.textAlign = 'center';
    ctx.fillText('your DM', REEL_WIDTH / 2, dmY + dmH / 2);
  } else {
    const dmPop = easeOutCubic(clamp((progress - 0.44) / 0.22, 0, 1));
    ctx.save();
    ctx.globalAlpha = dmPop;
    ctx.translate(0, (1 - dmPop) * 32);

    ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
    ctx.shadowBlur = 36;
    ctx.fillStyle = theme.cardBg;
    fillThemedBox(ctx, cardX, dmY, cardW, dmH, 32, theme);
    ctx.shadowColor = 'transparent';
    strokeThemedBox(ctx, cardX, dmY, cardW, dmH, 32, theme);

    // Creator handle header
    ctx.fillStyle = theme.chips.yellow.bg;
    ctx.beginPath();
    ctx.arc(cardX + 76, dmY + 76, 36, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = formatCanvasFont(theme, 32, 800);
    ctx.fillStyle = theme.chips.yellow.fg;
    ctx.textAlign = 'center';
    const handleInitial = (script.creatorHandle.replace(/^@/, '')[0] || 'D').toUpperCase();
    ctx.fillText(handleInitial, cardX + 76, dmY + 78);

    ctx.textAlign = 'left';
    ctx.font = formatCanvasFont(theme, 32, 700);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(script.creatorHandle || '@devreels', cardX + 134, dmY + 62);
    ctx.font = formatCanvasFont(theme, 24, 500);
    ctx.fillStyle = '#94A3B8';
    ctx.fillText('sent you a message', cardX + 134, dmY + 98);

    // DM bubble
    const bubX = cardX + 44;
    const bubY = dmY + 148;
    const bubW = cardW - 88;
    const bubH = 326;
    const grad = ctx.createLinearGradient(bubX, bubY, bubX + bubW, bubY + bubH);
    if (theme.id === 'cyberpunk') {
      grad.addColorStop(0, '#A21CAF');
      grad.addColorStop(1, '#0891B2');
    } else if (theme.id === 'minimalist') {
      grad.addColorStop(0, '#27272A');
      grad.addColorStop(1, '#18181B');
    } else if (theme.id === 'handdrawn') {
      grad.addColorStop(0, '#374151');
      grad.addColorStop(1, '#1F2937');
    } else {
      grad.addColorStop(0, '#5B4CF5');
      grad.addColorStop(1, '#3B82F6');
    }
    ctx.fillStyle = grad;
    fillThemedBox(ctx, bubX, bubY, bubW, bubH, 26, theme);
    if (theme.sketchyBorders || theme.id === 'minimalist') {
      strokeThemedBox(ctx, bubX, bubY, bubW, bubH, 26, theme);
    }

    ctx.font = formatCanvasFont(theme, 34, 700);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText("Here's your link 🔗", bubX + 36, bubY + 54);

    // Embedded dark app card inside bubble
    const innerX = bubX + 32;
    const innerY = bubY + 92;
    const innerW = bubW - 64;
    const innerH = 196;
    ctx.fillStyle = theme.bgBase;
    fillThemedBox(ctx, innerX, innerY, innerW, innerH, 22, theme);

    drawAppIconSquare(
      ctx,
      innerX + 98,
      innerY + innerH / 2,
      128,
      script.appName,
      theme.glows.navy.primary,
      theme
    );

    ctx.font = formatCanvasFont(theme, 42, 800);
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'left';
    ctx.fillText(script.appName, innerX + 190, innerY + 74);

    ctx.font = formatCanvasFont(theme, 26, 500);
    ctx.fillStyle = '#CBD5E1';
    const shortTag = wrapLines(ctx, script.tagline, innerW - 220, 2);
    shortTag.forEach((l, i) => {
      ctx.fillText(l, innerX + 190, innerY + 124 + i * 34);
    });

    ctx.restore();
  }

  ctx.restore();
}

export interface FrameRenderContext {
  script: ReelScript;
  facts: RepoFacts;
  scene: ReelScene;
  wordCues: WordCue[];
  localTime: number;
  sceneDuration: number;
  backgroundImage?: HTMLImageElement | null;
  backgroundOpacity?: number;
}

function drawCustomSceneBackdrop(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  progress: number,
  opacity: number,
  theme: VideoStyleTheme
) {
  const scale = 1.02 + progress * 0.045;
  const drawW = REEL_WIDTH * scale;
  const drawH = REEL_HEIGHT * scale;
  const dx = (REEL_WIDTH - drawW) / 2;
  const dy = (REEL_HEIGHT - drawH) / 2 - progress * 16;

  ctx.save();
  ctx.globalAlpha = clamp(opacity, 0.15, 0.92);
  ctx.drawImage(img, dx, dy, drawW, drawH);

  // Subtle readability scrim: keeps top/caption areas high-contrast without hiding artwork
  const scrim = ctx.createLinearGradient(0, 0, 0, REEL_HEIGHT);
  scrim.addColorStop(0, 'rgba(8, 10, 18, 0.36)');
  scrim.addColorStop(0.24, 'rgba(8, 10, 18, 0.08)');
  scrim.addColorStop(0.72, 'rgba(8, 10, 18, 0.16)');
  scrim.addColorStop(1, `${theme.bgBase}CC`);
  ctx.globalAlpha = 1;
  ctx.fillStyle = scrim;
  ctx.fillRect(0, 0, REEL_WIDTH, REEL_HEIGHT);
  ctx.restore();
}

/**
 * Renders the empty 1080x1920 preview state using the currently active video theme.
 */
export function renderIdlePreviewFrame(
  ctx: CanvasRenderingContext2D,
  styleId?: VideoStyleId
) {
  const theme = getVideoStyleTheme(styleId);
  const scaleX = ctx.canvas.width / REEL_WIDTH || 1;
  const scaleY = ctx.canvas.height / REEL_HEIGHT || 1;

  ctx.save();
  ctx.scale(scaleX, scaleY);
  drawBackground(ctx, 'navy', 0, theme);

  ctx.font = formatCanvasFont(theme, 46, 700);
  ctx.fillStyle = 'rgba(248, 250, 252, 0.72)';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('1080 × 1920 Preview', REEL_WIDTH / 2, REEL_HEIGHT / 2 - 42);

  ctx.font = formatCanvasFont(theme, 30, 500);
  ctx.fillStyle = theme.accentPrimary;
  ctx.fillText(`${theme.name} · ${theme.fontLabel}`, REEL_WIDTH / 2, REEL_HEIGHT / 2 + 18);

  ctx.font = formatCanvasFont(theme, 26, 400);
  ctx.fillStyle = 'rgba(148, 163, 184, 0.72)';
  ctx.fillText(
    'Fetch a GitHub repo to build your reel',
    REEL_WIDTH / 2,
    REEL_HEIGHT / 2 + 74
  );
  ctx.restore();
}

/**
 * Renders a single frame onto any 2D Canvas context scaled from the 1080x1920 reference space
 * (supports 720p, 1080p, and 4K offscreen MP4 export as well as live preview).
 */
export function renderReelFrame(
  ctx: CanvasRenderingContext2D,
  input: FrameRenderContext
) {
  const {
    script,
    facts,
    scene,
    wordCues,
    localTime,
    sceneDuration,
    backgroundImage,
    backgroundOpacity = 0.58,
  } = input;
  const theme = getVideoStyleTheme(script.videoStyle);
  const progress = clamp(localTime / Math.max(0.1, sceneDuration), 0, 1);
  const scaleX = ctx.canvas.width / REEL_WIDTH || 1;
  const scaleY = ctx.canvas.height / REEL_HEIGHT || 1;

  ctx.save();
  ctx.scale(scaleX, scaleY);
  drawBackground(ctx, scene.backgroundTint, localTime, theme);

  if (backgroundImage && backgroundImage.complete && backgroundImage.naturalWidth > 0) {
    drawCustomSceneBackdrop(ctx, backgroundImage, progress, backgroundOpacity, theme);
  }

  if (scene.kind === 'hook') {
    drawHookGitHubScene(ctx, facts, progress, theme);
  } else if (scene.kind === 'reveal') {
    drawNameRevealScene(ctx, facts, progress, theme);
  } else if (scene.kind === 'privacy') {
    drawPrivacyScene(ctx, scene, facts, progress, localTime, theme);
  } else if (scene.kind === 'cta') {
    drawCtaEndCardScene(ctx, script, progress, theme);
  } else {
    drawFeatureScene(ctx, scene, facts, progress, localTime, theme);
  }

  drawKaraokeCaptions(ctx, wordCues, localTime, theme);
  ctx.restore();
}

import type {
  BackgroundTint,
  ReelScene,
  RepoFacts,
  SceneBackgroundImage,
  VideoStyleId,
} from './types';
import { getVideoStyleTheme, type VideoStyleTheme } from './video-styles';

export type ReadmeDomainMotif =
  | 'quran_sacred'
  | 'audio_media'
  | 'video_studio'
  | 'ai_neural'
  | 'network_sync'
  | 'security_lock'
  | 'database_data'
  | 'developer_code'
  | 'mobile_device'
  | 'ui_workspace';

export interface ReadmeVisualSignals {
  headings: string[];
  keywords: string[];
  motifs: ReadmeDomainMotif[];
  primaryMotif: ReadmeDomainMotif;
}

const STOP_WORDS = new Set([
  'with', 'from', 'that', 'this', 'your', 'have', 'will', 'into', 'about',
  'more', 'than', 'using', 'used', 'make', 'made', 'when', 'where', 'what',
  'which', 'there', 'their', 'they', 'been', 'also', 'only', 'just', 'over',
  'such', 'some', 'free', 'open', 'source', 'github', 'readme', 'license',
  'install', 'installation', 'usage', 'getting', 'started', 'support', 'features',
  'feature', 'overview', 'project', 'tool', 'application', 'app', 'build',
]);

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/**
 * Strips potentially unsafe constructs or external network references from SVG
 * so it can never taint an HTML5 <canvas> during 30fps MP4 encoding.
 */
export function sanitizeSvgForCanvas(rawSvg: string): string | null {
  const match = rawSvg.match(/<svg[\s\S]*?<\/svg>/i);
  if (!match) return null;

  let svg = match[0]
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/<(iframe|object|embed|link)[\s\S]*?(?:<\/\1>|\/?>)/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/\s(?:href|xlink:href)\s*=\s*(?:"(?!#)[^"]*"|'(?!#)[^']*')/gi, '')
    .replace(/javascript\s*:/gi, '');

  // Ensure xmlns and standard 9:16 viewBox are present on the root <svg>
  svg = svg.replace(/<svg\b([^>]*)>/i, (_full, attrs: string) => {
    let cleanedAttrs = attrs
      .replace(/\bxmlns\s*=\s*(?:"[^"]*"|'[^']*')/gi, '')
      .replace(/\bwidth\s*=\s*(?:"[^"]*"|'[^']*')/gi, '')
      .replace(/\bheight\s*=\s*(?:"[^"]*"|'[^']*')/gi, '');

    if (!/\bviewBox\s*=/i.test(cleanedAttrs)) {
      cleanedAttrs += ' viewBox="0 0 1080 1920"';
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1920"${cleanedAttrs}>`;
  });

  return svg;
}

export function svgToDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

// Client-side decoded HTMLImageElement cache for synchronous Canvas drawing
const imageElementCache = new Map<string, HTMLImageElement>();
const imagePromiseCache = new Map<string, Promise<HTMLImageElement | null>>();

export function getCachedBackgroundImage(dataUrl?: string): HTMLImageElement | null {
  if (!dataUrl || typeof window === 'undefined') return null;
  const cached = imageElementCache.get(dataUrl);
  if (cached && cached.complete && cached.naturalWidth > 0) {
    return cached;
  }
  return null;
}

export function loadBackgroundImage(dataUrl: string): Promise<HTMLImageElement | null> {
  if (typeof window === 'undefined' || !dataUrl) return Promise.resolve(null);
  const existing = imageElementCache.get(dataUrl);
  if (existing && existing.complete && existing.naturalWidth > 0) {
    return Promise.resolve(existing);
  }
  const inFlight = imagePromiseCache.get(dataUrl);
  if (inFlight) return inFlight;

  const promise = new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      imageElementCache.set(dataUrl, img);
      imagePromiseCache.delete(dataUrl);
      resolve(img);
    };
    img.onerror = () => {
      imagePromiseCache.delete(dataUrl);
      resolve(null);
    };
    img.src = dataUrl;
  });

  imagePromiseCache.set(dataUrl, promise);
  return promise;
}

export async function preloadSceneBackgroundImages(
  backgrounds?: Record<string, SceneBackgroundImage>
): Promise<void> {
  if (!backgrounds || typeof window === 'undefined') return;
  const entries = Object.values(backgrounds);
  if (entries.length === 0) return;
  await Promise.all(entries.map((bg) => loadBackgroundImage(bg.dataUrl)));
}

/**
 * Extracts real headings, technical keywords, and visual domain motifs
 * directly from the repository's README and facts.
 */
export function extractReadmeVisualSignals(facts: RepoFacts): ReadmeVisualSignals {
  const readme = facts.readmeExcerpt || '';
  const headings: string[] = [];

  for (const line of readme.split(/\r?\n/)) {
    const m = line.trim().match(/^#{1,3}\s+(.+)$/);
    if (m) {
      const clean = m[1]
        .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
        .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
        .replace(/[`*_~<>]/g, '')
        .trim();
      if (clean.length >= 3 && clean.length <= 42 && !headings.includes(clean)) {
        headings.push(clean);
      }
      if (headings.length >= 8) break;
    }
  }

  const corpus = [
    facts.description,
    ...facts.topics,
    ...facts.features,
    ...headings,
    readme.slice(0, 2600),
  ]
    .join(' ')
    .toLowerCase();

  const wordCounts = new Map<string, number>();
  for (const token of corpus.split(/[^a-z0-9-]+/)) {
    if (token.length < 4 || token.length > 20 || STOP_WORDS.has(token) || /^\d+$/.test(token)) {
      continue;
    }
    wordCounts.set(token, (wordCounts.get(token) ?? 0) + 1);
  }

  const topWords = Array.from(wordCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12)
    .map(([w]) => w);

  const keywords = Array.from(
    new Set([...facts.topics.slice(0, 5), ...topWords])
  ).slice(0, 10);

  const motifMatchers: [ReadmeDomainMotif, RegExp][] = [
    ['quran_sacred', /\b(quran|ayah|surah|recitation|reciter|arabic|tajweed|mushaf|islamic)\b/i],
    ['video_studio', /\b(video|timeline|subtitle|captions?|ffmpeg|mp4|render|frames?|studio|editor|animation)\b/i],
    ['audio_media', /\b(audio|voice|tts|waveform|music|sound|podcast|reciter|speech|mp3|wav|track)\b/i],
    ['ai_neural', /\b(ai|llm|gemini|openai|model|neural|agent|vector|embedding|rag|transformer|ml)\b/i],
    ['network_sync', /\b(sync|peer|p2p|network|clipboard|remote|stream|socket|bridge|connect|transfer)\b/i],
    ['security_lock', /\b(encrypt|e2ee|privacy|offline|local-first|auth|security|zero-knowledge|vault|key)\b/i],
    ['database_data', /\b(database|postgres|sqlite|sql|prisma|drizzle|schema|storage|cache|redis|query)\b/i],
    ['mobile_device', /\b(android|ios|iphone|mobile|phone|tablet|flutter|react-native)\b/i],
    ['developer_code', /\b(cli|terminal|sdk|api|typescript|rust|python|compiler|plugin|framework)\b/i],
  ];

  const motifs: ReadmeDomainMotif[] = [];
  for (const [motif, regex] of motifMatchers) {
    if (regex.test(corpus)) {
      motifs.push(motif);
    }
  }
  if (motifs.length === 0) {
    motifs.push('ui_workspace');
  }

  return {
    headings,
    keywords,
    motifs,
    primaryMotif: motifs[0],
  };
}

function getTintPalette(tint: BackgroundTint, theme: VideoStyleTheme): {
  a: string;
  b: string;
  glow: string;
} {
  if (theme.id === 'cyberpunk') {
    if (tint === 'maroon') return { a: '#F43F5E', b: '#A855F7', glow: 'rgba(244, 63, 94, 0.35)' };
    if (tint === 'teal') return { a: '#10B981', b: '#22D3EE', glow: 'rgba(34, 211, 238, 0.32)' };
    if (tint === 'indigo') return { a: '#E879F9', b: '#38BDF8', glow: 'rgba(232, 121, 249, 0.32)' };
    return { a: '#22D3EE', b: '#6366F1', glow: 'rgba(34, 211, 238, 0.32)' };
  }
  if (theme.id === 'minimalist') {
    if (tint === 'maroon') return { a: '#EF4444', b: '#F59E0B', glow: 'rgba(239, 68, 68, 0.24)' };
    if (tint === 'teal') return { a: '#F59E0B', b: '#E2E8F0', glow: 'rgba(245, 158, 11, 0.2)' };
    return { a: '#E2E8F0', b: '#94A3B8', glow: 'rgba(226, 232, 240, 0.16)' };
  }
  if (theme.id === 'handdrawn') {
    if (tint === 'maroon') return { a: '#FB7185', b: '#FDE047', glow: 'rgba(251, 113, 133, 0.24)' };
    if (tint === 'teal') return { a: '#86EFAC', b: '#93C5FD', glow: 'rgba(134, 239, 172, 0.24)' };
    return { a: '#FDE047', b: '#93C5FD', glow: 'rgba(253, 224, 71, 0.22)' };
  }
  // twindesk default
  if (tint === 'maroon') return { a: '#FF5A6A', b: '#9B8CFF', glow: 'rgba(255, 90, 106, 0.34)' };
  if (tint === 'teal') return { a: '#3DDC97', b: '#70A8FF', glow: 'rgba(61, 220, 151, 0.3)' };
  if (tint === 'indigo') return { a: '#9B8CFF', b: '#8EB8FF', glow: 'rgba(155, 140, 255, 0.3)' };
  return { a: '#70A8FF', b: '#FFD66B', glow: 'rgba(112, 168, 255, 0.3)' };
}

function buildMotifLayersSvg(
  motif: ReadmeDomainMotif,
  palette: { a: string; b: string; glow: string },
  seed: number,
  isHanddrawn: boolean
): string {
  const dash = isHanddrawn ? ' stroke-dasharray="10 8"' : '';
  const rot = (seed % 30) - 15;

  switch (motif) {
    case 'quran_sacred': {
      // Ornate 8-point geometric star mandala + gentle crescent arcs
      const rays: string[] = [];
      for (let i = 0; i < 12; i++) {
        const angle = (i * 30 + rot) * (Math.PI / 180);
        const x1 = 540 + Math.cos(angle) * 140;
        const y1 = 680 + Math.sin(angle) * 140;
        const x2 = 540 + Math.cos(angle) * 430;
        const y2 = 680 + Math.sin(angle) * 430;
        rays.push(`<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${palette.b}" stroke-opacity="0.22" stroke-width="2"${dash}/>`);
      }
      return `
        <g transform="rotate(${rot} 540 680)">
          <rect x="260" y="400" width="560" height="560" rx="28" fill="none" stroke="${palette.a}" stroke-opacity="0.28" stroke-width="3"${dash}/>
          <rect x="260" y="400" width="560" height="560" rx="28" transform="rotate(45 540 680)" fill="none" stroke="${palette.b}" stroke-opacity="0.28" stroke-width="3"${dash}/>
          <circle cx="540" cy="680" r="350" fill="none" stroke="${palette.a}" stroke-opacity="0.18" stroke-width="2"/>
          <circle cx="540" cy="680" r="210" fill="none" stroke="${palette.b}" stroke-opacity="0.25" stroke-width="2.5"/>
          ${rays.join('')}
        </g>
        <path d="M 140 1240 Q 340 1120 540 1240 T 940 1240" fill="none" stroke="${palette.b}" stroke-opacity="0.25" stroke-width="3"/>
        <path d="M 140 1295 Q 340 1175 540 1295 T 940 1295" fill="none" stroke="${palette.a}" stroke-opacity="0.18" stroke-width="2"/>
      `;
    }
    case 'audio_media':
    case 'video_studio': {
      // Multi-band studio equalizer bars + curved reel film & waveform arcs
      const bars: string[] = [];
      for (let i = 0; i < 24; i++) {
        const bx = 92 + i * 38;
        const bh = 80 + ((hashString(`${seed}-${i}`) % 260));
        const by = 640 - bh / 2;
        const col = i % 2 === 0 ? palette.a : palette.b;
        bars.push(`<rect x="${bx}" y="${by}" width="18" height="${bh}" rx="9" fill="${col}" fill-opacity="0.18"/>`);
      }
      return `
        <g>
          <circle cx="540" cy="620" r="390" fill="none" stroke="${palette.a}" stroke-opacity="0.16" stroke-width="2"${dash}/>
          <circle cx="540" cy="620" r="280" fill="none" stroke="${palette.b}" stroke-opacity="0.22" stroke-width="2.5" stroke-dasharray="14 14"/>
          ${bars.join('')}
          <path d="M 60 1180 C 260 1050, 420 1310, 620 1160 S 880 1060, 1020 1190" fill="none" stroke="${palette.a}" stroke-opacity="0.32" stroke-width="4"/>
          <path d="M 60 1220 C 260 1090, 420 1350, 620 1200 S 880 1100, 1020 1230" fill="none" stroke="${palette.b}" stroke-opacity="0.22" stroke-width="2.5"/>
        </g>
      `;
    }
    case 'ai_neural': {
      // Connected constellation neural mesh
      const pts: [number, number][] = [
        [200, 380], [490, 310], [820, 420],
        [150, 650], [540, 610], [890, 690],
        [240, 940], [560, 1020], [840, 960],
      ];
      const edges: string[] = [];
      for (let i = 0; i < pts.length; i++) {
        for (let j = i + 1; j < pts.length; j++) {
          const dist = Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]);
          if (dist < 470) {
            edges.push(
              `<line x1="${pts[i][0]}" y1="${pts[i][1]}" x2="${pts[j][0]}" y2="${pts[j][1]}" stroke="${palette.a}" stroke-opacity="0.22" stroke-width="2.5"${dash}/>`
            );
          }
        }
      }
      const nodes = pts.map(([x, y], idx) => {
        const col = idx % 2 === 0 ? palette.a : palette.b;
        return `<circle cx="${x}" cy="${y}" r="${idx === 4 ? 42 : 20}" fill="${col}" fill-opacity="0.18" stroke="${col}" stroke-opacity="0.45" stroke-width="3"/>`;
      });
      return `<g>${edges.join('')}${nodes.join('')}</g>`;
    }
    case 'network_sync':
    case 'mobile_device': {
      // Interlocking orbital device rings + packet arcs
      return `
        <g>
          <ellipse cx="540" cy="680" rx="430" ry="220" transform="rotate(-18 540 680)" fill="none" stroke="${palette.a}" stroke-opacity="0.28" stroke-width="3"${dash}/>
          <ellipse cx="540" cy="680" rx="430" ry="220" transform="rotate(18 540 680)" fill="none" stroke="${palette.b}" stroke-opacity="0.25" stroke-width="3" stroke-dasharray="16 14"/>
          <circle cx="210" cy="520" r="24" fill="${palette.a}" fill-opacity="0.45"/>
          <circle cx="870" cy="840" r="24" fill="${palette.b}" fill-opacity="0.45"/>
          <rect x="150" y="340" width="280" height="190" rx="22" fill="none" stroke="${palette.a}" stroke-opacity="0.22" stroke-width="2.5"/>
          <rect x="650" y="830" width="280" height="190" rx="22" fill="none" stroke="${palette.b}" stroke-opacity="0.22" stroke-width="2.5"/>
        </g>
      `;
    }
    case 'security_lock': {
      // Hexagonal cryptographic shield lattice
      return `
        <g>
          <polygon points="540,290 830,455 830,785 540,950 250,785 250,455" fill="none" stroke="${palette.a}" stroke-opacity="0.28" stroke-width="3"${dash}/>
          <polygon points="540,360 765,490 765,750 540,880 315,750 315,490" fill="none" stroke="${palette.b}" stroke-opacity="0.25" stroke-width="2.5"/>
          <circle cx="540" cy="620" r="145" fill="none" stroke="${palette.a}" stroke-opacity="0.32" stroke-width="4" stroke-dasharray="18 12"/>
        </g>
      `;
    }
    case 'database_data': {
      // Stacked data cylinders & architectural flow
      return `
        <g>
          <ellipse cx="540" cy="430" rx="290" ry="68" fill="none" stroke="${palette.a}" stroke-opacity="0.28" stroke-width="3"${dash}/>
          <path d="M 250 430 L 250 860 A 290 68 0 0 0 830 860 L 830 430" fill="none" stroke="${palette.a}" stroke-opacity="0.22" stroke-width="3"/>
          <path d="M 250 575 A 290 68 0 0 0 830 575" fill="none" stroke="${palette.b}" stroke-opacity="0.26" stroke-width="2.5"/>
          <path d="M 250 720 A 290 68 0 0 0 830 720" fill="none" stroke="${palette.b}" stroke-opacity="0.26" stroke-width="2.5"/>
        </g>
      `;
    }
    case 'developer_code':
    case 'ui_workspace':
    default: {
      // Layered architectural frames & geometric brackets
      return `
        <g>
          <rect x="130" y="310" width="820" height="580" rx="34" fill="none" stroke="${palette.a}" stroke-opacity="0.22" stroke-width="3"${dash}/>
          <rect x="190" y="380" width="700" height="440" rx="24" fill="none" stroke="${palette.b}" stroke-opacity="0.18" stroke-width="2"/>
          <path d="M 230 560 L 145 645 L 230 730" fill="none" stroke="${palette.a}" stroke-opacity="0.32" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="M 850 560 L 935 645 L 850 730" fill="none" stroke="${palette.b}" stroke-opacity="0.32" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
          <line x1="585" y1="510" x2="495" y2="780" stroke="${palette.a}" stroke-opacity="0.24" stroke-width="5" stroke-linecap="round"/>
        </g>
      `;
    }
  }
}

/**
 * Generates a rich, deterministic custom SVG background illustration directly from
 * the GitHub repository's README headings, domain signals, topics, and scene role.
 */
export function generateReadmeVectorBackground(
  facts: RepoFacts,
  scene: ReelScene,
  styleId: VideoStyleId,
  variantSeed = 0
): SceneBackgroundImage {
  const theme = getVideoStyleTheme(styleId);
  const signals = extractReadmeVisualSignals(facts);
  const seed = hashString(`${facts.fullName}:${scene.id}:${scene.text}:${variantSeed}`);

  // Pick a scene-appropriate motif from the README's detected motifs
  let chosenMotif: ReadmeDomainMotif =
    signals.motifs[seed % signals.motifs.length] ?? signals.primaryMotif;
  if (scene.kind === 'privacy') {
    chosenMotif = 'security_lock';
  } else if (scene.visualTemplate === 'timeline_editor' && signals.motifs.includes('video_studio')) {
    chosenMotif = 'video_studio';
  } else if (scene.visualTemplate === 'mobile_companion' && signals.motifs.includes('mobile_device')) {
    chosenMotif = 'mobile_device';
  }

  const palette = getTintPalette(scene.backgroundTint, theme);
  const cx1 = 220 + (seed % 640);
  const cy1 = 360 + ((seed >> 3) % 520);
  const cx2 = 180 + ((seed >> 6) % 720);
  const cy2 = 760 + ((seed >> 9) % 440);

  // Surface up to 4 real README keywords / headings subtly in the architectural layer
  const sceneTextWords = scene.text
    .toLowerCase()
    .split(/[^a-z0-9-]+/)
    .filter((w) => w.length >= 4 && !STOP_WORDS.has(w));
  const combinedTags = Array.from(
    new Set([
      ...sceneTextWords.slice(0, 2),
      ...signals.keywords,
      ...signals.headings.slice(0, 2),
    ])
  ).slice(0, 4);

  const keywordWatermarks = combinedTags
    .map((tag, idx) => {
      const tx = idx % 2 === 0 ? 110 : 970;
      const anchor = idx % 2 === 0 ? 'start' : 'end';
      const ty = 290 + idx * 270;
      return `<text x="${tx}" y="${ty}" text-anchor="${anchor}" font-family="monospace" font-size="30" font-weight="700" letter-spacing="4" fill="${
        idx % 2 === 0 ? palette.a : palette.b
      }" fill-opacity="0.13">${escapeXml(tag.toUpperCase().slice(0, 20))}</text>`;
    })
    .join('');

  const motifSvg = buildMotifLayersSvg(
    chosenMotif,
    palette,
    seed,
    theme.id === 'handdrawn'
  );

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1920" viewBox="0 0 1080 1920">
    <defs>
      <radialGradient id="orbA" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="${palette.a}" stop-opacity="0.34"/>
        <stop offset="60%" stop-color="${palette.b}" stop-opacity="0.10"/>
        <stop offset="100%" stop-color="${theme.bgBase}" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="orbB" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="${palette.b}" stop-opacity="0.28"/>
        <stop offset="100%" stop-color="${theme.bgBase}" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="beam" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="${palette.a}" stop-opacity="0.12"/>
        <stop offset="50%" stop-color="${palette.b}" stop-opacity="0.06"/>
        <stop offset="100%" stop-color="${theme.bgBase}" stop-opacity="0"/>
      </linearGradient>
    </defs>
    <rect width="1080" height="1920" fill="${theme.bgBase}"/>
    <polygon points="0,240 1080,40 1080,680 0,980" fill="url(#beam)"/>
    <circle cx="${cx1}" cy="${cy1}" r="520" fill="url(#orbA)"/>
    <circle cx="${cx2}" cy="${cy2}" r="460" fill="url(#orbB)"/>
    ${motifSvg}
    ${keywordWatermarks}
  </svg>`;

  const cleanSvg = sanitizeSvgForCanvas(svg) ?? svg;
  const motifLabel = chosenMotif.replace(/_/g, ' ');
  const summaryTags = combinedTags.slice(0, 3).join(', ') || facts.displayName;

  return {
    sceneId: scene.id,
    dataUrl: svgToDataUrl(cleanSvg),
    conceptSummary: `${motifLabel} backdrop inspired by ${summaryTags}`,
    readmeKeywords: combinedTags,
    source: 'readme-svg-engine',
    styleId,
  };
}

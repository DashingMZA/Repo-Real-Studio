import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { sanitizeSvgForCanvas, svgToDataUrl } from '@/lib/readme-illustrator';
import { getVideoStyleTheme } from '@/lib/video-styles';
import type {
  ReelScene,
  RepoFacts,
  SceneBackgroundImage,
  VideoStyleId,
} from '@/lib/types';

interface SceneBackgroundRequest {
  facts?: RepoFacts;
  scenes?: ReelScene[];
  videoStyle?: VideoStyleId;
  variantSeed?: number;
}

interface GeminiIllustrationItem {
  sceneId?: string;
  conceptSummary?: string;
  readmeKeywords?: string[];
  svgMarkup?: string;
}

export async function POST(req: NextRequest) {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json(
      {
        error:
          'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets, or use Instant Vector from README below.',
      },
      { status: 503 }
    );
  }

  let body: SceneBackgroundRequest;
  try {
    body = (await req.json()) as SceneBackgroundRequest;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const facts = body.facts;
  const scenes = Array.isArray(body.scenes) ? body.scenes : [];
  const styleId: VideoStyleId = body.videoStyle ?? 'twindesk';

  if (!facts || !facts.fullName || scenes.length === 0) {
    return NextResponse.json(
      { error: 'Repository facts and at least one scene are required.' },
      { status: 400 }
    );
  }

  const theme = getVideoStyleTheme(styleId);
  const targetScenes = scenes.slice(0, 8);

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  const sceneSpecs = targetScenes
    .map(
      (s, i) =>
        `${i + 1}. sceneId="${s.id}" | kind="${s.kind}" | title="${s.title}" | tint="${s.backgroundTint}" | narration="${s.text}" | visualNote="${s.illustration}"`
    )
    .join('\n');

  const prompt = `Design custom 9:16 (1080x1920) SVG background illustrations grounded specifically in this GitHub repository's README content.

REPOSITORY CONTEXT:
- Full name: ${facts.fullName}
- Display name: ${facts.displayName}
- Description: ${facts.description || 'N/A'}
- Language: ${facts.language || 'N/A'}
- Topics: ${facts.topics.join(', ') || 'None'}
- Features:
${facts.features.map((f, i) => `  - ${f}`).join('\n')}
- README excerpt:
"""
${(facts.readmeExcerpt || '').slice(0, 3400)}
"""

ACTIVE VIDEO STYLE:
- Style Name: ${theme.name}
- Base dark canvas background: ${theme.bgBase}
- Accent Primary: ${theme.accentPrimary}
- Accent Secondary: ${theme.accentSecondary}
- Card Border Style: ${theme.sketchyBorders ? 'sketchy hand-drawn chalk lines' : 'clean vector geometry'}

SCENES TO ILLUSTRATE${body.variantSeed ? ` (variation seed #${body.variantSeed})` : ''}:
${sceneSpecs}

ART DIRECTION RULES:
1. Every scene MUST visually illustrate concrete domain concepts, tools, workflows, or symbols actually described in the README above (never generic unrelated stock shapes).
2. Output a complete, valid self-contained <svg viewBox="0 0 1080 1920" xmlns="http://www.w3.org/2000/svg"> for each scene.
3. Layer depth cleanly:
   - Base rect filled with ${theme.bgBase}
   - Soft <defs> radial/linear gradients and atmospheric light blooms
   - Distinct focal architectural/domain vector illustration across the upper and middle canvas (y=180..1380) using crisp paths, circles, curves, polygons, wave/node/geometric art relevant to the README & scene narration
   - Keep the bottom caption zone (y=1420..1860) darker/uncluttered so white karaoke captions stay legible
4. NEVER use <script>, <foreignObject>, external <image> URLs, event attributes, or readable large paragraphs of text inside the SVG. Keep any subtle decorative labels ultra-short (1-2 uppercase words from the README).
5. Return exactly one item per requested sceneId.`;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        systemInstruction:
          'You are a vector motion-graphics art director. Produce compact, valid, visually rich 1080x1920 SVG background artwork per scene strictly matching the JSON schema. Keep each svgMarkup concise (around 15-35 SVG elements) yet expressive.',
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            illustrations: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  sceneId: { type: Type.STRING },
                  conceptSummary: {
                    type: Type.STRING,
                    description: 'Short 6-12 word description of the README concept depicted.',
                  },
                  readmeKeywords: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                    description: 'Up to 4 short keywords drawn directly from the README.',
                  },
                  svgMarkup: {
                    type: Type.STRING,
                    description:
                      'Valid self-contained <svg viewBox="0 0 1080 1920" xmlns="http://www.w3.org/2000/svg">...</svg> string.',
                  },
                },
                required: ['sceneId', 'conceptSummary', 'readmeKeywords', 'svgMarkup'],
              },
            },
          },
          required: ['illustrations'],
        },
      },
    });

    const rawText = (response.text ?? '').trim();
    if (!rawText) {
      return NextResponse.json(
        { error: 'Gemini returned an empty illustration response.' },
        { status: 502 }
      );
    }

    const parsed = JSON.parse(rawText) as { illustrations?: GeminiIllustrationItem[] };
    const items = Array.isArray(parsed.illustrations) ? parsed.illustrations : [];

    const results: SceneBackgroundImage[] = [];
    for (const item of items) {
      if (!item.sceneId || !item.svgMarkup) continue;
      const cleanSvg = sanitizeSvgForCanvas(item.svgMarkup);
      if (!cleanSvg) continue;
      results.push({
        sceneId: item.sceneId,
        dataUrl: svgToDataUrl(cleanSvg),
        conceptSummary: (item.conceptSummary || 'Custom README illustration').trim(),
        readmeKeywords: Array.isArray(item.readmeKeywords)
          ? item.readmeKeywords.slice(0, 4).map((k) => String(k).trim()).filter(Boolean)
          : [],
        source: 'gemini-hydrogen',
        styleId,
      });
    }

    if (results.length === 0) {
      return NextResponse.json(
        { error: 'Gemini did not return valid SVG illustrations for the requested scenes.' },
        { status: 502 }
      );
    }

    return NextResponse.json({ illustrations: results });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Failed to generate custom README illustrations.';
    const lower = message.toLowerCase();
    const status = lower.includes('permission_denied') || lower.includes('api_key_invalid')
      ? 403
      : lower.includes('resource_exhausted') || lower.includes('429')
      ? 429
      : 500;
    return NextResponse.json({ error: message }, { status });
  }
}

import type {
  AudioTrackId,
  FeatureVisualTemplate,
  HighlightChipColor,
  ReelScene,
  ReelScript,
  RepoFacts,
  VideoStyleId,
  WordCue,
} from './types';

export function suggestCommentWord(facts: RepoFacts): string {
  const parts = facts.repo
    .split(/[-_]+/)
    .map((p) => p.replace(/[^a-zA-Z]/g, ''))
    .filter((p) => p.length >= 3);

  // Prefer a short, punchy word from the repo name
  const preferred = parts.find((p) => p.length >= 4 && p.length <= 7) ?? parts[0] ?? 'LINK';
  return preferred.toUpperCase();
}

function estimateSpeechSeconds(text: string, speedMultiplier = 1.25): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  // Base studio narrator ~3.5 words/s at 1.0x -> ~4.4 words/s at 1.25x
  const wps = 3.55 * speedMultiplier;
  return Math.max(2.0, Number((words / wps + 0.35).toFixed(2)));
}

function deriveOutcomePhrase(facts: RepoFacts): string {
  const desc = (facts.description || '').trim().replace(/\.$/, '');
  if (!desc) {
    return `helps you build with ${facts.displayName}`;
  }

  // Special clean phrasing for Quran Studio & similar patterns ("A ... editor for ...")
  const lower = desc.toLowerCase();
  if (lower.includes('quran') && (lower.includes('video') || lower.includes('recitation'))) {
    return 'turns any Quran recitation into a beautiful video';
  }

  // Strip leading article/verb boilerplate ("A free open-source tool that ...", "An app for ...")
  let cleaned = desc
    .replace(/^(a|an|the)\s+/i, '')
    .replace(/^(open[- ]source|free|modern|fast|simple|lightweight)\s+/gi, '')
    .replace(/^(tool|app|application|utility|editor|platform|framework|library)\s+(that|to|for)\s+/i, '');

  // If it starts with a noun like "Quran recitation video editor", turn it into an active user outcome
  if (/^(quran|video|audio|code|markdown|file|data|photo|image)/i.test(cleaned) && !/^(turns|lets|helps|makes|builds|converts|creates|generates|syncs|edits|renders)/i.test(cleaned)) {
    cleaned = `gives you a ${cleaned.charAt(0).toLowerCase()}${cleaned.slice(1)}`;
  } else {
    // Convert third-person singular or imperative verb into "turns/lets/helps..."
    cleaned = cleaned.charAt(0).toLowerCase() + cleaned.slice(1);
    const firstWord = cleaned.split(/\s+/)[0];
    if (
      firstWord &&
      !/s$/i.test(firstWord) &&
      /^(turn|convert|build|create|edit|render|manage|sync|connect|track|share|export|automate|generate|organize|design|run)/i.test(
        firstWord
      )
    ) {
      cleaned = `${firstWord}s ${cleaned.slice(firstWord.length).trim()}`;
    }
  }

  // Keep it concise (under ~11 words)
  const words = cleaned.split(/\s+/);
  if (words.length > 12) {
    cleaned = words.slice(0, 12).join(' ');
  }
  return cleaned;
}

function pickActionVerb(sentence: string): string {
  const candidates = [
    'pick',
    'choose',
    'import',
    'paste',
    'drag',
    'drop',
    'sync',
    'edit',
    'trim',
    'customize',
    'style',
    'animate',
    'preview',
    'export',
    'render',
    'generate',
    'connect',
    'share',
    'run',
    'open',
    'search',
    'translate',
    'build',
    'switch',
    'control',
  ];
  const words = sentence
    .toLowerCase()
    .replace(/[^a-z\s]/g, ' ')
    .split(/\s+/);
  for (const c of candidates) {
    if (words.includes(c) || words.includes(`${c}s`)) {
      const exact = words.find((w) => w === c || w === `${c}s`);
      if (exact) return exact;
    }
  }
  // Fallback to first meaningful 4+ letter word
  return words.find((w) => w.length >= 4 && !['with', 'that', 'this', 'your', 'from', 'into', 'just', 'then'].includes(w)) ?? 'use';
}

function chooseVisualTemplate(featureText: string, index: number, isTwist: boolean): FeatureVisualTemplate {
  if (isTwist) return 'power_twist';
  const lower = featureText.toLowerCase();
  if (/(timeline|video|subtitle|caption|recit|waveform|render|export|frame|audio|track)/.test(lower)) {
    return index % 2 === 0 ? 'timeline_editor' : 'split_transfer';
  }
  if (/(drag|drop|copy|paste|sync|transfer|file|share|import|export|send)/.test(lower)) {
    return 'split_transfer';
  }
  if (/(phone|mobile|android|ios|call|camera|notification|preview)/.test(lower)) {
    return 'mobile_companion';
  }
  return index % 2 === 0 ? 'workspace_panels' : 'split_transfer';
}

function rewriteFeatureSentence(rawFeature: string, index: number, total: number): {
  text: string;
  isTwist: boolean;
  highlightWord: string;
  highlightColor: HighlightChipColor;
  highlightEmoji?: string;
} {
  const clean = rawFeature
    .replace(/^[-*•\d.]+\s*/, '')
    .replace(/\.$/, '')
    .trim();

  // Extract label: description if formatted like "Smart Sync: Sync files across devices"
  const colonSplit = clean.split(/:\s+/);
  const body = colonSplit.length >= 2 && colonSplit[0].split(/\s+/).length <= 4
    ? colonSplit.slice(1).join(': ')
    : clean;

  const trimmedWords = body.split(/\s+/).slice(0, 15).join(' ');
  const lowerStart = trimmedWords.charAt(0).toLowerCase() + trimmedWords.slice(1);

  const isTwist = index === total - 1 && total >= 3;

  if (isTwist) {
    const text = `And it gets crazier, because you can ${lowerStart.replace(/^you can\s+/i, '').replace(/^allows you to\s+/i, '')}.`;
    return {
      text,
      isTwist: true,
      highlightWord: 'crazier',
      highlightColor: 'red',
    };
  }

  let sentence = '';
  if (/^(you can|just|simply|easily|drag|pick|choose|import|sync|edit|export|customize|add|use|create|generate|preview)/i.test(lowerStart)) {
    if (/^(you can|just|simply)/i.test(lowerStart)) {
      sentence = `${lowerStart.charAt(0).toUpperCase()}${lowerStart.slice(1)}.`;
    } else {
      sentence = `You just ${lowerStart}.`;
    }
  } else {
    sentence = `You can ${lowerStart}.`;
  }

  const verb = pickActionVerb(sentence);
  return {
    text: sentence,
    isTwist: false,
    highlightWord: verb,
    highlightColor: 'green',
  };
}

export function buildTemplateScript(
  facts: RepoFacts,
  creatorHandle = '@devreels',
  speedMultiplier = 1.25,
  videoStyle: VideoStyleId = 'twindesk',
  audioTrack: AudioTrackId = 'none',
  audioTrackVolume = 0.22
): ReelScript {
  const commentWord = suggestCommentWord(facts);
  const outcome = deriveOutcomePhrase(facts);
  const platformSummary =
    facts.platforms.length > 0 ? facts.platforms.slice(0, 3).join(', ') : facts.language || 'your device';

  const scenes: ReelScene[] = [];

  // 1. Hook + GitHub Proof
  const hookText = `There is a free tool on GitHub that ${outcome}, and it's called ${facts.displayName}.`;
  scenes.push({
    id: 'hook',
    kind: 'hook',
    title: 'Hook & GitHub Proof',
    text: hookText,
    captionHighlights: ['free'],
    highlightColor: 'yellow',
    highlightEmoji: '✨',
    illustration: `Browser window showing github.com/${facts.fullName} with real stars, license, and files`,
    visualTemplate: 'workspace_panels',
    backgroundTint: 'navy',
    estimatedDuration: estimateSpeechSeconds(hookText, speedMultiplier),
    pillLabel: 'GitHub',
  });

  // 2. Name Reveal
  const revealText = `${facts.displayName} runs cleanly on ${platformSummary}.`;
  scenes.push({
    id: 'reveal',
    kind: 'reveal',
    title: 'Name Reveal',
    text: revealText,
    captionHighlights: [facts.displayName.split(/\s+/)[0]],
    highlightColor: 'blue',
    illustration: `Glowing black rounded-square app icon, large ${facts.displayName} title, and platform pills`,
    visualTemplate: 'workspace_panels',
    backgroundTint: 'indigo',
    estimatedDuration: Math.max(2.4, estimateSpeechSeconds(revealText, speedMultiplier)),
    pillLabel: facts.platforms[0] ?? 'App',
  });

  // 3. Feature Beats (3-5)
  const rawFeatures =
    facts.features.length > 0
      ? facts.features.slice(0, 5)
      : [
          `explore ${facts.displayName} right from a clean workspace`,
          `customize settings and preview changes in real time`,
          `export finished output in one click`,
        ];

  rawFeatures.forEach((feat, idx) => {
    const built = rewriteFeatureSentence(feat, idx, rawFeatures.length);
    const template = chooseVisualTemplate(feat, idx, built.isTwist);
    scenes.push({
      id: `feature-${idx + 1}`,
      kind: 'feature',
      title: built.isTwist ? `Power Feature (${idx + 1})` : `Feature ${idx + 1}`,
      text: built.text,
      captionHighlights: [built.highlightWord],
      highlightColor: built.highlightColor,
      illustration: `Cursor illustrates: ${feat}`,
      visualTemplate: template,
      backgroundTint: built.isTwist ? 'maroon' : 'navy',
      isTwist: built.isTwist,
      estimatedDuration: Math.max(3.6, estimateSpeechSeconds(built.text, speedMultiplier)),
      pillLabel: facts.platforms[idx % facts.platforms.length] ?? facts.displayName,
      secondaryPillLabel:
        facts.platforms[(idx + 1) % facts.platforms.length] ?? 'Export',
    });
  });

  // 4. Optional Privacy/Trust Beat (only if genuinely supported by README)
  if (facts.privacyClaims.hasClaim) {
    const privacyLead = facts.privacyClaims.noAccount && facts.privacyClaims.noCloud
      ? 'without any account or cloud'
      : facts.privacyClaims.offline
      ? 'completely offline without any cloud'
      : 'without any account or upload';
    const trustKeyword = facts.privacyClaims.offline ? 'offline' : 'local';
    const privacyText = `And all of that works ${privacyLead}, staying 100% ${trustKeyword} on your device.`;

    scenes.push({
      id: 'privacy',
      kind: 'privacy',
      title: 'Privacy & Local Trust',
      text: privacyText,
      captionHighlights: [trustKeyword],
      highlightColor: 'green',
      highlightEmoji: '🔒',
      illustration: 'NO ACCOUNT and NO CLOUD slashed with red X, followed by gold padlock and dotted loop',
      visualTemplate: 'workspace_panels',
      backgroundTint: 'indigo',
      estimatedDuration: Math.max(4.5, estimateSpeechSeconds(privacyText, speedMultiplier)),
      pillLabel: facts.privacyClaims.noAccount ? 'NO ACCOUNT' : 'NO UPLOAD',
      secondaryPillLabel: facts.privacyClaims.noCloud ? 'NO CLOUD' : 'NO SERVER',
    });
  }

  // 5. End Card / DM CTA
  const ctaText = `Comment ${commentWord} and I will send you the link.`;
  scenes.push({
    id: 'cta',
    kind: 'cta',
    title: 'Comment DM End Card',
    text: ctaText,
    captionHighlights: [commentWord],
    highlightColor: 'green',
    illustration: `Teal-glow DM mockup typing ${commentWord} and receiving "${creatorHandle} sent you a message"`,
    visualTemplate: 'workspace_panels',
    backgroundTint: 'teal',
    estimatedDuration: Math.max(3.2, estimateSpeechSeconds(ctaText, speedMultiplier)),
    pillLabel: commentWord,
  });

  return {
    repoFullName: facts.fullName,
    appName: facts.displayName,
    tagline: facts.description || `${facts.displayName} on GitHub`,
    commentWord,
    creatorHandle,
    source: 'template',
    videoStyle,
    audioTrack,
    audioTrackVolume,
    scenes,
  };
}

interface GeminiScriptResponse {
  commentWord?: string;
  scenes?: Array<{
    id?: string;
    kind?: string;
    title?: string;
    text?: string;
    captionHighlights?: string[];
    illustration?: string;
    visualTemplate?: string;
    isTwist?: boolean;
  }>;
}

export async function generateScriptWithGemini(
  facts: RepoFacts,
  geminiApiKey: string,
  creatorHandle = '@devreels',
  speedMultiplier = 1.25,
  videoStyle: VideoStyleId = 'twindesk',
  audioTrack: AudioTrackId = 'none',
  audioTrackVolume = 0.22
): Promise<ReelScript> {
  const suggestedWord = suggestCommentWord(facts);
  const prompt = `You are writing a fast, upbeat 35-55 second vertical promo video script in the TwinDesk "illustrated-karaoke-reel" style for a GitHub repository.

REAL REPO FACTS (never invent anything outside these facts):
- Full Name: ${facts.fullName}
- Display Name: ${facts.displayName}
- Description: ${facts.description || 'N/A'}
- Language: ${facts.language || 'N/A'}
- License: ${facts.license || 'N/A'}
- Platforms detected: ${facts.platforms.join(', ')}
- Top real features from README:
${facts.features.map((f, i) => `  ${i + 1}. ${f}`).join('\n')}
- Privacy/local-first claims in README: ${facts.privacyClaims.hasClaim ? facts.privacyClaims.claims.join(', ') : 'NONE — DO NOT INCLUDE A PRIVACY SCENE'}

STRICT RULES:
1. Hook scene (id: "hook", kind: "hook"): MUST start with this exact structure:
   "There is a free tool on GitHub that [one-line outcome the user gets], and it's called ${facts.displayName}."
   (For example, for Quran Studio: "There is a free tool on GitHub that turns any Quran recitation into a beautiful video, and it's called Quran Studio.")
   Highlight ONLY ["free"] in captionHighlights.
2. Name reveal scene (id: "reveal", kind: "reveal"): Short ~2s sentence introducing ${facts.displayName} and its real platforms (${facts.platforms.join(', ')}). Highlight ONLY the app name word.
3. Feature scenes (3 to 5 scenes, kind: "feature"): One short active sentence per scene describing ONE visual action a big white cursor can illustrate. Order: setup/first use first, power features next. Make the most surprising feature start with "And it gets crazier, ..." and set isTwist: true. Highlight ONLY ONE action verb (or "crazier") per scene.
4. Privacy scene (id: "privacy", kind: "privacy"): INCLUDE ONLY IF privacy/local-first claims above are NOT "NONE". Otherwise OMIT completely. Highlight ONLY ONE trust word (like "local", "offline", or "encrypted").
5. End card CTA (id: "cta", kind: "cta"): Exact format: "Comment ${suggestedWord} and I will send you the link." Highlight ONLY ["${suggestedWord}"].
6. Never include URLs, install commands, terminal commands, star counts, or pricing beyond "free" in the spoken text.
7. Output STRICT JSON matching:
{
  "commentWord": "${suggestedWord}",
  "scenes": [
    {
      "id": "hook",
      "kind": "hook",
      "title": "Hook & GitHub Proof",
      "text": "...",
      "captionHighlights": ["free"],
      "illustration": "short visual description",
      "visualTemplate": "workspace_panels",
      "isTwist": false
    }
  ]
}
Valid visualTemplate values: "timeline_editor", "split_transfer", "workspace_panels", "mobile_companion", "power_twist".`;

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
      geminiApiKey.trim()
    )}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: 0.4,
        },
      }),
    }
  );

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`Gemini API error (${response.status}): ${errText.slice(0, 160)}`);
  }

  const data = await response.json();
  const rawText: string =
    data?.candidates?.[0]?.content?.parts?.[0]?.text ?? '';

  if (!rawText) {
    throw new Error('Gemini returned an empty response.');
  }

  const cleanedJson = rawText
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  const parsed = JSON.parse(cleanedJson) as GeminiScriptResponse;
  if (!Array.isArray(parsed.scenes) || parsed.scenes.length < 3) {
    throw new Error('Gemini JSON response did not include valid scenes.');
  }

  const validTemplates = new Set<FeatureVisualTemplate>([
    'timeline_editor',
    'split_transfer',
    'workspace_panels',
    'mobile_companion',
    'power_twist',
  ]);

  const commentWord = (parsed.commentWord || suggestedWord)
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase() || suggestedWord;

  const scenes: ReelScene[] = parsed.scenes
    .filter((s) => {
      if (s.kind === 'privacy' && !facts.privacyClaims.hasClaim) return false;
      return typeof s.text === 'string' && s.text.trim().length > 0;
    })
    .map((s, idx) => {
      const kind =
        s.kind === 'hook' ||
        s.kind === 'reveal' ||
        s.kind === 'feature' ||
        s.kind === 'privacy' ||
        s.kind === 'cta'
          ? s.kind
          : 'feature';
      const text = (s.text ?? '').trim();
      const firstHighlight = Array.isArray(s.captionHighlights) && s.captionHighlights[0]
        ? [s.captionHighlights[0]]
        : [];
      const isTwist = Boolean(s.isTwist) || /\bcrazier\b/i.test(text);

      let highlightColor: HighlightChipColor = 'green';
      let highlightEmoji: string | undefined;

      if (kind === 'hook') {
        highlightColor = 'yellow';
        highlightEmoji = '✨';
      } else if (kind === 'reveal') {
        highlightColor = 'blue';
      } else if (isTwist) {
        highlightColor = 'red';
      } else if (kind === 'privacy') {
        highlightColor = 'green';
        highlightEmoji = '🔒';
      } else if (kind === 'cta') {
        highlightColor = 'green';
      }

      const template: FeatureVisualTemplate = validTemplates.has(
        s.visualTemplate as FeatureVisualTemplate
      )
        ? (s.visualTemplate as FeatureVisualTemplate)
        : chooseVisualTemplate(text, idx, isTwist);

      return {
        id: s.id || `${kind}-${idx + 1}`,
        kind,
        title:
          s.title ||
          (kind === 'hook'
            ? 'Hook & GitHub Proof'
            : kind === 'reveal'
            ? 'Name Reveal'
            : kind === 'privacy'
            ? 'Privacy & Local Trust'
            : kind === 'cta'
            ? 'Comment DM End Card'
            : `Feature ${idx}`),
        text,
        captionHighlights: firstHighlight,
        highlightColor,
        highlightEmoji,
        illustration: s.illustration || text,
        visualTemplate: isTwist ? 'power_twist' : template,
        backgroundTint:
          kind === 'reveal' || kind === 'privacy'
            ? 'indigo'
            : isTwist
            ? 'maroon'
            : kind === 'cta'
            ? 'teal'
            : 'navy',
        isTwist,
        estimatedDuration: estimateSpeechSeconds(text, speedMultiplier),
        pillLabel:
          kind === 'privacy'
            ? facts.privacyClaims.noAccount
              ? 'NO ACCOUNT'
              : 'NO UPLOAD'
            : kind === 'cta'
            ? commentWord
            : facts.platforms[idx % Math.max(1, facts.platforms.length)] ?? facts.displayName,
        secondaryPillLabel:
          kind === 'privacy'
            ? facts.privacyClaims.noCloud
              ? 'NO CLOUD'
              : 'NO SERVER'
            : facts.platforms[(idx + 1) % Math.max(1, facts.platforms.length)] ?? 'Export',
      };
    });

  return {
    repoFullName: facts.fullName,
    appName: facts.displayName,
    tagline: facts.description || `${facts.displayName} on GitHub`,
    commentWord,
    creatorHandle,
    source: 'gemini',
    videoStyle,
    audioTrack,
    audioTrackVolume,
    scenes,
  };
}

/**
 * Splits a scene's spoken text into proportional WordCues across its actual duration,
 * tagging at most ONE payoff highlight word per scene.
 */
export function buildWordCuesForScene(scene: ReelScene, totalDuration: number): WordCue[] {
  const rawWords = scene.text.trim().split(/\s+/).filter(Boolean);
  if (rawWords.length === 0) return [];

  const highlightTarget = (scene.captionHighlights[0] ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
  let highlightedUsed = false;

  // Weight each word by character count + punctuation pause for realistic pacing
  const weights = rawWords.map((w) => {
    const cleanLen = w.replace(/[^a-zA-Z0-9]/g, '').length;
    const punctBonus = /[,.;:!?]$/.test(w) ? 3.2 : 0;
    return Math.max(2.5, cleanLen * 0.9 + 2.2 + punctBonus);
  });

  const totalWeight = weights.reduce((acc, val) => acc + val, 0);
  // Leave a tiny 0.08s settle tail at the end of the clip
  const activeSpan = Math.max(0.5, totalDuration - 0.06);

  let cursorTime = 0;
  return rawWords.map((raw, idx) => {
    const clean = raw.replace(/[^a-zA-Z0-9'-]/g, '');
    const normalized = clean.toLowerCase().replace(/[^a-z0-9]/g, '');
    const slice = (weights[idx] / totalWeight) * activeSpan;
    const start = cursorTime;
    const end = idx === rawWords.length - 1 ? totalDuration : cursorTime + slice;
    cursorTime = end;

    let chipColor: HighlightChipColor | undefined;
    let emoji: string | undefined;

    if (!highlightedUsed && highlightTarget && normalized === highlightTarget) {
      highlightedUsed = true;
      chipColor = scene.highlightColor ?? 'green';
      emoji = scene.highlightEmoji;
    }

    return {
      raw,
      clean,
      start,
      end,
      chipColor,
      emoji,
    };
  });
}

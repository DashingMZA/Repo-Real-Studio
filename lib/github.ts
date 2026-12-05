import type { RepoFacts, RepoPrivacyClaims } from './types';

export interface ParsedRepoSlug {
  owner: string;
  repo: string;
}

/**
 * Parses:
 * - https://github.com/owner/repo
 * - http://github.com/owner/repo
 * - github.com/owner/repo
 * - owner/repo
 */
export function parseGitHubRepoInput(raw: string): ParsedRepoSlug | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  let pathPart = trimmed;

  // Strip protocol if present
  if (/^https?:\/\//i.test(pathPart)) {
    try {
      const url = new URL(pathPart);
      if (!/^(www\.)?github\.com$/i.test(url.hostname)) {
        return null;
      }
      pathPart = url.pathname;
    } catch {
      return null;
    }
  } else if (/^(www\.)?github\.com\//i.test(pathPart)) {
    pathPart = pathPart.replace(/^(www\.)?github\.com\//i, '');
  }

  // Strip leading/trailing slashes and query/hash
  pathPart = pathPart.split(/[?#]/)[0].replace(/^\/+|\/+$/g, '');

  const segments = pathPart.split('/').filter(Boolean);
  if (segments.length < 2) return null;

  const owner = segments[0];
  let repo = segments[1];
  repo = repo.replace(/\.git$/i, '');

  // GitHub username & repo validation
  const validOwner = /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?$/.test(owner);
  const validRepo = /^[a-zA-Z0-9._-]+$/.test(repo) && repo !== '.' && repo !== '..';

  if (!validOwner || !validRepo) return null;

  return { owner, repo };
}

function decodeBase64Utf8(base64: string): string {
  const clean = base64.replace(/\s+/g, '');
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder('utf-8').decode(bytes);
}

export function formatRepoDisplayName(repoName: string): string {
  // Preserve PascalCase/camelCase like TwinDesk
  if (/[a-z][A-Z]/.test(repoName) && !repoName.includes('-') && !repoName.includes('_')) {
    return repoName;
  }
  return repoName
    .split(/[-_]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export function formatRepoUpdatedDate(iso: string | null | undefined): string {
  if (!iso) return 'Recently';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Recently';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}

function cleanMarkdownText(input: string): string {
  return input
    // Remove HTML tags
    .replace(/<[^>]+>/g, ' ')
    // Remove markdown images ![alt](url)
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    // Replace markdown links [label](url) -> label
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    // Remove bold/italic/code markers
    .replace(/[*_`~]/g, '')
    // Remove leading emojis/symbols if repeated
    .replace(/\s+/g, ' ')
    .trim();
}

export function extractFeaturesFromReadme(readme: string, fallbackDescription: string): string[] {
  if (!readme.trim()) {
    return fallbackDescription ? [fallbackDescription] : [];
  }

  const lines = readme.split(/\r?\n/);
  const featureSectionLines: string[] = [];
  const allBulletLines: string[] = [];

  let inFeaturesSection = false;
  let inCodeBlock = false;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (line.startsWith('```')) {
      inCodeBlock = !inCodeBlock;
      continue;
    }
    if (inCodeBlock) continue;

    const headingMatch = line.match(/^#{1,4}\s+(.+)$/);
    if (headingMatch) {
      const headingText = cleanMarkdownText(headingMatch[1]).toLowerCase();
      if (
        /(features|highlights|capabilities|what it does|key benefits|why |overview|core)/i.test(
          headingText
        )
      ) {
        inFeaturesSection = true;
      } else if (
        /(install|setup|getting started|usage|license|contributing|acknowledg|tech stack|build|development|roadmap|credits|sponsor)/i.test(
          headingText
        )
      ) {
        inFeaturesSection = false;
      }
      continue;
    }

    const bulletMatch = line.match(/^(?:[-*+]|\d+\.)\s+(.+)$/);
    if (bulletMatch) {
      const cleaned = cleanMarkdownText(bulletMatch[1]);
      if (
        cleaned.length >= 14 &&
        cleaned.length <= 200 &&
        !/^(npm|pnpm|yarn|git clone|cargo|brew|pip|docker|http)/i.test(cleaned) &&
        !/license|mit|gpl|apache|star this repo/i.test(cleaned)
      ) {
        if (inFeaturesSection) {
          featureSectionLines.push(cleaned);
        }
        allBulletLines.push(cleaned);
      }
    }
  }

  const combined = [...featureSectionLines, ...allBulletLines];
  const unique: string[] = [];
  const seen = new Set<string>();

  for (const item of combined) {
    const key = item.toLowerCase().slice(0, 48);
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(item);
    }
    if (unique.length >= 5) break;
  }

  // If README had few bullets, extract informative H2/H3 feature headings or non-badge sentences
  if (unique.length < 3) {
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (
        !line ||
        line.startsWith('#') ||
        line.startsWith('!') ||
        line.startsWith('[!') ||
        line.startsWith('<') ||
        line.startsWith('```')
      ) {
        continue;
      }
      const cleaned = cleanMarkdownText(line);
      if (
        cleaned.length >= 24 &&
        cleaned.length <= 180 &&
        !/^(npm|pnpm|yarn|git clone|cd |http)/i.test(cleaned)
      ) {
        const key = cleaned.toLowerCase().slice(0, 48);
        if (!seen.has(key)) {
          seen.add(key);
          unique.push(cleaned);
        }
      }
      if (unique.length >= 5) break;
    }
  }

  return unique.slice(0, 5);
}

export function detectPlatforms(
  readme: string,
  topics: string[],
  language: string | null,
  description: string
): string[] {
  const haystack = `${readme}\n${topics.join(' ')}\n${language ?? ''}\n${description}`.toLowerCase();
  const found: string[] = [];

  const checks: [string, RegExp][] = [
    ['Windows', /\b(windows|win32|win64|\.exe|\.msi)\b/i],
    ['macOS', /\b(macos|mac os|apple silicon|darwin|\.dmg|homebrew)\b/i],
    ['Linux', /\b(linux|ubuntu|appimage|\.deb|\.rpm|flatpak)\b/i],
    ['Web', /\b(web app|browser|pwa|next\.js|nextjs|vercel|netlify)\b/i],
    ['Android', /\b(android|\.apk|play store)\b/i],
    ['iOS', /\b(ios|iphone|ipad|app store|altstore)\b/i],
    ['Tauri', /\btauri\b/i],
    ['Electron', /\belectron\b/i],
    ['CLI', /\b(cli|command line|terminal tool)\b/i],
  ];

  for (const [label, regex] of checks) {
    if (regex.test(haystack) && !found.includes(label)) {
      found.push(label);
    }
  }

  // If Tauri or Electron is detected without OS names, mention Desktop/cross-platform if needed
  if (found.length === 0 && language) {
    found.push(language);
  }
  if (found.length === 0) {
    found.push('Open Source');
  }

  return found.slice(0, 4);
}

export function detectPrivacyClaims(readme: string, description: string): RepoPrivacyClaims {
  const text = `${description}\n${readme}`.toLowerCase();

  const noAccount = /\b(no account|without an? account|no sign[- ]?up|no login|no registration)\b/i.test(text);
  const noCloud = /\b(no cloud|no server|zero cloud|without cloud|no telemetry|no tracking|no backend)\b/i.test(text);
  const localFirst = /\b(local[- ]first|runs locally|100% local|on your device|on-device|client[- ]side|tauri|desktop app|encrypted|peer-to-peer|p2p)\b/i.test(text);
  const offline = /\b(offline|works offline|no internet|air-gapped)\b/i.test(text);

  const claims: string[] = [];
  if (noAccount) claims.push('No account required');
  if (noCloud) claims.push('No cloud or tracking');
  if (localFirst) claims.push('Runs locally on your device');
  if (offline) claims.push('Works completely offline');

  const hasClaim = noAccount || noCloud || localFirst || offline;

  return {
    hasClaim,
    claims,
    noAccount,
    noCloud,
    localFirst,
    offline,
  };
}

export async function fetchGitHubRepoFacts(
  repoInput: string,
  githubToken?: string
): Promise<RepoFacts> {
  const slug = parseGitHubRepoInput(repoInput);
  if (!slug) {
    throw new Error(
      'Invalid GitHub repository link. Enter https://github.com/owner/repo, github.com/owner/repo, or owner/repo.'
    );
  }

  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
  };
  if (githubToken && githubToken.trim()) {
    headers.Authorization = `Bearer ${githubToken.trim()}`;
  }

  const repoRes = await fetch(`https://api.github.com/repos/${slug.owner}/${slug.repo}`, {
    headers,
  });

  if (repoRes.status === 404) {
    throw new Error(`Repository "${slug.owner}/${slug.repo}" was not found or is private.`);
  }
  if (repoRes.status === 403 || repoRes.status === 429) {
    throw new Error(
      'GitHub API rate limit reached. Add an optional GitHub Personal Access Token in Settings to continue.'
    );
  }
  if (!repoRes.ok) {
    throw new Error(`GitHub API error (${repoRes.status}). Please try again.`);
  }

  const repoData = await repoRes.json();

  // Fetch README and top-level directory contents in parallel
  const [readmeRes, contentsRes] = await Promise.all([
    fetch(`https://api.github.com/repos/${slug.owner}/${slug.repo}/readme`, { headers }).catch(
      () => null
    ),
    fetch(`https://api.github.com/repos/${slug.owner}/${slug.repo}/contents`, { headers }).catch(
      () => null
    ),
  ]);

  let readmeText = '';
  if (readmeRes && readmeRes.ok) {
    const readmeJson = await readmeRes.json();
    if (typeof readmeJson.content === 'string') {
      try {
        readmeText = decodeBase64Utf8(readmeJson.content);
      } catch {
        readmeText = '';
      }
    }
  }

  let topFiles: { name: string; type: 'file' | 'dir' }[] = [];
  if (contentsRes && contentsRes.ok) {
    const contentsJson = await contentsRes.json();
    if (Array.isArray(contentsJson)) {
      topFiles = contentsJson
        .slice(0, 10)
        .map((entry: { name?: string; type?: string }) => ({
          name: String(entry.name ?? ''),
          type: entry.type === 'dir' ? ('dir' as const) : ('file' as const),
        }))
        .sort((a, b) => {
          if (a.type === b.type) return a.name.localeCompare(b.name);
          return a.type === 'dir' ? -1 : 1;
        })
        .slice(0, 6);
    }
  }

  const description: string = repoData.description || '';
  const topics: string[] = Array.isArray(repoData.topics) ? repoData.topics : [];
  const language: string | null = repoData.language ?? null;
  const license: string | null =
    repoData.license?.spdx_id && repoData.license.spdx_id !== 'NOASSERTION'
      ? repoData.license.spdx_id
      : repoData.license?.name ?? null;

  const features = extractFeaturesFromReadme(readmeText, description);
  const platforms = detectPlatforms(readmeText, topics, language, description);
  const privacyClaims = detectPrivacyClaims(readmeText, description);

  const updatedAt: string | null =
    typeof repoData.pushed_at === 'string'
      ? repoData.pushed_at
      : typeof repoData.updated_at === 'string'
      ? repoData.updated_at
      : null;

  return {
    owner: repoData.owner?.login ?? slug.owner,
    repo: repoData.name ?? slug.repo,
    displayName: formatRepoDisplayName(repoData.name ?? slug.repo),
    fullName: repoData.full_name ?? `${slug.owner}/${slug.repo}`,
    htmlUrl: repoData.html_url ?? `https://github.com/${slug.owner}/${slug.repo}`,
    description,
    stars: typeof repoData.stargazers_count === 'number' ? repoData.stargazers_count : 0,
    forks: typeof repoData.forks_count === 'number' ? repoData.forks_count : 0,
    language,
    license,
    updatedAt,
    defaultBranch: repoData.default_branch ?? 'main',
    topics,
    topFiles,
    features,
    platforms,
    privacyClaims,
    readmeExcerpt: readmeText.slice(0, 5000),
    avatarUrl: repoData.owner?.avatar_url ?? null,
  };
}

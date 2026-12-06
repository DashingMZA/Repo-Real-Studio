export type SceneKind = 'hook' | 'reveal' | 'feature' | 'privacy' | 'cta';

export type FeatureVisualTemplate =
  | 'timeline_editor'
  | 'split_transfer'
  | 'workspace_panels'
  | 'mobile_companion'
  | 'power_twist';

export type BackgroundTint = 'navy' | 'indigo' | 'maroon' | 'teal';

export type HighlightChipColor = 'yellow' | 'blue' | 'green' | 'red' | 'purple';

export interface RepoPrivacyClaims {
  hasClaim: boolean;
  claims: string[];
  noAccount: boolean;
  noCloud: boolean;
  localFirst: boolean;
  offline: boolean;
}

export interface RepoFacts {
  owner: string;
  repo: string;
  displayName: string;
  fullName: string;
  htmlUrl: string;
  description: string;
  stars: number;
  forks: number;
  language: string | null;
  license: string | null;
  updatedAt: string | null;
  defaultBranch: string;
  topics: string[];
  topFiles: { name: string; type: 'file' | 'dir' }[];
  features: string[];
  platforms: string[];
  privacyClaims: RepoPrivacyClaims;
  readmeExcerpt: string;
  avatarUrl: string | null;
}

export interface WordHighlightSpec {
  word: string;
  color: HighlightChipColor;
  emoji?: string;
}

export interface ReelScene {
  id: string;
  kind: SceneKind;
  title: string;
  text: string;
  captionHighlights: string[];
  highlightColor?: HighlightChipColor;
  highlightEmoji?: string;
  illustration: string;
  visualTemplate: FeatureVisualTemplate;
  backgroundTint: BackgroundTint;
  isTwist?: boolean;
  /** Estimated duration in seconds before/without TTS audio */
  estimatedDuration: number;
  /** Pill label shown in the scene (e.g. Windows, Mac, Timeline) */
  pillLabel?: string;
  /** Secondary pill label for transfer/comparison scenes */
  secondaryPillLabel?: string;
}

export type VideoStyleId = 'twindesk' | 'cyberpunk' | 'minimalist' | 'handdrawn';

export type AudioTrackId =
  | 'none'
  | 'lofi-chill'
  | 'lofi-midnight'
  | 'synthwave-neon'
  | 'acoustic-breeze'
  | 'acoustic-uplift';

export type ExportResolutionId = '720p' | '1080p' | '4k';

export interface ExportResolutionPreset {
  id: ExportResolutionId;
  label: string;
  dimensionsLabel: string;
  width: number;
  height: number;
  hint: string;
}

export interface ReelScript {
  repoFullName: string;
  appName: string;
  tagline: string;
  commentWord: string;
  creatorHandle: string;
  source: 'gemini' | 'template';
  videoStyle: VideoStyleId;
  audioTrack: AudioTrackId;
  audioTrackVolume: number;
  scenes: ReelScene[];
}

export interface SceneAudioClip {
  sceneId: string;
  duration: number;
  source: 'gemini' | 'browser-fallback' | 'silent';
  audioBuffer: AudioBuffer | null;
  wavBlob: Blob | null;
  warning?: string;
}

export interface SceneBackgroundImage {
  sceneId: string;
  dataUrl: string;
  conceptSummary: string;
  readmeKeywords: string[];
  source: 'gemini-hydrogen' | 'readme-svg-engine';
  styleId: VideoStyleId;
}

export interface StudioSettings {
  geminiApiKey: string;
  githubToken: string;
  voiceName: GeminiVoiceName;
  ttsSpeed: number;
  videoStyle: VideoStyleId;
  audioTrack: AudioTrackId;
  audioTrackVolume: number;
  exportResolution: ExportResolutionId;
  backgroundArtOpacity: number;
}

export type GeminiVoiceName = 'Kore' | 'Puck' | 'Fenrir' | 'Charon';

export interface WordCue {
  raw: string;
  clean: string;
  start: number;
  end: number;
  chipColor?: HighlightChipColor;
  emoji?: string;
}

export type SceneRenderStage = 'pending' | 'audio' | 'rendering' | 'done' | 'error';

export interface SceneRenderStatus {
  sceneId: string;
  title: string;
  stage: SceneRenderStage;
  progressPercent: number;
  frameCount: number;
  renderedFrames: number;
  durationSeconds: number;
}

export interface RenderProgress {
  phase: 'preparing-audio' | 'rendering-frames' | 'encoding' | 'done' | 'error';
  currentSceneIndex: number;
  totalScenes: number;
  currentSceneTitle: string;
  percent: number;
  renderedFrames: number;
  totalFrames: number;
  elapsedSeconds: number;
  etaSeconds: number | null;
  scenes: SceneRenderStatus[];
  warnings: string[];
  errorMessage?: string;
}

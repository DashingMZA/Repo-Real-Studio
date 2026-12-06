'use client';

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Film,
  KeyRound,
  Loader2,
  Mic,
  Settings2,
  Sparkles,
  Wand2,
} from 'lucide-react';
import BackgroundArtPanel from './BackgroundArtPanel';
import PreviewPlayer, { type PreviewPlayerHandle } from './PreviewPlayer';
import RenderProgressBar from './RenderProgressBar';
import SceneEditor from './SceneEditor';
import ShareExportCard, { type CompletedMp4Info } from './ShareExportCard';
import VideoStylePanel from './VideoStylePanel';
import AudioTrackPanel from './AudioTrackPanel';
import { EXPORT_RESOLUTIONS, getExportResolutionPreset } from '@/lib/export-presets';
import { fetchGitHubRepoFacts, formatRepoUpdatedDate } from '@/lib/github';
import { exportReelToMp4 } from '@/lib/mp4-exporter';
import {
  generateReadmeVectorBackground,
  preloadSceneBackgroundImages,
} from '@/lib/readme-illustrator';
import {
  buildTemplateScript,
  generateScriptWithGemini,
} from '@/lib/script-generator';
import { generateGeminiTtsForScene } from '@/lib/tts';
import type {
  AudioTrackId,
  ExportResolutionId,
  GeminiVoiceName,
  ReelScene,
  ReelScript,
  RenderProgress,
  RepoFacts,
  SceneAudioClip,
  SceneBackgroundImage,
  StudioSettings,
  VideoStyleId,
} from '@/lib/types';

const SETTINGS_STORAGE_KEY = 'repo_reel_studio_settings_v1';

const DEFAULT_SETTINGS: StudioSettings = {
  geminiApiKey: '',
  githubToken: '',
  voiceName: 'Kore',
  ttsSpeed: 1.25,
  videoStyle: 'twindesk',
  audioTrack: 'lofi-chill',
  audioTrackVolume: 0.22,
  exportResolution: '1080p',
  backgroundArtOpacity: 0.58,
};

let cachedRawSettings: string | null = null;
let cachedParsedSettings: StudioSettings = DEFAULT_SETTINGS;
const settingsListeners = new Set<() => void>();

function readStoredSettings(): StudioSettings {
  if (typeof window === 'undefined') return DEFAULT_SETTINGS;
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (raw === cachedRawSettings) {
      return cachedParsedSettings;
    }
    cachedRawSettings = raw;
    if (!raw) {
      cachedParsedSettings = DEFAULT_SETTINGS;
      return cachedParsedSettings;
    }
    const parsed = JSON.parse(raw) as Partial<StudioSettings>;
    cachedParsedSettings = {
      geminiApiKey: typeof parsed.geminiApiKey === 'string' ? parsed.geminiApiKey : '',
      githubToken: typeof parsed.githubToken === 'string' ? parsed.githubToken : '',
      voiceName:
        parsed.voiceName === 'Kore' ||
        parsed.voiceName === 'Puck' ||
        parsed.voiceName === 'Fenrir' ||
        parsed.voiceName === 'Charon'
          ? parsed.voiceName
          : 'Kore',
      ttsSpeed:
        typeof parsed.ttsSpeed === 'number' &&
        parsed.ttsSpeed >= 0.85 &&
        parsed.ttsSpeed <= 1.75
          ? parsed.ttsSpeed
          : 1.25,
      videoStyle:
        parsed.videoStyle === 'twindesk' ||
        parsed.videoStyle === 'cyberpunk' ||
        parsed.videoStyle === 'minimalist' ||
        parsed.videoStyle === 'handdrawn'
          ? parsed.videoStyle
          : 'twindesk',
      audioTrack:
        parsed.audioTrack === 'none' ||
        parsed.audioTrack === 'lofi-chill' ||
        parsed.audioTrack === 'lofi-midnight' ||
        parsed.audioTrack === 'synthwave-neon' ||
        parsed.audioTrack === 'acoustic-breeze' ||
        parsed.audioTrack === 'acoustic-uplift'
          ? parsed.audioTrack
          : 'lofi-chill',
      audioTrackVolume:
        typeof parsed.audioTrackVolume === 'number' &&
        parsed.audioTrackVolume >= 0.05 &&
        parsed.audioTrackVolume <= 0.45
          ? parsed.audioTrackVolume
          : 0.22,
      exportResolution:
        parsed.exportResolution === '720p' ||
        parsed.exportResolution === '1080p' ||
        parsed.exportResolution === '4k'
          ? parsed.exportResolution
          : '1080p',
      backgroundArtOpacity:
        typeof parsed.backgroundArtOpacity === 'number' &&
        parsed.backgroundArtOpacity >= 0.2 &&
        parsed.backgroundArtOpacity <= 0.85
          ? parsed.backgroundArtOpacity
          : 0.58,
    };
    return cachedParsedSettings;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function writeStoredSettings(updater: (prev: StudioSettings) => StudioSettings) {
  const next = updater(readStoredSettings());
  const raw = JSON.stringify(next);
  cachedRawSettings = raw;
  cachedParsedSettings = next;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(SETTINGS_STORAGE_KEY, raw);
    } catch {
      // ignore storage quota errors
    }
  }
  settingsListeners.forEach((fn) => fn());
}

function subscribeSettings(callback: () => void) {
  settingsListeners.add(callback);
  const onStorage = (e: StorageEvent) => {
    if (e.key === SETTINGS_STORAGE_KEY) callback();
  };
  window.addEventListener('storage', onStorage);
  return () => {
    settingsListeners.delete(callback);
    window.removeEventListener('storage', onStorage);
  };
}

function getServerSettingsSnapshot(): StudioSettings {
  return DEFAULT_SETTINGS;
}

const VOICE_OPTIONS: { value: GeminiVoiceName; label: string }[] = [
  { value: 'Kore', label: 'Kore (Studio Narrator)' },
  { value: 'Puck', label: 'Puck (Upbeat Male)' },
  { value: 'Fenrir', label: 'Fenrir (Warm Deep)' },
  { value: 'Charon', label: 'Charon (Crisp Informative)' },
];

const HOW_IT_WORKS_STEPS = [
  {
    step: '01',
    title: 'Paste link',
    desc: 'Enter any public GitHub URL or owner/repo slug.',
  },
  {
    step: '02',
    title: 'Facts',
    desc: 'Real stars, license, platforms, and top README features load.',
  },
  {
    step: '03',
    title: 'Script',
    desc: 'Generate with Gemini 2.5 Flash or the built-in template.',
  },
  {
    step: '04',
    title: 'Preview',
    desc: 'Watch the 9:16 karaoke reel with voiceover before exporting.',
  },
  {
    step: '05',
    title: 'Render',
    desc: 'Encode 1080×1920 H.264 + AAC frames in-browser via Mediabunny.',
  },
  {
    step: '06',
    title: 'Download',
    desc: 'Save the finished MP4 directly — no login, keys stay local.',
  },
];

export default function StudioWorkspace() {
  const settings = useSyncExternalStore(
    subscribeSettings,
    readStoredSettings,
    getServerSettingsSnapshot
  );
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [repoInput, setRepoInput] = useState('');
  const [isFetchingRepo, setIsFetchingRepo] = useState(false);
  const [repoError, setRepoError] = useState<string | null>(null);
  const [facts, setFacts] = useState<RepoFacts | null>(null);

  const [script, setScript] = useState<ReelScript | null>(null);
  const [isGeneratingScript, setIsGeneratingScript] = useState(false);
  const [scriptNotice, setScriptNotice] = useState<string | null>(null);

  const [audioClips, setAudioClips] = useState<Record<string, SceneAudioClip>>({});
  const [audioTextSnapshot, setAudioTextSnapshot] = useState<Record<string, string>>({});
  const [isGeneratingAudio, setIsGeneratingAudio] = useState(false);
  const [audioProgressText, setAudioProgressText] = useState<string | null>(null);
  const [audioWarnings, setAudioWarnings] = useState<string[]>([]);

  const [isRendering, setIsRendering] = useState(false);
  const [renderProgress, setRenderProgress] = useState<RenderProgress | null>(null);
  const [mp4Result, setMp4Result] = useState<CompletedMp4Info | null>(null);

  const [sceneBackgrounds, setSceneBackgrounds] = useState<
    Record<string, SceneBackgroundImage>
  >({});
  const [isGeneratingBgArt, setIsGeneratingBgArt] = useState(false);
  const [regeneratingBgSceneId, setRegeneratingBgSceneId] = useState<string | null>(
    null
  );
  const [bgArtStatus, setBgArtStatus] = useState<string | null>(null);
  const [bgArtError, setBgArtError] = useState<string | null>(null);

  const previewPlayerRef = useRef<PreviewPlayerHandle | null>(null);
  const renderAbortRef = useRef<AbortController | null>(null);
  const mp4UrlRef = useRef<string | null>(null);
  const bgVariantCounterRef = useRef(1);

  // Hydrate shared direct-link parameters (?repo=...&style=...&track=...&res=...) on mount
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const repoParam = params.get('repo')?.trim();
    const styleParam = params.get('style');
    const trackParam = params.get('track');
    const resParam = params.get('res');

    if (
      styleParam === 'twindesk' ||
      styleParam === 'cyberpunk' ||
      styleParam === 'minimalist' ||
      styleParam === 'handdrawn'
    ) {
      writeStoredSettings((s) => ({ ...s, videoStyle: styleParam }));
    }

    if (
      trackParam === 'none' ||
      trackParam === 'lofi-chill' ||
      trackParam === 'lofi-midnight' ||
      trackParam === 'synthwave-neon' ||
      trackParam === 'acoustic-breeze' ||
      trackParam === 'acoustic-uplift'
    ) {
      writeStoredSettings((s) => ({ ...s, audioTrack: trackParam }));
    }

    if (resParam === '720p' || resParam === '1080p' || resParam === '4k') {
      writeStoredSettings((s) => ({ ...s, exportResolution: resParam }));
    }

    if (!repoParam) return;

    let cancelled = false;
    const token = readStoredSettings().githubToken;
    void (async () => {
      await Promise.resolve();
      if (cancelled) return;
      setRepoInput(repoParam);
      setIsFetchingRepo(true);
      setRepoError(null);
      try {
        const loaded = await fetchGitHubRepoFacts(repoParam, token);
        if (cancelled) return;
        setFacts(loaded);
      } catch (err) {
        if (cancelled) return;
        setRepoError(
          err instanceof Error ? err.message : 'Failed to load shared repository.'
        );
      } finally {
        if (!cancelled) {
          setIsFetchingRepo(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  // Cleanup MP4 object URL on unmount
  useEffect(() => {
    return () => {
      if (mp4UrlRef.current) {
        URL.revokeObjectURL(mp4UrlRef.current);
      }
    };
  }, []);

  const clearExportOutput = useCallback(() => {
    if (mp4UrlRef.current) {
      URL.revokeObjectURL(mp4UrlRef.current);
      mp4UrlRef.current = null;
    }
    setMp4Result(null);
    setRenderProgress(null);
  }, []);

  const handleFetchRepo = async (overrideInput?: string) => {
    const target = (overrideInput ?? repoInput).trim();
    if (overrideInput !== undefined) {
      setRepoInput(overrideInput);
    }

    setRepoError(null);
    setScriptNotice(null);
    setAudioWarnings([]);
    clearExportOutput();

    if (!target) {
      setRepoError(
        'Please paste a GitHub repository URL or owner/repo (for example: DashingMZA/quran-studio).'
      );
      return;
    }

    setIsFetchingRepo(true);
    try {
      const loadedFacts = await fetchGitHubRepoFacts(target, settings.githubToken);
      setFacts(loadedFacts);
      setScript(null);
      setAudioClips({});
      setAudioTextSnapshot({});
      setSceneBackgrounds({});
      setBgArtStatus(null);
      setBgArtError(null);
      previewPlayerRef.current?.reset();
    } catch (err) {
      setFacts(null);
      setScript(null);
      setAudioClips({});
      setSceneBackgrounds({});
      setBgArtStatus(null);
      setBgArtError(null);
      previewPlayerRef.current?.reset();
      setRepoError(err instanceof Error ? err.message : 'Failed to load repository.');
    } finally {
      setIsFetchingRepo(false);
    }
  };

  const handleGenerateScript = async () => {
    if (!facts) return;
    setIsGeneratingScript(true);
    setScriptNotice(null);
    setAudioClips({});
    setAudioTextSnapshot({});
    setAudioWarnings([]);
    setSceneBackgrounds({});
    setBgArtStatus(null);
    setBgArtError(null);
    clearExportOutput();
    previewPlayerRef.current?.reset();

    const defaultHandle = `@${facts.owner.toLowerCase().replace(/[^a-z0-9_]/g, '') || 'devreels'}`;

    try {
      if (settings.geminiApiKey.trim()) {
        const aiScript = await generateScriptWithGemini(
          facts,
          settings.geminiApiKey,
          defaultHandle,
          settings.ttsSpeed,
          settings.videoStyle,
          settings.audioTrack,
          settings.audioTrackVolume
        );
        setScript(aiScript);
        setScriptNotice('Script generated with Gemini 2.5 Flash.');
      } else {
        const templateScript = buildTemplateScript(
          facts,
          defaultHandle,
          settings.ttsSpeed,
          settings.videoStyle,
          settings.audioTrack,
          settings.audioTrackVolume
        );
        setScript(templateScript);
        setScriptNotice(
          'No Gemini API key set — generated script from built-in template and using browser voice (preview quality).'
        );
      }
    } catch (err) {
      const fallback = buildTemplateScript(
        facts,
        defaultHandle,
        settings.ttsSpeed,
        settings.videoStyle,
        settings.audioTrack,
        settings.audioTrackVolume
      );
      setScript(fallback);
      setScriptNotice(
        `Gemini script generation failed (${
          err instanceof Error ? err.message : 'network error'
        }). Loaded built-in template script instead.`
      );
    } finally {
      setIsGeneratingScript(false);
    }
  };

  const synthesizeAllGeminiAudio = useCallback(
    async (
      currentScript: ReelScript,
      forceRegenerate = false,
      options?: {
        abortSignal?: AbortSignal;
        onSceneStart?: (sceneIndex: number, scene: ReelScene) => void;
      }
    ): Promise<{ clips: Record<string, SceneAudioClip>; warnings: string[] }> => {
      if (!settings.geminiApiKey.trim()) {
        return { clips: audioClips, warnings: [] };
      }

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const audioCtx = new AudioCtx();

      const nextClips: Record<string, SceneAudioClip> = { ...audioClips };
      const nextSnapshot: Record<string, string> = { ...audioTextSnapshot };
      const warnings: string[] = [];

      try {
        for (let i = 0; i < currentScript.scenes.length; i++) {
          if (options?.abortSignal?.aborted) {
            throw new Error('Render cancelled.');
          }

          const scene = currentScript.scenes[i];
          const cacheKey = `${scene.text}__${settings.voiceName}__${settings.ttsSpeed}`;
          const existing = nextClips[scene.id];

          if (
            !forceRegenerate &&
            existing?.source === 'gemini' &&
            existing.audioBuffer &&
            nextSnapshot[scene.id] === cacheKey
          ) {
            continue;
          }

          options?.onSceneStart?.(i, scene);
          setAudioProgressText(
            `Synthesizing voiceover: Scene ${i + 1} of ${currentScript.scenes.length} (${scene.title})`
          );

          try {
            const clip = await generateGeminiTtsForScene(
              scene,
              settings.geminiApiKey,
              settings.voiceName,
              settings.ttsSpeed,
              audioCtx
            );
            nextClips[scene.id] = clip;
            nextSnapshot[scene.id] = cacheKey;
          } catch (err) {
            const reason = err instanceof Error ? err.message : 'TTS request failed';
            const warnMsg = `Scene "${scene.title}" TTS failed (${reason}); it will render silent.`;
            warnings.push(warnMsg);
            nextClips[scene.id] = {
              sceneId: scene.id,
              duration: scene.estimatedDuration,
              source: 'silent',
              audioBuffer: null,
              wavBlob: null,
              warning: reason,
            };
          }
        }
      } finally {
        await audioCtx.close().catch(() => {});
      }

      setAudioClips(nextClips);
      setAudioTextSnapshot(nextSnapshot);
      setAudioWarnings(warnings);
      setAudioProgressText(null);
      return { clips: nextClips, warnings };
    },
    [audioClips, audioTextSnapshot, settings.geminiApiKey, settings.ttsSpeed, settings.voiceName]
  );

  const handleGenerateVoiceover = async () => {
    if (!script || !settings.geminiApiKey.trim()) return;
    setIsGeneratingAudio(true);
    setAudioWarnings([]);
    clearExportOutput();
    try {
      await synthesizeAllGeminiAudio(script, true);
    } finally {
      setIsGeneratingAudio(false);
      setAudioProgressText(null);
    }
  };

  const handleRenderMp4 = async () => {
    if (!script || !facts || isRendering) return;

    clearExportOutput();
    setIsRendering(true);
    const abortCtrl = new AbortController();
    renderAbortRef.current = abortCtrl;
    const exportStartMs = performance.now();

    const buildInitialSceneStatuses = () =>
      script.scenes.map((scene) => {
        const dur = Math.max(
          1.5,
          audioClips[scene.id]?.duration || scene.estimatedDuration
        );
        return {
          sceneId: scene.id,
          title: scene.title,
          stage: 'pending' as const,
          progressPercent: 0,
          frameCount: Math.max(1, Math.round(dur * 30)),
          renderedFrames: 0,
          durationSeconds: dur,
        };
      });

    const initialStatuses = buildInitialSceneStatuses();
    const initialTotalFrames = initialStatuses.reduce(
      (sum, s) => sum + s.frameCount,
      0
    );

    try {
      let activeClips = audioClips;
      const preWarnings: string[] = [];

      setRenderProgress({
        phase: settings.geminiApiKey.trim() ? 'preparing-audio' : 'rendering-frames',
        currentSceneIndex: 1,
        totalScenes: script.scenes.length,
        currentSceneTitle: script.scenes[0]?.title ?? 'Initializing encoder...',
        percent: 0,
        renderedFrames: 0,
        totalFrames: initialTotalFrames,
        elapsedSeconds: 0,
        etaSeconds: null,
        scenes: initialStatuses,
        warnings: [],
      });

      if (settings.geminiApiKey.trim()) {
        const synth = await synthesizeAllGeminiAudio(script, false, {
          abortSignal: abortCtrl.signal,
          onSceneStart: (sceneIndex, scene) => {
            const elapsedSeconds = (performance.now() - exportStartMs) / 1000;
            const scenesWithAudio = script.scenes.map((s, idx) => {
              const dur = Math.max(
                1.5,
                audioClips[s.id]?.duration || s.estimatedDuration
              );
              return {
                sceneId: s.id,
                title: s.title,
                stage:
                  idx === sceneIndex ? ('audio' as const) : ('pending' as const),
                progressPercent: idx === sceneIndex ? 50 : 0,
                frameCount: Math.max(1, Math.round(dur * 30)),
                renderedFrames: 0,
                durationSeconds: dur,
              };
            });
            setRenderProgress({
              phase: 'preparing-audio',
              currentSceneIndex: sceneIndex + 1,
              totalScenes: script.scenes.length,
              currentSceneTitle: scene.title,
              percent: Math.max(
                1,
                Math.round(((sceneIndex + 0.5) / script.scenes.length) * 10)
              ),
              renderedFrames: 0,
              totalFrames: initialTotalFrames,
              elapsedSeconds,
              etaSeconds: null,
              scenes: scenesWithAudio,
              warnings: [],
            });
          },
        });
        activeClips = synth.clips;
        preWarnings.push(...synth.warnings);
      } else {
        preWarnings.push(
          settings.audioTrack !== 'none'
            ? 'No Gemini API key set — exported MP4 includes your selected background beat without studio voiceover. Add a Gemini key in Settings for narrated audio.'
            : 'No Gemini API key set — browser preview voice cannot be recorded directly into MP4, so exported video track includes silent AAC audio. Add a Gemini key in Settings for embedded studio voiceover.'
        );
      }

      const result = await exportReelToMp4({
        script,
        facts,
        audioClips: activeClips,
        sceneBackgrounds,
        backgroundArtOpacity: settings.backgroundArtOpacity,
        resolution: settings.exportResolution,
        abortSignal: abortCtrl.signal,
        startTimeMs: exportStartMs,
        onProgress: (prog) => {
          setRenderProgress({
            ...prog,
            warnings: Array.from(new Set([...preWarnings, ...prog.warnings])),
          });
        },
      });

      const url = URL.createObjectURL(result.blob);
      mp4UrlRef.current = url;
      const sizeMb = (result.blob.size / (1024 * 1024)).toFixed(2);
      setMp4Result({
        url,
        blob: result.blob,
        filename: result.filename,
        sizeMb,
        width: result.width,
        height: result.height,
        durationSeconds: result.durationSeconds,
      });
    } catch (err) {
      const elapsedSeconds = (performance.now() - exportStartMs) / 1000;
      setRenderProgress((prev) => ({
        phase: 'error',
        currentSceneIndex: prev?.currentSceneIndex ?? 0,
        totalScenes: script.scenes.length,
        currentSceneTitle: 'Render failed',
        percent: prev?.percent ?? 0,
        renderedFrames: prev?.renderedFrames ?? 0,
        totalFrames: prev?.totalFrames ?? initialTotalFrames,
        elapsedSeconds,
        etaSeconds: null,
        scenes: (prev?.scenes ?? initialStatuses).map((s) =>
          s.stage === 'rendering' || s.stage === 'audio'
            ? { ...s, stage: 'error' as const }
            : s
        ),
        warnings: prev?.warnings ?? [],
        errorMessage: err instanceof Error ? err.message : 'MP4 rendering failed.',
      }));
    } finally {
      setIsRendering(false);
      renderAbortRef.current = null;
    }
  };

  const handleGenerateGeminiBackgrounds = useCallback(async () => {
    if (!facts || !script || isGeneratingBgArt) return;
    setIsGeneratingBgArt(true);
    setBgArtError(null);
    clearExportOutput();

    const batchSize = 3;
    const accumulated: Record<string, SceneBackgroundImage> = {};
    const seed = bgVariantCounterRef.current++;

    try {
      for (let i = 0; i < script.scenes.length; i += batchSize) {
        const batch = script.scenes.slice(i, i + batchSize);
        const startNum = i + 1;
        const endNum = Math.min(script.scenes.length, i + batch.length);
        setBgArtStatus(
          `Generating Gemini README artwork for scenes ${startNum}–${endNum} of ${script.scenes.length}...`
        );

        const res = await fetch('/api/scene-backgrounds', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            facts,
            scenes: batch,
            videoStyle: script.videoStyle,
            variantSeed: seed,
          }),
        });

        const payload = (await res.json()) as {
          illustrations?: SceneBackgroundImage[];
          error?: string;
        };

        if (!res.ok) {
          throw new Error(payload.error || `Illustration API returned HTTP ${res.status}.`);
        }

        const items = payload.illustrations ?? [];
        const batchMap: Record<string, SceneBackgroundImage> = {};
        for (const item of items) {
          accumulated[item.sceneId] = item;
          batchMap[item.sceneId] = item;
        }
        await preloadSceneBackgroundImages(batchMap);
        setSceneBackgrounds((prev) => ({ ...prev, ...batchMap }));
      }

      setBgArtStatus(
        `Generated ${Object.keys(accumulated).length} custom README scene illustrations with Gemini.`
      );
    } catch (err) {
      setBgArtError(
        err instanceof Error ? err.message : 'Failed to generate Gemini scene illustrations.'
      );
      setBgArtStatus(null);
    } finally {
      setIsGeneratingBgArt(false);
    }
  }, [facts, script, isGeneratingBgArt, clearExportOutput]);

  const handleGenerateLocalVectorBackgrounds = useCallback(async () => {
    if (!facts || !script || isGeneratingBgArt) return;
    setBgArtError(null);
    clearExportOutput();
    const seed = bgVariantCounterRef.current++;
    const nextMap: Record<string, SceneBackgroundImage> = {};
    for (const scene of script.scenes) {
      nextMap[scene.id] = generateReadmeVectorBackground(
        facts,
        scene,
        script.videoStyle,
        seed
      );
    }
    await preloadSceneBackgroundImages(nextMap);
    setSceneBackgrounds(nextMap);
    setBgArtStatus(
      `Generated ${script.scenes.length} bespoke README vector illustrations.`
    );
  }, [facts, script, isGeneratingBgArt, clearExportOutput]);

  const handleRegenerateSingleBackground = useCallback(
    async (sceneId: string) => {
      if (!facts || !script || isGeneratingBgArt || regeneratingBgSceneId) return;
      const targetScene = script.scenes.find((s) => s.id === sceneId);
      if (!targetScene) return;

      const existing = sceneBackgrounds[sceneId];
      const seed = bgVariantCounterRef.current++;
      setRegeneratingBgSceneId(sceneId);
      setBgArtError(null);
      clearExportOutput();

      try {
        if (existing?.source === 'gemini-hydrogen') {
          const res = await fetch('/api/scene-backgrounds', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              facts,
              scenes: [targetScene],
              videoStyle: script.videoStyle,
              variantSeed: seed,
            }),
          });
          const payload = (await res.json()) as {
            illustrations?: SceneBackgroundImage[];
            error?: string;
          };
          if (!res.ok) {
            throw new Error(payload.error || `Illustration API returned HTTP ${res.status}.`);
          }
          const item = payload.illustrations?.[0];
          if (item) {
            await preloadSceneBackgroundImages({ [sceneId]: item });
            setSceneBackgrounds((prev) => ({ ...prev, [sceneId]: item }));
            setBgArtStatus(`Regenerated illustration for "${targetScene.title}".`);
          }
        } else {
          const item = generateReadmeVectorBackground(
            facts,
            targetScene,
            script.videoStyle,
            seed
          );
          await preloadSceneBackgroundImages({ [sceneId]: item });
          setSceneBackgrounds((prev) => ({ ...prev, [sceneId]: item }));
          setBgArtStatus(`Updated README vector artwork for "${targetScene.title}".`);
        }
      } catch (err) {
        setBgArtError(
          err instanceof Error ? err.message : 'Failed to regenerate scene background.'
        );
      } finally {
        setRegeneratingBgSceneId(null);
      }
    },
    [
      facts,
      script,
      sceneBackgrounds,
      isGeneratingBgArt,
      regeneratingBgSceneId,
      clearExportOutput,
    ]
  );

  const handleClearBackgrounds = useCallback(() => {
    setSceneBackgrounds({});
    setBgArtStatus(null);
    setBgArtError(null);
    clearExportOutput();
  }, [clearExportOutput]);

  const handleChangeBackgroundOpacity = useCallback(
    (opacity: number) => {
      writeStoredSettings((s) => ({ ...s, backgroundArtOpacity: opacity }));
      clearExportOutput();
    },
    [clearExportOutput]
  );

  const handleSelectVideoStyle = useCallback(
    (styleId: VideoStyleId) => {
      writeStoredSettings((s) => ({ ...s, videoStyle: styleId }));
      setScript((prev) => (prev ? { ...prev, videoStyle: styleId } : prev));
      clearExportOutput();
    },
    [clearExportOutput]
  );

  const handleSelectAudioTrack = useCallback(
    (trackId: AudioTrackId) => {
      writeStoredSettings((s) => ({ ...s, audioTrack: trackId }));
      setScript((prev) => (prev ? { ...prev, audioTrack: trackId } : prev));
      clearExportOutput();
    },
    [clearExportOutput]
  );

  const handleChangeAudioVolume = useCallback(
    (vol: number) => {
      writeStoredSettings((s) => ({ ...s, audioTrackVolume: vol }));
      setScript((prev) => (prev ? { ...prev, audioTrackVolume: vol } : prev));
      clearExportOutput();
    },
    [clearExportOutput]
  );

  const handleUpdateScriptMeta = (
    patch: Partial<Pick<ReelScript, 'commentWord' | 'creatorHandle'>>
  ) => {
    setScript((prev) => (prev ? { ...prev, ...patch } : prev));
    clearExportOutput();
  };

  const handleUpdateScene = (sceneId: string, patch: Partial<ReelScene>) => {
    setScript((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        scenes: prev.scenes.map((s) => (s.id === sceneId ? { ...s, ...patch } : s)),
      };
    });
    if (patch.text !== undefined) {
      setAudioClips((prev) => {
        if (!prev[sceneId]) return prev;
        const copy = { ...prev };
        delete copy[sceneId];
        return copy;
      });
    }
    clearExportOutput();
  };

  const handleSelectExportResolution = useCallback(
    (resolutionId: ExportResolutionId) => {
      writeStoredSettings((s) => ({ ...s, exportResolution: resolutionId }));
      clearExportOutput();
    },
    [clearExportOutput]
  );

  const estimatedTotalDuration = useMemo(() => {
    if (!script) return 0;
    return script.scenes.reduce((sum, s) => {
      const clip = audioClips[s.id];
      return sum + Math.max(1.5, clip?.duration || s.estimatedDuration);
    }, 0);
  }, [script, audioClips]);

  const activeResolutionPreset = getExportResolutionPreset(settings.exportResolution);
  const hasGeminiKey = Boolean(settings.geminiApiKey.trim());

  return (
    <div className="min-h-screen bg-[#090A0F] text-slate-100">
      {/* Top Bar */}
      <header className="border-b border-white/10 bg-[#090A0F]/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-[1360px] items-center justify-between gap-6 px-6 py-4">
          <div className="flex min-w-0 items-baseline gap-4">
            <h1 className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0">
              Repo Reel Studio
            </h1>
            <p className="hidden truncate text-sm text-slate-400 sm:block">
              Turn any public GitHub repo into a 1080×1920 illustrated-karaoke promo reel in your browser.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setSettingsOpen((prev) => !prev)}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-white/10 bg-[#11131C] px-3.5 text-xs font-medium text-slate-200 transition-colors hover:border-amber-400/40 hover:text-white whitespace-nowrap shrink-0"
          >
            <Settings2 className="h-4 w-4 text-amber-400" />
            <span>Settings</span>
            {hasGeminiKey && (
              <span className="font-mono text-[11px] text-amber-300">· Key saved</span>
            )}
            {settingsOpen ? (
              <ChevronUp className="h-3.5 w-3.5 text-slate-400" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
            )}
          </button>
        </div>
      </header>

      {/* Collapsible Settings Drawer */}
      <AnimatePresence initial={false}>
        {settingsOpen && (
          <motion.section
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="overflow-hidden border-b border-white/10 bg-[#0E1018]"
          >
            <div className="mx-auto grid max-w-[1360px] grid-cols-1 gap-4 px-6 py-5 md:grid-cols-2 lg:grid-cols-4">
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="gemini-api-key"
                  className="flex items-center gap-1.5 text-xs font-medium text-slate-300"
                >
                  <KeyRound className="h-3.5 w-3.5 text-amber-400" />
                  Gemini API Key (localStorage only)
                </label>
                <input
                  id="gemini-api-key"
                  type="password"
                  value={settings.geminiApiKey}
                  onChange={(e) =>
                    writeStoredSettings((s) => ({ ...s, geminiApiKey: e.target.value }))
                  }
                  placeholder="AIza..."
                  autoComplete="off"
                  className="h-10 rounded-lg border border-white/10 bg-[#141724] px-3 font-mono text-xs text-white placeholder:text-slate-600 outline-none focus:border-amber-400/60"
                />
                <span className="text-[11px] text-slate-500">
                  Sent only to generativelanguage.googleapis.com.
                </span>
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="github-token"
                  className="text-xs font-medium text-slate-300"
                >
                  GitHub Token (optional)
                </label>
                <input
                  id="github-token"
                  type="password"
                  value={settings.githubToken}
                  onChange={(e) =>
                    writeStoredSettings((s) => ({ ...s, githubToken: e.target.value }))
                  }
                  placeholder="ghp_..."
                  autoComplete="off"
                  className="h-10 rounded-lg border border-white/10 bg-[#141724] px-3 font-mono text-xs text-white placeholder:text-slate-600 outline-none focus:border-amber-400/60"
                />
                <span className="text-[11px] text-slate-500">
                  Raises GitHub REST API rate limit from 60 to 5,000 req/hr.
                </span>
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="voice-choice"
                  className="text-xs font-medium text-slate-300"
                >
                  Gemini TTS Voice
                </label>
                <select
                  id="voice-choice"
                  value={settings.voiceName}
                  onChange={(e) =>
                    writeStoredSettings((s) => ({
                      ...s,
                      voiceName: e.target.value as GeminiVoiceName,
                    }))
                  }
                  className="h-10 rounded-lg border border-white/10 bg-[#141724] px-3 text-xs text-white outline-none focus:border-amber-400/60"
                >
                  {VOICE_OPTIONS.map((v) => (
                    <option key={v.value} value={v.value}>
                      {v.label}
                    </option>
                  ))}
                </select>
                <span className="text-[11px] text-slate-500">
                  Used with gemini-2.5-flash-preview-tts.
                </span>
              </div>

              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-xs font-medium text-slate-300">
                  <label htmlFor="tts-speed">TTS Speed</label>
                  <span className="font-mono tabular-nums text-amber-300">
                    {settings.ttsSpeed.toFixed(2)}x
                  </span>
                </div>
                <input
                  id="tts-speed"
                  type="range"
                  min={0.9}
                  max={1.6}
                  step={0.05}
                  value={settings.ttsSpeed}
                  onChange={(e) =>
                    writeStoredSettings((s) => ({
                      ...s,
                      ttsSpeed: Number(e.target.value),
                    }))
                  }
                  className="mt-2 h-1.5 w-full cursor-pointer accent-amber-400"
                />
                <span className="text-[11px] text-slate-500">
                  Default 1.25x matches upbeat reel pacing (~165 words / 37s).
                </span>
              </div>
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      {/* Main Two-Column Studio */}
      <main className="mx-auto max-w-[1360px] px-6 py-8">
        <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,1fr)_380px]">
          {/* Left / Main Column */}
          <div className="flex min-w-0 flex-col gap-6">
            {/* Step 1: Repo Link Input */}
            <section className="rounded-2xl border border-white/10 bg-[#11131C] p-6">
              <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="font-display text-base font-semibold text-white">
                  1. Paste GitHub repository
                </h2>
                <button
                  type="button"
                  onClick={() =>
                    void handleFetchRepo('https://github.com/DashingMZA/quran-studio')
                  }
                  className="text-xs font-medium text-amber-400 transition-colors hover:text-amber-300 hover:underline whitespace-nowrap shrink-0"
                >
                  Try DashingMZA/quran-studio
                </button>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleFetchRepo();
                }}
                className="flex flex-col gap-3 sm:flex-row"
              >
                <input
                  type="text"
                  value={repoInput}
                  onChange={(e) => setRepoInput(e.target.value)}
                  placeholder="https://github.com/owner/repo, github.com/owner/repo, or owner/repo"
                  aria-label="GitHub repository URL"
                  className="h-12 flex-1 rounded-xl border border-white/10 bg-[#090A0F] px-4 font-mono text-sm text-white placeholder:text-slate-600 outline-none transition-colors focus:border-amber-400/70"
                />
                <button
                  type="submit"
                  disabled={isFetchingRepo}
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-amber-400 px-6 text-sm font-semibold text-slate-950 transition-colors hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  {isFetchingRepo ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Fetching...
                    </>
                  ) : (
                    'Fetch Repo'
                  )}
                </button>
              </form>

              {repoError && (
                <div
                  role="alert"
                  className="mt-3 flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-200"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                  <span>{repoError}</span>
                </div>
              )}
            </section>

            {/* Visual Style & Background Beat Panels */}
            <section className="flex flex-col gap-6 rounded-2xl border border-white/10 bg-[#11131C] p-6">
              <VideoStylePanel
                selectedStyle={script?.videoStyle ?? settings.videoStyle}
                onSelectStyle={handleSelectVideoStyle}
              />

              <div className="border-t border-white/10 pt-6">
                <AudioTrackPanel
                  selectedTrack={script?.audioTrack ?? settings.audioTrack}
                  volume={script?.audioTrackVolume ?? settings.audioTrackVolume}
                  onSelectTrack={handleSelectAudioTrack}
                  onChangeVolume={handleChangeAudioVolume}
                />
              </div>
            </section>

            {/* Step 2: Repo Facts Card */}
            {facts && (
              <motion.section
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.22 }}
                className="rounded-2xl border border-white/10 bg-[#11131C] p-6"
              >
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-4">
                  <div className="min-w-0">
                    <div className="flex items-center gap-3">
                      <h2 className="font-display text-xl font-bold text-white">
                        {facts.displayName}
                      </h2>
                      <a
                        href={facts.htmlUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-mono text-xs text-slate-400 transition-colors hover:text-amber-300"
                      >
                        {facts.fullName}
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-300">
                      {facts.description || 'No description provided in repository.'}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleGenerateScript()}
                    disabled={isGeneratingScript}
                    className="inline-flex h-10 items-center gap-2 rounded-lg bg-amber-400 px-4 text-xs font-semibold text-slate-950 transition-colors hover:bg-amber-300 disabled:opacity-50 whitespace-nowrap shrink-0"
                  >
                    {isGeneratingScript ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Generating...
                      </>
                    ) : (
                      <>
                        <Wand2 className="h-4 w-4" />
                        {script ? 'Regenerate Script' : 'Generate Script'}
                      </>
                    )}
                  </button>
                </div>

                {/* Unboxed tabular metadata */}
                <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-slate-300">
                  <span className="font-mono tabular-nums text-amber-300">
                    ★ {facts.stars.toLocaleString()} stars
                  </span>
                  <span aria-hidden="true" className="text-slate-600">
                    ·
                  </span>
                  <span className="font-mono tabular-nums">
                    {facts.forks.toLocaleString()} forks
                  </span>
                  {facts.language && (
                    <>
                      <span aria-hidden="true" className="text-slate-600">
                        ·
                      </span>
                      <span>{facts.language}</span>
                    </>
                  )}
                  {facts.license && (
                    <>
                      <span aria-hidden="true" className="text-slate-600">
                        ·
                      </span>
                      <span>{facts.license}</span>
                    </>
                  )}
                  <span aria-hidden="true" className="text-slate-600">
                    ·
                  </span>
                  <span className="font-mono text-slate-400">
                    branch: {facts.defaultBranch}
                  </span>
                  <span aria-hidden="true" className="text-slate-600">
                    ·
                  </span>
                  <span className="text-slate-400">
                    updated {formatRepoUpdatedDate(facts.updatedAt)}
                  </span>
                </div>

                {facts.topics.length > 0 && (
                  <p className="mt-2 text-xs text-slate-400">
                    Topics: {facts.topics.slice(0, 8).join(' · ')}
                  </p>
                )}

                <p className="mt-1.5 text-xs text-slate-400">
                  Platforms: {facts.platforms.join(' · ')}
                  {facts.privacyClaims.hasClaim
                    ? ` · Privacy claims: ${facts.privacyClaims.claims.join(', ')}`
                    : ' · No explicit offline/no-account claim found in README (privacy beat omitted)'}
                </p>

                {/* Top 5 real features extracted from README */}
                <div className="mt-5 border-t border-white/10 pt-4">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Top features extracted from README
                  </h3>
                  <ol className="mt-2.5 flex flex-col gap-2">
                    {facts.features.map((feat, idx) => (
                      <li
                        key={`${idx}-${feat.slice(0, 16)}`}
                        className="flex items-baseline gap-2.5 text-sm text-slate-200"
                      >
                        <span className="font-mono text-xs tabular-nums text-amber-400">
                          {idx + 1}.
                        </span>
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ol>
                </div>
              </motion.section>
            )}

            {/* Step 3: Script Editor & Voiceover */}
            {script && facts && (
              <motion.section
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.22 }}
                className="flex flex-col gap-5 rounded-2xl border border-white/10 bg-[#11131C] p-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
                  <div>
                    <div className="flex items-center gap-2.5">
                      <h2 className="font-display text-base font-semibold text-white">
                        2. Script & Karaoke Highlights
                      </h2>
                      <span className="text-xs text-slate-400">
                        {script.source === 'gemini'
                          ? '· Gemini 2.5 Flash'
                          : '· Built-in template'}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-400">
                      {hasGeminiKey
                        ? `Voiceover engine: Gemini TTS (${settings.voiceName} · ${settings.ttsSpeed.toFixed(
                            2
                          )}x)`
                        : 'Voiceover engine: browser voice (preview quality) — paste a Gemini key in Settings for MP4 studio audio'}
                    </p>
                  </div>

                  {hasGeminiKey ? (
                    <button
                      type="button"
                      onClick={() => void handleGenerateVoiceover()}
                      disabled={isGeneratingAudio || isRendering}
                      className="inline-flex h-10 items-center gap-2 rounded-lg border border-amber-400/40 bg-amber-400/10 px-4 text-xs font-semibold text-amber-300 transition-colors hover:bg-amber-400/20 disabled:opacity-50 whitespace-nowrap shrink-0"
                    >
                      {isGeneratingAudio ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Synthesizing...
                        </>
                      ) : (
                        <>
                          <Mic className="h-4 w-4" />
                          Generate Gemini Voiceover
                        </>
                      )}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setSettingsOpen(true)}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 text-xs font-medium text-slate-300 transition-colors hover:bg-white/10 hover:text-white whitespace-nowrap shrink-0"
                    >
                      <Sparkles className="h-3.5 w-3.5 text-amber-400" />
                      Add Gemini Key
                    </button>
                  )}
                </div>

                {scriptNotice && (
                  <div className="rounded-xl border border-white/10 bg-[#0D0F17] px-4 py-2.5 text-xs text-slate-300">
                    {scriptNotice}
                  </div>
                )}

                {audioProgressText && (
                  <div className="flex items-center gap-2 rounded-xl border border-amber-400/30 bg-amber-400/10 px-4 py-2.5 text-xs text-amber-200">
                    <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
                    <span>{audioProgressText}</span>
                  </div>
                )}

                {audioWarnings.length > 0 && (
                  <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
                    <p className="font-semibold">Audio warnings:</p>
                    <ul className="mt-1 list-disc pl-4 space-y-0.5">
                      {audioWarnings.map((w, i) => (
                        <li key={i}>{w}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <BackgroundArtPanel
                  facts={facts}
                  script={script}
                  backgrounds={sceneBackgrounds}
                  opacity={settings.backgroundArtOpacity}
                  isGenerating={isGeneratingBgArt}
                  regeneratingSceneId={regeneratingBgSceneId}
                  statusMessage={bgArtStatus}
                  errorMessage={bgArtError}
                  onGenerateWithGemini={() => void handleGenerateGeminiBackgrounds()}
                  onGenerateLocalVector={() => void handleGenerateLocalVectorBackgrounds()}
                  onRegenerateScene={(sceneId) =>
                    void handleRegenerateSingleBackground(sceneId)
                  }
                  onClearAll={handleClearBackgrounds}
                  onChangeOpacity={handleChangeBackgroundOpacity}
                  onJumpToScene={(sceneId) =>
                    previewPlayerRef.current?.jumpToScene(sceneId)
                  }
                />

                <SceneEditor
                  script={script}
                  audioClips={audioClips}
                  onUpdateScriptMeta={handleUpdateScriptMeta}
                  onUpdateScene={handleUpdateScene}
                  onJumpToScene={(sceneId) =>
                    previewPlayerRef.current?.jumpToScene(sceneId)
                  }
                />

                {/* Step 4: Render, Resolution & Share MP4 */}
                <div className="flex flex-col gap-4 border-t border-white/10 pt-5">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <h3 className="font-display text-sm font-semibold text-white">
                        3. Render &amp; Export MP4
                      </h3>
                      <p className="mt-0.5 font-mono text-xs tabular-nums text-slate-400">
                        Estimated duration: {estimatedTotalDuration.toFixed(1)}s ·{' '}
                        {script.scenes.length} scenes · {activeResolutionPreset.dimensionsLabel} @ 30fps (H.264 + AAC)
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => void handleRenderMp4()}
                      disabled={isRendering || isGeneratingAudio}
                      className="inline-flex h-11 items-center gap-2 rounded-xl bg-amber-400 px-5 text-sm font-semibold text-slate-950 transition-colors hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0"
                    >
                      {isRendering ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Rendering MP4...
                        </>
                      ) : (
                        <>
                          <Film className="h-4 w-4" />
                          Render {activeResolutionPreset.id.toUpperCase()} MP4
                        </>
                      )}
                    </button>
                  </div>

                  {/* Export Resolution Selector */}
                  <div className="flex flex-col gap-2">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <span className="text-xs font-medium text-slate-300">
                        Export Resolution
                      </span>
                      <span className="text-[11px] text-slate-500">
                        Choose output size &amp; rendering speed
                      </span>
                    </div>
                    <div
                      role="radiogroup"
                      aria-label="Export resolution"
                      className="grid grid-cols-1 gap-2.5 sm:grid-cols-3"
                    >
                      {EXPORT_RESOLUTIONS.map((preset) => {
                        const isSelected = settings.exportResolution === preset.id;
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            role="radio"
                            aria-checked={isSelected}
                            disabled={isRendering}
                            onClick={() => handleSelectExportResolution(preset.id)}
                            className={`flex flex-col items-start gap-1 rounded-xl border p-3 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
                              isSelected
                                ? 'border-amber-400/70 bg-amber-400/10 text-white'
                                : 'border-white/10 bg-[#0C0E15] text-slate-300 hover:border-white/25 hover:text-white'
                            }`}
                          >
                            <div className="flex w-full items-center justify-between gap-2">
                              <span className="font-display text-xs font-semibold">
                                {preset.label}
                              </span>
                              <span
                                className={`font-mono text-[11px] tabular-nums ${
                                  isSelected ? 'text-amber-300' : 'text-slate-400'
                                }`}
                              >
                                {preset.dimensionsLabel}
                              </span>
                            </div>
                            <span className="text-[11px] text-slate-400">
                              {preset.hint}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {renderProgress && (
                    <RenderProgressBar
                      progress={renderProgress}
                      filename={mp4Result?.filename}
                      isRendering={isRendering}
                      onCancel={() => renderAbortRef.current?.abort()}
                    />
                  )}

                  {mp4Result && !isRendering && (
                    <ShareExportCard
                      mp4={mp4Result}
                      facts={facts}
                      script={script}
                      resolution={settings.exportResolution}
                    />
                  )}
                </div>
              </motion.section>
            )}

            {/* How It Works */}
            <section className="rounded-2xl border border-white/10 bg-[#11131C]/70 p-6">
              <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="font-display text-sm font-semibold text-white">
                  How it works
                </h2>
                <span className="text-xs text-slate-400">
                  No login · No backend · API keys stay in browser localStorage
                </span>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3">
                {HOW_IT_WORKS_STEPS.map((item) => (
                  <div
                    key={item.step}
                    className="flex flex-col gap-1 border-t border-white/10 pt-3"
                  >
                    <div className="flex items-baseline gap-2">
                      <span className="font-mono text-xs tabular-nums text-amber-400">
                        {item.step}.
                      </span>
                      <span className="font-display text-sm font-semibold text-white">
                        {item.title}
                      </span>
                    </div>
                    <p className="text-xs leading-relaxed text-slate-400">
                      {item.desc}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* Right Column: Sticky 9:16 Vertical Preview */}
          <aside className="lg:sticky lg:top-6">
            <PreviewPlayer
              ref={previewPlayerRef}
              script={script}
              facts={facts}
              audioClips={audioClips}
              sceneBackgrounds={sceneBackgrounds}
              backgroundArtOpacity={settings.backgroundArtOpacity}
              hasGeminiKey={hasGeminiKey}
              voiceName={settings.voiceName}
              ttsSpeed={settings.ttsSpeed}
              videoStyle={settings.videoStyle}
              audioTrack={settings.audioTrack}
              audioTrackVolume={settings.audioTrackVolume}
            />
          </aside>
        </div>
      </main>
    </div>
  );
}

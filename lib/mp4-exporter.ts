import {
  AudioBufferSource,
  BufferTarget,
  CanvasSource,
  Mp4OutputFormat,
  Output,
  QUALITY_HIGH,
  canEncodeAudio,
  canEncodeVideo,
} from 'mediabunny';
import { renderReelFrame } from './canvas-renderer';
import { getExportResolutionPreset } from './export-presets';
import { synthesizeTrackLoopBuffer } from './music-tracks';
import {
  getCachedBackgroundImage,
  preloadSceneBackgroundImages,
} from './readme-illustrator';
import { buildWordCuesForScene } from './script-generator';
import { createSilentAudioBuffer } from './tts';
import { formatCanvasFont, getVideoStyleTheme } from './video-styles';
import type {
  ExportResolutionId,
  ReelScript,
  RenderProgress,
  RepoFacts,
  SceneAudioClip,
  SceneBackgroundImage,
  SceneRenderStatus,
} from './types';

export interface ExportMp4Options {
  script: ReelScript;
  facts: RepoFacts;
  audioClips: Record<string, SceneAudioClip>;
  sceneBackgrounds?: Record<string, SceneBackgroundImage>;
  backgroundArtOpacity?: number;
  resolution?: ExportResolutionId;
  onProgress: (progress: RenderProgress) => void;
  abortSignal?: AbortSignal;
  startTimeMs?: number;
}

export interface ExportMp4Result {
  blob: Blob;
  filename: string;
  width: number;
  height: number;
  durationSeconds: number;
  warnings: string[];
}

/**
 * Renders all scenes frame-by-frame at the chosen resolution (720p/1080p/4K) @ 30fps and muxes sequential
 * scene AudioBuffers (plus optional background beat) into a downloadable MP4 (H.264 + AAC) entirely in the browser.
 */
export async function exportReelToMp4({
  script,
  facts,
  audioClips,
  sceneBackgrounds,
  backgroundArtOpacity = 0.58,
  resolution = '1080p',
  onProgress,
  abortSignal,
  startTimeMs,
}: ExportMp4Options): Promise<ExportMp4Result> {
  const fps = 30;
  const frameDuration = 1 / fps;
  const warnings: string[] = [];
  const exportStartedAt = startTimeMs ?? performance.now();
  const preset = getExportResolutionPreset(resolution);

  if (typeof VideoEncoder === 'undefined' || typeof AudioEncoder === 'undefined') {
    throw new Error(
      'Your browser does not support WebCodecs (VideoEncoder/AudioEncoder). Please use a recent Chrome, Edge, or Safari browser.'
    );
  }

  const avcSupported = await canEncodeVideo('avc', {
    width: preset.width,
    height: preset.height,
  });
  if (!avcSupported) {
    throw new Error(
      `H.264 (AVC) encoding at ${preset.dimensionsLabel} (${preset.label}) is not supported by this browser's encoder. Choose 1080p or 720p instead.`
    );
  }

  const aacSupported = await canEncodeAudio('aac', {
    numberOfChannels: 1,
    sampleRate: 48000,
  });
  const audioCodec = aacSupported ? 'aac' : 'opus';
  if (!aacSupported) {
    warnings.push(
      'Browser WebCodecs AAC encoder is unavailable on this platform; encoded audio track with Opus in MP4 instead.'
    );
  }

  // Ensure fonts and custom README background illustrations are loaded before frame rendering
  if (typeof document !== 'undefined' && 'fonts' in document) {
    const theme = getVideoStyleTheme(script.videoStyle);
    await Promise.allSettled([
      document.fonts.ready,
      document.fonts.load(formatCanvasFont(theme, 58)),
    ]);
  }
  await preloadSceneBackgroundImages(sceneBackgrounds);

  const canvas = document.createElement('canvas');
  canvas.width = preset.width;
  canvas.height = preset.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize 2D canvas context for MP4 rendering.');
  }

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const offlineAudioCtx = new AudioCtx();

  try {
    // Prepare per-scene durations, audio buffers, and silence warnings
    const preparedScenes = script.scenes.map((scene) => {
      const clip = audioClips[scene.id];
      const duration = Math.max(1.5, clip?.duration || scene.estimatedDuration);
      let buffer = clip?.audioBuffer ?? null;

      if (!buffer) {
        buffer = createSilentAudioBuffer(offlineAudioCtx, duration, 48000);
        if (clip?.warning) {
          warnings.push(`${scene.title}: ${clip.warning} (rendered silent)`);
        } else {
          warnings.push(
            `${scene.title}: No Gemini TTS clip cached; rendered silent.`
          );
        }
      }

      const frameCount = Math.max(1, Math.round(duration * fps));
      return {
        scene,
        duration,
        frameCount,
        buffer,
        wordCues: buildWordCuesForScene(scene, duration),
      };
    });

    const totalFrames = preparedScenes.reduce((sum, item) => sum + item.frameCount, 0);
    const activeTrack = script.audioTrack ?? 'none';
    const musicGain = Math.max(0, Math.min(0.6, script.audioTrackVolume ?? 0.22));
    const musicLoopCache = new Map<number, AudioBuffer | null>();

    if (activeTrack !== 'none') {
      const sampleRates = Array.from(
        new Set(preparedScenes.map((item) => item.buffer.sampleRate))
      );
      await Promise.all(
        sampleRates.map(async (sr) => {
          const loopBuf = await synthesizeTrackLoopBuffer(activeTrack, sr);
          musicLoopCache.set(sr, loopBuf);
        })
      );
    }

    const totalReelDuration = preparedScenes.reduce(
      (sum, item) => sum + item.frameCount * frameDuration,
      0
    );

    const sceneStatuses: SceneRenderStatus[] = preparedScenes.map((item) => ({
      sceneId: item.scene.id,
      title: item.scene.title,
      stage: 'pending',
      progressPercent: 0,
      frameCount: item.frameCount,
      renderedFrames: 0,
      durationSeconds: item.frameCount * frameDuration,
    }));

    const output = new Output({
      format: new Mp4OutputFormat({ fastStart: 'in-memory' }),
      target: new BufferTarget(),
    });

    const videoSource = new CanvasSource(canvas, {
      codec: 'avc',
      quality: QUALITY_HIGH,
      keyFrameInterval: 2,
    });

    const audioSource = new AudioBufferSource({
      codec: audioCodec,
      quality: QUALITY_HIGH,
    });

    output.addVideoTrack(videoSource, { frameRate: fps });
    output.addAudioTrack(audioSource);

    output.setMetadataTags({
      title: `${script.appName} — Repo Reel`,
      comment: `Generated with Repo Reel Studio for ${facts.fullName}`,
    });

    await output.start();

    let globalFrame = 0;
    let sceneStartTimestamp = 0;
    const renderPhaseStartedAt = performance.now();

    const emitProgress = (
      phase: RenderProgress['phase'],
      sceneIndex1Based: number,
      sceneTitle: string,
      percent: number
    ) => {
      const now = performance.now();
      const elapsedSeconds = (now - exportStartedAt) / 1000;
      const renderElapsed = (now - renderPhaseStartedAt) / 1000;
      let etaSeconds: number | null = null;
      if (phase === 'rendering-frames' && globalFrame >= 12 && renderElapsed > 0.25) {
        const framesPerSec = globalFrame / renderElapsed;
        const remainingFrames = Math.max(0, totalFrames - globalFrame);
        etaSeconds = remainingFrames / framesPerSec + 0.5;
      } else if (phase === 'encoding') {
        etaSeconds = 0.5;
      } else if (phase === 'done') {
        etaSeconds = 0;
      }

      onProgress({
        phase,
        currentSceneIndex: sceneIndex1Based,
        totalScenes: preparedScenes.length,
        currentSceneTitle: sceneTitle,
        percent,
        renderedFrames: globalFrame,
        totalFrames,
        elapsedSeconds,
        etaSeconds,
        scenes: sceneStatuses.map((s) => ({ ...s })),
        warnings: [...warnings],
      });
    };

    for (let sIdx = 0; sIdx < preparedScenes.length; sIdx++) {
      if (abortSignal?.aborted) {
        throw new Error('Render cancelled.');
      }

      const item = preparedScenes[sIdx];
      const sceneFrameCount = item.frameCount;
      const quantizedDuration = sceneFrameCount * frameDuration;

      sceneStatuses[sIdx].stage = 'rendering';
      sceneStatuses[sIdx].progressPercent = 0;
      sceneStatuses[sIdx].renderedFrames = 0;
      emitProgress(
        'rendering-frames',
        sIdx + 1,
        item.scene.title,
        Math.min(95, Math.round((globalFrame / totalFrames) * 95))
      );
      await new Promise((r) => setTimeout(r, 0));

      // Align scene voiceover buffer and mix continuous background beat loop if enabled
      const sr = item.buffer.sampleRate;
      const targetSampleCount = Math.max(1, Math.round(quantizedDuration * sr));
      const musicLoop = activeTrack !== 'none' ? musicLoopCache.get(sr) ?? null : null;

      let alignedBuffer = item.buffer;
      if (musicLoop || Math.abs(item.buffer.length - targetSampleCount) > 48) {
        alignedBuffer = offlineAudioCtx.createBuffer(
          item.buffer.numberOfChannels,
          targetSampleCount,
          sr
        );
        const startTimeOffset = sceneStartTimestamp;
        const fadeOutStart = Math.max(0, totalReelDuration - 0.85);
        const musicData = musicLoop ? musicLoop.getChannelData(0) : null;
        const musicLen = musicData ? musicData.length : 0;

        for (let ch = 0; ch < item.buffer.numberOfChannels; ch++) {
          const src = item.buffer.getChannelData(ch);
          const dst = alignedBuffer.getChannelData(ch);
          const copyLen = Math.min(src.length, dst.length);
          dst.set(src.subarray(0, copyLen));

          if (musicData && musicLen > 0) {
            const globalSampleStart = Math.round(startTimeOffset * sr);
            for (let i = 0; i < targetSampleCount; i++) {
              const absSec = startTimeOffset + i / sr;
              let env = 1;
              if (absSec > fadeOutStart && totalReelDuration > fadeOutStart) {
                env = Math.max(
                  0,
                  1 - (absSec - fadeOutStart) / (totalReelDuration - fadeOutStart)
                );
              }
              const loopSample = musicData[(globalSampleStart + i) % musicLen];
              const mixed = dst[i] + loopSample * musicGain * env;
              dst[i] = Math.max(-0.98, Math.min(0.98, mixed));
            }
          }
        }
      }
      await audioSource.add(alignedBuffer);

      for (let f = 0; f < sceneFrameCount; f++) {
        if (abortSignal?.aborted) {
          throw new Error('Render cancelled.');
        }

        const localTime = f * frameDuration;
        const timestamp = sceneStartTimestamp + localTime;

        const bgMeta = sceneBackgrounds?.[item.scene.id];
        const bgImg = getCachedBackgroundImage(bgMeta?.dataUrl);

        renderReelFrame(ctx, {
          script,
          facts,
          scene: item.scene,
          wordCues: item.wordCues,
          localTime,
          sceneDuration: quantizedDuration,
          backgroundImage: bgImg,
          backgroundOpacity: backgroundArtOpacity,
        });

        await videoSource.add(timestamp, frameDuration);
        globalFrame++;

        const sceneRendered = f + 1;
        sceneStatuses[sIdx].renderedFrames = sceneRendered;
        sceneStatuses[sIdx].progressPercent = Math.round(
          (sceneRendered / sceneFrameCount) * 100
        );

        if (f === 0 || f % 4 === 0 || f === sceneFrameCount - 1) {
          if (f === sceneFrameCount - 1) {
            sceneStatuses[sIdx].stage = 'done';
            sceneStatuses[sIdx].progressPercent = 100;
          }
          const percent = Math.min(95, Math.round((globalFrame / totalFrames) * 95));
          emitProgress('rendering-frames', sIdx + 1, item.scene.title, percent);
          await new Promise((r) => setTimeout(r, 0));
        }
      }

      sceneStatuses[sIdx].stage = 'done';
      sceneStatuses[sIdx].progressPercent = 100;
      sceneStartTimestamp += quantizedDuration;
    }

    emitProgress(
      'encoding',
      preparedScenes.length,
      'Finalizing MP4 container...',
      97
    );

    videoSource.close();
    audioSource.close();
    await output.finalize();

    const buffer = output.target.buffer;
    if (!buffer) {
      throw new Error('MP4 buffer generation failed.');
    }

    const blob = new Blob([buffer], { type: 'video/mp4' });
    const safeName = facts.repo.replace(/[^a-zA-Z0-9_-]+/g, '-');
    const filename = `${safeName}-Reel-${preset.dimensionsLabel.replace('×', 'x')}.mp4`;

    emitProgress('done', preparedScenes.length, 'Export complete', 100);

    return {
      blob,
      filename,
      width: preset.width,
      height: preset.height,
      durationSeconds: totalReelDuration,
      warnings,
    };
  } finally {
    await offlineAudioCtx.close().catch(() => {});
  }
}

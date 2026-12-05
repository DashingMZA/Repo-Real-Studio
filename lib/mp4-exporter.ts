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
import { REEL_HEIGHT, REEL_WIDTH, renderReelFrame } from './canvas-renderer';
import { buildWordCuesForScene } from './script-generator';
import { createSilentAudioBuffer } from './tts';
import type {
  ReelScript,
  RenderProgress,
  RepoFacts,
  SceneAudioClip,
} from './types';

export interface ExportMp4Options {
  script: ReelScript;
  facts: RepoFacts;
  audioClips: Record<string, SceneAudioClip>;
  onProgress: (progress: RenderProgress) => void;
  abortSignal?: AbortSignal;
}

/**
 * Renders all scenes frame-by-frame at 1080x1920 @ 30fps and muxes sequential
 * scene AudioBuffers into a downloadable MP4 (H.264 + AAC) entirely in the browser.
 */
export async function exportReelToMp4({
  script,
  facts,
  audioClips,
  onProgress,
  abortSignal,
}: ExportMp4Options): Promise<{ blob: Blob; filename: string; warnings: string[] }> {
  const fps = 30;
  const frameDuration = 1 / fps;
  const warnings: string[] = [];

  if (typeof VideoEncoder === 'undefined' || typeof AudioEncoder === 'undefined') {
    throw new Error(
      'Your browser does not support WebCodecs (VideoEncoder/AudioEncoder). Please use a recent Chrome, Edge, or Safari browser.'
    );
  }

  const avcSupported = await canEncodeVideo('avc', {
    width: REEL_WIDTH,
    height: REEL_HEIGHT,
  });
  if (!avcSupported) {
    throw new Error('H.264 (AVC) encoding at 1080x1920 is not supported by this browser.');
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

  // Ensure fonts are loaded so Canvas text matches preview
  if (typeof document !== 'undefined' && 'fonts' in document) {
    await document.fonts.ready;
  }

  const canvas = document.createElement('canvas');
  canvas.width = REEL_WIDTH;
  canvas.height = REEL_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize 2D canvas context for MP4 rendering.');
  }

  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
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

      return {
        scene,
        duration,
        buffer,
        wordCues: buildWordCuesForScene(scene, duration),
      };
    });

    const totalFrames = preparedScenes.reduce(
      (sum, item) => sum + Math.max(1, Math.round(item.duration * fps)),
      0
    );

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

    for (let sIdx = 0; sIdx < preparedScenes.length; sIdx++) {
      if (abortSignal?.aborted) {
        throw new Error('Render cancelled.');
      }

      const item = preparedScenes[sIdx];
      const sceneFrameCount = Math.max(1, Math.round(item.duration * fps));
      // Align audio buffer exact duration to frame grid for zero A/V drift
      const quantizedDuration = sceneFrameCount * frameDuration;

      // Feed scene AudioBuffer (padded or trimmed cleanly to quantizedDuration if needed)
      const targetSampleCount = Math.max(
        1,
        Math.round(quantizedDuration * item.buffer.sampleRate)
      );
      let alignedBuffer = item.buffer;
      if (Math.abs(item.buffer.length - targetSampleCount) > 48) {
        alignedBuffer = offlineAudioCtx.createBuffer(
          item.buffer.numberOfChannels,
          targetSampleCount,
          item.buffer.sampleRate
        );
        for (let ch = 0; ch < item.buffer.numberOfChannels; ch++) {
          const src = item.buffer.getChannelData(ch);
          const dst = alignedBuffer.getChannelData(ch);
          dst.set(src.subarray(0, Math.min(src.length, dst.length)));
        }
      }
      await audioSource.add(alignedBuffer);

      for (let f = 0; f < sceneFrameCount; f++) {
        if (abortSignal?.aborted) {
          throw new Error('Render cancelled.');
        }

        const localTime = f * frameDuration;
        const timestamp = sceneStartTimestamp + localTime;

        renderReelFrame(ctx, {
          script,
          facts,
          scene: item.scene,
          wordCues: item.wordCues,
          localTime,
          sceneDuration: quantizedDuration,
        });

        await videoSource.add(timestamp, frameDuration);
        globalFrame++;

        if (f % 5 === 0 || f === sceneFrameCount - 1) {
          const percent = Math.min(95, Math.round((globalFrame / totalFrames) * 95));
          onProgress({
            phase: 'rendering-frames',
            currentSceneIndex: sIdx + 1,
            totalScenes: preparedScenes.length,
            currentSceneTitle: item.scene.title,
            percent,
            warnings: [...warnings],
          });
          // Let browser paint progress UI cleanly
          await new Promise((r) => setTimeout(r, 0));
        }
      }

      sceneStartTimestamp += quantizedDuration;
    }

    onProgress({
      phase: 'encoding',
      currentSceneIndex: preparedScenes.length,
      totalScenes: preparedScenes.length,
      currentSceneTitle: 'Finalizing MP4 container...',
      percent: 97,
      warnings: [...warnings],
    });

    videoSource.close();
    audioSource.close();
    await output.finalize();

    const buffer = output.target.buffer;
    if (!buffer) {
      throw new Error('MP4 buffer generation failed.');
    }

    const blob = new Blob([buffer], { type: 'video/mp4' });
    const safeName = facts.repo.replace(/[^a-zA-Z0-9_-]+/g, '-');
    const filename = `${safeName}-Reel-1080x1920.mp4`;

    onProgress({
      phase: 'done',
      currentSceneIndex: preparedScenes.length,
      totalScenes: preparedScenes.length,
      currentSceneTitle: 'Export complete',
      percent: 100,
      warnings: [...warnings],
    });

    return { blob, filename, warnings };
  } finally {
    await offlineAudioCtx.close().catch(() => {});
  }
}

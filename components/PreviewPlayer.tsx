'use client';

import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  REEL_HEIGHT,
  REEL_WIDTH,
  renderIdlePreviewFrame,
  renderReelFrame,
} from '@/lib/canvas-renderer';
import { buildWordCuesForScene } from '@/lib/script-generator';
import { getAudioTrackMeta, synthesizeTrackLoopBuffer } from '@/lib/music-tracks';
import {
  getCachedBackgroundImage,
  preloadSceneBackgroundImages,
} from '@/lib/readme-illustrator';
import { speakTextWithBrowserVoice, stopBrowserVoice } from '@/lib/tts';
import { formatCanvasFont, getVideoStyleTheme } from '@/lib/video-styles';
import type {
  AudioTrackId,
  GeminiVoiceName,
  ReelScript,
  RepoFacts,
  SceneAudioClip,
  SceneBackgroundImage,
  VideoStyleId,
} from '@/lib/types';

export interface PreviewPlayerHandle {
  jumpToScene: (sceneId: string) => void;
  reset: () => void;
}

interface PreviewPlayerProps {
  script: ReelScript | null;
  facts: RepoFacts | null;
  audioClips: Record<string, SceneAudioClip>;
  sceneBackgrounds?: Record<string, SceneBackgroundImage>;
  backgroundArtOpacity?: number;
  hasGeminiKey: boolean;
  voiceName: GeminiVoiceName;
  ttsSpeed: number;
  videoStyle: VideoStyleId;
  audioTrack: AudioTrackId;
  audioTrackVolume: number;
}

interface TimelineSegment {
  sceneIndex: number;
  sceneId: string;
  start: number;
  end: number;
  duration: number;
}

function formatTime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

const PreviewPlayer = forwardRef<PreviewPlayerHandle, PreviewPlayerProps>(
  function PreviewPlayer(
    {
      script,
      facts,
      audioClips,
      sceneBackgrounds,
      backgroundArtOpacity = 0.58,
      hasGeminiKey,
      voiceName,
      ttsSpeed,
      videoStyle,
      audioTrack,
      audioTrackVolume,
    },
    ref
  ) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const [isPlaying, setIsPlaying] = useState(false);
    const [isMuted, setIsMuted] = useState(false);
    const [currentTime, setCurrentTime] = useState(0);

    const playheadRef = useRef(0);
    const rafRef = useRef<number | null>(null);
    const lastTickRef = useRef<number>(0);
    const lastSpokenSceneIdRef = useRef<string | null>(null);

    const audioCtxRef = useRef<AudioContext | null>(null);
    const activeSourceRef = useRef<AudioBufferSourceNode | null>(null);
    const musicSourceRef = useRef<AudioBufferSourceNode | null>(null);
    const musicGainRef = useRef<GainNode | null>(null);
    const musicSessionRef = useRef(0);

    const segments: TimelineSegment[] = useMemo(() => {
      if (!script) return [];
      let cursor = 0;
      return script.scenes.map((scene, idx) => {
        const clip = audioClips[scene.id];
        const dur = Math.max(1.5, clip?.duration || scene.estimatedDuration);
        const seg: TimelineSegment = {
          sceneIndex: idx,
          sceneId: scene.id,
          start: cursor,
          end: cursor + dur,
          duration: dur,
        };
        cursor += dur;
        return seg;
      });
    }, [script, audioClips]);

    const totalDuration = useMemo(() => {
      if (!segments.length) return 0;
      return segments[segments.length - 1].end;
    }, [segments]);

    const wordCuesByScene = useMemo(() => {
      if (!script) return {};
      const map: Record<string, ReturnType<typeof buildWordCuesForScene>> = {};
      segments.forEach((seg) => {
        const scene = script.scenes[seg.sceneIndex];
        if (scene) {
          map[scene.id] = buildWordCuesForScene(scene, seg.duration);
        }
      });
      return map;
    }, [script, segments]);

    const stopMusic = useCallback(() => {
      musicSessionRef.current += 1;
      if (musicSourceRef.current) {
        try {
          musicSourceRef.current.stop();
          musicSourceRef.current.disconnect();
        } catch {
          // ignore if already stopped
        }
        musicSourceRef.current = null;
      }
    }, []);

    const stopAudio = useCallback(() => {
      if (activeSourceRef.current) {
        try {
          activeSourceRef.current.stop();
          activeSourceRef.current.disconnect();
        } catch {
          // ignore if already stopped
        }
        activeSourceRef.current = null;
      }
      stopMusic();
      stopBrowserVoice();
      lastSpokenSceneIdRef.current = null;
    }, [stopMusic]);

    const drawAtTime = useCallback(
      (time: number) => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        if (!script || !facts || !segments.length) {
          renderIdlePreviewFrame(ctx, videoStyle);
          return;
        }

        const clamped = Math.max(0, Math.min(totalDuration - 0.001, time));
        const seg =
          segments.find((s) => clamped >= s.start && clamped < s.end) ??
          segments[segments.length - 1];
        const scene = script.scenes[seg.sceneIndex];
        const localTime = Math.max(0, clamped - seg.start);

        const bgMeta = sceneBackgrounds?.[scene.id];
        const bgImg = getCachedBackgroundImage(bgMeta?.dataUrl);

        renderReelFrame(ctx, {
          script,
          facts,
          scene,
          wordCues: wordCuesByScene[scene.id] ?? [],
          localTime,
          sceneDuration: seg.duration,
          backgroundImage: bgImg,
          backgroundOpacity: backgroundArtOpacity,
        });
      },
      [
        script,
        facts,
        segments,
        totalDuration,
        wordCuesByScene,
        videoStyle,
        sceneBackgrounds,
        backgroundArtOpacity,
      ]
    );

    const activeStyleId = script?.videoStyle ?? videoStyle;

    // Draw current canvas frame whenever inputs update and ensure theme webfont + scene artwork load
    useEffect(() => {
      drawAtTime(playheadRef.current);

      let cancelled = false;
      if (typeof document !== 'undefined' && 'fonts' in document) {
        const theme = getVideoStyleTheme(activeStyleId);
        void document.fonts
          .load(formatCanvasFont(theme, 58))
          .then(() => {
            if (!cancelled) {
              drawAtTime(playheadRef.current);
            }
          })
          .catch(() => {});
      }

      if (sceneBackgrounds && Object.keys(sceneBackgrounds).length > 0) {
        void preloadSceneBackgroundImages(sceneBackgrounds).then(() => {
          if (!cancelled) {
            drawAtTime(playheadRef.current);
          }
        });
      }

      return () => {
        cancelled = true;
      };
    }, [drawAtTime, activeStyleId, sceneBackgrounds]);

    const activeAudioTrack = script?.audioTrack ?? audioTrack;
    const activeTrackVolume = script?.audioTrackVolume ?? audioTrackVolume;
    const activeTrackVolumeRef = useRef(activeTrackVolume);

    useEffect(() => {
      activeTrackVolumeRef.current = activeTrackVolume;
      if (musicGainRef.current && audioCtxRef.current) {
        musicGainRef.current.gain.setTargetAtTime(
          activeTrackVolume,
          audioCtxRef.current.currentTime,
          0.04
        );
      }
    }, [activeTrackVolume]);

    const startMusicTrack = useCallback(
      (offsetSeconds: number) => {
        stopMusic();
        if (isMuted || activeAudioTrack === 'none') return;
        const session = musicSessionRef.current;

        if (!audioCtxRef.current) {
          const AudioCtx =
            window.AudioContext ||
            (window as unknown as { webkitAudioContext: typeof AudioContext })
              .webkitAudioContext;
          audioCtxRef.current = new AudioCtx();
        }
        const ctx = audioCtxRef.current;
        if (ctx.state === 'suspended') {
          void ctx.resume();
        }

        void synthesizeTrackLoopBuffer(activeAudioTrack, ctx.sampleRate)
          .then((loopBuf) => {
            if (!loopBuf || musicSessionRef.current !== session) return;

            const gain = ctx.createGain();
            gain.gain.setValueAtTime(
              activeTrackVolumeRef.current,
              ctx.currentTime
            );
            gain.connect(ctx.destination);
            musicGainRef.current = gain;

            const src = ctx.createBufferSource();
            src.buffer = loopBuf;
            src.loop = true;
            src.connect(gain);
            const safeOffset =
              loopBuf.duration > 0 ? offsetSeconds % loopBuf.duration : 0;
            src.start(0, Math.max(0, safeOffset));
            musicSourceRef.current = src;
          })
          .catch(() => {});
      },
      [stopMusic, isMuted, activeAudioTrack]
    );

    useEffect(() => {
      if (!isPlaying || isMuted || activeAudioTrack === 'none' || !script) {
        stopMusic();
        return;
      }
      startMusicTrack(playheadRef.current);
      return () => {
        stopMusic();
      };
    }, [isPlaying, isMuted, activeAudioTrack, script, startMusicTrack, stopMusic]);

    const startSceneAudio = useCallback(
      (sceneId: string, offsetInScene: number) => {
        if (!script || isMuted) return;
        const scene = script.scenes.find((s) => s.id === sceneId);
        if (!scene) return;

        const clip = audioClips[sceneId];
        if (clip?.audioBuffer) {
          stopBrowserVoice();
          if (activeSourceRef.current) {
            try {
              activeSourceRef.current.stop();
              activeSourceRef.current.disconnect();
            } catch {
              // ignore
            }
            activeSourceRef.current = null;
          }

          if (!audioCtxRef.current) {
            const AudioCtx =
              window.AudioContext ||
              (window as unknown as { webkitAudioContext: typeof AudioContext })
                .webkitAudioContext;
            audioCtxRef.current = new AudioCtx();
          }
          const ctx = audioCtxRef.current;
          if (ctx.state === 'suspended') {
            void ctx.resume();
          }

          const src = ctx.createBufferSource();
          src.buffer = clip.audioBuffer;
          src.connect(ctx.destination);
          const safeOffset = Math.max(
            0,
            Math.min(clip.audioBuffer.duration - 0.05, offsetInScene)
          );
          src.start(0, safeOffset);
          activeSourceRef.current = src;
          lastSpokenSceneIdRef.current = sceneId;
        } else {
          if (activeSourceRef.current) {
            try {
              activeSourceRef.current.stop();
            } catch {
              // ignore
            }
            activeSourceRef.current = null;
          }
          if (lastSpokenSceneIdRef.current !== sceneId) {
            lastSpokenSceneIdRef.current = sceneId;
            speakTextWithBrowserVoice(scene.text, ttsSpeed);
          }
        }
      },
      [script, isMuted, audioClips, ttsSpeed]
    );

    // Playback RAF loop
    useEffect(() => {
      if (!isPlaying || !script || !segments.length) {
        if (rafRef.current) cancelAnimationFrame(rafRef.current);
        return;
      }

      lastTickRef.current = performance.now();

      const step = (now: number) => {
        const dt = Math.min(0.1, (now - lastTickRef.current) / 1000);
        lastTickRef.current = now;

        const nextTime = playheadRef.current + dt;
        if (nextTime >= totalDuration) {
          playheadRef.current = 0;
          setCurrentTime(0);
          setIsPlaying(false);
          stopAudio();
          drawAtTime(0);
          return;
        }

        playheadRef.current = nextTime;
        setCurrentTime(nextTime);

        const seg =
          segments.find((s) => nextTime >= s.start && nextTime < s.end) ??
          segments[segments.length - 1];

        if (lastSpokenSceneIdRef.current !== seg.sceneId) {
          startSceneAudio(seg.sceneId, nextTime - seg.start);
        }

        drawAtTime(nextTime);
        rafRef.current = requestAnimationFrame(step);
      };

      const initialSeg =
        segments.find(
          (s) => playheadRef.current >= s.start && playheadRef.current < s.end
        ) ?? segments[0];
      if (initialSeg) {
        startSceneAudio(
          initialSeg.sceneId,
          playheadRef.current - initialSeg.start
        );
      }

      rafRef.current = requestAnimationFrame(step);

      return () => {
        if (rafRef.current) cancelAnimationFrame(rafRef.current);
      };
    }, [
      isPlaying,
      script,
      segments,
      totalDuration,
      drawAtTime,
      startSceneAudio,
      stopAudio,
    ]);

    useEffect(() => {
      return () => {
        stopAudio();
        if (audioCtxRef.current) {
          void audioCtxRef.current.close().catch(() => {});
        }
      };
    }, [stopAudio]);

    const handleJumpScene = useCallback(
      (seg: TimelineSegment) => {
        stopAudio();
        playheadRef.current = seg.start;
        setCurrentTime(seg.start);
        drawAtTime(seg.start);
        if (isPlaying) {
          startMusicTrack(seg.start);
          startSceneAudio(seg.sceneId, 0);
        }
      },
      [stopAudio, drawAtTime, isPlaying, startMusicTrack, startSceneAudio]
    );

    useImperativeHandle(
      ref,
      () => ({
        jumpToScene(sceneId: string) {
          const target = segments.find((s) => s.sceneId === sceneId);
          if (target) handleJumpScene(target);
        },
        reset() {
          stopAudio();
          playheadRef.current = 0;
          setCurrentTime(0);
          setIsPlaying(false);
          drawAtTime(0);
        },
      }),
      [segments, handleJumpScene, stopAudio, drawAtTime]
    );

    const togglePlay = () => {
      if (!script || !segments.length) return;
      if (isPlaying) {
        setIsPlaying(false);
        stopAudio();
      } else {
        setIsPlaying(true);
      }
    };

    const handleRestart = () => {
      if (!script || !segments.length) return;
      stopAudio();
      playheadRef.current = 0;
      setCurrentTime(0);
      drawAtTime(0);
      if (isPlaying) {
        startMusicTrack(0);
        startSceneAudio(segments[0].sceneId, 0);
      }
    };

    const handleScrub = (val: number) => {
      if (!segments.length) return;
      stopAudio();
      playheadRef.current = val;
      setCurrentTime(val);
      drawAtTime(val);
      if (isPlaying) {
        const seg =
          segments.find((s) => val >= s.start && val < s.end) ?? segments[0];
        startMusicTrack(val);
        startSceneAudio(seg.sceneId, val - seg.start);
      }
    };

    const activeSegment =
      segments.find((s) => currentTime >= s.start && currentTime < s.end) ??
      segments[0];

    const hasAnyGeminiAudio = Boolean(
      script && script.scenes.some((s) => audioClips[s.id]?.source === 'gemini')
    );

    const trackMeta = getAudioTrackMeta(activeAudioTrack);

    return (
      <div className="flex flex-col gap-4 rounded-2xl border border-white/10 bg-[#11131C] p-4">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-display text-sm font-semibold text-white">
              Vertical Preview
            </h2>
            <p className="truncate text-xs text-slate-400">
              {hasAnyGeminiAudio
                ? `Gemini TTS · ${voiceName} (${ttsSpeed.toFixed(2)}x)`
                : hasGeminiKey
                ? `Gemini TTS ready · ${voiceName}`
                : 'Audio: browser voice (preview quality)'}
              {trackMeta.id !== 'none' ? ` · ${trackMeta.name}` : ''}
            </p>
          </div>
          <span className="font-mono text-xs tabular-nums text-slate-400">
            1080×1920
          </span>
        </div>

        {/* 9:16 Scaled Canvas Frame */}
        <div className="relative mx-auto w-full max-w-[320px] overflow-hidden rounded-xl border border-white/10 bg-[#080B16] shadow-2xl">
          <canvas
            ref={canvasRef}
            width={REEL_WIDTH}
            height={REEL_HEIGHT}
            className="block aspect-[9/16] h-auto w-full"
          />
        </div>

        {/* Playback Controls */}
        <div className="flex flex-col gap-2.5">
          <input
            type="range"
            min={0}
            max={Math.max(0.1, totalDuration)}
            step={0.05}
            value={Math.min(currentTime, totalDuration || 0)}
            disabled={!script || totalDuration <= 0}
            onChange={(e) => handleScrub(Number(e.target.value))}
            aria-label="Timeline scrubber"
            className="h-1.5 w-full cursor-pointer accent-amber-400 disabled:cursor-not-allowed disabled:opacity-40"
          />

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={togglePlay}
                disabled={!script}
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-amber-400 px-4 text-xs font-semibold text-slate-950 transition-colors hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0"
              >
                {isPlaying ? (
                  <>
                    <Pause className="h-4 w-4" />
                    Pause
                  </>
                ) : (
                  <>
                    <Play className="h-4 w-4" />
                    Play
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleRestart}
                disabled={!script}
                aria-label="Restart preview"
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-slate-300 transition-colors hover:bg-white/10 hover:text-white disabled:opacity-40"
              >
                <RotateCcw className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={() => {
                  const next = !isMuted;
                  setIsMuted(next);
                  if (next) stopAudio();
                }}
                disabled={!script}
                aria-label={isMuted ? 'Unmute preview' : 'Mute preview'}
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-slate-300 transition-colors hover:bg-white/10 hover:text-white disabled:opacity-40"
              >
                {isMuted ? (
                  <VolumeX className="h-4 w-4 text-rose-400" />
                ) : (
                  <Volume2 className="h-4 w-4" />
                )}
              </button>
            </div>

            <span className="font-mono text-xs tabular-nums text-slate-300">
              {formatTime(currentTime)} / {formatTime(totalDuration)}
            </span>
          </div>
        </div>

        {/* Scene Jump List */}
        {script && segments.length > 0 && (
          <div className="border-t border-white/10 pt-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-medium text-slate-400">
                Jump to scene
              </span>
              <span className="font-mono text-xs tabular-nums text-slate-500">
                {segments.length} scenes
              </span>
            </div>
            <div className="flex max-h-48 flex-col gap-1 overflow-y-auto pr-1">
              {segments.map((seg, idx) => {
                const scene = script.scenes[seg.sceneIndex];
                const isActive = activeSegment?.sceneId === seg.sceneId;
                const clip = audioClips[seg.sceneId];
                return (
                  <button
                    key={seg.sceneId}
                    type="button"
                    onClick={() => handleJumpScene(seg)}
                    className={`flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition-colors ${
                      isActive
                        ? 'border border-amber-400/30 bg-amber-400/15 text-amber-300'
                        : 'border border-transparent text-slate-300 hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    <span className="truncate font-medium">
                      {idx + 1}. {scene.title}
                    </span>
                    <span className="shrink-0 font-mono text-[11px] tabular-nums text-slate-400">
                      {seg.duration.toFixed(1)}s
                      {clip?.source === 'gemini' ? ' · TTS' : ''}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  }
);

export default PreviewPlayer;

'use client';

import React from 'react';
import { motion } from 'motion/react';
import {
  AlertCircle,
  CheckCircle2,
  Circle,
  Loader2,
  Mic,
  X,
} from 'lucide-react';
import type { RenderProgress, SceneRenderStatus } from '@/lib/types';

interface RenderProgressBarProps {
  progress: RenderProgress;
  filename?: string;
  isRendering: boolean;
  onCancel?: () => void;
}

function formatDurationClock(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function getPhaseLabel(progress: RenderProgress): string {
  switch (progress.phase) {
    case 'preparing-audio':
      return `Synthesizing voiceover · Scene ${progress.currentSceneIndex} of ${progress.totalScenes}`;
    case 'rendering-frames':
      return `Rendering scene ${progress.currentSceneIndex} of ${progress.totalScenes} · ${progress.currentSceneTitle}`;
    case 'encoding':
      return 'Muxing H.264 video & AAC audio into MP4...';
    case 'done':
      return 'Export complete';
    case 'error':
      return progress.errorMessage || 'Export failed';
  }
}

function SceneStatusIcon({ stage }: { stage: SceneRenderStatus['stage'] }) {
  if (stage === 'done') {
    return <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />;
  }
  if (stage === 'rendering') {
    return <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-amber-400" />;
  }
  if (stage === 'audio') {
    return <Mic className="h-3.5 w-3.5 shrink-0 text-amber-300" />;
  }
  if (stage === 'error') {
    return <AlertCircle className="h-3.5 w-3.5 shrink-0 text-rose-400" />;
  }
  return <Circle className="h-3.5 w-3.5 shrink-0 text-slate-600" />;
}

export default function RenderProgressBar({
  progress,
  filename,
  isRendering,
  onCancel,
}: RenderProgressBarProps) {
  const isError = progress.phase === 'error';
  const isDone = progress.phase === 'done';

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="flex flex-col gap-3.5 rounded-xl border border-white/10 bg-[#0D0F17] p-4"
      role="status"
      aria-live="polite"
    >
      {/* Top Status & Metrics Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2 text-xs">
          {isDone ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          ) : isError ? (
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
          ) : (
            <Loader2 className="h-4 w-4 shrink-0 animate-spin text-amber-400" />
          )}
          <span
            className={`truncate font-medium ${
              isDone
                ? 'text-emerald-300'
                : isError
                ? 'text-rose-300'
                : 'text-slate-100'
            }`}
          >
            {isDone && filename ? `Ready: ${filename}` : getPhaseLabel(progress)}
          </span>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {progress.totalFrames > 0 && (
            <span className="hidden font-mono text-[11px] tabular-nums text-slate-400 sm:inline">
              {progress.renderedFrames.toLocaleString()} /{' '}
              {progress.totalFrames.toLocaleString()} frames
            </span>
          )}

          {progress.elapsedSeconds > 0 && (
            <span className="font-mono text-[11px] tabular-nums text-slate-400">
              {formatDurationClock(progress.elapsedSeconds)}
              {progress.etaSeconds !== null && !isDone && !isError
                ? ` · ~${formatDurationClock(progress.etaSeconds)} left`
                : ''}
            </span>
          )}

          <span
            className={`font-mono text-xs font-semibold tabular-nums ${
              isDone
                ? 'text-emerald-300'
                : isError
                ? 'text-rose-300'
                : 'text-amber-300'
            }`}
          >
            {progress.percent}%
          </span>

          {isRendering && onCancel && (
            <button
              type="button"
              onClick={onCancel}
              aria-label="Cancel MP4 render"
              className="inline-flex h-7 items-center gap-1 rounded-md border border-white/10 bg-white/5 px-2 text-[11px] font-medium text-slate-300 transition-colors hover:border-rose-400/40 hover:bg-rose-500/10 hover:text-rose-200 whitespace-nowrap"
            >
              <X className="h-3 w-3" />
              Cancel
            </button>
          )}
        </div>
      </div>

      {/* Segmented Scene-by-Scene Visual Progress Track */}
      {progress.scenes.length > 0 ? (
        <div
          className="flex h-3 w-full items-stretch gap-1 overflow-hidden rounded-full bg-white/5 p-0.5"
          aria-label="Scene-by-scene render progress"
        >
          {progress.scenes.map((scene) => {
            const fillColor =
              scene.stage === 'error'
                ? 'bg-rose-500'
                : scene.stage === 'done'
                ? isDone
                  ? 'bg-emerald-400'
                  : 'bg-amber-400'
                : scene.stage === 'rendering' || scene.stage === 'audio'
                ? 'bg-amber-300 animate-pulse'
                : 'bg-transparent';

            return (
              <div
                key={scene.sceneId}
                title={`${scene.title}: ${scene.progressPercent}%`}
                style={{ flexGrow: Math.max(1, scene.durationSeconds) }}
                className="relative h-full overflow-hidden rounded-full bg-white/10"
              >
                <div
                  className={`h-full transition-[width] duration-150 ease-out ${fillColor}`}
                  style={{ width: `${scene.progressPercent}%` }}
                />
              </div>
            );
          })}
        </div>
      ) : (
        <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/10">
          <div
            className={`h-full transition-[width] duration-150 ${
              isError
                ? 'bg-rose-500'
                : isDone
                ? 'bg-emerald-400'
                : 'bg-amber-400'
            }`}
            style={{ width: `${progress.percent}%` }}
          />
        </div>
      )}

      {/* Scene-by-Scene Real-Time Breakdown */}
      {progress.scenes.length > 0 && (
        <div className="grid grid-cols-1 gap-1.5 pt-0.5 sm:grid-cols-2 lg:grid-cols-3">
          {progress.scenes.map((scene, idx) => {
            const isActive =
              scene.stage === 'rendering' || scene.stage === 'audio';
            return (
              <div
                key={scene.sceneId}
                className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-[11px] transition-colors ${
                  isActive
                    ? 'border-amber-400/40 bg-amber-400/10 text-amber-100'
                    : scene.stage === 'done'
                    ? 'border-white/5 bg-white/[0.03] text-slate-300'
                    : scene.stage === 'error'
                    ? 'border-rose-500/30 bg-rose-500/10 text-rose-200'
                    : 'border-white/5 bg-transparent text-slate-500'
                }`}
              >
                <div className="flex min-w-0 items-center gap-1.5">
                  <SceneStatusIcon stage={scene.stage} />
                  <span className="truncate font-medium">
                    {String(idx + 1).padStart(2, '0')}. {scene.title}
                  </span>
                </div>
                <span className="shrink-0 font-mono tabular-nums text-[10px]">
                  {scene.stage === 'rendering'
                    ? `${scene.progressPercent}%`
                    : scene.stage === 'audio'
                    ? 'TTS'
                    : scene.stage === 'done'
                    ? `${scene.durationSeconds.toFixed(1)}s`
                    : `${scene.frameCount}f`}
                </span>
              </div>
            );
          })}
        </div>
      )}

      {/* Non-fatal warnings (e.g. silent scene fallback) */}
      {progress.warnings.length > 0 && (
        <ul className="mt-0.5 list-disc space-y-0.5 border-t border-white/10 pt-2 pl-4 text-[11px] text-amber-300/90">
          {progress.warnings.map((w, i) => (
            <li key={i}>{w}</li>
          ))}
        </ul>
      )}
    </motion.div>
  );
}

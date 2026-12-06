'use client';

import React, { useMemo } from 'react';
import Image from 'next/image';
import {
  AlertCircle,
  Crosshair,
  Image as ImageIcon,
  Loader2,
  RefreshCw,
  Sparkles,
  Trash2,
  Wand2,
} from 'lucide-react';
import { extractReadmeVisualSignals } from '@/lib/readme-illustrator';
import type {
  ReelScript,
  RepoFacts,
  SceneBackgroundImage,
} from '@/lib/types';

interface BackgroundArtPanelProps {
  facts: RepoFacts;
  script: ReelScript;
  backgrounds: Record<string, SceneBackgroundImage>;
  opacity: number;
  isGenerating: boolean;
  regeneratingSceneId: string | null;
  statusMessage: string | null;
  errorMessage: string | null;
  onGenerateWithGemini: () => void;
  onGenerateLocalVector: () => void;
  onRegenerateScene: (sceneId: string) => void;
  onClearAll: () => void;
  onChangeOpacity: (opacity: number) => void;
  onJumpToScene: (sceneId: string) => void;
}

export default function BackgroundArtPanel({
  facts,
  script,
  backgrounds,
  opacity,
  isGenerating,
  regeneratingSceneId,
  statusMessage,
  errorMessage,
  onGenerateWithGemini,
  onGenerateLocalVector,
  onRegenerateScene,
  onClearAll,
  onChangeOpacity,
  onJumpToScene,
}: BackgroundArtPanelProps) {
  const signals = useMemo(() => extractReadmeVisualSignals(facts), [facts]);
  const generatedCount = script.scenes.filter((s) => Boolean(backgrounds[s.id])).length;

  return (
    <div className="flex flex-col gap-4 rounded-xl border border-white/10 bg-[#0D0F17] p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <ImageIcon className="h-4 w-4 text-amber-400" />
            <h3 className="font-display text-sm font-semibold text-white">
              Custom README Background Illustrations
            </h3>
            <span className="font-mono text-[11px] tabular-nums text-amber-300">
              {generatedCount}/{script.scenes.length} scenes
            </span>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-slate-400">
            Replaces generic backdrops with bespoke illustrations derived from{' '}
            <span className="font-mono text-slate-300">{facts.fullName}</span>&apos;s README
            {signals.keywords.length > 0
              ? ` (${signals.keywords.slice(0, 4).join(', ')})`
              : ''}
            .
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onGenerateWithGemini}
            disabled={isGenerating || Boolean(regeneratingSceneId)}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-amber-400 px-3.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            {isGenerating ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Generating...
              </>
            ) : (
              <>
                <Sparkles className="h-3.5 w-3.5" />
                Generate with Gemini
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onGenerateLocalVector}
            disabled={isGenerating || Boolean(regeneratingSceneId)}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 text-xs font-medium text-slate-200 transition-colors hover:bg-white/10 hover:text-white disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Wand2 className="h-3.5 w-3.5 text-amber-400" />
            Instant README Vector
          </button>

          {generatedCount > 0 && (
            <button
              type="button"
              onClick={onClearAll}
              disabled={isGenerating}
              aria-label="Clear custom scene illustrations"
              className="inline-flex h-9 items-center gap-1 rounded-lg border border-white/10 bg-[#141724] px-2.5 text-xs text-slate-400 transition-colors hover:border-rose-400/40 hover:text-rose-300 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Opacity Blend Control */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-3">
        <div className="flex items-center gap-3 min-w-[220px] flex-1">
          <label
            htmlFor="backdrop-opacity-slider"
            className="text-xs font-medium text-slate-300 whitespace-nowrap"
          >
            Backdrop Blend
          </label>
          <input
            id="backdrop-opacity-slider"
            type="range"
            min={0.2}
            max={0.85}
            step={0.05}
            value={opacity}
            onChange={(e) => onChangeOpacity(Number(e.target.value))}
            className="h-1.5 flex-1 cursor-pointer accent-amber-400"
          />
          <span className="font-mono text-xs tabular-nums text-amber-300 w-10 text-right">
            {Math.round(opacity * 100)}%
          </span>
        </div>

        {signals.headings.length > 0 && (
          <p className="text-[11px] text-slate-500 truncate max-w-full sm:max-w-[360px]">
            README sections: {signals.headings.slice(0, 3).join(' · ')}
          </p>
        )}
      </div>

      {statusMessage && (
        <div className="flex items-center gap-2 rounded-lg border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-xs text-amber-200">
          {isGenerating ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
          ) : (
            <Sparkles className="h-3.5 w-3.5 shrink-0 text-amber-400" />
          )}
          <span>{statusMessage}</span>
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2.5 text-xs text-rose-200"
        >
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Generated Scene Background Gallery */}
      {generatedCount > 0 && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {script.scenes.map((scene, idx) => {
            const bg = backgrounds[scene.id];
            if (!bg) return null;
            const isRegen = regeneratingSceneId === scene.id;

            return (
              <div
                key={scene.id}
                className="flex flex-col overflow-hidden rounded-xl border border-white/10 bg-[#121521]"
              >
                <div className="relative aspect-[9/16] w-full overflow-hidden bg-[#080B16]">
                  <Image
                    src={bg.dataUrl}
                    alt={`${scene.title}: ${bg.conceptSummary}`}
                    fill
                    sizes="(max-width: 640px) 50vw, 25vw"
                    referrerPolicy="no-referrer"
                    className="object-cover"
                  />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/55 to-transparent p-2.5">
                    <span className="block font-mono text-[10px] uppercase tracking-wider text-amber-300">
                      {String(idx + 1).padStart(2, '0')} · {bg.source === 'gemini-hydrogen' ? 'Gemini AI' : 'README Vector'}
                    </span>
                    <span className="mt-0.5 block truncate text-xs font-semibold text-white">
                      {scene.title}
                    </span>
                  </div>
                </div>

                <div className="flex flex-1 flex-col justify-between gap-2 p-2.5">
                  <p className="line-clamp-2 text-[11px] leading-snug text-slate-300">
                    {bg.conceptSummary}
                  </p>

                  <div className="flex items-center justify-between gap-1.5 border-t border-white/10 pt-2">
                    <button
                      type="button"
                      onClick={() => onJumpToScene(scene.id)}
                      className="inline-flex h-7 items-center gap-1 rounded-md border border-white/10 bg-white/5 px-2 text-[11px] font-medium text-slate-200 transition-colors hover:bg-white/10"
                    >
                      <Crosshair className="h-3 w-3 text-amber-400" />
                      View
                    </button>

                    <button
                      type="button"
                      disabled={isGenerating || Boolean(regeneratingSceneId)}
                      onClick={() => onRegenerateScene(scene.id)}
                      aria-label={`Regenerate background for ${scene.title}`}
                      className="inline-flex h-7 items-center gap-1 rounded-md border border-white/10 bg-white/5 px-2 text-[11px] font-medium text-slate-300 transition-colors hover:border-amber-400/40 hover:text-amber-200 disabled:opacity-50"
                    >
                      {isRegen ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <RefreshCw className="h-3 w-3" />
                      )}
                      Redo
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

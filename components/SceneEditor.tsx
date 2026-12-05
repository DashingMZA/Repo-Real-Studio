'use client';

import React from 'react';
import {
  AlertTriangle,
  Crosshair,
  Volume2,
} from 'lucide-react';
import type {
  FeatureVisualTemplate,
  ReelScene,
  ReelScript,
  SceneAudioClip,
} from '@/lib/types';

interface SceneEditorProps {
  script: ReelScript;
  audioClips: Record<string, SceneAudioClip>;
  onUpdateScriptMeta: (patch: Partial<Pick<ReelScript, 'commentWord' | 'creatorHandle'>>) => void;
  onUpdateScene: (sceneId: string, patch: Partial<ReelScene>) => void;
  onJumpToScene: (sceneId: string) => void;
}

const TEMPLATE_OPTIONS: { value: FeatureVisualTemplate; label: string }[] = [
  { value: 'workspace_panels', label: 'Workspace Panels' },
  { value: 'timeline_editor', label: 'Timeline & Waveform' },
  { value: 'split_transfer', label: 'Window-to-Window Drag' },
  { value: 'mobile_companion', label: 'Desktop + Mobile Sync' },
  { value: 'power_twist', label: 'Red Flash Power Window' },
];

export default function SceneEditor({
  script,
  audioClips,
  onUpdateScriptMeta,
  onUpdateScene,
  onJumpToScene,
}: SceneEditorProps) {
  return (
    <div className="flex flex-col gap-5">
      {/* End Card Metadata Controls */}
      <div className="grid grid-cols-1 gap-4 rounded-xl border border-white/10 bg-[#0D0F17] p-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="comment-word-input"
            className="text-xs font-medium text-slate-300"
          >
            DM Comment Word
          </label>
          <input
            id="comment-word-input"
            type="text"
            value={script.commentWord}
            onChange={(e) => {
              const cleaned = e.target.value.replace(/[^a-zA-Z0-9_-]/g, '').toUpperCase();
              onUpdateScriptMeta({ commentWord: cleaned });
              // Keep CTA scene sentence in sync if it uses the standard pattern
              const cta = script.scenes.find((s) => s.kind === 'cta');
              if (cta && cleaned) {
                onUpdateScene(cta.id, {
                  text: `Comment ${cleaned} and I will send you the link.`,
                  captionHighlights: [cleaned],
                  pillLabel: cleaned,
                });
              }
            }}
            placeholder="QURAN"
            className="h-10 rounded-lg border border-white/10 bg-[#141724] px-3 font-mono text-sm font-semibold uppercase text-amber-300 outline-none transition-colors focus:border-amber-400/60"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="creator-handle-input"
            className="text-xs font-medium text-slate-300"
          >
            Creator Handle (DM Card)
          </label>
          <input
            id="creator-handle-input"
            type="text"
            value={script.creatorHandle}
            onChange={(e) => onUpdateScriptMeta({ creatorHandle: e.target.value })}
            placeholder="@yourhandle"
            className="h-10 rounded-lg border border-white/10 bg-[#141724] px-3 font-mono text-sm text-white outline-none transition-colors focus:border-amber-400/60"
          />
        </div>
      </div>

      {/* Per-Scene Script Rows */}
      <div className="flex flex-col gap-3">
        {script.scenes.map((scene, idx) => {
          const clip = audioClips[scene.id];
          const duration = clip?.duration || scene.estimatedDuration;

          return (
            <div
              key={scene.id}
              className="flex flex-col gap-3 rounded-xl border border-white/10 bg-[#0D0F17] p-4 transition-colors hover:border-white/15"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 text-sm">
                  <span className="font-mono text-xs tabular-nums text-amber-400">
                    {String(idx + 1).padStart(2, '0')}.
                  </span>
                  <span className="font-display font-semibold text-white">
                    {scene.title}
                  </span>
                  <span className="text-xs text-slate-500">·</span>
                  <span className="text-xs text-slate-400">
                    {scene.backgroundTint} tint
                  </span>
                  {scene.captionHighlights[0] && (
                    <>
                      <span className="text-xs text-slate-500">·</span>
                      <span className="text-xs text-amber-300/90">
                        Highlight: {scene.captionHighlights[0]}
                      </span>
                    </>
                  )}
                </div>

                <div className="flex items-center gap-3">
                  <span className="inline-flex items-center gap-1.5 font-mono text-xs tabular-nums text-slate-400">
                    <Volume2 className="h-3.5 w-3.5 text-slate-500" />
                    {duration.toFixed(1)}s
                    {clip?.source === 'gemini' ? ' · Gemini TTS' : ''}
                  </span>

                  <button
                    type="button"
                    onClick={() => onJumpToScene(scene.id)}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2.5 text-xs font-medium text-slate-200 transition-colors hover:bg-white/10 hover:text-white whitespace-nowrap shrink-0"
                  >
                    <Crosshair className="h-3.5 w-3.5 text-amber-400" />
                    Preview
                  </button>
                </div>
              </div>

              <textarea
                rows={2}
                value={scene.text}
                onChange={(e) => onUpdateScene(scene.id, { text: e.target.value })}
                aria-label={`Voiceover for ${scene.title}`}
                className="w-full resize-none rounded-lg border border-white/10 bg-[#141724] px-3 py-2 text-sm leading-relaxed text-slate-100 outline-none transition-colors focus:border-amber-400/60"
              />

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_190px]">
                <input
                  type="text"
                  value={scene.illustration}
                  onChange={(e) =>
                    onUpdateScene(scene.id, { illustration: e.target.value })
                  }
                  aria-label={`Illustration note for ${scene.title}`}
                  placeholder="Scene illustration action..."
                  className="h-9 rounded-lg border border-white/10 bg-[#141724] px-3 text-xs text-slate-300 outline-none transition-colors focus:border-amber-400/60"
                />

                {scene.kind === 'feature' ? (
                  <select
                    value={scene.visualTemplate}
                    onChange={(e) => {
                      const tpl = e.target.value as FeatureVisualTemplate;
                      onUpdateScene(scene.id, {
                        visualTemplate: tpl,
                        backgroundTint: tpl === 'power_twist' ? 'maroon' : 'navy',
                      });
                    }}
                    aria-label={`Visual layout for ${scene.title}`}
                    className="h-9 rounded-lg border border-white/10 bg-[#141724] px-2.5 text-xs text-slate-200 outline-none transition-colors focus:border-amber-400/60"
                  >
                    {TEMPLATE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                ) : (
                  <div className="flex h-9 items-center rounded-lg border border-white/5 bg-[#141724]/60 px-3 text-xs text-slate-500">
                    Fixed {scene.kind} layout
                  </div>
                )}
              </div>

              {clip?.warning && (
                <div className="flex items-center gap-2 text-xs text-amber-300">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                  <span>{clip.warning}</span>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

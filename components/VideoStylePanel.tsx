'use client';

import React from 'react';
import { Check } from 'lucide-react';
import { VIDEO_STYLES } from '@/lib/video-styles';
import type { VideoStyleId } from '@/lib/types';

interface VideoStylePanelProps {
  selectedStyle: VideoStyleId;
  onSelectStyle: (styleId: VideoStyleId) => void;
}

export default function VideoStylePanel({
  selectedStyle,
  onSelectStyle,
}: VideoStylePanelProps) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          Video Theme & Typography
        </span>
        <span className="text-xs text-slate-500">
          Applies live to preview & exported MP4
        </span>
      </div>

      <div
        className="grid grid-cols-1 gap-2.5 sm:grid-cols-2"
        role="radiogroup"
        aria-label="Video visual style"
      >
        {VIDEO_STYLES.map((style) => {
          const isSelected = selectedStyle === style.id;
          return (
            <button
              key={style.id}
              type="button"
              role="radio"
              aria-checked={isSelected}
              onClick={() => onSelectStyle(style.id)}
              className={`group flex items-start justify-between gap-3 rounded-xl border p-3.5 text-left transition-colors ${
                isSelected
                  ? 'border-amber-400/70 bg-amber-400/10'
                  : 'border-white/10 bg-[#0D0F17] hover:border-white/20 hover:bg-[#141724]'
              }`}
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span
                    className={`font-display text-sm font-semibold ${
                      isSelected ? 'text-amber-200' : 'text-white'
                    }`}
                  >
                    {style.name}
                  </span>
                  <span className="text-[11px] text-slate-400">
                    · {style.fontLabel}
                  </span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-400">
                  {style.tagline}
                </p>
              </div>

              <div className="flex shrink-0 flex-col items-end gap-2">
                <div className="flex items-center gap-1" aria-hidden="true">
                  {style.swatches.map((hex, i) => (
                    <span
                      key={`${style.id}-swatch-${i}`}
                      className="h-3.5 w-3.5 rounded-sm border border-white/20"
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
                {isSelected && (
                  <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-amber-400 text-slate-950">
                    <Check className="h-3 w-3 stroke-[3]" />
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

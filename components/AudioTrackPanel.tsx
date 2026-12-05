'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Loader2, Music, Square, Volume2 } from 'lucide-react';
import { AUDIO_TRACKS, synthesizeTrackLoopBuffer } from '@/lib/music-tracks';
import type { AudioTrackId } from '@/lib/types';

interface AudioTrackPanelProps {
  selectedTrack: AudioTrackId;
  volume: number;
  onSelectTrack: (trackId: AudioTrackId) => void;
  onChangeVolume: (volume: number) => void;
}

export default function AudioTrackPanel({
  selectedTrack,
  volume,
  onSelectTrack,
  onChangeVolume,
}: AudioTrackPanelProps) {
  const [auditioningId, setAuditioningId] = useState<AudioTrackId | null>(null);
  const [loadingTrackId, setLoadingTrackId] = useState<AudioTrackId | null>(null);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const sourceRef = useRef<AudioBufferSourceNode | null>(null);
  const gainRef = useRef<GainNode | null>(null);

  const stopAudition = useCallback(() => {
    if (sourceRef.current) {
      try {
        sourceRef.current.stop();
        sourceRef.current.disconnect();
      } catch {
        // ignore if already stopped
      }
      sourceRef.current = null;
    }
    setAuditioningId(null);
  }, []);

  useEffect(() => {
    if (gainRef.current && audioCtxRef.current) {
      gainRef.current.gain.setTargetAtTime(
        volume,
        audioCtxRef.current.currentTime,
        0.04
      );
    }
  }, [volume]);

  useEffect(() => {
    return () => {
      if (sourceRef.current) {
        try {
          sourceRef.current.stop();
          sourceRef.current.disconnect();
        } catch {
          // ignore
        }
      }
      if (audioCtxRef.current) {
        void audioCtxRef.current.close().catch(() => {});
      }
    };
  }, []);

  const handleToggleAudition = async (
    e: React.MouseEvent,
    trackId: AudioTrackId
  ) => {
    e.stopPropagation();
    if (trackId === 'none') {
      stopAudition();
      return;
    }
    if (auditioningId === trackId) {
      stopAudition();
      return;
    }

    stopAudition();
    setLoadingTrackId(trackId);
    try {
      if (!audioCtxRef.current) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext })
            .webkitAudioContext;
        audioCtxRef.current = new AudioCtx();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }

      const loopBuf = await synthesizeTrackLoopBuffer(trackId, ctx.sampleRate);
      if (!loopBuf) return;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(volume, ctx.currentTime);
      gain.connect(ctx.destination);
      gainRef.current = gain;

      const src = ctx.createBufferSource();
      src.buffer = loopBuf;
      src.loop = true;
      src.connect(gain);
      src.start(0);
      sourceRef.current = src;
      setAuditioningId(trackId);
    } finally {
      setLoadingTrackId(null);
    }
  };

  return (
    <div className="flex flex-col gap-3.5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Music className="h-3.5 w-3.5 text-amber-400" />
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Background Beat
          </span>
          <span className="text-xs text-slate-500">
            · Mixes with voiceover in preview &amp; MP4
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          <Volume2 className="h-3.5 w-3.5 text-slate-400" />
          <label htmlFor="beat-volume" className="text-xs text-slate-400">
            Beat Level
          </label>
          <input
            id="beat-volume"
            type="range"
            min={0.05}
            max={0.45}
            step={0.01}
            value={volume}
            disabled={selectedTrack === 'none'}
            onChange={(e) => onChangeVolume(Number(e.target.value))}
            className="h-1.5 w-24 cursor-pointer accent-amber-400 disabled:cursor-not-allowed disabled:opacity-40"
          />
          <span className="w-8 text-right font-mono text-xs tabular-nums text-amber-300">
            {Math.round(volume * 100)}%
          </span>
        </div>
      </div>

      <div
        className="grid grid-cols-1 gap-2.5 sm:grid-cols-2"
        role="radiogroup"
        aria-label="Background music track"
      >
        {AUDIO_TRACKS.map((track) => {
          const isSelected = selectedTrack === track.id;
          const isAuditioning = auditioningId === track.id;
          const isLoading = loadingTrackId === track.id;

          return (
            <div
              key={track.id}
              role="radio"
              aria-checked={isSelected}
              tabIndex={0}
              onClick={() => {
                if (track.id === 'none') stopAudition();
                onSelectTrack(track.id);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  if (track.id === 'none') stopAudition();
                  onSelectTrack(track.id);
                }
              }}
              className={`group flex cursor-pointer items-start justify-between gap-3 rounded-xl border p-3.5 text-left transition-colors ${
                isSelected
                  ? 'border-amber-400/70 bg-amber-400/10'
                  : 'border-white/10 bg-[#0D0F17] hover:border-white/20 hover:bg-[#141724]'
              }`}
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                  <span
                    className={`font-display text-sm font-semibold ${
                      isSelected ? 'text-amber-200' : 'text-white'
                    }`}
                  >
                    {track.name}
                  </span>
                  {track.genre !== 'None' && (
                    <span className="font-mono text-[11px] tabular-nums text-slate-400">
                      · {track.genre} · {track.bpm} BPM
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-400">
                  {track.description}
                </p>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                {track.id !== 'none' && (
                  <button
                    type="button"
                    onClick={(e) => void handleToggleAudition(e, track.id)}
                    aria-label={
                      isAuditioning
                        ? `Stop preview of ${track.name}`
                        : `Preview ${track.name}`
                    }
                    className={`inline-flex h-7 items-center gap-1 rounded-md border px-2 text-[11px] font-medium transition-colors ${
                      isAuditioning
                        ? 'border-amber-400/60 bg-amber-400/20 text-amber-200'
                        : 'border-white/10 bg-white/5 text-slate-300 hover:border-white/25 hover:text-white'
                    }`}
                  >
                    {isLoading ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : isAuditioning ? (
                      <>
                        <Square className="h-2.5 w-2.5 fill-current" />
                        <span>Stop</span>
                      </>
                    ) : (
                      <span>Listen</span>
                    )}
                  </button>
                )}

                {isSelected && (
                  <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-amber-400 text-slate-950">
                    <Check className="h-3 w-3 stroke-[3]" />
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

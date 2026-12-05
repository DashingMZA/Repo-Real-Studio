'use client';

import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Film,
  Link2,
  Play,
  Share2,
} from 'lucide-react';
import type {
  ExportResolutionId,
  ReelScript,
  RepoFacts,
} from '@/lib/types';

export interface CompletedMp4Info {
  url: string;
  blob: Blob;
  filename: string;
  sizeMb: string;
  width: number;
  height: number;
  durationSeconds: number;
}

interface ShareExportCardProps {
  mp4: CompletedMp4Info;
  facts: RepoFacts;
  script: ReelScript;
  resolution: ExportResolutionId;
}

export default function ShareExportCard({
  mp4,
  facts,
  script,
  resolution,
}: ShareExportCardProps) {
  const [directLink, setDirectLink] = useState<string | null>(null);
  const [copiedTarget, setCopiedTarget] = useState<'studio' | 'blob' | null>(null);
  const [showPlayer, setShowPlayer] = useState(false);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);

  const canShareFiles = useMemo(() => {
    if (typeof navigator === 'undefined') return false;
    if (typeof navigator.share !== 'function') return false;
    if (typeof navigator.canShare !== 'function') return true;
    try {
      const sampleFile = new File([mp4.blob], mp4.filename, { type: 'video/mp4' });
      return navigator.canShare({ files: [sampleFile] });
    } catch {
      return false;
    }
  }, [mp4.blob, mp4.filename]);

  const handleGenerateDirectLink = () => {
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    url.search = '';
    url.searchParams.set('repo', facts.fullName);
    url.searchParams.set('style', script.videoStyle);
    url.searchParams.set('track', script.audioTrack);
    url.searchParams.set('res', resolution);
    setDirectLink(url.toString());
    setCopiedTarget(null);
  };

  const handleCopy = async (text: string, target: 'studio' | 'blob') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedTarget(target);
      setTimeout(() => {
        setCopiedTarget((curr) => (curr === target ? null : curr));
      }, 2200);
    } catch {
      setShareFeedback('Clipboard access unavailable — copy the link manually below.');
    }
  };

  const handleNativeShare = async () => {
    setShareFeedback(null);
    try {
      const file = new File([mp4.blob], mp4.filename, { type: 'video/mp4' });
      await navigator.share({
        title: `${script.appName} — Repo Reel`,
        text: `${script.appName} (${facts.fullName}) promo video`,
        files: [file],
      });
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return;
      setShareFeedback('Direct file sharing is not supported in this browser — use Download MP4 or Direct Link.');
    }
  };

  return (
    <div className="flex flex-col gap-4 rounded-xl border border-emerald-400/30 bg-[#0D1418] p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Film className="h-4 w-4 text-emerald-400" />
            <h4 className="font-display text-sm font-semibold text-white">
              Ready to Share &amp; Download
            </h4>
          </div>
          <p className="mt-0.5 font-mono text-xs tabular-nums text-slate-400">
            {mp4.filename} · {mp4.width}×{mp4.height} · {mp4.sizeMb} MB ·{' '}
            {mp4.durationSeconds.toFixed(1)}s
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowPlayer((prev) => !prev)}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 text-xs font-medium text-slate-200 transition-colors hover:bg-white/10 hover:text-white whitespace-nowrap shrink-0"
        >
          <Play className="h-3.5 w-3.5 text-amber-400" />
          {showPlayer ? 'Hide Video' : 'Inspect MP4'}
        </button>
      </div>

      {showPlayer && (
        <div className="overflow-hidden rounded-xl border border-white/10 bg-black/80 p-3">
          <video
            src={mp4.url}
            controls
            playsInline
            className="mx-auto max-h-[360px] w-auto rounded-lg"
          />
        </div>
      )}

      {/* Primary Action Buttons */}
      <div className="flex flex-wrap items-center gap-2.5">
        <a
          href={mp4.url}
          download={mp4.filename}
          className="inline-flex h-10 items-center gap-2 rounded-lg bg-emerald-400 px-4 text-xs font-semibold text-slate-950 transition-colors hover:bg-emerald-300 whitespace-nowrap shrink-0"
        >
          <Download className="h-4 w-4" />
          Download MP4 ({mp4.sizeMb} MB)
        </a>

        <button
          type="button"
          onClick={handleGenerateDirectLink}
          className="inline-flex h-10 items-center gap-2 rounded-lg border border-amber-400/40 bg-amber-400/10 px-4 text-xs font-semibold text-amber-200 transition-colors hover:bg-amber-400/20 whitespace-nowrap shrink-0"
        >
          <Link2 className="h-4 w-4 text-amber-400" />
          {directLink ? 'Refresh Direct Link' : 'Generate Direct Link'}
        </button>

        {canShareFiles && (
          <button
            type="button"
            onClick={() => void handleNativeShare()}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-white/15 bg-white/5 px-4 text-xs font-medium text-slate-200 transition-colors hover:bg-white/10 hover:text-white whitespace-nowrap shrink-0"
          >
            <Share2 className="h-4 w-4 text-slate-300" />
            Share MP4 File
          </button>
        )}

        <button
          type="button"
          onClick={() => void handleCopy(mp4.url, 'blob')}
          className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-white/10 bg-[#11131C] px-3.5 text-xs font-medium text-slate-300 transition-colors hover:border-white/25 hover:text-white whitespace-nowrap shrink-0"
        >
          {copiedTarget === 'blob' ? (
            <>
              <Check className="h-3.5 w-3.5 text-emerald-400" />
              <span className="text-emerald-300">Session URL Copied</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5 text-slate-400" />
              <span>Copy Session Video URL</span>
            </>
          )}
        </button>
      </div>

      {shareFeedback && (
        <p className="text-xs text-amber-300">{shareFeedback}</p>
      )}

      {/* Direct Link Output */}
      {directLink && (
        <div className="flex flex-col gap-2 rounded-lg border border-white/10 bg-[#090B10] p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-300">
              Direct Reel Studio Link
            </span>
            <span className="text-[11px] text-slate-500">
              Opens this exact repo, theme, beat &amp; resolution
            </span>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              type="text"
              readOnly
              value={directLink}
              onFocus={(e) => e.currentTarget.select()}
              aria-label="Direct shareable link"
              className="h-9 flex-1 rounded-lg border border-white/10 bg-[#11131C] px-3 font-mono text-xs text-slate-200 outline-none"
            />
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void handleCopy(directLink, 'studio')}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-amber-400 px-3.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-amber-300 whitespace-nowrap"
              >
                {copiedTarget === 'studio' ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy Link
                  </>
                )}
              </button>
              <a
                href={directLink}
                target="_blank"
                rel="noreferrer"
                aria-label="Open direct link in new tab"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-slate-300 transition-colors hover:bg-white/10 hover:text-white"
              >
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

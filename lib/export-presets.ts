import type { ExportResolutionId, ExportResolutionPreset } from './types';

export const EXPORT_RESOLUTIONS: ExportResolutionPreset[] = [
  {
    id: '720p',
    label: '720p HD',
    dimensionsLabel: '720×1280',
    width: 720,
    height: 1280,
    hint: 'Compact file · Fastest render',
  },
  {
    id: '1080p',
    label: '1080p Full HD',
    dimensionsLabel: '1080×1920',
    width: 1080,
    height: 1920,
    hint: 'Balanced · Standard Reels & Shorts',
  },
  {
    id: '4k',
    label: '4K Ultra HD',
    dimensionsLabel: '2160×3840',
    width: 2160,
    height: 3840,
    hint: 'Maximum crispness · Slower render',
  },
];

export function getExportResolutionPreset(
  id?: ExportResolutionId
): ExportResolutionPreset {
  return (
    EXPORT_RESOLUTIONS.find((r) => r.id === id) ?? EXPORT_RESOLUTIONS[1]
  );
}

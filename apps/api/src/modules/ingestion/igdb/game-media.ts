import { z } from 'zod';
import type { IngestionConfig } from '../ingestion-config';

export const IGDB_MEDIA_FIELDS = [
  'screenshots.image_id',
  'artworks.image_id',
  'artworks.artwork_type',
  'videos.video_id',
  'videos.name',
].join(',');

// Tolerante: o item sem o id da imagem ou do vídeo é descartado, e o jogo segue com o resto.
const mediaItem = z.object({
  id: z.number().int(),
  image_id: z.string().optional(),
  artwork_type: z.number().int().optional(),
  video_id: z.string().optional(),
  name: z.string().optional(),
});

export const igdbMediaSchema = z.object({
  id: z.number().int(),
  screenshots: z.array(mediaItem).default([]),
  artworks: z.array(mediaItem).default([]),
  videos: z.array(mediaItem).default([]),
});

export type IgdbMedia = z.infer<typeof igdbMediaSchema>;
type IgdbMediaItem = z.infer<typeof mediaItem>;

export interface GameVideo {
  youtubeId: string;
  name: string | null;
}

export interface GameMedia {
  screenshots: string[];
  artwork: string | null;
  videos: GameVideo[];
}

export type MediaConfig = IngestionConfig['media'];

export const NO_MEDIA: GameMedia = { screenshots: [], artwork: null, videos: [] };

const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;
const TRAILER = /trailer/i;

const byIgdbId = (a: IgdbMediaItem, b: IgdbMediaItem) => a.id - b.id;
const hasImage = (item: IgdbMediaItem): item is IgdbMediaItem & { image_id: string } =>
  !!item.image_id?.trim();

// Ordem pelo id na IGDB, que não muda entre execuções e não gera regravação à toa. A arte é a do
// tipo preferido; nos vídeos, os de nome com "trailer" vêm primeiro.
export function mapMedia(record: IgdbMedia, config: MediaConfig): GameMedia {
  const screenshots = record.screenshots
    .filter(hasImage)
    .sort(byIgdbId)
    .slice(0, config.maxScreenshots)
    .map((s) => s.image_id.trim());

  const preference = (item: IgdbMediaItem) =>
    config.artworkTypePreference.indexOf(item.artwork_type ?? -1);
  const artwork =
    record.artworks
      .filter((a) => hasImage(a) && preference(a) >= 0)
      .sort((a, b) => preference(a) - preference(b) || byIgdbId(a, b))[0]
      ?.image_id?.trim() ?? null;

  const isTrailer = (v: IgdbMediaItem) => (TRAILER.test(v.name ?? '') ? 0 : 1);
  const videos = record.videos
    .filter((v) => YOUTUBE_ID.test(v.video_id ?? ''))
    .sort((a, b) => isTrailer(a) - isTrailer(b) || byIgdbId(a, b))
    .slice(0, config.maxVideos)
    .map((v) => ({ youtubeId: v.video_id!, name: v.name?.trim() || null }));

  return { screenshots, artwork, videos };
}

import { z } from 'zod';
import { RECOMMENDATION_CONFIG_FILE, readRecommendationConfig } from '../recommendation-config';

const size = z.number().int().positive();

export const previewConfigSchema = z.object({
  mainSize: size,
  shelves: z.number().int().nonnegative(),
  sizesRationale: z.string().min(1),
  cacheSize: z.number().int().nonnegative(),
  cacheSizeRationale: z.string().min(1),
});

export type PreviewConfig = z.infer<typeof previewConfigSchema>;

export function readPreviewConfig(file = RECOMMENDATION_CONFIG_FILE): PreviewConfig {
  return readRecommendationConfig('preview', previewConfigSchema, file);
}

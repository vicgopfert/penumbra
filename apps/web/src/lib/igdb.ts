// Tamanhos que a própria CDN da IGDB serve; "_2x" é a versão para telas de alta densidade.
export type IgdbImageSize =
  | 'cover_small'
  | 'cover_small_2x'
  | 'cover_big'
  | 'cover_big_2x'
  | 'screenshot_med'
  | 'screenshot_big'
  | 'screenshot_huge'
  | '1080p';

export const igdbImageUrl = (imageId: string, size: IgdbImageSize) =>
  `https://images.igdb.com/igdb/image/upload/t_${size}/${imageId}.jpg`;

// Larguras das imagens 16:9 da CDN, para o srcset.
const WIDE_SIZES = [
  ['screenshot_med', 569],
  ['screenshot_big', 889],
  ['screenshot_huge', 1280],
  ['1080p', 1920],
] as const satisfies readonly (readonly [IgdbImageSize, number])[];

export const igdbWideSrcSet = (imageId: string) =>
  WIDE_SIZES.map(([size, width]) => `${igdbImageUrl(imageId, size)} ${width}w`).join(', ');

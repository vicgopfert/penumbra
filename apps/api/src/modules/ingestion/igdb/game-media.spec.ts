import { igdbMediaSchema, mapMedia, type MediaConfig } from './game-media';

const config: MediaConfig = {
  maxScreenshots: 2,
  maxVideos: 2,
  artworkTypePreference: [2, 1],
  rationale: 'teste',
};

const media = (record: Record<string, unknown>) =>
  mapMedia(igdbMediaSchema.parse({ id: 1, ...record }), config);

describe('mapMedia', () => {
  it('sem mídia na IGDB, devolve tudo vazio', () => {
    expect(media({})).toEqual({ screenshots: [], artwork: null, videos: [] });
  });

  it('ordena as capturas pelo id na IGDB, corta no limite e descarta as sem imagem', () => {
    const screenshots = [
      { id: 30, image_id: 'sc30' },
      { id: 10, image_id: 'sc10' },
      { id: 5 },
      { id: 7, image_id: '  ' },
      { id: 20, image_id: 'sc20' },
    ];

    expect(media({ screenshots }).screenshots).toEqual(['sc10', 'sc20']);
  });

  it('escolhe a arte pelo tipo preferido e, no mesmo tipo, pelo menor id', () => {
    const artworks = [
      { id: 1, image_id: 'artwork-1', artwork_type: 1 },
      { id: 9, image_id: 'sem-logo-9', artwork_type: 2 },
      { id: 4, image_id: 'sem-logo-4', artwork_type: 2 },
    ];

    expect(media({ artworks }).artwork).toBe('sem-logo-4');
  });

  it('deixa de fora a arte de tipo fora da lista ou sem tipo', () => {
    const artworks = [
      { id: 1, image_id: 'logo', artwork_type: 7 },
      { id: 2, image_id: 'sem-tipo' },
    ];

    expect(media({ artworks }).artwork).toBeNull();
  });

  it('põe os trailers primeiro, corta no limite e descarta o id fora do formato do YouTube', () => {
    const videos = [
      { id: 1, video_id: 'aaaaaaaaaaa', name: 'Gameplay' },
      { id: 2, video_id: 'curto', name: 'Trailer' },
      { id: 3, video_id: 'bbbbbbbbbbb', name: 'Launch TRAILER' },
      { id: 4, video_id: 'ccccccccccc' },
      { id: 5, video_id: 'ddddddddddd', name: 'Announcement trailer' },
    ];

    expect(media({ videos }).videos).toEqual([
      { youtubeId: 'bbbbbbbbbbb', name: 'Launch TRAILER' },
      { youtubeId: 'ddddddddddd', name: 'Announcement trailer' },
    ]);
  });

  it('guarda o vídeo sem nome com o nome nulo', () => {
    const videos = [{ id: 1, video_id: 'aaaaaaaaaaa', name: ' ' }];

    expect(media({ videos }).videos).toEqual([{ youtubeId: 'aaaaaaaaaaa', name: null }]);
  });
});

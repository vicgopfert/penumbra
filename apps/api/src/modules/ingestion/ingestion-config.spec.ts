import { ingestionConfigSchema, readIngestionConfig } from './ingestion-config';

describe('configuração da ingestão', () => {
  it('o arquivo do repositório passa no schema', () => {
    expect(() => readIngestionConfig()).not.toThrow();
  });

  it('recusa limite de mídia zerado e lista de tipos de arte vazia', () => {
    const config = readIngestionConfig();

    expect(
      ingestionConfigSchema.safeParse({ ...config, media: { ...config.media, maxScreenshots: 0 } })
        .success,
    ).toBe(false);
    expect(
      ingestionConfigSchema.safeParse({
        ...config,
        media: { ...config.media, artworkTypePreference: [] },
      }).success,
    ).toBe(false);
  });
});

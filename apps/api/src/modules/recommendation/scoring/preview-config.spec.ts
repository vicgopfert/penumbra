import { readPreviewConfig } from './preview-config';
import { readScoringConfig } from './scoring-config';

describe('configuração da prévia do "experimentar"', () => {
  it('a principal tem a primeira página do "ver mais", e as prateleiras, o tamanho da visão geral', () => {
    const preview = readPreviewConfig();
    const { lists } = readScoringConfig();

    expect(preview.mainSize).toBe(lists.pageSize);
    expect(preview.shelves).toBeGreaterThan(0);
    expect(preview.cacheSize).toBeGreaterThan(0);
  });
});

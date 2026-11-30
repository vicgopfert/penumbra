import type {
  PreferenceOptions,
  RecommendationOverview,
  RecommendationPreviewInput,
} from '@indie/contracts';
import { Inject, Injectable } from '@nestjs/common';
import { LibraryService } from '../library/library.service';
import type { ContentIndex } from '../recommendation/content-index';
import { ContentIndexService } from '../recommendation/content-index.service';
import { GenerateRecommendationsUseCase } from '../recommendation/generate-recommendations.use-case';
import type { PreviewConfig } from '../recommendation/scoring/preview-config';

export const PREVIEW_CONFIG = Symbol('PREVIEW_CONFIG');

// As escolhas em ordem, sem o modo: a mesma combinação dá a mesma semente em qualquer modo, como
// o id da conta.
export function choicesKey({ games, genres, themes, tags }: RecommendationPreviewInput): string {
  const sorted = (slugs: readonly string[]) => [...slugs].sort().join(',');
  return `g:${sorted(games)}|ge:${sorted(genres)}|th:${sorted(themes)}|ta:${sorted(tags)}`;
}

// Guarda as últimas `capacity` respostas: a mais antiga sai primeiro, e a lida volta para o fim.
export class PreviewCache {
  private readonly entries = new Map<string, RecommendationOverview>();

  constructor(private readonly capacity: number) {}

  get size() {
    return this.entries.size;
  }

  get(key: string): RecommendationOverview | undefined {
    const value = this.entries.get(key);
    if (value !== undefined) {
      this.entries.delete(key);
      this.entries.set(key, value);
    }
    return value;
  }

  set(key: string, value: RecommendationOverview) {
    if (this.capacity === 0) return;
    this.entries.delete(key);
    this.entries.set(key, value);
    if (this.entries.size > this.capacity) this.entries.delete(this.entries.keys().next().value!);
  }
}

// O "experimentar sem conta" (B-105). O cache guarda a resposta por combinação de escolhas e modo,
// sem nada de quem pediu, e só depois da validação: combinação inválida nunca entra. A recarga do
// índice começa outro cache, e o anterior sai com o índice.
@Injectable()
export class PreviewRecommendationsUseCase {
  private readonly cacheByIndex = new WeakMap<ContentIndex, PreviewCache>();
  private readonly optionsByIndex = new WeakMap<ContentIndex, Promise<PreferenceOptions>>();

  constructor(
    private readonly recommendations: GenerateRecommendationsUseCase,
    private readonly library: LibraryService,
    private readonly contentIndex: ContentIndexService,
    @Inject(PREVIEW_CONFIG) private readonly config: PreviewConfig,
  ) {}

  async preview(input: RecommendationPreviewInput): Promise<RecommendationOverview> {
    const choices = choicesKey(input);
    const key = `${input.mode}|${choices}`;
    const index = this.contentIndex.index;
    const cache = index && this.cacheOf(index);
    const cached = cache?.get(key);
    if (cached) return cached;

    const resolved = await this.library.resolveTryChoices(
      input,
      index ? await this.optionsOf(index) : undefined,
    );
    const overview = await this.recommendations.preview(
      resolved,
      input.mode,
      `preview:${choices}`,
      this.config,
    );
    cache?.set(key, overview);
    return overview;
  }

  // As opções de gostos contam os jogos de cada atributo no banco, cerca de 600 ms no catálogo
  // inteiro, e só mudam com a ingestão, que recarrega o índice: ficam com ele. Uma falha não fica.
  private optionsOf(index: ContentIndex): Promise<PreferenceOptions> {
    let options = this.optionsByIndex.get(index);
    if (options === undefined) {
      const loading = this.library.findPreferenceOptions();
      loading.catch(() => this.optionsByIndex.delete(index));
      this.optionsByIndex.set(index, loading);
      options = loading;
    }
    return options;
  }

  cacheOf(index: ContentIndex): PreviewCache {
    let cache = this.cacheByIndex.get(index);
    if (cache === undefined) {
      cache = new PreviewCache(this.config.cacheSize);
      this.cacheByIndex.set(index, cache);
    }
    return cache;
  }
}

import {
  type Recommendation,
  type RecommendationAnchor,
  type RecommendationLikedGame,
  type RecommendationOverview,
  type RecommendationPage,
  type RecommendationShelf,
  SHELF_TRACK_SIZE,
} from '@indie/contracts';
import { Inject, Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { type DiscoveryMode, ListType } from '../../generated/prisma/client';
import { CatalogService } from '../catalog/catalog.service';
import { FeatureLabels } from '../catalog/feature-labels';
import { backdropsBySlug } from './backdrop';
import { type ContentIndex, hiddenPositionsOf } from './content-index';
import { ContentIndexService } from './content-index.service';
import { type RecommendedGameRow, RecommendationRepository } from './recommendation.repository';
import { presentFeature, presentReason } from './present-attributes';
import { MAIN_LIST_KEY, type RankedList } from './scoring/lists';
import { listPage, overview, type ShownGame } from './scoring/overview';
import { hasGemReviews } from './scoring/quality';
import { dismissedGameIdsOf, type Interaction, interactionsOf } from './scoring/profile';
import { recommend, type RecommendationLists } from './scoring/recommend';
import type { ListsConfig, ScoringConfig } from './scoring/scoring-config';
import { SimilarityCache } from './scoring/source-similarity';

export const SCORING_CONFIG = Symbol('SCORING_CONFIG');

export const INDEX_UNAVAILABLE =
  'As recomendações ainda não estão disponíveis; tente novamente em alguns instantes.';

export const LIST_NOT_FOUND = 'Lista não encontrada.';

const NO_ITEMS = { items: [], hasMore: false };

// Todos os favoritos da prévia têm a mesma data: só a ordem relativa conta no desempate.
const PREVIEW_ADDED_AT = 0;

@Injectable()
export class GenerateRecommendationsUseCase {
  private readonly hiddenByIndex = new WeakMap<ContentIndex, ReadonlySet<number>>();
  private readonly similarityByIndex = new WeakMap<ContentIndex, SimilarityCache>();

  constructor(
    private readonly contentIndex: ContentIndexService,
    private readonly repository: RecommendationRepository,
    private readonly catalog: CatalogService,
    private readonly labels: FeatureLabels,
    @Inject(SCORING_CONFIG) private readonly config: ScoringConfig,
  ) {}

  async overview(userId: string, mode: DiscoveryMode): Promise<RecommendationOverview> {
    const result = await this.recommend(userId, mode);
    if (result === null) return { mode, basis: 'empty', main: NO_ITEMS, shelves: [] };
    return this.withBackdrops(await this.shape(result, mode, this.config.lists, Infinity, true));
  }

  // Só a visão geral da conta tem o palco: a prévia e o "ver mais" ficam sem a consulta a mais.
  private async withBackdrops(overview: RecommendationOverview): Promise<RecommendationOverview> {
    const { items } = overview.main;
    const backdrops = backdropsBySlug(
      await this.repository.findBackdropMedia(items.map(({ game }) => game.slug)),
    );
    return {
      ...overview,
      main: {
        ...overview.main,
        items: items.map((item) => ({ ...item, backdrop: backdrops.get(item.game.slug) ?? [] })),
      },
    };
  }

  // A prévia do "experimentar" (B-105): o mesmo núcleo, sem conta e sem gravar nada. Os jogos
  // escolhidos entram como favoritos, todos com a mesma data, como a conta criada depois grava; a
  // semente do desempate vem das escolhas, no lugar do id da conta.
  async preview(
    { gameIds, featureIds }: { gameIds: readonly string[]; featureIds: readonly string[] },
    mode: DiscoveryMode,
    seed: string,
    { mainSize, shelves }: { mainSize: number; shelves: number },
  ): Promise<RecommendationOverview> {
    const index = this.requireIndex();
    const interactions = interactionsOf(index, {
      ratings: [],
      listEntries: gameIds.map((gameId) => ({
        gameId,
        listType: ListType.FAVORITE,
        addedAt: PREVIEW_ADDED_AT,
      })),
      unindexedGames: new Map(),
    });
    const result = this.rank(index, seed, mode, interactions, featureIds);
    // Sem "Em breve": as prateleiras da prévia são as do gosto, a começar por "Porque você gostou
    // de" o jogo escolhido (B-112).
    const lists = result.lists.filter(({ kind }) => kind !== 'upcoming');
    return this.shape(
      { ...result, lists },
      mode,
      { ...this.config.lists, overviewMainSize: mainSize },
      shelves,
    );
  }

  private async shape(
    result: RecommendationLists,
    mode: DiscoveryMode,
    lists: ListsConfig,
    maxShelves = Infinity,
    track = false,
  ): Promise<RecommendationOverview> {
    const [main, ...allShelves] = overview(result.lists, lists);
    const shelves = allShelves.slice(0, maxShelves);
    const following = track ? shelves.map((shelf) => followingOf(shelf, lists)) : [];
    const {
      items: [mainItems, ...rest],
      games,
    } = await this.present(result, [main!, ...shelves, ...following]);
    const shelfItems = rest.slice(0, shelves.length);
    const moreItems = rest.slice(shelves.length);
    return {
      mode,
      basis: result.basis,
      main: { items: mainItems!, hasMore: main!.hasMore },
      shelves: shelves.flatMap(({ list, hasMore }, i) =>
        this.shelf(list, shelfItems[i]!, hasMore, games, moreItems[i]),
      ),
    };
  }

  // Com a lista vazia (sem perfil), só a principal existe, e vazia. Uma chave que não está entre
  // as listas atuais responde 404: o perfil pode ter mudado entre a visão geral e o "ver mais".
  // Só a lista pedida é montada (B-79).
  async page(
    userId: string,
    mode: DiscoveryMode,
    key: string,
    page: number,
  ): Promise<RecommendationPage> {
    const result = await this.recommend(userId, mode, key);
    if (result === null && key === MAIN_LIST_KEY) {
      return { mode, basis: 'empty', key, feature: null, game: null, page, ...NO_ITEMS };
    }
    const list = result?.lists.find((candidate) => candidate.key === key);
    if (!result || !list) throw new NotFoundException(LIST_NOT_FOUND);

    const { items, hasMore } = listPage(list, page, this.config.lists);
    const {
      items: [presented],
      games,
    } = await this.present(result, [{ list, items }]);
    return {
      mode,
      basis: result.basis,
      key,
      feature: presentFeature(this.labels, list.attribute),
      game: this.likedGame(list, games),
      page,
      items: presented!,
      hasMore,
    };
  }

  // Com o índice carregando ou com falha, 503, nunca lista vazia: o jogador a leria como falta de
  // jogos para o gosto dele. Sem avaliações, listas nem preferências gravadas, null: partida a
  // frio. Pelo que está gravado, não pelo que o índice reconhece: quem já escolheu preferências
  // não volta para a partida a frio se elas saírem do índice.
  private async recommend(
    userId: string,
    mode: DiscoveryMode,
    only?: string,
  ): Promise<RecommendationLists | null> {
    const index = this.requireIndex();
    const state = await this.repository.findUserState(userId, (gameId) =>
      index.positionByGameId.has(gameId),
    );
    // Os ocultados (B-107) não contam como biblioteca, nem com nota ou noutra lista.
    const dismissedGameIds = dismissedGameIdsOf(state);
    const kept = ({ gameId }: { gameId: string }) => !dismissedGameIds.has(gameId);
    if (
      !state.ratings.some(kept) &&
      !state.listEntries.some(kept) &&
      state.preferenceFeatureIds.length === 0
    ) {
      return null;
    }
    return this.rank(
      index,
      userId,
      mode,
      interactionsOf(index, state),
      state.preferenceFeatureIds,
      only,
      dismissedGameIds,
    );
  }

  private requireIndex(): ContentIndex {
    const index = this.contentIndex.index;
    if (!index) throw new ServiceUnavailableException(INDEX_UNAVAILABLE);
    return index;
  }

  // seed: o desempate dos empatados, o id da conta ou o da prévia.
  private rank(
    index: ContentIndex,
    seed: string,
    mode: DiscoveryMode,
    interactions: readonly Interaction[],
    preferenceFeatureIds: readonly string[],
    only?: string,
    dismissedGameIds?: ReadonlySet<string>,
  ): RecommendationLists {
    return recommend(
      index,
      {
        userId: seed,
        mode,
        interactions,
        ...(dismissedGameIds !== undefined && { dismissedGameIds }),
        preferencePositions: preferenceFeatureIds.flatMap((id) => {
          const position = index.positionByFeatureId.get(id);
          return position === undefined ? [] : [position];
        }),
        hiddenPositions: this.hiddenPositions(index),
        similarityOf: (liked) => this.similarityCache(index).of(liked),
        ...(only !== undefined && { only }),
      },
      this.config,
    );
  }

  // Um cache para cada índice carregado: a recarga cria outro, e o anterior sai com o índice.
  private similarityCache(index: ContentIndex): SimilarityCache {
    let cache = this.similarityByIndex.get(index);
    if (cache === undefined) {
      cache = new SimilarityCache(index, this.config.lists.likedGameCacheSize);
      this.similarityByIndex.set(index, cache);
    }
    return cache;
  }

  // Só depende do índice: calculado uma vez para cada índice carregado.
  private hiddenPositions(index: ContentIndex): ReadonlySet<number> {
    let hidden = this.hiddenByIndex.get(index);
    if (hidden === undefined) {
      hidden = hiddenPositionsOf(index, this.labels);
      this.hiddenByIndex.set(index, hidden);
    }
    return hidden;
  }

  // Uma consulta ao banco para todas as listas, com os jogos de origem das prateleiras por jogo e
  // os das âncoras. Um jogo mostrado pode ter saído do catálogo depois da última carga do índice:
  // fica de fora. A âncora que saiu continua, com o nome.
  private async present(
    result: RecommendationLists,
    lists: readonly { list: RankedList; items: readonly ShownGame[] }[],
  ): Promise<{ items: Recommendation[][]; games: ReadonlyMap<string, RecommendedGameRow> }> {
    const explained = lists.map(({ items }) =>
      items.map(({ game, lowKnown }) => ({
        game,
        lowKnown,
        gem: lowKnown && hasGemReviews(game, this.config.quality),
        reason: result.reasonOf(game),
        anchors: result.anchorsOf(game),
      })),
    );
    const gameIds = [
      ...lists.flatMap(({ list }) => (list.likedGameId === null ? [] : [list.likedGameId])),
      ...explained.flat().flatMap(({ game, anchors }) => [game.id, ...anchors]),
    ];
    const games = new Map(
      (await this.repository.findGames([...new Set(gameIds)])).map((game) => [game.id, game]),
    );
    const items = explained.map((list) =>
      list.flatMap(({ game, reason, anchors, lowKnown, gem }) => {
        const row = games.get(game.id);
        if (!row?.inCatalog) return [];
        return [
          {
            game: this.catalog.toSummary(row),
            reason: presentReason(this.labels, reason, anchorsOf(anchors, games)),
            lowKnown,
            gem,
          },
        ];
      }),
    );
    return { items, games };
  }

  // Os interesses são só gêneros, temas e etiquetas (pickInterests): toda prateleira deles tem nome.
  private shelf(
    list: RankedList,
    items: Recommendation[],
    hasMore: boolean,
    games: ReadonlyMap<string, RecommendedGameRow>,
    following?: Recommendation[],
  ): RecommendationShelf[] {
    const shown = { items, hasMore, ...(following && { more: following }) };
    if (list.kind === 'upcoming') {
      return [{ key: 'upcoming', kind: 'upcoming', feature: null, ...shown }];
    }
    if (list.kind === 'liked-game') {
      const game = this.likedGame(list, games);
      return game ? [{ key: list.key, kind: 'liked-game', feature: null, game, ...shown }] : [];
    }
    const feature = presentFeature(this.labels, list.attribute)!;
    return [{ key: list.key, kind: 'interest', feature, ...shown }];
  }

  private likedGame(
    { likedGameId }: RankedList,
    games: ReadonlyMap<string, RecommendedGameRow>,
  ): RecommendationLikedGame | null {
    const row = likedGameId === null ? undefined : games.get(likedGameId);
    return row ? { slug: row.slug, name: row.name, inCatalog: row.inCatalog } : null;
  }
}

function anchorsOf(
  gameIds: readonly string[],
  games: ReadonlyMap<string, RecommendedGameRow>,
): RecommendationAnchor[] {
  return gameIds.flatMap((gameId) => {
    const row = games.get(gameId);
    return row ? [{ slug: row.slug, name: row.name }] : [];
  });
}

// Os jogos seguintes de uma prateleira para o trilho (B-140): as páginas do "ver mais" da mesma
// lista, como a web as pedia, sem os jogos mostrados, até SHELF_TRACK_SIZE contando os mostrados.
function followingOf(
  { list, items }: { list: RankedList; items: readonly ShownGame[] },
  config: ListsConfig,
): { list: RankedList; items: ShownGame[] } {
  const shown = new Set(items.map(({ game }) => game.id));
  const wanted = Math.max(0, SHELF_TRACK_SIZE - items.length);
  const following: ShownGame[] = [];
  for (let page = 1; following.length < wanted; page++) {
    const { items: pageItems, hasMore } = listPage(list, page, config);
    following.push(...pageItems.filter(({ game }) => !shown.has(game.id)));
    if (!hasMore) break;
  }
  return { list, items: following.slice(0, wanted) };
}

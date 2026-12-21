import type { DiscoveryMode } from '@indie/contracts';
import { z } from 'zod';
import indieCriteria from '../../../../api/config/indie-criteria.json';
import recommendation from '../../../../api/config/recommendation.json';

// As regras do "Como funciona" saem dos mesmos arquivos que a ingestão e a recomendação usam, lidos
// no build: a página mostra sempre a regra em vigor, sem cópia que possa divergir. Só componentes de
// servidor importam este módulo, e só os campos públicos abaixo saem dele: os ids da IGDB, as
// justificativas internas, as notas de pesquisa dos estúdios e os textos de política ficam fora do
// HTML e do pacote do navegador.

const source = z.url({ protocol: /^https?$/ });
const isoDate = z.iso.date();
const override = z.object({ name: z.string(), reason: z.string(), source, decidedAt: isoDate });

const criteriaSchema = z.object({
  excludedThemes: z.array(z.object({ name: z.string() })),
  majorCompanies: z.array(
    z.object({
      igdbId: z.number().int(),
      name: z.string(),
      via: z.enum(['platform', 'aaa_budget', 'conglomerate']),
      note: z.string().optional(),
    }),
  ),
  controlledStudios: z.array(
    z.object({
      name: z.string(),
      ownerIgdbId: z.number().int(),
      control: z.enum(['wholly_owned', 'majority', 'acquired']),
      acquiredAt: isoDate,
      divestedAt: isoDate.optional(),
      source,
    }),
  ),
  completeEntry: z.object({ minSummaryLength: z.number().int() }),
  interestSignals: z.object({
    ratingsOnlyBefore: isoDate,
    postLaunchGraceDays: z.number().int(),
    wantToPlayMinCount: z.number().int(),
  }),
  overridesPolicy: z.object({ maxEntries: z.number().int() }),
  overrides: z.object({ alwaysInclude: z.array(override), alwaysExclude: z.array(override) }),
});

const recommendationSchema = z.object({
  tfidf: z.object({
    blockShares: z.object({ GENRE: z.number(), THEME: z.number(), TAG: z.number() }),
  }),
  scoring: z.object({
    listBonus: z.object({ FAVORITE: z.number(), COMPLETED: z.number(), WANT_TO_PLAY: z.number() }),
    popularityWeightByMode: z.object({
      POPULAR: z.number(),
      BALANCED: z.number(),
      DISCOVERY: z.number(),
    }),
    lists: z.object({ likedGameMinScore: z.number().int() }),
    anchors: z.object({ minSimilarity: z.number() }),
  }),
  similarGames: z.object({
    size: z.number().int(),
    minItems: z.number().int(),
    minSimilarity: z.number(),
  }),
});

export type CompanyBranch = 'platform' | 'aaa_budget' | 'conglomerate';
export type MajorCompany = { name: string; branch: CompanyBranch; note: string | undefined };
export type ControlledStudio = {
  name: string;
  owner: string;
  control: 'wholly_owned' | 'majority' | 'acquired';
  since: string;
  until: string | undefined;
  source: string;
};
export type Override = { game: string; reason: string; source: string; decidedAt: string };

export type IndieRules = {
  excludedThemes: string[];
  minSummaryLength: number;
  ratingsOnlyBeforeYear: number;
  postLaunchGraceDays: number;
  wantToPlayMinCount: number;
  maxOverrides: number;
  majorCompanies: MajorCompany[];
  controlledStudios: ControlledStudio[];
  alwaysInclude: Override[];
  alwaysExclude: Override[];
};

export type RecommendationNumbers = {
  listBonus: { favorite: number; completed: number; wantToPlay: number };
  popularityWeight: Record<DiscoveryMode, number>;
  blockShares: { genre: number; theme: number; tag: number };
  similar: { size: number; minItems: number; minSimilarity: number };
  anchors: { likedMinScore: number; minSimilarity: number };
};

// Os temas da IGDB chegam em inglês; os excluídos ganham o nome em português.
const THEME_NAMES: Record<string, string> = { Erotic: 'Erótico' };

const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, 'pt-BR');

export function toIndieRules(raw: unknown): IndieRules {
  const criteria = criteriaSchema.parse(raw);
  const ownerName = new Map(criteria.majorCompanies.map(({ igdbId, name }) => [igdbId, name]));
  const toOverride = ({ name, reason, source, decidedAt }: z.infer<typeof override>) => ({
    game: name,
    reason,
    source,
    decidedAt,
  });
  return {
    excludedThemes: criteria.excludedThemes.map(({ name }) => THEME_NAMES[name] ?? name),
    minSummaryLength: criteria.completeEntry.minSummaryLength,
    ratingsOnlyBeforeYear: Number(criteria.interestSignals.ratingsOnlyBefore.slice(0, 4)),
    postLaunchGraceDays: criteria.interestSignals.postLaunchGraceDays,
    wantToPlayMinCount: criteria.interestSignals.wantToPlayMinCount,
    maxOverrides: criteria.overridesPolicy.maxEntries,
    majorCompanies: [...criteria.majorCompanies]
      .sort(byName)
      .map(({ name, via, note }) => ({ name, branch: via, note })),
    controlledStudios: [...criteria.controlledStudios]
      .sort(byName)
      .map(({ name, ownerIgdbId, control, acquiredAt, divestedAt, source }) => ({
        name,
        owner: ownerName.get(ownerIgdbId) ?? '',
        control,
        since: acquiredAt,
        until: divestedAt,
        source,
      })),
    alwaysInclude: criteria.overrides.alwaysInclude.map(toOverride),
    alwaysExclude: criteria.overrides.alwaysExclude.map(toOverride),
  };
}

export function toRecommendationNumbers(raw: unknown): RecommendationNumbers {
  const { tfidf, scoring, similarGames } = recommendationSchema.parse(raw);
  return {
    listBonus: {
      favorite: scoring.listBonus.FAVORITE,
      completed: scoring.listBonus.COMPLETED,
      wantToPlay: scoring.listBonus.WANT_TO_PLAY,
    },
    popularityWeight: scoring.popularityWeightByMode,
    blockShares: {
      genre: tfidf.blockShares.GENRE,
      theme: tfidf.blockShares.THEME,
      tag: tfidf.blockShares.TAG,
    },
    similar: {
      size: similarGames.size,
      minItems: similarGames.minItems,
      minSimilarity: similarGames.minSimilarity,
    },
    anchors: {
      likedMinScore: scoring.lists.likedGameMinScore,
      minSimilarity: scoring.anchors.minSimilarity,
    },
  };
}

export const INDIE_RULES = toIndieRules(indieCriteria);
export const RECOMMENDATION_NUMBERS = toRecommendationNumbers(recommendation);

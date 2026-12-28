import { z } from 'zod';
import { DISCOVERY_MODES } from './auth';
import { STORES } from './catalog';
import { TRY_CHOICES_MAX } from './library';
import { RECOMMENDATIONS_PAGE_MAX } from './recommendation';

// Métricas de uso (B-100). A lista de tipos é fechada: um tipo novo entra no contrato, no enum do
// banco e na política de privacidade no mesmo PR. Nenhum evento leva IP, e-mail, navegador ou
// identificador de visita; a conta só é ligada pela API, com o consentimento gravado nela.
export const PRODUCT_EVENT_KINDS = [
  'PAGE_VIEW',
  'LIST_IMPRESSION',
  'RECOMMENDATION_CLICK',
  'WANT_TO_PLAY',
  'EXIT_CLICK',
  'HOME_CLICK',
  'TRY_PREVIEW',
  'TRY_SAVE',
  'NOT_INTERESTED',
  'PLAYED',
  'ACTION_UNDONE',
] as const;

export const PRODUCT_PAGES = [
  'HOME',
  'CATALOG',
  'GAME',
  'COLLECTIONS',
  'COLLECTION',
  'RECOMMENDATIONS',
  'RECOMMENDATION_LIST',
  'PROFILE',
  'ONBOARDING',
  'ACCOUNT',
  'LEGAL',
  'TRY',
  'OTHER',
] as const;

export type ProductPage = (typeof PRODUCT_PAGES)[number];

// Só o tipo da lista: a chave da prateleira por jogo traz um jogo da biblioteca.
export const RECOMMENDATION_LIST_KINDS = [
  'MAIN',
  'LIKED_GAME',
  'INTEREST',
  'UPCOMING',
  'SIMILAR',
] as const;

export type RecommendationListKind = (typeof RECOMMENDATION_LIST_KINDS)[number];

// De onde veio a visita, em categoria, sem o endereço da página de origem.
export const VISIT_ORIGINS = ['DIRECT', 'SEARCH', 'OTHER_SITE'] as const;

export type VisitOrigin = (typeof VISIT_ORIGINS)[number];

export const EXIT_KINDS = ['STORE', 'OFFICIAL_SITE'] as const;

// Destino de um clique nas chamadas e nas prévias da página inicial (B-104), sem o jogo nem a
// coleção: os cliques nas recomendações da prévia vão como RECOMMENDATION_CLICK.
export const HOME_TARGETS = [
  'TRY',
  'SIGN_UP',
  'RECOMMENDATIONS',
  'ONBOARDING',
  'CATALOG',
  'EXAMPLE_GAME',
  'EXAMPLE_SOURCE',
  'COLLECTION',
  'COLLECTIONS',
] as const;

export type HomeTarget = (typeof HOME_TARGETS)[number];

// As ações no card das recomendações (B-107) que o "Desfazer" pode voltar. A nota do "Já joguei"
// não vai no evento.
export const CARD_ACTIONS = ['WANT_TO_PLAY', 'NOT_INTERESTED', 'PLAYED'] as const;

export type CardAction = (typeof CARD_ACTIONS)[number];

export const PRODUCT_EVENTS_MAX = 20;
export const IMPRESSION_GAMES_MAX = 50;
export const LIST_POSITION_MAX = 1000;

const GameSlugSchema = z.string().min(1).max(200);
const ListKindSchema = z.enum(RECOMMENDATION_LIST_KINDS);
// Os semelhantes da ficha não dependem do modo.
const ModeSchema = z.enum(DISCOVERY_MODES).nullable();
// A mesma lista aparece em mais de uma página: a principal, na página inicial e na visão geral.
const ListPageSchema = z.enum(PRODUCT_PAGES).optional();
const TryCountSchema = z.number().int().min(0).max(TRY_CHOICES_MAX);

export const ProductEventSchema = z.discriminatedUnion(
  'kind',
  [
    z.strictObject({
      kind: z.literal('PAGE_VIEW'),
      page: z.enum(PRODUCT_PAGES),
      game: GameSlugSchema.optional(),
      // Primeira página da aba: é ela que conta como visita, e só ela leva a origem.
      visitStart: z.boolean(),
      origin: z.enum(VISIT_ORIGINS).optional(),
    }),
    z.strictObject({
      kind: z.literal('LIST_IMPRESSION'),
      list: ListKindSchema,
      mode: ModeSchema,
      games: z.array(GameSlugSchema).min(1).max(IMPRESSION_GAMES_MAX),
      page: ListPageSchema,
    }),
    z.strictObject({
      kind: z.literal('RECOMMENDATION_CLICK'),
      game: GameSlugSchema,
      list: ListKindSchema,
      mode: ModeSchema,
      position: z.number().int().min(1).max(LIST_POSITION_MAX),
      // Só no "ver mais", onde a posição conta dentro da página; o relatório calcula a posição na
      // lista inteira com o tamanho da página da configuração da API.
      listPage: z.number().int().min(1).max(RECOMMENDATIONS_PAGE_MAX).optional(),
      page: ListPageSchema,
    }),
    // A lista e o modo só quando o jogo foi aberto por uma recomendação na mesma aba.
    z.strictObject({
      kind: z.literal('WANT_TO_PLAY'),
      game: GameSlugSchema,
      list: ListKindSchema.optional(),
      mode: ModeSchema.optional(),
    }),
    z
      .strictObject({
        kind: z.literal('EXIT_CLICK'),
        game: GameSlugSchema,
        exit: z.enum(EXIT_KINDS),
        store: z.enum(STORES).optional(),
      })
      .refine(({ exit, store }) => (exit === 'STORE') === (store !== undefined), {
        error: 'A loja vai só no clique de saída para loja.',
        path: ['store'],
      }),
    z.strictObject({ kind: z.literal('HOME_CLICK'), target: z.enum(HOME_TARGETS) }),
    // Cada prévia do "experimentar" mostrada (B-105): o modo e só quantos jogos e gostos, sem quais.
    z.strictObject({
      kind: z.literal('TRY_PREVIEW'),
      mode: z.enum(DISCOVERY_MODES),
      games: TryCountSchema,
      tastes: TryCountSchema,
    }),
    z.strictObject({ kind: z.literal('TRY_SAVE') }),
    // As ações no card das recomendações (B-107), com a lista e o modo em que o jogo estava.
    z.strictObject({
      kind: z.literal('NOT_INTERESTED'),
      game: GameSlugSchema,
      list: ListKindSchema,
      mode: ModeSchema,
      page: ListPageSchema,
    }),
    z.strictObject({
      kind: z.literal('PLAYED'),
      game: GameSlugSchema,
      list: ListKindSchema,
      mode: ModeSchema,
      page: ListPageSchema,
    }),
    z.strictObject({
      kind: z.literal('ACTION_UNDONE'),
      game: GameSlugSchema,
      action: z.enum(CARD_ACTIONS),
      list: ListKindSchema,
      mode: ModeSchema,
      page: ListPageSchema,
    }),
  ],
  { error: 'Tipo de evento desconhecido.' },
);

export type ProductEvent = z.infer<typeof ProductEventSchema>;

// A versão do texto do consentimento que passou a citar cada tipo; os que faltam aqui estão no
// texto 1. Com conta, um evento só sai do navegador e só é gravado se o texto aceito o cita (B-107).
const CONSENT_VERSION_OF_KIND: Partial<Record<ProductEvent['kind'], number>> = {
  NOT_INTERESTED: 2,
  PLAYED: 2,
  ACTION_UNDONE: 2,
};

export const consentCovers = (kind: ProductEvent['kind'], acceptedVersion: number) =>
  acceptedVersion >= (CONSENT_VERSION_OF_KIND[kind] ?? 1);

export const ProductEventBatchSchema = z.strictObject({
  events: z.array(ProductEventSchema).min(1).max(PRODUCT_EVENTS_MAX),
});

export type ProductEventBatch = z.infer<typeof ProductEventBatchSchema>;

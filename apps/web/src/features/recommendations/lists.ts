import {
  type RecommendationFeature,
  type RecommendationListKind,
  type RecommendationLikedGame,
  RecommendationPageQuerySchema,
} from '@indie/contracts';

export const RECOMMENDATIONS_PATH = '/recomendacoes';

const MAIN_KEY = 'main';
const UPCOMING_KEY = 'upcoming';

// Na URL, a chave da API vai em português: main → para-voce, theme:horror → tema-horror,
// game:celeste → jogo-celeste. Os prefixos não têm hífen, então o slug, que pode ter, é tudo o que
// vem depois do primeiro.
const FIXED_SEGMENTS = new Map([
  [MAIN_KEY, 'para-voce'],
  [UPCOMING_KEY, 'em-breve'],
]);
const INTEREST_PREFIXES = new Map([
  ['game', 'jogo'],
  ['genre', 'genero'],
  ['theme', 'tema'],
  ['tag', 'etiqueta'],
]);

const invert = (map: Map<string, string>) => new Map([...map].map(([key, value]) => [value, key]));
const KEYS_BY_SEGMENT = invert(FIXED_SEGMENTS);
const TYPES_BY_PREFIX = invert(INTEREST_PREFIXES);

export function listSegment(key: string) {
  const fixed = FIXED_SEGMENTS.get(key);
  if (fixed) return fixed;
  const [type, slug] = splitAt(key, ':');
  return `${INTEREST_PREFIXES.get(type)}-${slug}`;
}

// Um segmento fora do formato não é lista nenhuma; um no formato pode não ser uma lista do
// perfil, o que só a API sabe.
export function listKeyOf(segment: string): string | null {
  const fixed = KEYS_BY_SEGMENT.get(segment);
  if (fixed) return fixed;
  const [prefix, slug] = splitAt(segment, '-');
  const type = TYPES_BY_PREFIX.get(prefix);
  return type && slug ? `${type}:${slug}` : null;
}

// Nas métricas vai só o tipo da lista: a chave da prateleira por jogo traz um jogo da biblioteca.
export function listKind(key: string): RecommendationListKind {
  if (key === MAIN_KEY) return 'MAIN';
  if (key === UPCOMING_KEY) return 'UPCOMING';
  return key.startsWith('game:') ? 'LIKED_GAME' : 'INTEREST';
}

export function listHref(key: string, page = 1) {
  const path = `${RECOMMENDATIONS_PATH}/${listSegment(key)}`;
  return page > 1 ? `${path}?page=${page}` : path;
}

type ListAbout = { feature: RecommendationFeature | null; game?: RecommendationLikedGame | null };

// A prateleira por jogo leva o nome do jogo de origem, e a de interesse, o título do atributo. Sem
// eles ainda carregados, fica o título da página.
export function listTitle(key: string, about?: ListAbout) {
  const { lead, accent } = listTitleParts(key, about);
  return lead + accent;
}

// O título em duas partes: a fixa e a que muda com a lista (o jogo ou o atributo), que a interface
// acende.
export function listTitleParts(key: string, about?: ListAbout): { lead: string; accent: string } {
  if (key === MAIN_KEY) return { lead: 'Para você', accent: '' };
  if (key === UPCOMING_KEY) return { lead: 'Em breve no seu gosto', accent: '' };
  if (about?.game) return { lead: 'Porque você gostou de ', accent: about.game.name };
  if (about?.feature) return { lead: 'Porque você curte ', accent: about.feature.title };
  return { lead: 'Recomendações', accent: '' };
}

// Uma página inválida vira a primeira, como um endereço sem página.
export function parseListPage(value: string | string[] | undefined) {
  const parsed = RecommendationPageQuerySchema.pick({ page: true }).safeParse({ page: value });
  return parsed.success ? parsed.data.page : 1;
}

function splitAt(text: string, separator: string): [string, string] {
  const at = text.indexOf(separator);
  return at < 0 ? [text, ''] : [text.slice(0, at), text.slice(at + 1)];
}

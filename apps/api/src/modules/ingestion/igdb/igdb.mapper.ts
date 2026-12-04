import { FeatureType, ReleaseDatePrecision, ReleaseStatus } from '../../../generated/prisma/client';
import type {
  MappedCompany,
  MappedFeature,
  MappedGame,
  MappedLanguageSupport,
  MappedPlatform,
} from '../model/mapped-game';
import type { IgdbGame } from './igdb-game.schema';

// Códigos conferidos na API da IGDB (game_statuses, date_formats, website_types,
// language_support_types).
const EARLY_ACCESS_STATUS = 4;
const CANCELLED_STATUS = 6;
const PRECISION_BY_DATE_FORMAT: ReadonlyMap<number, ReleaseDatePrecision> = new Map([
  [0, ReleaseDatePrecision.DAY],
  [1, ReleaseDatePrecision.MONTH],
  [2, ReleaseDatePrecision.YEAR],
  [3, ReleaseDatePrecision.QUARTER],
  [4, ReleaseDatePrecision.QUARTER],
  [5, ReleaseDatePrecision.QUARTER],
  [6, ReleaseDatePrecision.QUARTER],
  [7, ReleaseDatePrecision.TBD],
]);
const PRECISION_ORDER: readonly ReleaseDatePrecision[] = [
  ReleaseDatePrecision.DAY,
  ReleaseDatePrecision.MONTH,
  ReleaseDatePrecision.QUARTER,
  ReleaseDatePrecision.YEAR,
  ReleaseDatePrecision.TBD,
];
const OFFICIAL_WEBSITE = 1;
const STORE_WEBSITES_BY_PREFERENCE = [13, 15, 16, 17]; // Steam, itch.io, Epic, GOG
const LANGUAGE_SUPPORT = { audio: 1, subtitles: 2, interface: 3 } as const;

export function mapIgdbGame(game: IgdbGame, now: Date): MappedGame {
  const firstReleaseDate =
    game.first_release_date === undefined ? null : new Date(game.first_release_date * 1000);
  const companies = mapCompanies(game);

  return {
    igdbId: game.id,
    slug: game.slug,
    name: game.name.trim(),
    summary: game.summary?.trim() || null,
    coverImageId: game.cover?.image_id ?? null,
    firstReleaseDate,
    releaseDatePrecision: releaseDatePrecision(game),
    releaseStatus:
      firstReleaseDate !== null && firstReleaseDate <= now
        ? ReleaseStatus.RELEASED
        : ReleaseStatus.UPCOMING,
    igdbEarlyAccess: game.game_status === EARLY_ACCESS_STATUS,
    isCancelled: game.game_status === CANCELLED_STATUS,
    storeUrl: pickStoreUrl(game.websites),
    studioCountryCode:
      companies.find((company) => company.isDeveloper && company.countryCode !== null)
        ?.countryCode ?? null,
    ratingCount: game.total_rating_count ?? 0,
    hypes: game.hypes ?? 0,
    companies,
    features: [
      ...mapFeatures(FeatureType.GENRE, game.genres),
      ...mapFeatures(FeatureType.THEME, game.themes),
      ...mapFeatures(FeatureType.KEYWORD, game.keywords),
    ],
    languages: mapLanguages(game.language_supports),
    platforms: mapPlatforms(game.platforms),
    websites: game.websites,
  };
}

// A precisão é a da data de lançamento igual ao first_release_date; havendo mais de uma, a mais
// precisa (R3 do B-110, docs/ingestao.md).
function releaseDatePrecision({ first_release_date: first, release_dates: dates }: IgdbGame) {
  if (first === undefined) return null;
  const found = new Set(
    dates.flatMap(({ date, date_format: format }) => {
      const precision = format === undefined ? undefined : PRECISION_BY_DATE_FORMAT.get(format);
      return date === first && precision ? [precision] : [];
    }),
  );
  return PRECISION_ORDER.find((precision) => found.has(precision)) ?? null;
}

function mapPlatforms(platforms: IgdbGame['platforms']): MappedPlatform[] {
  const unique = new Map(platforms.map((platform) => [platform.id, platform]));
  return [...unique.values()].map(({ id, slug, name, abbreviation }) => ({
    igdbId: id,
    slug,
    name: name.trim(),
    abbreviation: abbreviation?.trim() || null,
  }));
}

function mapCompanies(game: IgdbGame): MappedCompany[] {
  const byId = new Map<number, MappedCompany>();
  for (const { company, developer, publisher } of game.involved_companies) {
    const existing = byId.get(company.id);
    byId.set(company.id, {
      igdbId: company.id,
      name: company.name.trim(),
      countryCode: company.country ?? existing?.countryCode ?? null,
      isDeveloper: developer || (existing?.isDeveloper ?? false),
      isPublisher: publisher || (existing?.isPublisher ?? false),
    });
  }
  return [...byId.values()];
}

function mapFeatures(type: FeatureType, entities: { id: number; name: string }[]): MappedFeature[] {
  const unique = new Map(entities.map((entity) => [entity.id, entity]));
  return [...unique.values()].map(({ id, name }) => ({
    type,
    igdbId: id,
    name: name.trim(),
    slug: slugify(name),
  }));
}

function mapLanguages(supports: IgdbGame['language_supports']): MappedLanguageSupport[] {
  const byLanguage = new Map<number, MappedLanguageSupport>();
  for (const { language, language_support_type: type } of supports) {
    const support = byLanguage.get(language.id) ?? {
      languageIgdbId: language.id,
      interface: false,
      subtitles: false,
      audio: false,
    };
    if (type === LANGUAGE_SUPPORT.interface) support.interface = true;
    if (type === LANGUAGE_SUPPORT.subtitles) support.subtitles = true;
    if (type === LANGUAGE_SUPPORT.audio) support.audio = true;
    byLanguage.set(language.id, support);
  }
  return [...byLanguage.values()].filter((s) => s.interface || s.subtitles || s.audio);
}

function pickStoreUrl(websites: IgdbGame['websites']) {
  for (const type of [OFFICIAL_WEBSITE, ...STORE_WEBSITES_BY_PREFERENCE]) {
    const website = websites.find((site) => site.type === type);
    if (website) return website.url;
  }
  return null;
}

export function slugify(text: string) {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

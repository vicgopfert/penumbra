import 'reflect-metadata';
import { existsSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import type { RecommendationOverview, RecommendationPreviewInput } from '@indie/contracts';
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { apiEnvSchema, parseEnv, rootEnvFile } from './config/env';
import { mulberry32, sample } from './evaluation/random';
import { LibraryService } from './modules/library/library.service';
import { ContentIndexService } from './modules/recommendation/content-index.service';
import {
  PreviewCache,
  PreviewRecommendationsUseCase,
  PREVIEW_CONFIG,
} from './modules/try/preview-recommendations.use-case';
import { LibraryModule } from './modules/library/library.module';
import { RecommendationModule } from './modules/recommendation/recommendation.module';
import { readPreviewConfig } from './modules/recommendation/scoring/preview-config';
import { PrismaModule } from './prisma/prisma.module';

// Medição do cache da prévia do "experimentar" (B-105) no catálogo do banco, só leitura. O critério
// foi fixado pelo autor antes da primeira execução (30/11/2026): com o cache cheio, no máximo
// 10 MB a mais de memória; se passar, a capacidade é a maior que caiba.
//
//   node --expose-gc dist/measure-preview-cache.js > relatorio.md

const CACHE_MEMORY_LIMIT_MB = 10;
const SAMPLE_SEED = 105;
const MB = 1024 * 1024;
const MODES = ['POPULAR', 'BALANCED', 'DISCOVERY'] as const;

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: rootEnvFile,
      validate: (env) => parseEnv(apiEnvSchema.pick({ DATABASE_URL: true }), env),
    }),
    PrismaModule,
    RecommendationModule,
    LibraryModule,
  ],
  // Sem o TryModule: o controlador dele traz o limite por IP, que só a aplicação configura.
  providers: [
    PreviewRecommendationsUseCase,
    { provide: PREVIEW_CONFIG, useFactory: () => readPreviewConfig() },
  ],
})
class MeasureModule {}

async function measure() {
  if (existsSync(rootEnvFile)) process.loadEnvFile(rootEnvFile);
  const app = await NestFactory.createApplicationContext(MeasureModule, { logger: ['error'] });
  try {
    const contentIndex = app.get(ContentIndexService);
    await contentIndex.settled();
    const index = contentIndex.index;
    if (!index) throw new Error('O índice de conteúdo não carregou.');
    const config = readPreviewConfig();
    const options = await app.get(LibraryService).findPreferenceOptions();
    const previews = app.get(PreviewRecommendationsUseCase);

    // Combinações sorteadas: de 3 a 10 escolhas, entre os 2 mil jogos mais populares e as opções
    // de gostos, num modo sorteado.
    const random = mulberry32(SAMPLE_SEED);
    const popular = [...index.games]
      .sort((a, b) => b.popularityNorm - a.popularityNorm)
      .slice(0, 2000)
      .map(({ slug }) => slug);
    const tastes = [
      ...options.genres.map(({ slug }) => ['genres', slug] as const),
      ...options.themes.map(({ slug }) => ['themes', slug] as const),
      ...options.tags.map(({ slug }) => ['tags', slug] as const),
    ];
    const inputs: RecommendationPreviewInput[] = [];
    for (let i = 0; i < config.cacheSize; i++) {
      const total = 3 + Math.floor(random() * 8);
      const games = Math.floor(random() * (total + 1));
      const chosen = sample(random, tastes, total - games);
      inputs.push({
        mode: MODES[Math.floor(random() * MODES.length)]!,
        games: sample(random, popular, games),
        genres: chosen.filter(([group]) => group === 'genres').map(([, slug]) => slug),
        themes: chosen.filter(([group]) => group === 'themes').map(([, slug]) => slug),
        tags: chosen.filter(([group]) => group === 'tags').map(([, slug]) => slug),
      });
    }

    const missTimes: number[] = [];
    const responses: string[] = [];
    for (const input of inputs) {
      const start = performance.now();
      responses.push(JSON.stringify(await previews.preview(input)));
      missTimes.push(performance.now() - start);
    }
    const hitTimes: number[] = [];
    for (const input of inputs.slice(0, 100)) {
      const start = performance.now();
      await previews.preview(input);
      hitTimes.push(performance.now() - start);
    }

    const perEntry = cacheMemory(responses);
    const fullMb = (perEntry * config.cacheSize) / MB;
    const capacity =
      fullMb <= CACHE_MEMORY_LIMIT_MB
        ? config.cacheSize
        : Math.floor((CACHE_MEMORY_LIMIT_MB * MB) / perEntry);
    const bytes = responses.map((json) => Buffer.byteLength(json));

    const lines = [
      `# Cache da prévia do "experimentar" (B-105)`,
      '',
      `Gerado em ${new Date().toISOString()}, com ${index.games.length} jogos no índice e ${config.cacheSize} combinações sorteadas (semente ${SAMPLE_SEED}).`,
      '',
      '## Memória',
      '',
      `Critério fixado antes de medir: com o cache cheio, no máximo ${CACHE_MEMORY_LIMIT_MB} MB; se passar, a maior capacidade que caiba.`,
      '',
      `- Cache cheio com ${config.cacheSize} prévias: ${fullMb.toFixed(1)} MB (${(perEntry / 1024).toFixed(1)} KB por prévia, heap mais arrayBuffers, depois do gc).`,
      `- Resposta em JSON: mediana ${(percentile(bytes, 50) / 1024).toFixed(1)} KB, máximo ${(Math.max(...bytes) / 1024).toFixed(1)} KB.`,
      `- **Pela regra: ${capacity}.**`,
      '',
      '## Tempo no processo (local, sem rede)',
      '',
      `- Sem cache (validação e montagem): mediana ${percentile(missTimes, 50).toFixed(1)} ms, p95 ${percentile(missTimes, 95).toFixed(1)} ms, máximo ${Math.max(...missTimes).toFixed(1)} ms.`,
      `- Do cache: mediana ${percentile(hitTimes, 50).toFixed(3)} ms, p95 ${percentile(hitTimes, 95).toFixed(3)} ms.`,
    ];
    process.stdout.write(`${lines.join('\n')}\n`);
  } finally {
    await app.close();
  }
}

// Os bytes de cada prévia no cache: a diferença de heap e arrayBuffers entre o cache cheio e o
// mesmo processo logo depois de soltá-lo, cada um medido depois do gc, na mediana de 3 rodadas: a
// comparação com o momento antes de encher pegava lixo de outras partes sendo coletado. As
// respostas são lidas de novo do JSON, para o cache não dividir objetos com as do caso de uso.
function cacheMemory(responses: readonly string[]): number {
  const gc = (globalThis as { gc?: () => void }).gc;
  if (!gc) throw new Error('Rode com node --expose-gc.');
  const used = () => {
    gc();
    gc();
    const { heapUsed, arrayBuffers } = process.memoryUsage();
    return heapUsed + arrayBuffers;
  };
  const rounds: number[] = [];
  for (let round = 0; round < 3; round++) {
    let cache: PreviewCache | null = new PreviewCache(responses.length);
    responses.forEach((json, i) =>
      cache!.set(String(i), JSON.parse(json) as RecommendationOverview),
    );
    if (cache.size !== responses.length) throw new Error('O cache não guardou todas as prévias.');
    const full = used();
    cache = null;
    rounds.push((full - used()) / responses.length);
  }
  return percentile(rounds, 50);
}

function percentile(values: readonly number[], p: number) {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)]!;
}

void measure();

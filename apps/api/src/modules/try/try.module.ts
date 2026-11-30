import { Module } from '@nestjs/common';
import { LibraryModule } from '../library/library.module';
import { RecommendationModule } from '../recommendation/recommendation.module';
import { readPreviewConfig } from '../recommendation/scoring/preview-config';
import { PREVIEW_CONFIG, PreviewRecommendationsUseCase } from './preview-recommendations.use-case';
import { TryController } from './try.controller';

// O "experimentar sem conta" (B-105). Fica fora do módulo de recomendação, que as medições e o
// snapshot sobem sozinhos, sem o limite por IP da aplicação.
@Module({
  imports: [RecommendationModule, LibraryModule],
  controllers: [TryController],
  providers: [
    PreviewRecommendationsUseCase,
    { provide: PREVIEW_CONFIG, useFactory: () => readPreviewConfig() },
  ],
  exports: [PreviewRecommendationsUseCase],
})
export class TryModule {}

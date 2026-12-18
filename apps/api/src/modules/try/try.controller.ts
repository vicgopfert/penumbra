import {
  type RecommendationPreviewInput,
  RecommendationPreviewInputSchema,
  TRY_CHOICES_MAX,
  TRY_CHOICES_MIN,
} from '@indie/contracts';
import { Body, Controller, HttpCode, HttpStatus, Post, UseGuards } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiServiceUnavailableResponse,
  ApiTags,
  ApiTooManyRequestsResponse,
} from '@nestjs/swagger';
import { minutes, SkipThrottle, Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { Public } from '../../common/decorators/public.decorator';
import { ACCOUNT_THROTTLER, IP_THROTTLER } from '../auth/auth-throttle';
import {
  CELESTE,
  INDEX_UNAVAILABLE_RESPONSE,
  ITEM_EXAMPLE,
  SECOND_ITEM_EXAMPLE,
} from '../recommendation/recommendation.controller';
import { PreviewRecommendationsUseCase } from './preview-recommendations.use-case';

// Por IP, só na memória e por 1 minuto: a prévia é pública e gasta CPU, como os eventos gastam o
// banco. Base legal: legítimo interesse (docs/privacidade.md).
export const PREVIEW_LIMIT = { limit: 20, ttl: minutes(1) };

@ApiTags('recommendations')
@Controller('recommendations')
export class TryController {
  constructor(private readonly previews: PreviewRecommendationsUseCase) {}

  @Public()
  @Post('preview')
  @HttpCode(HttpStatus.OK)
  @UseGuards(ThrottlerGuard)
  @Throttle({ [IP_THROTTLER]: PREVIEW_LIMIT })
  @SkipThrottle({ [ACCOUNT_THROTTLER]: true })
  @ApiBody({
    schema: {
      example: {
        mode: 'BALANCED',
        games: ['celeste'],
        genres: ['platform'],
        themes: [],
        tags: ['roguelike'],
      },
    },
  })
  @ApiOkResponse({
    description:
      'Prévia do "experimentar sem conta" (B-105), sem sessão e sem gravar nada: o mesmo núcleo da visão geral, com os jogos escolhidos como favoritos e os gêneros, temas e etiquetas como preferências. A lista principal vem com até 20 jogos, com o motivo, e até 2 prateleiras, na ordem da visão geral, sem "Em breve no seu gosto" (B-112). O desempate dos empatados usa uma semente das escolhas, no lugar do id da conta',
    schema: {
      example: {
        mode: 'BALANCED',
        basis: 'profile',
        main: { items: [ITEM_EXAMPLE, SECOND_ITEM_EXAMPLE], hasMore: true },
        shelves: [
          {
            key: 'game:celeste',
            kind: 'liked-game',
            feature: null,
            game: CELESTE,
            items: [ITEM_EXAMPLE],
            hasMore: true,
          },
        ],
      },
    },
  })
  @ApiBadRequestResponse({
    description: `Fora de ${TRY_CHOICES_MIN} a ${TRY_CHOICES_MAX} escolhas no total, modo fora das opções, gosto fora das opções de GET /preferences/options ou jogo fora do catálogo`,
  })
  @ApiForbiddenResponse({ description: 'Origem da requisição diferente do frontend' })
  @ApiTooManyRequestsResponse({ description: 'Mais de 20 prévias por minuto vindas do mesmo IP' })
  @ApiServiceUnavailableResponse(INDEX_UNAVAILABLE_RESPONSE)
  preview(@Body({ schema: RecommendationPreviewInputSchema }) body: RecommendationPreviewInput) {
    return this.previews.preview(body);
  }
}

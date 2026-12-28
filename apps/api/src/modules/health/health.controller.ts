import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { Public } from '../../common/decorators/public.decorator';
import { HealthService } from './health.service';

@Public()
@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(private readonly health: HealthService) {}

  @Get()
  @ApiOkResponse({
    description:
      'API no ar, sem consultar o banco: é a rota do health check do Render, chamada a cada poucos segundos, e uma consulta a cada chamada impediria o Neon de suspender. O estado do banco e do índice está em GET /api/health/details',
    schema: { example: { status: 'ok' } },
  })
  live() {
    return this.health.live();
  }

  @Get('details')
  @ApiOkResponse({
    description:
      'Estado do banco e do índice de conteúdo, para conferência. Consulta o banco: acorda o Neon se ele estiver suspenso. Responde 200 mesmo em "degraded" (banco fora do ar ou índice carregando ou com falha)',
    schema: {
      example: {
        status: 'ok',
        database: 'up',
        contentIndex: { status: 'ready', games: 22807, loadedAt: '2026-11-02T12:00:00.000Z' },
      },
    },
  })
  check() {
    return this.health.check();
  }
}

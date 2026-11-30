import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { Public } from '../../common/decorators/public.decorator';
import { LibraryService } from './library.service';

// As opções da partida a frio, sem sessão, para o "experimentar" (B-105). São dados do catálogo.
@ApiTags('library')
@Controller('preferences')
export class PreferenceOptionsController {
  constructor(private readonly library: LibraryService) {}

  @Public()
  @Get('options')
  @ApiOkResponse({
    description:
      'As mesmas opções de GET /me/preferences/options, sem sessão: os gêneros e temas de GET /features e as etiquetas que podem virar prateleira',
    schema: {
      example: {
        genres: [{ slug: 'puzzle', name: 'Quebra-cabeça', gameCount: 3607 }],
        themes: [{ slug: 'horror', name: 'Terror', gameCount: 2100 }],
        tags: [{ slug: 'roguelike', name: 'Roguelike', gameCount: 1500, aliases: [] }],
      },
    },
  })
  findPreferenceOptions() {
    return this.library.findPreferenceOptions();
  }
}

import type { PreferenceOptions } from '@indie/contracts';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { track } from '@/features/metrics/tracker';
import { sampleGame } from '@/test/catalog';
import { apiError } from '@/test/fetch';
import { sampleRecommendation, sampleRecommendationOverview } from '@/test/recommendations';
import { renderWithQuery } from '@/test/render';
import { storeSelection } from './choices';
import { TryView } from './try-view';

vi.mock('@/features/metrics/tracker', () => ({ track: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));

const option = (slug: string, name: string) => ({ slug, name, gameCount: 10 });

const OPTIONS: PreferenceOptions = {
  genres: [option('platform', 'Plataforma'), option('puzzle', 'Quebra-cabeça')],
  themes: [option('horror', 'Terror')],
  tags: Array.from({ length: 12 }, (_, i) => option(`tag-${i}`, `Etiqueta ${i}`)),
};

const OVERVIEW = sampleRecommendationOverview({
  items: [sampleRecommendation({ game: sampleGame({ slug: 'ori', name: 'Ori' }) })],
  shelves: [
    {
      key: 'upcoming',
      kind: 'upcoming',
      feature: null,
      items: [sampleRecommendation({ game: sampleGame({ slug: 'hades', name: 'Hades' }) })],
      hasMore: false,
    },
  ],
});

type Reply = (body: unknown) => Response;

const GAME_PAGE = { items: [sampleGame()], page: 1, pageSize: 8, total: 1, totalPages: 1 };

// Sem sessão; a busca acha Celeste; `preview` responde a prévia, e os corpos enviados ficam guardados.
function stubTry(preview: Reply = () => Response.json(OVERVIEW)) {
  const bodies: unknown[] = [];
  const reply = (path: string, init?: RequestInit) => {
    if (path === '/api/recommendations/preview') {
      const body: unknown = JSON.parse(init?.body as string);
      bodies.push(body);
      return preview(body);
    }
    if (path === '/api/auth/me') return apiError(401, 'Sessão ausente ou expirada');
    return Response.json(GAME_PAGE);
  };
  vi.stubGlobal(
    'fetch',
    vi.fn((path: string, init?: RequestInit) => Promise.resolve().then(() => reply(path, init))),
  );
  return bodies;
}

const user = () => userEvent.setup();
const seeButton = () => screen.getByRole('button', { name: 'Ver recomendações' });

async function chooseCelesteAndTwoGenres() {
  await user().type(screen.getByLabelText('Buscar um jogo'), 'celeste');
  await user().click(screen.getByRole('button', { name: 'Buscar' }));
  await user().click(await screen.findByRole('button', { name: 'Escolher: Celeste' }));
  await user().click(screen.getByLabelText('Plataforma'));
  await user().click(screen.getByLabelText('Terror'));
}

beforeEach(() => sessionStorage.clear());
afterEach(() => {
  vi.unstubAllGlobals();
  vi.mocked(track).mockClear();
});

describe('TryView', () => {
  it('só libera a prévia com 3 escolhas, contando jogos e gostos juntos', async () => {
    stubTry();
    renderWithQuery(<TryView options={OPTIONS} />);

    expect(await screen.findByText('0 de 10 escolhidos (mínimo 3)')).toBeInTheDocument();
    expect(seeButton()).toBeDisabled();
    await chooseCelesteAndTwoGenres();

    expect(screen.getByText('3 de 10 escolhidos (mínimo 3)')).toBeInTheDocument();
    expect(seeButton()).toBeEnabled();
    expect(screen.getByRole('button', { name: /Celeste.*remover/ })).toBeInTheDocument();
  });

  it('não passa de 10 escolhas', async () => {
    stubTry();
    renderWithQuery(<TryView options={OPTIONS} />);

    await user().click(await screen.findByRole('button', { name: 'Ver todas (12)' }));
    for (let i = 0; i < 11; i++) await user().click(screen.getByLabelText(`Etiqueta ${i}`));

    expect(screen.getByText('10 de 10 escolhidos (mínimo 3)')).toBeInTheDocument();
    expect(screen.getByLabelText('Etiqueta 10')).not.toBeChecked();
  });

  it('mostra a lista com o motivo, as prateleiras e a base, e conta só quantas escolhas', async () => {
    const bodies = stubTry();
    renderWithQuery(<TryView options={OPTIONS} />);
    await screen.findByText('0 de 10 escolhidos (mínimo 3)');
    await chooseCelesteAndTwoGenres();

    await user().click(seeButton());

    const result = within(await screen.findByRole('region', { name: 'Para você' }));
    expect(await result.findByRole('link', { name: 'Ori' })).toBeInTheDocument();
    expect(result.getByText('Recomendado por: Plataforma, Fantasia')).toBeInTheDocument();
    expect(result.getByRole('heading', { name: 'Em breve no seu gosto' })).toBeInTheDocument();
    expect(result.getByText('Com base em: Celeste, Plataforma, Terror.')).toBeInTheDocument();
    expect(bodies).toEqual([
      { mode: 'BALANCED', games: ['celeste'], genres: ['platform'], themes: ['horror'], tags: [] },
    ]);
    await waitFor(() =>
      expect(track).toHaveBeenCalledWith({
        kind: 'TRY_PREVIEW',
        mode: 'BALANCED',
        games: 1,
        tastes: 2,
      }),
    );
  });

  it('trocar o modo pede outra prévia com as mesmas escolhas', async () => {
    const bodies = stubTry((body) =>
      Response.json({ ...OVERVIEW, mode: (body as { mode: string }).mode }),
    );
    renderWithQuery(<TryView options={OPTIONS} />);
    await screen.findByText('0 de 10 escolhidos (mínimo 3)');
    await chooseCelesteAndTwoGenres();
    await user().click(seeButton());
    await screen.findByRole('link', { name: 'Ori' });

    await user().click(screen.getByRole('button', { name: 'Fora do óbvio' }));

    await waitFor(() => expect(bodies).toHaveLength(2));
    expect(bodies[1]).toMatchObject({ mode: 'DISCOVERY', games: ['celeste'] });
  });

  it.each([
    [429, 'Muitas prévias seguidas; espere um minuto e tente de novo.'],
    [503, 'As recomendações ainda não estão disponíveis; tente novamente em alguns instantes.'],
  ])('com %i, mostra a mensagem e tenta de novo', async (status, message) => {
    stubTry(() =>
      apiError(
        status,
        'As recomendações ainda não estão disponíveis; tente novamente em alguns instantes.',
      ),
    );
    renderWithQuery(<TryView options={OPTIONS} />);
    await screen.findByText('0 de 10 escolhidos (mínimo 3)');
    await chooseCelesteAndTwoGenres();

    await user().click(seeButton());

    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeInTheDocument();
  });

  it('as escolhas da aba voltam ao abrir a página de novo', async () => {
    stubTry();
    storeSelection({
      games: [{ slug: 'celeste', name: 'Celeste' }],
      genres: ['puzzle'],
      themes: [],
      tags: ['tag-1'],
    });
    renderWithQuery(<TryView options={OPTIONS} />);

    expect(await screen.findByText('3 de 10 escolhidos (mínimo 3)')).toBeInTheDocument();
    expect(screen.getByLabelText('Quebra-cabeça')).toBeChecked();
  });

  it('sem conta, salvar leva ao cadastro e guarda as escolhas enviadas', async () => {
    stubTry();
    renderWithQuery(<TryView options={OPTIONS} />);
    await screen.findByText('0 de 10 escolhidos (mínimo 3)');
    await chooseCelesteAndTwoGenres();
    await user().click(seeButton());

    const save = await screen.findByRole('link', { name: 'Salvar e ver tudo' });
    expect(save).toHaveAttribute('href', '/cadastrar?next=%2Fexperimentar%2Fsalvar');
    expect(
      screen.getByText(
        'Cria a sua conta com estas escolhas; os jogos entram como favoritos, e você pode dar nota depois.',
      ),
    ).toBeInTheDocument();
    save.addEventListener('click', (event) => event.preventDefault());
    await user().click(save);
    expect(track).toHaveBeenCalledWith({ kind: 'TRY_SAVE' }, { now: true });
    expect(JSON.parse(sessionStorage.getItem('penumbra:experimentar')!)).toMatchObject({
      games: [{ slug: 'celeste' }],
      genres: ['platform'],
    });
  });
});

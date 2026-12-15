import type { RecommendationOverview } from '@indie/contracts';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { sampleGame } from '@/test/catalog';
import { apiError, sampleUser, stubFetch } from '@/test/fetch';
import { sampleRecommendation, sampleRecommendationOverview } from '@/test/recommendations';
import { renderWithQuery } from '@/test/render';
import { RecommendationsView } from './recommendations-view';

const BALANCED = '/api/recommendations?mode=balanced';
const DISCOVERY = '/api/recommendations?mode=discovery';

const discoveryList = sampleRecommendationOverview({
  mode: 'DISCOVERY',
  items: [
    sampleRecommendation({
      game: sampleGame({ slug: 'lavaloop', name: 'Lavaloop' }),
      lowKnown: true,
    }),
  ],
});

// Uma API com a sessão no modo Só pelo seu gosto; `reply` responde o resto.
function stubRecommendations(reply: (path: string, method: string) => Response) {
  return stubFetch((path, method) =>
    path === '/api/auth/me' ? Response.json(sampleUser) : reply(path, method),
  );
}

const stubList = (list: RecommendationOverview) => stubRecommendations(() => Response.json(list));

const modeButton = (name: string) => screen.findByRole('button', { name });

describe('RecommendationsView', () => {
  it('sem sessão, convida a entrar e volta para as recomendações', async () => {
    stubFetch(() => apiError(401, 'Sessão ausente ou expirada'));
    renderWithQuery(<RecommendationsView />);

    expect(await screen.findByRole('link', { name: 'Entre' })).toHaveAttribute(
      'href',
      '/entrar?next=%2Frecomendacoes',
    );
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('mostra a lista do modo salvo, com o seletor nesse modo', async () => {
    const fetchMock = stubList(sampleRecommendationOverview());
    renderWithQuery(<RecommendationsView />);

    expect(await screen.findByRole('link', { name: 'Celeste' })).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(BALANCED, expect.anything());
    expect(await modeButton('Só pelo seu gosto')).toHaveAttribute('aria-pressed', 'true');
    expect(await modeButton('Fora do óbvio')).toHaveAttribute('aria-pressed', 'false');
    expect(screen.queryByText(/pouco conhecid/i)).toBeNull();
  });

  it('cada modo tem o nome e a frase da D5, lida junto com o botão', async () => {
    stubList(sampleRecommendationOverview());
    renderWithQuery(<RecommendationsView />);

    expect(await modeButton('Mais conhecidos')).toHaveAccessibleDescription(
      'Seu gosto, puxando para os jogos que mais gente conhece.',
    );
    expect(await modeButton('Só pelo seu gosto')).toHaveAccessibleDescription(
      'Só a afinidade com o seu gosto; a popularidade não conta.',
    );
    expect(await modeButton('Fora do óbvio')).toHaveAccessibleDescription(
      'Seu gosto, puxando para os jogos que pouca gente conhece.',
    );
  });

  it('o dial é um grupo de três botões de alternar, com o nome do modo sem o nível de luz', async () => {
    stubList(sampleRecommendationOverview());
    renderWithQuery(<RecommendationsView />);

    const dial = await screen.findByRole('group', { name: 'Modo de descoberta' });
    const buttons = within(dial).getAllByRole('button');
    expect(buttons.map((button) => button.getAttribute('aria-pressed'))).toEqual([
      'false',
      'true',
      'false',
    ]);
    expect(buttons[0]).toHaveAccessibleName('Mais conhecidos');
    expect(buttons[1]).toHaveAccessibleName('Só pelo seu gosto');
    expect(buttons[2]).toHaveAccessibleName('Fora do óbvio');
  });

  it('o topo tem o título e o sobretítulo, e o dial vai com a luz do modo', async () => {
    stubList(sampleRecommendationOverview());
    const { container } = renderWithQuery(<RecommendationsView />);

    expect(screen.getByRole('heading', { level: 1, name: 'Recomendações' })).toBeInTheDocument();
    expect(screen.getByText('Suas recomendações')).toBeInTheDocument();
    await screen.findByRole('group', { name: 'Modo de descoberta' });
    expect(container.querySelector('[data-mode]')).toHaveAttribute('data-mode', 'BALANCED');
  });

  it('enquanto grava, a luz vai ao modo escolhido, o foco fica no botão, e volta se falhar', async () => {
    let fail = () => {};
    const saving = new Promise<Response>((resolve) => {
      fail = () => resolve(apiError(500, 'Erro interno no servidor.'));
    });
    stubRecommendations((_, method) =>
      method === 'PATCH'
        ? (saving as unknown as Response)
        : Response.json(sampleRecommendationOverview()),
    );
    const { container } = renderWithQuery(<RecommendationsView />);
    const light = () => container.querySelector('[data-mode]');

    const button = await modeButton('Mais conhecidos');
    await userEvent.click(button);

    expect(await screen.findByText('Salvando…')).toBeInTheDocument();
    expect(light()).toHaveAttribute('data-mode', 'POPULAR');
    expect(button).toHaveAttribute('aria-pressed', 'false');
    expect(button).toHaveAttribute('aria-disabled', 'true');
    expect(button).not.toBeDisabled();
    expect(button).toHaveFocus();

    fail();

    expect(await screen.findByRole('alert')).toHaveTextContent('Erro interno no servidor.');
    expect(light()).toHaveAttribute('data-mode', 'BALANCED');
    expect(await modeButton('Só pelo seu gosto')).toHaveAttribute('aria-pressed', 'true');
  });

  it('mostra a principal no topo e as prateleiras abaixo, na ordem da API', async () => {
    const game = (slug: string, name: string) =>
      sampleRecommendation({ game: sampleGame({ slug, name }) });
    stubList(
      sampleRecommendationOverview({
        main: { items: [game('celeste', 'Celeste')], hasMore: true },
        shelves: [
          {
            key: 'game:hollow-knight',
            kind: 'liked-game',
            feature: null,
            game: { slug: 'hollow-knight', name: 'Hollow Knight', inCatalog: true },
            items: [game('ori', 'Ori')],
            hasMore: true,
          },
          {
            key: 'theme:horror',
            kind: 'interest',
            feature: { type: 'THEME', slug: 'horror', name: 'Terror', title: 'Terror' },
            items: [game('darkwood', 'Darkwood')],
            hasMore: true,
          },
          {
            key: 'tag:roguelike',
            kind: 'interest',
            feature: {
              type: 'TAG',
              slug: 'roguelike',
              name: 'Roguelike',
              title: 'roguelikes e roguelites',
            },
            items: [game('dead-cells', 'Dead Cells')],
            hasMore: true,
          },
          {
            key: 'upcoming',
            kind: 'upcoming',
            feature: null,
            items: [game('lavaloop', 'Lavaloop')],
            hasMore: false,
          },
        ],
      }),
    );
    renderWithQuery(<RecommendationsView />);

    expect(await screen.findByRole('link', { name: 'Darkwood' })).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
      'Para você',
      'Porque você gostou de Hollow Knight',
      'Porque você curte Terror',
      'Porque você curte roguelikes e roguelites',
      'Em breve no seu gosto',
    ]);
    const section = (name: string) => screen.getByRole('region', { name });
    expect(
      within(section('Em breve no seu gosto')).getByRole('link', { name: 'Lavaloop' }),
    ).toHaveAttribute('href', '/jogos/lavaloop');
    expect(within(section('Para você')).getByRole('link', { name: 'Celeste' })).toHaveAttribute(
      'href',
      '/jogos/celeste',
    );
    expect(screen.queryByRole('heading', { level: 3 })).not.toBeInTheDocument();

    expect(
      screen.getAllByRole('link', { name: /^Ver mais/ }).map((a) => a.getAttribute('href')),
    ).toEqual([
      '/recomendacoes/para-voce',
      '/recomendacoes/jogo-hollow-knight',
      '/recomendacoes/tema-horror',
      '/recomendacoes/etiqueta-roguelike',
    ]);
    expect(screen.getByRole('link', { name: 'Ver mais: Porque você curte Terror' })).toBeVisible();
  });

  it('nas prateleiras, mostra as capas com o nome no link e abaixo da capa, sem selos nem motivo', async () => {
    const covers = ['Darkwood', 'Inside', 'Limbo', 'Signalis', 'Sem Capa'].map((name, i) =>
      sampleRecommendation({
        game: sampleGame({
          slug: name.toLowerCase().replace(' ', '-'),
          name,
          coverImageId: i === 4 ? '' : `co${i}`,
        }),
        lowKnown: true,
      }),
    );
    stubList(
      sampleRecommendationOverview({
        shelves: [
          {
            key: 'theme:horror',
            kind: 'interest',
            feature: { type: 'THEME', slug: 'horror', name: 'Terror', title: 'Terror' },
            items: covers,
            hasMore: true,
          },
        ],
      }),
    );
    renderWithQuery(<RecommendationsView />);

    const shelf = await screen.findByRole('region', { name: 'Porque você curte Terror' });
    const links = within(shelf).getAllByRole('link', { name: /^(?!Ver mais)/ });
    expect(links.map((a) => a.getAttribute('aria-label'))).toEqual([
      'Darkwood',
      'Inside',
      'Limbo',
      'Signalis',
      'Sem Capa',
    ]);
    expect(links[0]).toHaveTextContent('Darkwood');
    expect(within(shelf).queryByRole('heading', { level: 3 })).not.toBeInTheDocument();
    expect(within(shelf).queryByText('Pouco conhecido')).not.toBeInTheDocument();
    expect(within(shelf).queryByText(/Recomendado por/)).not.toBeInTheDocument();
    expect(links[4]).toHaveTextContent('Sem Capa');
  });

  it('trocar o modo grava a escolha e depois traz a lista do modo novo', async () => {
    const fetchMock = stubRecommendations((path, method) => {
      if (method === 'PATCH') return Response.json({ ...sampleUser, discoveryMode: 'DISCOVERY' });
      return Response.json(path === DISCOVERY ? discoveryList : sampleRecommendationOverview());
    });
    renderWithQuery(<RecommendationsView />);

    await userEvent.click(await modeButton('Fora do óbvio'));

    expect(await screen.findByRole('link', { name: 'Lavaloop' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Celeste' })).not.toBeInTheDocument();
    expect(await modeButton('Fora do óbvio')).toHaveAttribute('aria-pressed', 'true');
    // Sem cartões na visão geral, não há selo a explicar: o efeito do modo fica no "ver mais".
    expect(screen.queryByText(/pouco conhecid/i)).toBeNull();

    const calls = fetchMock.mock.calls.map(([path, init]) => `${init?.method ?? 'GET'} ${path}`);
    const patch = calls.indexOf('PATCH /api/me');
    expect(fetchMock.mock.calls[patch]?.[1]?.body).toBe(
      JSON.stringify({ discoveryMode: 'DISCOVERY' }),
    );
    expect(calls.indexOf(`GET ${DISCOVERY}`)).toBeGreaterThan(patch);
  });

  it('se gravar o modo falhar, avisa e mantém o modo e a lista', async () => {
    const fetchMock = stubRecommendations((path, method) =>
      method === 'PATCH'
        ? apiError(500, 'Erro interno no servidor.')
        : Response.json(sampleRecommendationOverview()),
    );
    renderWithQuery(<RecommendationsView />);

    await userEvent.click(await modeButton('Fora do óbvio'));

    expect(await screen.findByRole('alert')).toHaveTextContent('Erro interno no servidor.');
    expect(await modeButton('Só pelo seu gosto')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('link', { name: 'Celeste' })).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalledWith(DISCOVERY, expect.anything());
  });

  it('sem avaliações, listas nem preferências, leva à partida a frio, sem o seletor', async () => {
    stubList(sampleRecommendationOverview({ basis: 'empty', items: [] }));
    const { container } = renderWithQuery(<RecommendationsView />);

    expect(await screen.findByText(/Conte do que você gosta/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Escolher meus gostos' })).toHaveAttribute(
      'href',
      '/boas-vindas',
    );
    expect(screen.queryByRole('link', { name: 'Ver e mudar meus gostos' })).not.toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Modo de descoberta' })).not.toBeInTheDocument();
    expect(container.querySelector('[data-mode]')).toBeNull();
  });

  it('com perfil, leva ao perfil para ver e mudar os gostos', async () => {
    stubList(sampleRecommendationOverview());
    renderWithQuery(<RecommendationsView />);

    expect(await screen.findByRole('link', { name: 'Ver e mudar meus gostos' })).toHaveAttribute(
      'href',
      '/perfil',
    );
  });

  it('com a lista de populares, explica por quê, sem o seletor', async () => {
    stubList(
      sampleRecommendationOverview({
        basis: 'popular',
        items: [sampleRecommendation({ reason: null })],
      }),
    );
    renderWithQuery(<RecommendationsView />);

    expect(
      await screen.findByText(/Suas notas ainda não mostram do que você gosta/),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Celeste' })).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Modo de descoberta' })).not.toBeInTheDocument();
  });

  it('com o índice indisponível, mostra a mensagem da API e tenta de novo', async () => {
    let unavailable = true;
    stubRecommendations(() =>
      unavailable
        ? apiError(
            503,
            'As recomendações ainda não estão disponíveis; tente novamente em alguns instantes.',
          )
        : Response.json(sampleRecommendationOverview()),
    );
    renderWithQuery(<RecommendationsView />);

    expect(
      await screen.findByText(/As recomendações ainda não estão disponíveis/),
    ).toBeInTheDocument();

    unavailable = false;
    await userEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }));

    expect(await screen.findByRole('link', { name: 'Celeste' })).toBeInTheDocument();
  });

  it('com a sessão vencida, volta ao convite para entrar', async () => {
    stubRecommendations(() => apiError(401, 'Sessão ausente ou expirada'));
    renderWithQuery(<RecommendationsView />);

    await waitFor(() => expect(screen.getByRole('link', { name: 'Entre' })).toBeInTheDocument());
  });
});

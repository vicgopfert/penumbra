import type { RecommendationOverview } from '@indie/contracts';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { sampleGame } from '@/test/catalog';
import { apiError, sampleUser, stubFetch } from '@/test/fetch';
import { sampleRecommendation, sampleRecommendationOverview } from '@/test/recommendations';
import { renderWithQuery } from '@/test/render';
import { BACKDROP_SLIDE_MS, STAGE_ROTATION_MS } from './for-you-spotlight';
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

const recommendationsOf = (names: readonly string[]) =>
  names.map((name) =>
    sampleRecommendation({
      game: sampleGame({ slug: name.toLowerCase().replace(/ /g, '-'), name }),
      lowKnown: true,
    }),
  );
const FOR_YOU = ['Celeste', 'Hades', 'Tunic', 'Inside', 'Limbo'];
const forYou = recommendationsOf(FOR_YOU);
const hiddenGems = recommendationsOf(['Lavaloop', 'Mosa Lina', 'Islets', 'Gris', 'Rain World']);

// Os links das capas, que levam o nome do jogo no aria-label.
const coverLinks = (shelf: HTMLElement) =>
  within(shelf)
    .getAllByRole('link')
    .filter((link) => link.hasAttribute('aria-label'));

// O jogo à mostra no palco do "Para você".
const activeSpot = (container: HTMLElement) =>
  container.querySelector<HTMLElement>('[data-click-only][data-on]')!;

// Uma API com a sessão no modo Só pelo seu gosto; `reply` responde o resto.
function stubRecommendations(reply: (path: string, method: string) => Response) {
  return stubFetch((path, method) =>
    path === '/api/auth/me' ? Response.json(sampleUser) : reply(path, method),
  );
}

const stubList = (list: RecommendationOverview) => stubRecommendations(() => Response.json(list));

const modeButton = (name: string) => screen.findByRole('button', { name });

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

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

  it('o palco mostra o primeiro da fila, com os selos e o motivo, fora do leitor de tela e do Tab; a fila os leva na descrição (B-106)', async () => {
    const [first, ...rest] = forYou;
    const anchored = {
      ...first!,
      gem: true,
      reason: {
        ...first!.reason!,
        anchors: [
          { slug: 'hollow-knight', name: 'Hollow Knight' },
          { slug: 'ori', name: 'Ori' },
        ],
      },
    };
    stubList(sampleRecommendationOverview({ items: [anchored, ...rest] }));
    const { container } = renderWithQuery(<RecommendationsView />);

    const queue = await screen.findByRole('list', { name: 'Para você' });
    const links = within(queue).getAllByRole('link');
    expect(links.map((link) => link.getAttribute('aria-label'))).toEqual(FOR_YOU);
    expect(links[0]).toHaveAccessibleDescription(
      '25 de jan. de 2018 Pérola escondida. Parecido com Hollow Knight e Ori. Recomendado por: Plataforma, Fantasia',
    );
    expect(links[1]).toHaveAccessibleDescription(
      '25 de jan. de 2018 Recomendado por: Plataforma, Fantasia',
    );
    expect(screen.queryByRole('link', { name: 'Ver a ficha' })).not.toBeInTheDocument();

    const stage = activeSpot(container);
    expect(stage).toHaveAttribute('data-game-slug', 'celeste');
    expect(stage).toHaveTextContent('Primeiro da sua lista');
    expect(stage).toHaveTextContent('Pérola escondida');
    expect(stage).toHaveTextContent('Parecido com Hollow Knight e Ori');
    expect(stage).toHaveTextContent('Recomendado por');
    expect(stage.closest('[aria-hidden="true"]')).not.toBeNull();
    for (const link of within(stage).getAllByRole('link', { hidden: true })) {
      expect(link).toHaveAttribute('tabindex', '-1');
    }
    expect(screen.queryByText(/pouco conhecid/i)).toBeNull();
    expect(screen.queryByText(/Em comum/)).toBeNull();
  });

  it('o mouse e o foco na fila trocam o jogo do palco, e trocar o modo volta ao primeiro', async () => {
    stubRecommendations((path, method) => {
      if (method === 'PATCH') return Response.json({ ...sampleUser, discoveryMode: 'DISCOVERY' });
      return Response.json(
        path === DISCOVERY
          ? sampleRecommendationOverview({ mode: 'DISCOVERY', items: hiddenGems })
          : sampleRecommendationOverview({ items: forYou }),
      );
    });
    const { container } = renderWithQuery(<RecommendationsView />);

    const links = within(await screen.findByRole('list', { name: 'Para você' })).getAllByRole(
      'link',
    );
    await userEvent.hover(links[2]!);
    expect(activeSpot(container)).toHaveAttribute('data-game-slug', 'tunic');
    expect(activeSpot(container)).toHaveTextContent('Terceiro da sua lista');

    act(() => links[3]!.focus());
    expect(activeSpot(container)).toHaveAttribute('data-game-slug', 'inside');

    await userEvent.click(await modeButton('Fora do óbvio'));

    expect(await screen.findByRole('link', { name: 'Lavaloop' })).toBeInTheDocument();
    expect(activeSpot(container)).toHaveAttribute('data-game-slug', 'lavaloop');
    expect(activeSpot(container)).toHaveTextContent('Primeiro da sua lista');
  });

  it('o palco passa sozinho ao jogo seguinte, para com o mouse em cima e com o botão de pausa', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    stubList(sampleRecommendationOverview({ items: forYou }));
    const { container } = renderWithQuery(<RecommendationsView />);
    const queue = await screen.findByRole('list', { name: 'Para você' });
    const next = () =>
      act(() => {
        vi.advanceTimersByTime(STAGE_ROTATION_MS);
      });

    next();
    expect(activeSpot(container)).toHaveAttribute('data-game-slug', 'hades');

    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    await user.hover(within(queue).getAllByRole('link')[4]!);
    next();
    expect(activeSpot(container)).toHaveAttribute('data-game-slug', 'limbo');

    await user.unhover(within(queue).getAllByRole('link')[4]!);
    next();
    expect(activeSpot(container)).toHaveAttribute('data-game-slug', 'celeste');

    const pause = screen.getByRole('button', { name: 'Pausar a troca automática' });
    await user.click(pause);
    expect(pause).toHaveAttribute('aria-pressed', 'true');
    await user.unhover(pause);
    act(() => pause.blur());
    next();
    expect(activeSpot(container)).toHaveAttribute('data-game-slug', 'celeste');

    await user.click(pause);
    expect(pause).toHaveAttribute('aria-pressed', 'false');
    await user.unhover(pause);
    act(() => pause.blur());
    next();
    expect(activeSpot(container)).toHaveAttribute('data-game-slug', 'hades');
  });

  it('no fundo do palco, a arte e as capturas passam uma a uma, e a pausa para também o fundo', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const [celeste] = recommendationsOf(['Celeste']);
    stubList(
      sampleRecommendationOverview({ items: [{ ...celeste!, backdrop: ['ar1', 'sc1', 'sc2'] }] }),
    );
    const { container } = renderWithQuery(<RecommendationsView />);
    await screen.findByRole('list', { name: 'Para você' });
    const backdrop = () => container.querySelector('img[data-on]')?.getAttribute('src');
    const next = () =>
      act(() => {
        vi.advanceTimersByTime(BACKDROP_SLIDE_MS);
      });

    expect(backdrop()).toContain('/ar1.jpg');
    next();
    expect(backdrop()).toContain('/sc1.jpg');

    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const pause = screen.getByRole('button', { name: 'Pausar a troca automática' });
    await user.click(pause);
    next();
    expect(backdrop()).toContain('/sc1.jpg');

    await user.click(pause);
    next();
    expect(backdrop()).toContain('/sc2.jpg');
    next();
    expect(backdrop()).toContain('/ar1.jpg');
  });

  it('com "reduzir movimento", o palco e o fundo não trocam sozinhos e não há botão de pausa', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query.includes('reduce'),
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
    stubList(
      sampleRecommendationOverview({
        items: [{ ...forYou[0]!, backdrop: ['ar1', 'sc1'] }, ...forYou.slice(1)],
      }),
    );
    const { container } = renderWithQuery(<RecommendationsView />);
    await screen.findByRole('list', { name: 'Para você' });

    act(() => {
      vi.advanceTimersByTime(STAGE_ROTATION_MS * 2);
    });

    expect(activeSpot(container)).toHaveAttribute('data-game-slug', 'celeste');
    expect(container.querySelector('img[data-on]')?.getAttribute('src')).toContain('/ar1.jpg');
    expect(screen.queryByRole('button', { name: 'Pausar a troca automática' })).toBeNull();
  });

  it('nas prateleiras, as capas levam o nome no link e abaixo da capa, o motivo numa linha e os selos (B-106)', async () => {
    const covers = ['Darkwood', 'Inside', 'Limbo', 'Signalis', 'Sem Capa'].map((name, i) =>
      sampleRecommendation({
        game: sampleGame({
          slug: name.toLowerCase().replace(' ', '-'),
          name,
          coverImageId: i === 4 ? '' : `co${i}`,
        }),
        lowKnown: true,
        gem: true,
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
    const links = coverLinks(shelf);
    expect(links.map((a) => a.getAttribute('aria-label'))).toEqual([
      'Darkwood',
      'Inside',
      'Limbo',
      'Signalis',
      'Sem Capa',
    ]);
    expect(links[0]).toHaveTextContent('Darkwood');
    expect(within(shelf).queryByRole('heading', { level: 3 })).not.toBeInTheDocument();
    expect(within(shelf).getAllByText('Pérola escondida')).toHaveLength(5);
    expect(links[0]).toHaveAccessibleDescription(
      '2018 · Aventura Pérola escondida Recomendado por Plataforma e Fantasia',
    );
    expect(links[4]).toHaveTextContent('Sem Capa');
    expect(within(shelf).getByRole('link', { name: /^Ver a lista toda/ })).toHaveAttribute(
      'href',
      '/recomendacoes/tema-horror',
    );
  });

  it('a âncora entra na prateleira de interesse, e não na "Porque você gostou de", que já diz o jogo', async () => {
    const [ori] = recommendationsOf(['Ori']);
    const withAnchor = {
      ...ori!,
      reason: { ...ori!.reason!, anchors: [{ slug: 'hollow-knight', name: 'Hollow Knight' }] },
    };
    stubList(
      sampleRecommendationOverview({
        shelves: [
          {
            key: 'game:hollow-knight',
            kind: 'liked-game',
            feature: null,
            game: { slug: 'hollow-knight', name: 'Hollow Knight', inCatalog: true },
            items: [withAnchor],
            hasMore: false,
          },
          {
            key: 'theme:horror',
            kind: 'interest',
            feature: { type: 'THEME', slug: 'horror', name: 'Terror', title: 'Terror' },
            items: [{ ...withAnchor, game: sampleGame({ slug: 'inside', name: 'Inside' }) }],
            hasMore: false,
          },
        ],
      }),
    );
    renderWithQuery(<RecommendationsView />);

    const liked = await screen.findByRole('region', {
      name: 'Porque você gostou de Hollow Knight',
    });
    expect(within(liked).getByRole('link', { name: 'Ori' })).toHaveAccessibleDescription(
      '2018 · Aventura Recomendado por Plataforma e Fantasia',
    );
    const horror = screen.getByRole('region', { name: 'Porque você curte Terror' });
    expect(within(horror).getByRole('link', { name: 'Inside' })).toHaveAccessibleDescription(
      '2018 · Aventura Parecido com Hollow Knight',
    );
  });

  it('o título da prateleira acende o jogo ou o atributo, com o texto completo igual', async () => {
    stubList(
      sampleRecommendationOverview({
        shelves: [
          {
            key: 'game:hollow-knight',
            kind: 'liked-game',
            feature: null,
            game: { slug: 'hollow-knight', name: 'Hollow Knight', inCatalog: true },
            items: recommendationsOf(['Ori']),
            hasMore: false,
          },
        ],
      }),
    );
    renderWithQuery(<RecommendationsView />);

    const heading = await screen.findByRole('heading', {
      name: 'Porque você gostou de Hollow Knight',
    });
    expect(within(heading).getByText('Hollow Knight')).toHaveClass('text-lume');
    const shelf = screen.getByRole('region', { name: 'Porque você gostou de Hollow Knight' });
    expect(within(shelf).queryByRole('link', { name: /^Ver a lista toda/ })).toBeNull();
  });

  it('"Em breve" é uma linha do tempo pela data prevista, com a data no lugar do ano', async () => {
    const soon = (slug: string, firstReleaseDate: string | null) =>
      sampleRecommendation({
        game: sampleGame({
          slug,
          name: slug,
          releaseStatus: 'UPCOMING',
          firstReleaseDate,
          releaseDatePrecision: firstReleaseDate ? 'YEAR' : null,
        }),
      });
    stubList(
      sampleRecommendationOverview({
        shelves: [
          {
            key: 'upcoming',
            kind: 'upcoming',
            feature: null,
            items: [
              soon('kemuri', '2027-12-31'),
              soon('gurei', '2026-12-31'),
              soon('noita', null),
              soon('tunic', '2027-12-31'),
            ],
            hasMore: true,
          },
        ],
      }),
    );
    const { container } = renderWithQuery(<RecommendationsView />);

    const shelf = await screen.findByRole('region', { name: 'Em breve no seu gosto' });
    expect(within(shelf).getByRole('link', { name: 'kemuri' })).toHaveAccessibleDescription(
      'Previsto para 2027 Recomendado por Plataforma e Fantasia',
    );
    expect(within(shelf).getByRole('link', { name: 'noita' })).toHaveAccessibleDescription(
      'Sem data prevista Recomendado por Plataforma e Fantasia',
    );
    expect(within(shelf).queryByText('Em breve', { exact: true })).not.toBeInTheDocument();
    // Na linha do tempo, pela data prevista, e os sem data no fim.
    expect(coverLinks(shelf).map((link) => link.getAttribute('aria-label'))).toEqual([
      'gurei',
      'kemuri',
      'tunic',
      'noita',
    ]);
    const years = [...container.querySelectorAll('li [aria-hidden="true"]')]
      .map((marker) => marker.textContent)
      .filter((text) => /^(\d{4}|Sem data)$/.test(text ?? ''));
    expect(years).toEqual(['2026', '2027', 'Sem data']);
    expect(
      within(shelf).getByRole('link', { name: 'Ver mais: Em breve no seu gosto' }),
    ).toBeVisible();
  });

  it('a barra do modo só entra quando o dial passa para cima do cabeçalho', async () => {
    // Cada lista das métricas também observa; a barra responde ao observador do dial.
    const observers: { target?: Element; callback: IntersectionObserverCallback }[] = [];
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        private readonly entry: (typeof observers)[number];
        constructor(callback: IntersectionObserverCallback) {
          this.entry = { callback };
          observers.push(this.entry);
        }
        observe(target: Element) {
          this.entry.target ??= target;
        }
        unobserve() {}
        disconnect() {}
      },
    );
    const report = (entry: Partial<IntersectionObserverEntry>) => {
      const dial = observers.find(({ target }) => target?.querySelector('[role="group"]'));
      act(() => dial!.callback([entry as IntersectionObserverEntry], {} as IntersectionObserver));
    };
    stubList(sampleRecommendationOverview());
    renderWithQuery(<RecommendationsView />);
    await screen.findByRole('link', { name: 'Celeste' });
    const groups = () => screen.getAllByRole('group', { name: 'Modo de descoberta' });
    expect(groups()).toHaveLength(1);

    report({ isIntersecting: false, boundingClientRect: { top: -300 } as DOMRect });
    expect(groups()).toHaveLength(2);
    expect(within(groups()[1]!).getByRole('button', { name: 'Só pelo seu gosto' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    report({ isIntersecting: true, boundingClientRect: { top: 120 } as DOMRect });
    expect(groups()).toHaveLength(1);
  });

  it('enquanto carrega, mostra os esqueletos e avisa o leitor de tela', async () => {
    stubRecommendations(() => new Promise<Response>(() => {}) as unknown as Response);
    renderWithQuery(<RecommendationsView />);

    expect(await screen.findByText('Carregando suas recomendações…')).toHaveAttribute(
      'role',
      'status',
    );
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

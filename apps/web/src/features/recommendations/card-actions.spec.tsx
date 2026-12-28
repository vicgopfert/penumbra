import type { RecommendationPage, RecommendationShelf } from '@indie/contracts';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { track } from '@/features/metrics/tracker';
import { sampleGame } from '@/test/catalog';
import { apiError, sampleUser, stubFetch } from '@/test/fetch';
import {
  sampleRecommendation,
  sampleRecommendationOverview,
  sampleRecommendationPage,
} from '@/test/recommendations';
import { renderWithQuery } from '@/test/render';
import { STAGE_ROTATION_MS } from './for-you-spotlight';
import { RecommendationGrid } from './recommendation-grid';
import { RecommendationListView } from './recommendation-list-view';
import { RecommendationsView } from './recommendations-view';

vi.mock('@/features/metrics/tracker', () => ({ track: vi.fn() }));
const router = vi.hoisted(() => ({ replace: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => router }));

const recommendation = (name: string, overrides: Parameters<typeof sampleGame>[0] = {}) =>
  sampleRecommendation({
    game: sampleGame({ slug: name.toLowerCase().replace(/ /g, '-'), name, ...overrides }),
  });

const OVERVIEW = '/api/recommendations?mode=balanced';
const HORROR = '/api/recommendations/lists/theme%3Ahorror?mode=balanced&page=1';

// Hades está na fila do "Para você" e na prateleira de Terror: duas vezes na mesma página.
const horror = {
  key: 'theme:horror',
  kind: 'interest',
  feature: { type: 'THEME', slug: 'horror', name: 'Terror', title: 'Terror' },
  items: [recommendation('Hades'), recommendation('Inside')],
  more: [],
  hasMore: false,
} as unknown as RecommendationShelf;

const overview = sampleRecommendationOverview({
  items: [recommendation('Celeste'), recommendation('Hades'), recommendation('Tunic')],
  shelves: [horror],
});

// A API das recomendações e das listas; as gravações respondem com as listas do jogo.
function stubApi(reply?: (path: string, method: string) => Response | undefined) {
  return stubFetch((path, method) => {
    const custom = reply?.(path, method);
    if (custom) return custom;
    if (path === '/api/auth/me') return Response.json(sampleUser);
    if (path === OVERVIEW) return Response.json(overview);
    if (path.startsWith('/api/me/lists/') && method === 'PUT') {
      const list = path.split('/')[4]!.toUpperCase().replace(/-/g, '_');
      return Response.json({ lists: [list] });
    }
    if (path.startsWith('/api/me/ratings/') && method === 'PUT') {
      return Response.json({ score: 4, updatedAt: '2026-12-22T12:00:00.000Z' });
    }
    return new Response(null, { status: 204 });
  });
}

const calls = (fetchMock: ReturnType<typeof stubApi>, method: string, path: string) =>
  fetchMock.mock.calls.filter(
    ([input, init]) => input === path && (init?.method ?? 'GET') === method,
  );

const undoButtons = () => screen.queryAllByRole('button', { name: 'Desfazer' });

const shelfOf = (name: string) => screen.getByRole('region', { name });

async function openCoverMenu(name: string) {
  await userEvent.click(await screen.findByRole('button', { name: `Ações para ${name}` }));
  return screen.findByRole('menu');
}

beforeEach(() => {
  vi.mocked(track).mockClear();
  router.replace.mockReset();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('ações no card das recomendações (B-107)', () => {
  it('"Não me interessa" no menu da capa grava o ocultado e todas as vezes do jogo viram o painel, sem nova consulta', async () => {
    const fetchMock = stubApi();
    renderWithQuery(<RecommendationsView />);

    const menu = await openCoverMenu('Hades');
    await userEvent.click(within(menu).getByRole('menuitem', { name: 'Não me interessa' }));

    await waitFor(() => expect(undoButtons()).toHaveLength(2));
    expect(calls(fetchMock, 'PUT', '/api/me/lists/dismissed/hades')).toHaveLength(1);
    expect(screen.getAllByText('saiu das suas recomendações.', { exact: false })).toHaveLength(2);
    expect(
      within(shelfOf('Porque você curte Terror')).getByRole('button', { name: 'Desfazer' }),
    ).toHaveFocus();
    expect(calls(fetchMock, 'GET', OVERVIEW)).toHaveLength(1);
    expect(track).toHaveBeenCalledWith({
      kind: 'NOT_INTERESTED',
      game: 'hades',
      list: 'INTEREST',
      mode: 'BALANCED',
      page: 'RECOMMENDATIONS',
    });
  });

  it('o "Desfazer" de qualquer uma das vezes volta todas e devolve o foco ao botão que abriu a ação', async () => {
    const fetchMock = stubApi();
    renderWithQuery(<RecommendationsView />);

    const menu = await openCoverMenu('Hades');
    await userEvent.click(within(menu).getByRole('menuitem', { name: 'Não me interessa' }));
    await waitFor(() => expect(undoButtons()).toHaveLength(2));

    await userEvent.click(
      within(shelfOf('Porque você curte Terror')).getByRole('button', { name: 'Desfazer' }),
    );

    await waitFor(() => expect(undoButtons()).toHaveLength(0));
    expect(calls(fetchMock, 'DELETE', '/api/me/lists/dismissed/hades')).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Ações para Hades' })).toHaveFocus();
    expect(screen.getAllByRole('link', { name: 'Hades' })).toHaveLength(2);
    expect(calls(fetchMock, 'GET', OVERVIEW)).toHaveLength(1);
    expect(track).toHaveBeenLastCalledWith({
      kind: 'ACTION_UNDONE',
      game: 'hades',
      action: 'NOT_INTERESTED',
      list: 'INTEREST',
      mode: 'BALANCED',
      page: 'RECOMMENDATIONS',
    });
  });

  it('desfeito em outra das vezes, o foco vai ao link do jogo nela', async () => {
    stubApi();
    renderWithQuery(<RecommendationsView />);

    const menu = await openCoverMenu('Hades');
    await userEvent.click(within(menu).getByRole('menuitem', { name: 'Quero jogar' }));
    await waitFor(() => expect(undoButtons()).toHaveLength(2));

    const queue = screen.getByRole('list', { name: 'Para você' });
    await userEvent.click(within(queue).getByRole('button', { name: 'Desfazer' }));

    await waitFor(() => expect(undoButtons()).toHaveLength(0));
    expect(within(queue).getByRole('link', { name: 'Hades' })).toHaveFocus();
  });

  it('no palco, os botões levam o nome do jogo; o painel ocupa o palco e a troca automática para', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const fetchMock = stubApi();
    const { container } = renderWithQuery(<RecommendationsView />);

    const dismiss = await screen.findByRole('button', { name: 'Não me interessa: Celeste' });
    expect(screen.getByRole('button', { name: 'Quero jogar: Celeste' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Já joguei: Celeste' })).toBeInTheDocument();
    await userEvent.click(dismiss);

    await waitFor(() => expect(undoButtons()).toHaveLength(2));
    expect(calls(fetchMock, 'PUT', '/api/me/lists/dismissed/celeste')).toHaveLength(1);
    const stagePanel = undoButtons().find((button) => !button.closest('li'))!;
    expect(stagePanel).toHaveFocus();
    expect(stagePanel).toHaveAccessibleDescription(
      'Celeste saiu das suas recomendações. Está em Ocultados, no seu perfil.',
    );

    // Com o mouse e o foco fora do palco, a troca continuaria; o painel a segura.
    await userEvent.unhover(stagePanel);
    stagePanel.blur();
    await act(() => vi.advanceTimersByTimeAsync(STAGE_ROTATION_MS * 2));
    expect(undoButtons().find((button) => !button.closest('li'))).toBeDefined();
    expect(container.querySelector('[data-click-only][data-on]')).toHaveAttribute(
      'data-game-slug',
      'celeste',
    );

    await userEvent.click(stagePanel);
    await waitFor(() => expect(undoButtons()).toHaveLength(0));
    expect(screen.getByRole('button', { name: 'Não me interessa: Celeste' })).toHaveFocus();
  });

  it('"Já joguei" pede a nota, só grava no "Salvar", e "Terminei" põe em Concluídos; o evento vai sem a nota', async () => {
    const fetchMock = stubApi();
    renderWithQuery(<RecommendationsView />);

    await userEvent.click(await screen.findByRole('button', { name: 'Já joguei: Celeste' }));
    const dialog = await screen.findByRole('dialog', { name: 'Já joguei Celeste' });
    const save = within(dialog).getByRole('button', { name: 'Salvar' });
    expect(save).toBeDisabled();

    await userEvent.click(within(dialog).getByRole('button', { name: '4 de 5' }));
    expect(within(dialog).getByRole('button', { name: '4 de 5' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'PUT')).toBe(false);

    await userEvent.click(within(dialog).getByRole('checkbox', { name: /Terminei/ }));
    await userEvent.click(save);

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    const [rating] = calls(fetchMock, 'PUT', '/api/me/ratings/celeste');
    expect(JSON.parse(rating![1]!.body as string)).toEqual({ score: 4 });
    expect(calls(fetchMock, 'PUT', '/api/me/lists/completed/celeste')).toHaveLength(1);
    await waitFor(() =>
      expect(undoButtons().find((button) => !button.closest('li'))).toHaveFocus(),
    );
    expect(track).toHaveBeenCalledWith({
      kind: 'PLAYED',
      game: 'celeste',
      list: 'MAIN',
      mode: 'BALANCED',
      page: 'RECOMMENDATIONS',
    });

    await userEvent.click(undoButtons()[0]!);
    await waitFor(() => expect(undoButtons()).toHaveLength(0));
    expect(calls(fetchMock, 'DELETE', '/api/me/ratings/celeste')).toHaveLength(1);
    expect(calls(fetchMock, 'DELETE', '/api/me/lists/completed/celeste')).toHaveLength(1);
  });

  it('fechar o "Já joguei" sem salvar não grava nada e devolve o foco ao botão', async () => {
    const fetchMock = stubApi();
    renderWithQuery(<RecommendationsView />);

    const played = await screen.findByRole('button', { name: 'Já joguei: Celeste' });
    await userEvent.click(played);
    const dialog = await screen.findByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: '5 de 5' }));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancelar' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(played).toHaveFocus();
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'PUT')).toBe(false);
    expect(undoButtons()).toHaveLength(0);
  });

  it('um jogo que ainda não saiu não tem "Já joguei"', async () => {
    stubApi((path) =>
      path === OVERVIEW
        ? Response.json(
            sampleRecommendationOverview({
              items: [recommendation('Hollow Knight Silksong', { releaseStatus: 'UPCOMING' })],
            }),
          )
        : undefined,
    );
    renderWithQuery(<RecommendationsView />);

    expect(
      await screen.findByRole('button', { name: 'Quero jogar: Hollow Knight Silksong' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Já joguei/ })).not.toBeInTheDocument();
  });

  it('se a gravação falha, o card fica e o erro aparece', async () => {
    stubApi((path, method) =>
      method === 'PUT' ? apiError(500, 'Não foi possível salvar.') : undefined,
    );
    renderWithQuery(<RecommendationsView />);

    await userEvent.click(await screen.findByRole('button', { name: 'Não me interessa: Celeste' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível salvar.');
    expect(undoButtons()).toHaveLength(0);
  });

  it('no "ver mais", a Linha tem as três ações; "Quero jogar" vai com a lista, o modo e sem recarregar', async () => {
    const page: RecommendationPage = sampleRecommendationPage({
      items: [recommendation('Celeste'), recommendation('Hades')],
    });
    const fetchMock = stubApi((path) => (path === HORROR ? Response.json(page) : undefined));
    renderWithQuery(<RecommendationListView listKey="theme:horror" page={1} />);

    const actions = await screen.findByRole('group', { name: 'Ações para Hades' });
    expect(
      within(actions)
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toEqual(['Quero jogar: Hades', 'Já joguei: Hades', 'Não me interessa: Hades']);
    await userEvent.click(within(actions).getByRole('button', { name: 'Quero jogar: Hades' }));

    const undo = await screen.findByRole('button', { name: 'Desfazer' });
    expect(undo).toHaveFocus();
    expect(undo).toHaveAccessibleDescription(
      'Hades saiu das suas recomendações. Está em Quero jogar, no seu perfil.',
    );
    expect(calls(fetchMock, 'PUT', '/api/me/lists/want-to-play/hades')).toHaveLength(1);
    expect(calls(fetchMock, 'GET', HORROR)).toHaveLength(1);
    expect(track).toHaveBeenCalledWith({
      kind: 'WANT_TO_PLAY',
      game: 'hades',
      list: 'INTEREST',
      mode: 'BALANCED',
    });
    expect(screen.getByRole('heading', { level: 2, name: 'Celeste' })).toBeVisible();
  });

  it('fora das recomendações (a prévia do "experimentar"), os cards ficam sem as ações', () => {
    renderWithQuery(<RecommendationGrid items={[recommendation('Celeste')]} />);

    expect(screen.getByRole('heading', { name: 'Celeste' })).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: /^Ações para/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});

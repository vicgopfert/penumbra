import type { RecommendationShelf } from '@indie/contracts';
import { fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { track } from '@/features/metrics/tracker';
import { sampleGame } from '@/test/catalog';
import { sampleUser, stubFetch } from '@/test/fetch';
import { sampleRecommendation, sampleRecommendationOverview } from '@/test/recommendations';
import { renderWithQuery } from '@/test/render';
import { RecommendationsView } from './recommendations-view';

vi.mock('@/features/metrics/tracker', () => ({ track: vi.fn() }));

const games = (prefix: string, count: number, from = 1) =>
  Array.from({ length: count }, (_, i) =>
    sampleRecommendation({
      game: sampleGame({ slug: `${prefix}-${from + i}`, name: `${prefix} ${from + i}` }),
    }),
  );

const range = (prefix: string, from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => `${prefix} ${from + i}`);

const horror = (overrides: Partial<RecommendationShelf> = {}): RecommendationShelf =>
  ({
    key: 'theme:horror',
    kind: 'interest',
    feature: { type: 'THEME', slug: 'horror', name: 'Terror', title: 'Terror' },
    items: games('terror', 5),
    more: games('terror', 24, 6),
    hasMore: true,
    ...overrides,
  }) as RecommendationShelf;

function stubShelves(shelves: RecommendationShelf[]) {
  return stubFetch((path) => {
    if (path === '/api/auth/me') return Response.json(sampleUser);
    return Response.json(sampleRecommendationOverview({ shelves }));
  });
}

const covers = (shelf: HTMLElement) =>
  within(shelf)
    .getAllByRole('link')
    .filter((link) => link.hasAttribute('aria-label'))
    .map((link) => link.getAttribute('aria-label'));

const arrow = (shelf: HTMLElement, name: 'Próxima página' | 'Página anterior') =>
  within(shelf).getByRole('button', { name: new RegExp(`^${name}`), hidden: true });

// O jsdom não tem layout: o tamanho do trilho é dado à mão, e a rolagem avisa as setas.
function layout(shelf: HTMLElement, { scrollLeft = 0, clientWidth = 600, scrollWidth = 2000 }) {
  const trackElement = shelf.querySelector('ul')!.parentElement!;
  Object.defineProperties(trackElement, {
    clientWidth: { configurable: true, value: clientWidth },
    scrollWidth: { configurable: true, value: scrollWidth },
    scrollLeft: { configurable: true, writable: true, value: scrollLeft },
  });
  const scrollBy = vi.fn();
  trackElement.scrollBy = scrollBy;
  fireEvent.scroll(trackElement);
  return scrollBy;
}

afterEach(() => {
  vi.mocked(track).mockClear();
});

describe('Prateleiras em trilho', () => {
  it('mostra os jogos da visão geral e os seguintes num trilho só, com o card no fim, sem outro pedido', async () => {
    const fetchMock = stubShelves([horror()]);
    renderWithQuery(<RecommendationsView />);
    const shelf = await screen.findByRole('region', { name: 'Porque você curte Terror' });

    expect(covers(shelf)).toEqual(range('terror', 1, 29));
    const links = within(shelf).getAllByRole('link');
    expect(links.at(-1)).toHaveAccessibleName(/^Ver a lista toda/);
    expect(links.at(-1)).toHaveAttribute('href', '/recomendacoes/tema-horror');
    expect(fetchMock.mock.calls.some(([path]) => path.includes('/lists/'))).toBe(false);
  });

  it('as setas passam a largura visível e param nas bordas', async () => {
    stubShelves([horror()]);
    renderWithQuery(<RecommendationsView />);
    const shelf = await screen.findByRole('region', { name: 'Porque você curte Terror' });
    const user = userEvent.setup();

    const scrollBy = layout(shelf, {});
    expect(arrow(shelf, 'Página anterior')).toHaveAttribute('aria-disabled', 'true');
    expect(arrow(shelf, 'Próxima página')).not.toHaveAttribute('aria-disabled');

    await user.click(arrow(shelf, 'Próxima página'));
    expect(scrollBy).toHaveBeenCalledWith(expect.objectContaining({ left: 600 }));

    layout(shelf, { scrollLeft: 1400 });
    expect(arrow(shelf, 'Próxima página')).toHaveAttribute('aria-disabled', 'true');
    expect(arrow(shelf, 'Página anterior')).not.toHaveAttribute('aria-disabled');
  });

  it('sem nada escondido, as setas somem', async () => {
    stubShelves([horror({ more: [], hasMore: false })]);
    renderWithQuery(<RecommendationsView />);
    const shelf = await screen.findByRole('region', { name: 'Porque você curte Terror' });

    layout(shelf, { clientWidth: 2000, scrollWidth: 2000 });
    expect(arrow(shelf, 'Próxima página').parentElement).toHaveClass('invisible');
    expect(within(shelf).queryByRole('link', { name: /^Ver a lista toda/ })).toBeNull();
  });

  it('o clique conta a posição do jogo no trilho', async () => {
    stubShelves([horror()]);
    renderWithQuery(<RecommendationsView />);
    const shelf = await screen.findByRole('region', { name: 'Porque você curte Terror' });

    await userEvent.click(within(shelf).getByRole('link', { name: 'terror 15' }));

    expect(vi.mocked(track)).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'RECOMMENDATION_CLICK', game: 'terror-15', position: 15 }),
    );
  });

  it('"Em breve" põe o trilho inteiro em ordem de data', async () => {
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
    stubShelves([
      {
        key: 'upcoming',
        kind: 'upcoming',
        feature: null,
        items: [soon('b', '2028-01-01'), soon('a', '2027-01-01')],
        more: [soon('sem', null), soon('c', '2026-06-01')],
        hasMore: true,
      },
    ]);
    renderWithQuery(<RecommendationsView />);
    const shelf = await screen.findByRole('region', { name: /Em breve/ });

    expect(covers(shelf)).toEqual(['c', 'a', 'b', 'sem']);
    expect(within(shelf).queryByRole('link', { name: /^Ver a lista toda/ })).toBeNull();
  });

  it('o título leva à lista completa', async () => {
    stubShelves([horror()]);
    renderWithQuery(<RecommendationsView />);
    const shelf = await screen.findByRole('region', { name: 'Porque você curte Terror' });

    expect(within(shelf).getByRole('link', { name: 'Porque você curte Terror' })).toHaveAttribute(
      'href',
      '/recomendacoes/tema-horror',
    );
  });
});

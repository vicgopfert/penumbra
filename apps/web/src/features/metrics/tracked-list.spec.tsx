import type { ProductPage } from '@indie/contracts';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CLICK_ONLY_ATTRIBUTE, GAME_SLUG_ATTRIBUTE } from './game-slug-attribute';
import { TrackedList } from './tracked-list';
import { track } from './tracker';

vi.mock('./tracker', () => ({ track: vi.fn() }));

const tracked = vi.mocked(track);
let observed: { callback: IntersectionObserverCallback; targets: Element[] };

class FakeIntersectionObserver {
  constructor(callback: IntersectionObserverCallback) {
    observed = { callback, targets: [] };
  }
  observe(target: Element) {
    observed.targets.push(target);
  }
  disconnect() {}
}

const appear = (...slugs: string[]) =>
  act(() =>
    observed.callback(
      observed.targets
        .filter((target) => slugs.includes(target.getAttribute(GAME_SLUG_ATTRIBUTE)!))
        .map((target) => ({ target, isIntersecting: true }) as IntersectionObserverEntry),
      {} as IntersectionObserver,
    ),
  );

function List({
  games,
  listPage,
  page = 'RECOMMENDATION_LIST',
}: {
  games: string[];
  listPage?: number;
  page?: ProductPage;
}) {
  return (
    <TrackedList list="MAIN" mode="BALANCED" games={games} listPage={listPage} page={page}>
      <ul>
        {games.map((slug) => (
          <li key={slug} {...{ [GAME_SLUG_ATTRIBUTE]: slug }}>
            <a href={`/jogos/${slug}`} onClick={(event) => event.preventDefault()}>
              {slug}
            </a>
          </li>
        ))}
      </ul>
    </TrackedList>
  );
}

beforeEach(() => {
  tracked.mockClear();
  vi.stubGlobal('IntersectionObserver', FakeIntersectionObserver);
});

afterEach(() => vi.unstubAllGlobals());

describe('TrackedList', () => {
  const impression = {
    kind: 'LIST_IMPRESSION',
    list: 'MAIN',
    mode: 'BALANCED',
    page: 'RECOMMENDATION_LIST',
  };

  it('conta cada jogo uma vez, quando ele aparece na tela', () => {
    render(<List games={['celeste', 'hades', 'tunic']} />);

    appear('celeste', 'hades');
    appear('hades', 'tunic');

    expect(tracked.mock.calls.map(([event]) => event)).toEqual([
      { ...impression, games: ['celeste', 'hades'] },
      { ...impression, games: ['tunic'] },
    ]);
  });

  it('o clique num jogo leva a posição dele na lista e a página do site', async () => {
    render(<List games={['celeste', 'hades', 'tunic']} page="HOME" />);

    await userEvent.setup().click(screen.getByRole('link', { name: 'tunic' }));

    expect(tracked).toHaveBeenCalledWith({
      kind: 'RECOMMENDATION_CLICK',
      game: 'tunic',
      list: 'MAIN',
      mode: 'BALANCED',
      position: 3,
      page: 'HOME',
    });
  });

  it('no "ver mais", o clique leva também a página', async () => {
    render(<List games={['celeste', 'hades']} listPage={3} />);

    await userEvent.setup().click(screen.getByRole('link', { name: 'hades' }));

    expect(tracked).toHaveBeenCalledWith({
      kind: 'RECOMMENDATION_CLICK',
      game: 'hades',
      list: 'MAIN',
      mode: 'BALANCED',
      position: 2,
      page: 'RECOMMENDATION_LIST',
      listPage: 3,
    });
  });

  it('um item só de clique não conta exibição, mas conta o clique na posição do jogo', async () => {
    render(
      <TrackedList list="MAIN" mode="BALANCED" games={['celeste', 'hades']} page="RECOMMENDATIONS">
        <div {...{ [GAME_SLUG_ATTRIBUTE]: 'hades', [CLICK_ONLY_ATTRIBUTE]: '' }}>
          <a href="#palco" onClick={(event) => event.preventDefault()}>
            palco
          </a>
        </div>
        <ul>
          <li {...{ [GAME_SLUG_ATTRIBUTE]: 'celeste' }}>celeste</li>
          <li {...{ [GAME_SLUG_ATTRIBUTE]: 'hades' }}>hades</li>
        </ul>
      </TrackedList>,
    );

    expect(observed.targets.map((target) => target.textContent)).toEqual(['celeste', 'hades']);

    await userEvent.setup().click(screen.getByRole('link', { name: 'palco' }));

    expect(tracked).toHaveBeenCalledWith({
      kind: 'RECOMMENDATION_CLICK',
      game: 'hades',
      list: 'MAIN',
      mode: 'BALANCED',
      position: 2,
      page: 'RECOMMENDATIONS',
    });
  });

  it('a lista nova conta de novo os jogos que aparecerem', () => {
    const { rerender } = render(<List games={['celeste']} />);
    appear('celeste');

    rerender(<List games={['celeste', 'hades']} />);
    appear('celeste');

    expect(tracked).toHaveBeenCalledTimes(2);
  });
});

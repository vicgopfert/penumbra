import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { ExampleConstellation } from './example-constellation';
import { HOME_EXAMPLE_GAMES, HOME_EXAMPLE_SOURCE } from './home-example';
import { sharedTerm } from './shared-term';

const renderConstellation = () =>
  render(
    <ExampleConstellation
      games={HOME_EXAMPLE_GAMES}
      source={HOME_EXAMPLE_SOURCE}
      shared={sharedTerm(HOME_EXAMPLE_GAMES)}
    />,
  );

describe('ExampleConstellation', () => {
  it('o termo que todos têm é Plataforma de Precisão, e cada pílula mostra o que só aquele jogo traz', () => {
    renderConstellation();

    expect(sharedTerm(HOME_EXAMPLE_GAMES)?.name).toBe('Plataforma de Precisão');
    expect(screen.getAllByText('Difícil', { exact: true })).toHaveLength(1);
    expect(screen.getAllByText('Puzzle Platformer', { exact: true })).toHaveLength(2);
    expect(screen.getAllByText('Plataforma 2D', { exact: true })).toHaveLength(2);
  });

  it('cada jogo é um link com o nome, e o "Em comum" é a descrição', () => {
    renderConstellation();

    const links = screen.getAllByRole('link');
    expect(links.map((link) => link.getAttribute('aria-label'))).toEqual([
      'Wings of Vi',
      'Archaeogem',
      'The Pogo Witch',
      'Pullywog',
      "Mira's Brush",
    ]);
    expect(links[0]).toHaveAccessibleDescription(
      'Em comum: Plataforma de Precisão, Difícil, Plataforma',
    );
  });

  it('a capa grande de Celeste leva à ficha dela, fora do Tab e do leitor de tela', () => {
    const { container } = renderConstellation();

    const source = container.querySelector('a[aria-hidden="true"]');
    expect(source).toHaveAttribute('href', '/jogos/celeste');
    expect(source).toHaveAttribute('tabindex', '-1');
  });

  it('no hover ou no foco de um jogo, a pílula dele mostra todos os termos', async () => {
    const user = userEvent.setup();
    renderConstellation();

    await user.hover(screen.getByRole('link', { name: 'Wings of Vi' }));
    expect(
      screen.getByText('Plataforma de Precisão, Difícil, Plataforma', { exact: true }),
    ).toBeInTheDocument();

    await user.unhover(screen.getByRole('link', { name: 'Wings of Vi' }));
    await user.tab();
    expect(screen.getByRole('link', { name: 'Wings of Vi' })).toHaveFocus();
    expect(
      screen.getByText('Plataforma de Precisão, Difícil, Plataforma', { exact: true }),
    ).toBeInTheDocument();
    await user.tab();
    expect(
      screen.getByText('Plataforma de Precisão, Puzzle Platformer, Plataforma 2D', {
        exact: true,
      }),
    ).toBeInTheDocument();
    expect(screen.queryByText('Plataforma de Precisão, Difícil, Plataforma')).toBeNull();
  });
});

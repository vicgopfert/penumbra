import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { sampleGame } from '@/test/catalog';
import { CoverGrid, CoverGridSkeleton } from './cover-grid';

describe('CoverGrid', () => {
  it('mostra um item por jogo, com o link para a ficha e o selo "Em breve"', () => {
    render(
      <CoverGrid
        games={[
          sampleGame(),
          sampleGame({ slug: 'lavaloop', name: 'Lavaloop', releaseStatus: 'UPCOMING' }),
        ]}
      />,
    );

    const items = screen.getAllByRole('listitem');
    expect(items).toHaveLength(2);
    expect(within(items[0]!).getByRole('link', { name: 'Celeste' })).toHaveAttribute(
      'href',
      '/jogos/celeste',
    );
    expect(within(items[1]!).getByRole('link', { name: 'Lavaloop' })).toHaveAccessibleDescription(
      '2018 · Aventura Em breve',
    );
  });

  it('as capas da primeira fileira carregam de início, e as outras sob demanda', () => {
    const games = Array.from({ length: 8 }, (_, i) =>
      sampleGame({ slug: `jogo-${i}`, name: `Jogo ${i}` }),
    );
    const { container } = render(<CoverGrid games={games} />);

    expect(
      [...container.querySelectorAll('img')].map((img) => img.getAttribute('loading')),
    ).toEqual(['eager', 'eager', 'eager', 'eager', 'eager', 'eager', 'lazy', 'lazy']);
  });

  it('o esqueleto fica fora da árvore de acessibilidade', () => {
    render(<CoverGridSkeleton count={4} />);

    expect(screen.queryByRole('list')).not.toBeInTheDocument();
    expect(screen.getAllByRole('listitem', { hidden: true })).toHaveLength(4);
  });
});

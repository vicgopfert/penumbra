import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { sampleGame } from '@/test/catalog';
import { sampleRecommendation } from '@/test/recommendations';
import { FeaturedGameCard } from './featured-game-card';

describe('FeaturedGameCard', () => {
  it('mostra o nome como título com um só link para a ficha, a data, os gêneros e o motivo', () => {
    render(<FeaturedGameCard recommendation={sampleRecommendation()} />);

    const heading = screen.getByRole('heading', { level: 3, name: 'Celeste' });
    expect(heading).toContainElement(screen.getByRole('link', { name: 'Celeste' }));
    expect(screen.getAllByRole('link')).toHaveLength(1);
    expect(screen.getByText('Lançado em 25 de jan. de 2018')).toBeInTheDocument();
    expect(screen.getByText('Aventura · Plataforma')).toBeInTheDocument();
    expect(screen.getByText('Recomendado por: Plataforma, Fantasia')).toBeInTheDocument();
  });

  it('a capa abre a mesma ficha, fora do Tab e do leitor de tela, e o fundo é a capa pequena', () => {
    const { container } = render(<FeaturedGameCard recommendation={sampleRecommendation()} />);

    const cover = container.querySelector('a[aria-hidden="true"]');
    expect(cover).toHaveAttribute('href', '/jogos/celeste');
    expect(cover).toHaveAttribute('tabindex', '-1');
    expect(container.querySelector('img[src*="t_cover_small_2x/co3byy"]')).toBeInTheDocument();
  });

  it('mostra os selos "Em breve" e "Pérola escondida" quando valem', () => {
    render(
      <FeaturedGameCard
        recommendation={sampleRecommendation({
          game: sampleGame({ releaseStatus: 'UPCOMING' }),
          lowKnown: true,
          gem: true,
        })}
      />,
    );

    expect(screen.getByText('Em breve')).toBeInTheDocument();
    expect(screen.getByText('Pérola escondida')).toBeInTheDocument();
  });

  it('sem capa nem motivo, fica sem imagem e sem "Recomendado por"', () => {
    const { container } = render(
      <FeaturedGameCard
        recommendation={sampleRecommendation({
          game: sampleGame({ coverImageId: '' }),
          reason: null,
        })}
        headingLevel="h2"
      />,
    );

    expect(container.querySelector('img')).not.toBeInTheDocument();
    expect(screen.queryByText(/Recomendado por/)).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Celeste' })).toBeInTheDocument();
  });
});

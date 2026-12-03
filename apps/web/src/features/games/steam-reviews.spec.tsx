import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { sampleGame } from '@/test/catalog';
import { GameCard } from './game-card';
import { SteamReviewsLine, steamReviewsText } from './steam-reviews';

describe('steamReviewsText', () => {
  it('mostra a porcentagem e o total, com o milhar em português', () => {
    expect(steamReviewsText({ total: 11448, percentPositive: 94 })).toEqual({
      short: '94% positivas (11.448)',
      full: '94% positivas em 11.448 análises da Steam',
    });
  });

  it('abaixo de 10 análises, como a Steam, não dá porcentagem', () => {
    expect(steamReviewsText({ total: 7, percentPositive: 14 })).toEqual({
      short: 'Poucas análises (7)',
      full: 'Poucas análises na Steam: 7',
    });
    expect(steamReviewsText({ total: 10, percentPositive: 50 }).short).toBe('50% positivas (10)');
  });
});

describe('análises na Linha', () => {
  it('mostra o texto curto à vista e a frase inteira para o leitor de tela', () => {
    render(<GameCard game={sampleGame({ steamReviews: { total: 230, percentPositive: 87 } })} />);

    expect(screen.getByText('87% positivas (230)')).toHaveAttribute('aria-hidden');
    expect(screen.getByText('87% positivas em 230 análises da Steam')).toHaveClass('sr-only');
  });

  it('sem análises, nada aparece', () => {
    render(<GameCard game={sampleGame({ steamReviews: null })} />);

    expect(screen.queryByText(/positivas|análises/)).not.toBeInTheDocument();
  });
});

describe('análises na ficha', () => {
  it('mostra a frase inteira e o link para a página do jogo na Steam', () => {
    render(<SteamReviewsLine reviews={{ total: 230, percentPositive: 87 }} steamAppId={504230} />);

    expect(screen.getByText('87% positivas em 230 análises da Steam')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ver na Steam (abre em nova aba)' })).toHaveAttribute(
      'href',
      'https://store.steampowered.com/app/504230',
    );
  });

  it('sem análises, nada aparece', () => {
    const { container } = render(<SteamReviewsLine reviews={null} steamAppId={504230} />);

    expect(container).toBeEmptyDOMElement();
  });
});

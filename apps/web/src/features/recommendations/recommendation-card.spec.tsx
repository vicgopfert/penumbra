import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { sampleRecommendation } from '@/test/recommendations';
import { RecommendationCard } from './recommendation-card';

describe('RecommendationCard', () => {
  it('mostra o jogo e os gêneros e temas do motivo, em texto', () => {
    render(<RecommendationCard recommendation={sampleRecommendation()} />);

    expect(screen.getByRole('link', { name: 'Celeste' })).toHaveAttribute('href', '/jogos/celeste');
    expect(screen.getByText('Recomendado por: Plataforma, Fantasia')).toBeInTheDocument();
    expect(screen.getAllByRole('link')).toHaveLength(1);
  });

  it('o sobretítulo e os termos em selos são só visuais; o leitor de tela lê a frase', () => {
    render(<RecommendationCard recommendation={sampleRecommendation()} />);

    const terms = screen.getByText('Recomendado por', { exact: true });
    expect(terms.closest('[aria-hidden="true"]')).toContainElement(screen.getByText('Fantasia'));
    expect(screen.getByText('Recomendado por: Plataforma, Fantasia')).toHaveClass('sr-only');
  });

  it('com âncoras, mostra "Parecido com" acima dos atributos, e o leitor de tela lê as duas (B-106)', () => {
    const base = sampleRecommendation();
    render(
      <RecommendationCard
        recommendation={{
          ...base,
          reason: {
            ...base.reason!,
            anchors: [
              { slug: 'hollow-knight', name: 'Hollow Knight' },
              { slug: 'ori', name: 'Ori and the Blind Forest' },
            ],
          },
        }}
      />,
    );

    expect(
      screen.getByText(
        'Parecido com Hollow Knight e Ori and the Blind Forest. Recomendado por: Plataforma, Fantasia',
      ),
    ).toHaveClass('sr-only');
    const line = screen.getByText('Parecido com', { exact: true }).parentElement!;
    expect(line).toHaveTextContent('Parecido com Hollow Knight e Ori and the Blind Forest');
    expect(line.closest('[aria-hidden="true"]')).not.toBeNull();
    expect(line).not.toHaveClass('truncate');
    expect(screen.getAllByRole('link')).toHaveLength(1);
  });

  it('sem motivo, mostra só o jogo', () => {
    render(<RecommendationCard recommendation={sampleRecommendation({ reason: null })} />);

    expect(screen.queryByText(/Recomendado por/)).not.toBeInTheDocument();
  });

  it('o selo "Pérola escondida" aparece só na pérola, e não em todo pouco conhecido (B-109)', () => {
    const { rerender } = render(<RecommendationCard recommendation={sampleRecommendation()} />);
    expect(screen.queryByText('Pérola escondida')).not.toBeInTheDocument();

    rerender(<RecommendationCard recommendation={sampleRecommendation({ lowKnown: true })} />);
    expect(screen.queryByText('Pérola escondida')).not.toBeInTheDocument();

    rerender(
      <RecommendationCard recommendation={sampleRecommendation({ lowKnown: true, gem: true })} />,
    );
    expect(screen.getByText('Pérola escondida')).toBeInTheDocument();
  });
});

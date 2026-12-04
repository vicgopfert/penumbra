import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { sampleGame } from '@/test/catalog';
import { GameTile } from './game-tile';

const REASON = [
  { slug: 'precision-platformer', name: 'Plataforma de Precisão' },
  { slug: 'difficult', name: 'Difícil' },
];

describe('GameTile', () => {
  it('o link para a ficha tem o nome do jogo, que também aparece abaixo da capa com o ano e o gênero', () => {
    render(<GameTile game={sampleGame()} />);

    const link = screen.getByRole('link', { name: 'Celeste' });
    expect(link).toHaveAttribute('href', '/jogos/celeste');
    expect(link).not.toHaveAttribute('title');
    expect(link).toHaveTextContent('Celeste');
    expect(screen.getByText('2018 · Aventura')).toBeInTheDocument();
    expect(link).toHaveAccessibleDescription('2018 · Aventura');
  });

  it('o motivo e os selos entram na descrição do link, sem mudar o nome', () => {
    render(
      <GameTile
        game={sampleGame({ releaseStatus: 'UPCOMING', firstReleaseDate: '2027-03-12' })}
        reason={REASON}
        lowKnown
      />,
    );

    const link = screen.getByRole('link', { name: 'Celeste' });
    expect(link).toHaveTextContent('Em comum: Plataforma de Precisão, Difícil');
    expect(link).toHaveAccessibleDescription(
      '2027 · Aventura Em breve Pouco conhecido Em comum: Plataforma de Precisão, Difícil',
    );
  });

  it('sem os selos pedidos, não mostra "Em breve" nem "Pouco conhecido"', () => {
    render(<GameTile game={sampleGame({ releaseStatus: 'UPCOMING' })} lowKnown badges={false} />);

    expect(screen.queryByText('Em breve')).not.toBeInTheDocument();
    expect(screen.queryByText('Pouco conhecido')).not.toBeInTheDocument();
  });

  it('o jogo em acesso antecipado leva o selo, com o ano de início', () => {
    render(
      <GameTile
        game={sampleGame({ releaseStatus: 'EARLY_ACCESS', firstReleaseDate: '2023-03-03' })}
      />,
    );

    expect(screen.getByRole('link', { name: 'Celeste' })).toHaveAccessibleDescription(
      '2023 · Aventura Acesso antecipado',
    );
  });

  it('sem motivo, a faixa do hover traz os gêneros, fora da descrição', () => {
    render(<GameTile game={sampleGame()} />);

    expect(screen.queryByText(/Em comum/)).not.toBeInTheDocument();
    expect(screen.getByText('Aventura · Plataforma')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Celeste' })).toHaveAccessibleDescription(
      '2018 · Aventura',
    );
  });

  it('sem data nem gêneros, não tem linha de metadados nem descrição', () => {
    render(<GameTile game={sampleGame({ firstReleaseDate: null, genres: [] })} />);

    const link = screen.getByRole('link', { name: 'Celeste' });
    expect(link).not.toHaveAttribute('aria-describedby');
  });

  it('sem capa, desenha o quadro com o nome, sem imagem', () => {
    const { container } = render(<GameTile game={sampleGame({ coverImageId: '' })} />);

    expect(container.querySelector('img')).not.toBeInTheDocument();
    expect(screen.getAllByText('Celeste')).toHaveLength(2);
  });
});

import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { sampleGame } from '@/test/catalog';
import { GameTile } from './game-tile';

const REASON = { kind: 'common', terms: ['Plataforma de Precisão', 'Difícil'] } as const;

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
        gem
      />,
    );

    const link = screen.getByRole('link', { name: 'Celeste' });
    expect(link).toHaveTextContent('Em comum: Plataforma de Precisão, Difícil');
    expect(link).toHaveAccessibleDescription(
      '2027 · Aventura Em breve Pérola escondida Em comum: Plataforma de Precisão, Difícil',
    );
  });

  it('nas recomendações, "Parecido com" os jogos curtidos numa linha, com o texto inteiro na descrição (B-106)', () => {
    render(
      <GameTile
        game={sampleGame()}
        reason={{ kind: 'anchors', terms: ['The Binding of Isaac: Rebirth', 'Hollow Knight'] }}
      />,
    );

    const link = screen.getByRole('link', { name: 'Celeste' });
    expect(link).toHaveAccessibleDescription(
      '2018 · Aventura Parecido com The Binding of Isaac: Rebirth e Hollow Knight',
    );
    expect(screen.getByText('The Binding of Isaac: Rebirth e Hollow Knight')).toHaveClass(
      'truncate',
    );
    expect(screen.queryByText(/Em comum/)).not.toBeInTheDocument();
  });

  it('sem âncora, "Recomendado por" os atributos, também numa linha', () => {
    render(<GameTile game={sampleGame()} reason={{ kind: 'features', terms: ['Plataforma'] }} />);

    expect(screen.getByRole('link', { name: 'Celeste' })).toHaveAccessibleDescription(
      '2018 · Aventura Recomendado por Plataforma',
    );
    expect(screen.getByText('Plataforma')).toHaveClass('truncate');
  });

  it('com a data no chip, não repete o selo "Em breve", e a pérola continua', () => {
    render(<GameTile game={sampleGame({ releaseStatus: 'UPCOMING' })} gem release />);

    expect(screen.queryByText('Em breve')).not.toBeInTheDocument();
    expect(screen.getByText('Pérola escondida')).toBeInTheDocument();
  });

  it('sem os selos pedidos, não mostra "Em breve" nem "Pérola escondida"', () => {
    render(<GameTile game={sampleGame({ releaseStatus: 'UPCOMING' })} gem badges={false} />);

    expect(screen.queryByText('Em breve')).not.toBeInTheDocument();
    expect(screen.queryByText('Pérola escondida')).not.toBeInTheDocument();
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

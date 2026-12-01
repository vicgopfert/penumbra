import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { HOME_EXAMPLE_GAMES } from './home-example';
import { HomeProofs } from './home-proofs';
import { commonTerms } from './shared-term';

describe('HomeProofs', () => {
  it('mostra as três provas em painéis, cada uma com o título e o texto de sempre', () => {
    render(<HomeProofs />);

    const panels = within(screen.getByRole('region', { name: 'Por que a Penumbra' }));
    expect(panels.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
      'Com motivo.',
      'Você escolhe o quanto fugir do óbvio.',
      'Tem português? Onde jogar?',
    ]);
    expect(
      panels.getByText(
        'Cada recomendação diz o que o jogo tem em comum com o seu gosto: gêneros, temas e etiquetas.',
      ),
    ).toBeInTheDocument();
    expect(
      panels.getByText('Três modos: Mais conhecidos, Só pelo seu gosto e Fora do óbvio.'),
    ).toBeInTheDocument();
    expect(
      panels.getByText('A ficha de cada jogo responde, com as plataformas e as lojas.'),
    ).toBeInTheDocument();
  });

  it('o painel "Com motivo." traz os termos reais do exemplo, só como ilustração', () => {
    render(<HomeProofs />);

    const term = screen.getByText('Plataforma de Precisão');
    expect(term.closest('[aria-hidden="true"]')).toHaveTextContent(
      'Plataforma de PrecisãoPlataforma 2DDifícil',
    );
  });
});

describe('commonTerms', () => {
  it('dá os termos mais frequentes do exemplo, do mais ao menos frequente', () => {
    expect(commonTerms(HOME_EXAMPLE_GAMES, 3).map(({ name }) => name)).toEqual([
      'Plataforma de Precisão',
      'Plataforma 2D',
      'Difícil',
    ]);
  });
});

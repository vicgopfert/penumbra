import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { INDIE_RULES } from '@/features/how-it-works/rules';
import { HOW_IT_WORKS_SECTIONS } from '@/features/how-it-works/sections';
import { DISCOVERY_MODE_TEXTS } from '@/features/recommendations/modes';
import HowItWorksPage from './page';

describe('Como funciona', () => {
  it('abre com o título e um sumário que leva a cada seção', () => {
    render(<HowItWorksPage />);

    expect(screen.getByRole('heading', { level: 1, name: 'Como funciona' })).toBeInTheDocument();
    const contents = within(screen.getByRole('navigation', { name: 'Nesta página' }));
    for (const { id, title } of HOW_IT_WORKS_SECTIONS) {
      expect(contents.getByRole('link', { name: title })).toHaveAttribute('href', `#${id}`);
      expect(screen.getByRole('region', { name: title })).toHaveAttribute('id', id);
    }
  });

  it('lista as grandes empresas e os estúdios controlados do arquivo de critério', () => {
    render(<HowItWorksPage />);

    const companies = screen.getByRole('region', { name: 'Grandes empresas' });
    expect(
      within(companies).getByText(`Ver as ${INDIE_RULES.majorCompanies.length} empresas`),
    ).toBeInTheDocument();
    expect(within(companies).getByText('Nintendo')).toBeInTheDocument();

    const studios = screen.getByRole('region', { name: 'Estúdios controlados' });
    expect(
      within(studios).getByText(`Ver os ${INDIE_RULES.controlledStudios.length} estúdios`),
    ).toBeInTheDocument();
    expect(within(studios).getAllByRole('row')).toHaveLength(
      INDIE_RULES.controlledStudios.length + 1,
    );
  });

  it('mostra cada exceção com motivo e a fonte como link', () => {
    render(<HowItWorksPage />);

    const overrides = screen.getByRole('region', { name: 'Exceções' });
    for (const { game, reason, source } of [
      ...INDIE_RULES.alwaysInclude,
      ...INDIE_RULES.alwaysExclude,
    ]) {
      expect(within(overrides).getByRole('heading', { name: game })).toBeInTheDocument();
      expect(within(overrides).getByText(reason)).toBeInTheDocument();
      expect(
        within(overrides).getByRole('link', { name: `Fonte sobre ${game} (abre em nova aba)` }),
      ).toHaveAttribute('href', source);
    }
  });

  it('explica os modos com os mesmos nomes e frases do seletor', () => {
    render(<HowItWorksPage />);

    const recommendations = screen.getByRole('region', { name: 'Como a lista é montada' });
    for (const { name, description } of DISCOVERY_MODE_TEXTS) {
      expect(within(recommendations).getByText(`${name}.`)).toBeInTheDocument();
      expect(within(recommendations).getByText(description, { exact: false })).toBeInTheDocument();
    }
  });

  it('diz que a lista principal só tem jogáveis e onde ficam os anunciados', () => {
    render(<HowItWorksPage />);

    const recommendations = screen.getByRole('region', { name: 'Como a lista é montada' });
    expect(
      within(recommendations).getByText(/só tem jogos que você já pode jogar/),
    ).toBeInTheDocument();
    expect(
      within(recommendations).getByText(/“Em breve no seu gosto”, logo abaixo/),
    ).toBeInTheDocument();
  });

  it('explica o piso de qualidade e a pérola escondida (B-109)', () => {
    render(<HowItWorksPage />);

    const recommendations = screen.getByRole('region', { name: 'Como a lista é montada' });
    expect(
      within(recommendations).getByText(/a nota ajustada precisa chegar a 40% de positivas/),
    ).toBeInTheDocument();
    expect(
      within(recommendations).getByText(
        /os anunciados e os que não estão na Steam não são cortados/,
      ),
    ).toBeInTheDocument();
    expect(
      within(recommendations).getByText(
        /“Pérola escondida” marca o jogo que só entrou por causa do modo/,
      ),
    ).toHaveTextContent('80% ou mais de análises positivas, também na nota ajustada');
    expect(within(recommendations).queryByText(/Pouco conhecido”/)).not.toBeInTheDocument();
  });

  it('diz de onde vêm as análises da Steam e o mínimo para a porcentagem', () => {
    render(<HowItWorksPage />);

    const title = HOW_IT_WORKS_SECTIONS.find(({ id }) => id === 'dados')!.title;
    const sources = within(screen.getByRole('region', { name: title }));
    expect(sources.getByText('Análises da Steam:')).toBeInTheDocument();
    expect(
      sources.getByText(/abaixo de 10 análises, aparece só “Poucas análises”/),
    ).toHaveTextContent('As análises também decidem o piso de qualidade e a pérola escondida');
  });

  it('diz de onde vêm a situação e a precisão da data', () => {
    render(<HowItWorksPage />);

    const title = HOW_IT_WORKS_SECTIONS.find(({ id }) => id === 'dados')!.title;
    const sources = within(screen.getByRole('region', { name: title }));
    expect(sources.getByText('Situação e data de lançamento:')).toBeInTheDocument();
    expect(sources.getByText(/quando a loja da Steam o mostra assim/)).toBeInTheDocument();
  });
});

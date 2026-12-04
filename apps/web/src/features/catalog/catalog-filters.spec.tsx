import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { CatalogFilters, type CatalogFilterOptions } from './catalog-filters';
import { parseCatalogParams, type CatalogSearchParams } from './search-params';

vi.mock('next/form', () => import('@/test/next-form'));

const options: CatalogFilterOptions = {
  platforms: [
    { slug: 'win', name: 'PC', gameCount: 22734 },
    { slug: 'ps5', name: 'PS5', gameCount: 2581 },
  ],
  genres: [
    { slug: 'adventure', name: 'Aventura', gameCount: 10922 },
    { slug: 'puzzle', name: 'Quebra-cabeça', gameCount: 3607 },
  ],
  themes: [{ slug: 'horror', name: 'Terror', gameCount: 1500 }],
  tags: [
    { slug: 'action-rpg', name: 'RPG de Ação', gameCount: 900 },
    { slug: 'difficult', name: 'Difícil', gameCount: 2100, aliases: ['Impiedoso'] },
    { slug: 'metroidvania', name: 'Metroidvania', gameCount: 700 },
  ],
  countries: [{ code: 'BR', name: 'Brasil', gameCount: 251 }],
};

function renderFilters(params: CatalogSearchParams = {}, filterOptions = options) {
  const parsed = parseCatalogParams(params);
  if (!parsed.ok) throw new Error(parsed.errors.join(' '));
  return render(<CatalogFilters query={parsed.query} options={filterOptions} />);
}

const group = (name: string) => screen.getByRole('group', { name: new RegExp(`^${name}`) });

describe('CatalogFilters', () => {
  it('é um formulário GET para o próprio catálogo', () => {
    const { container } = renderFilters();

    const form = container.querySelector('form');
    expect(form).toHaveAttribute('action', '/catalogo');
    expect(form).not.toHaveAttribute('method');
  });

  it('lista as opções com a contagem de jogos e o país não informado', () => {
    renderFilters();

    expect(
      within(group('Gênero')).getByRole('checkbox', { name: 'Aventura (10.922)' }),
    ).toHaveAttribute('name', 'genre');
    expect(
      within(group('País do estúdio')).getByRole('checkbox', { name: 'Não informado' }),
    ).toHaveAttribute('value', 'unknown');
  });

  it('a plataforma vem logo depois da busca, com a contagem de jogos', () => {
    const { container } = renderFilters();

    const legends = [...container.querySelectorAll('summary')].map(
      (summary) => summary.textContent,
    );
    expect(legends[0]).toBe('Plataforma');
    expect(
      within(group('Plataforma')).getByRole('checkbox', { name: 'PS5 (2.581)' }),
    ).toHaveAttribute('name', 'platform');
  });

  it('sem as opções de plataforma, o filtro não aparece', () => {
    renderFilters({}, { ...options, platforms: [] });

    expect(screen.queryByRole('group', { name: /^Plataforma/ })).not.toBeInTheDocument();
    expect(group('Gênero')).toBeInTheDocument();
  });

  it('vem preenchido com os filtros da URL', () => {
    renderFilters({
      q: 'knight',
      platform: ['ps5'],
      genre: ['puzzle'],
      tag: ['metroidvania'],
      country: 'br',
      status: 'upcoming',
      portuguese: 'no',
      sort: 'name',
    });

    expect(screen.getByRole('checkbox', { name: 'PS5 (2.581)' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'PC (22.734)' })).not.toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Quebra-cabeça (3.607)' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Aventura (10.922)' })).not.toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Brasil (251)' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Metroidvania (700)' })).toBeChecked();
    expect(within(group('Situação')).getByRole('radio', { name: 'Em breve' })).toBeChecked();
    expect(within(group('Situação')).getByRole('radio', { name: 'Todas' })).not.toBeChecked();
    expect(within(group('Português')).getByRole('radio', { name: 'Sem português' })).toBeChecked();
  });

  it('abre só os grupos que têm algo marcado', () => {
    const { container } = renderFilters({ theme: 'horror' });

    const open = [...container.querySelectorAll('details[open] summary')].map(
      (summary) => summary.textContent,
    );
    expect(open).toHaveLength(1);
    expect(open[0]).toMatch(/^Tema/);
    expect(within(group('Tema')).getByRole('checkbox', { name: 'Terror (1.500)' })).toBeChecked();
  });

  it('a busca por nome esconde as outras etiquetas, sem acento nem maiúscula, e não vai na URL', async () => {
    const { container } = renderFilters({ tag: 'difficult' });
    const tags = group('Etiquetas');
    const search = screen.getByRole('searchbox', { name: 'Buscar etiqueta pelo nome' });

    await userEvent.type(search, 'acao');

    expect(within(tags).getByRole('checkbox', { name: 'RPG de Ação (900)' })).toBeVisible();
    expect(within(tags).queryByRole('checkbox', { name: 'Metroidvania (700)' })).toBeNull();
    // A marcada continua no formulário, mesmo escondida pela busca.
    expect(container.querySelector('input[name="tag"][value="difficult"]')).toBeChecked();
    expect(search).not.toHaveAttribute('name');
    await userEvent.clear(search);
    expect(within(tags).getAllByRole('checkbox')).toHaveLength(3);
  });

  it('a busca também encontra a etiqueta pelo nome de antes', async () => {
    renderFilters({ tag: 'metroidvania' });
    const tags = group('Etiquetas');

    await userEvent.type(
      screen.getByRole('searchbox', { name: 'Buscar etiqueta pelo nome' }),
      'impied',
    );

    expect(within(tags).getByRole('checkbox', { name: 'Difícil (2.100)' })).toBeVisible();
    expect(within(tags).queryByRole('checkbox', { name: 'RPG de Ação (900)' })).toBeNull();
  });

  it('situação e português são pílulas de opção única, com "Todas" e "Qualquer" vazios', () => {
    renderFilters();

    const status = within(group('Situação'));
    expect(status.getAllByRole('radio').map((radio) => radio.getAttribute('value'))).toEqual([
      '',
      'released',
      'early-access',
      'upcoming',
    ]);
    expect(status.getByRole('radio', { name: 'Acesso antecipado' })).toHaveAttribute(
      'value',
      'early-access',
    );
    expect(status.getByRole('radio', { name: 'Todas' })).toBeChecked();
    expect(within(group('Português')).getByRole('radio', { name: 'Qualquer' })).toBeChecked();
  });

  it('o título de um grupo diz quantos estão marcados', () => {
    const { container } = renderFilters({ genre: ['puzzle', 'adventure'] });

    const summary = [...container.querySelectorAll('summary')].find((item) =>
      item.textContent?.startsWith('Gênero'),
    );
    expect(summary).toHaveTextContent('Gênero2, 2 marcados');
  });

  it('o painel tem o formulário com id, para a busca e a ordem se ligarem a ele', () => {
    const { container } = renderFilters();

    expect(container.querySelector('aside')).toHaveAttribute('popover', 'auto');
    expect(container.querySelector('form')).toHaveAttribute('id', 'catalog-filters');
    expect(screen.getByRole('button', { name: 'Fechar filtros' })).toHaveAttribute(
      'popovertarget',
      'catalog-filters-panel',
    );
  });

  it('não leva a página: filtrar de novo volta para a primeira', () => {
    const { container } = renderFilters({ page: '3' });

    expect(container.querySelector('[name="page"]')).not.toBeInTheDocument();
  });

  it('limpar filtros leva ao catálogo sem parâmetros', () => {
    renderFilters({ genre: 'puzzle' });

    expect(screen.getByRole('link', { name: 'Limpar filtros' })).toHaveAttribute(
      'href',
      '/catalogo',
    );
  });
});

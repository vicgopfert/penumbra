import { screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { sampleCollection, sampleGame } from '@/test/catalog';
import { apiError, stubFetch } from '@/test/fetch';
import { renderAwaitingData } from '@/test/render';
import CatalogPage from './page';

vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/navigation')>()),
  useRouter: () => ({ refresh: vi.fn() }),
}));

vi.mock('next/form', () => import('@/test/next-form'));

const page = (items = [sampleGame()], total = items.length, pageNumber = 1) => ({
  items,
  page: pageNumber,
  pageSize: 24,
  total,
  totalPages: Math.ceil(total / 24),
});

function stubCatalog(
  games: ReturnType<typeof page>,
  collections = () => Response.json([sampleCollection()]),
  platforms = () => Response.json([{ slug: 'ps5', name: 'PS5', gameCount: 2581 }]),
) {
  return stubFetch((path) => {
    if (path.startsWith('/api/games')) return Response.json(games);
    if (path === '/api/collections') return collections();
    if (path === '/api/platforms') return platforms();
    if (path.startsWith('/api/countries')) return Response.json([]);
    return Response.json([{ slug: 'puzzle', name: 'Quebra-cabeça', gameCount: 3607 }]);
  });
}

const renderPage = async (searchParams: Record<string, string | string[]> = {}) =>
  renderAwaitingData(await CatalogPage({ searchParams: Promise.resolve(searchParams) }));

describe('CatalogPage', () => {
  it('repassa os filtros da URL à API e mostra os jogos com o total', async () => {
    const fetchMock = stubCatalog(page([sampleGame()], 30));

    await renderPage({
      genre: 'puzzle',
      portuguese: 'yes',
      country: 'br',
      platform: ['ps5', 'switch'],
      page: '',
    });

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/games?platform=ps5&platform=switch&genre=puzzle&portuguese=yes&country=BR',
      expect.anything(),
    );
    expect(screen.getByRole('checkbox', { name: 'PS5 (2.581)' })).toBeChecked();
    expect(screen.getByText('30 jogos')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Celeste' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Filtros, 5 marcados' })).toHaveAttribute(
      'popovertarget',
      'catalog-filters-panel',
    );
    expect(screen.getByRole('link', { name: 'Remover filtro: PS5' })).toHaveAttribute(
      'href',
      '/catalogo?platform=switch&genre=puzzle&portuguese=yes&country=BR',
    );
    expect(screen.getByRole('link', { name: 'Próxima' })).toHaveAttribute(
      'href',
      '/catalogo?platform=ps5&platform=switch&genre=puzzle&portuguese=yes&country=BR&page=2',
    );
  });

  it('sem jogos, diz que nada atende e oferece limpar os filtros', async () => {
    stubCatalog(page([], 0));

    await renderPage({ genre: 'puzzle' });

    const results = within(screen.getByRole('region', { name: 'Resultados' }));
    expect(results.getByText(/Nenhum jogo com esses filtros/)).toBeInTheDocument();
    // Limpar filtros aparece na barra dos filtros ativos, no estado vazio e no pé do painel.
    expect(
      within(results.getByRole('group', { name: 'Filtros ativos' })).getByRole('link', {
        name: 'Limpar filtros',
      }),
    ).toHaveAttribute('href', '/catalogo');
    expect(results.getAllByRole('link', { name: 'Limpar filtros' })).toHaveLength(2);
    expect(
      within(screen.getByRole('complementary', { name: 'Filtros' })).getByRole('link', {
        name: 'Limpar filtros',
      }),
    ).toHaveAttribute('href', '/catalogo');
  });

  it('página além do fim leva de volta à primeira', async () => {
    stubCatalog(page([], 30, 9));

    await renderPage({ genre: 'puzzle', page: '9' });

    expect(screen.getByRole('link', { name: 'Voltar para a primeira página' })).toHaveAttribute(
      'href',
      '/catalogo?genre=puzzle',
    );
    expect(screen.queryByRole('navigation', { name: 'Paginação' })).not.toBeInTheDocument();
  });

  it('URL inválida mostra o problema sem buscar jogos', async () => {
    const fetchMock = stubCatalog(page());

    await renderPage({ page: 'abc' });

    expect(screen.getByRole('alert')).toHaveTextContent('Página: A página deve ser um número.');
    expect(fetchMock).not.toHaveBeenCalled();
    expect(screen.getByRole('searchbox', { name: 'Buscar pelo nome' })).toBeInTheDocument();
  });

  it('se as opções de plataforma falharem, o catálogo continua sem esse filtro', async () => {
    stubCatalog(page([sampleGame()], 30), undefined, () => apiError(404, 'Não encontrado'));

    await renderPage();

    expect(screen.getByText('30 jogos')).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: /^Plataforma/ })).not.toBeInTheDocument();
    expect(screen.getByRole('group', { name: /^Gênero/ })).toBeInTheDocument();
  });

  it('se a API falhar, avisa que o servidor está acordando, fora do índice dos buscadores', async () => {
    stubFetch(() => {
      throw new TypeError('fetch failed');
    });

    await renderPage({ genre: 'puzzle' });

    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('Não foi possível carregar o catálogo');
    expect(alert).toHaveTextContent('O servidor está acordando');
    // Só depois das tentativas automáticas o link aparece (/catalogo?genre=puzzle).
    expect(screen.queryByRole('link', { name: 'Tentar de novo' })).not.toBeInTheDocument();
    expect(document.head.querySelector('meta[name="robots"][content="noindex"]')).not.toBeNull();
  });
});

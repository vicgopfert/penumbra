import type { CollectionDetail } from '@indie/contracts';
import { screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { sampleCollection, sampleCollectionDetail, sampleGame } from '@/test/catalog';
import { apiError, stubFetch } from '@/test/fetch';
import { renderAwaitingData } from '@/test/render';
import CollectionPage, { generateMetadata } from './page';

const NOT_FOUND = 'NEXT_NOT_FOUND';
vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn() }),
  notFound: () => {
    throw new Error(NOT_FOUND);
  },
}));

const props = (page?: string | string[], slug = 'brasil') => ({
  params: Promise.resolve({ slug }),
  searchParams: Promise.resolve(page === undefined ? {} : { page }),
});

const stubCollection = (detail: CollectionDetail) => stubFetch(() => Response.json(detail));

const renderPage = async (page?: string | string[], slug?: string) =>
  renderAwaitingData(await CollectionPage(props(page, slug)));

const games = (count: number) =>
  Array.from({ length: count }, (_, i) => sampleGame({ slug: `jogo-${i}`, name: `Jogo ${i}` }));

describe('CollectionPage', () => {
  it('busca a coleção pelo slug e mostra o nome, a descrição, a contagem e os jogos', async () => {
    const fetchMock = stubCollection(sampleCollectionDetail(games(2)));

    await renderPage();

    expect(fetchMock).toHaveBeenCalledWith('/api/collections/brasil', expect.anything());
    expect(screen.getByRole('heading', { level: 1, name: 'Brasil' })).toBeInTheDocument();
    expect(
      screen.getByText('Folclore, povos originários, história e cotidiano do Brasil.'),
    ).toBeInTheDocument();
    expect(screen.getByText('2 jogos')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Jogo 1' })).toHaveAttribute('href', '/jogos/jogo-1');
    expect(screen.getByRole('link', { name: 'Todas as coleções' })).toHaveAttribute(
      'href',
      '/colecoes',
    );
    expect(screen.queryByRole('navigation', { name: 'Paginação' })).not.toBeInTheDocument();
  });

  it('pede a página da URL e liga a anterior e a próxima', async () => {
    const fetchMock = stubCollection(sampleCollectionDetail(games(24), { page: 2, total: 60 }));

    await renderPage('2');

    expect(fetchMock).toHaveBeenCalledWith('/api/collections/brasil?page=2', expect.anything());
    const pagination = screen.getByRole('navigation', { name: 'Paginação' });
    expect(within(pagination).getByText('Página 2 de 3')).toBeInTheDocument();
    expect(screen.getByText('60 jogos').parentElement).toHaveTextContent('60 jogos•Página 2 de 3');
    expect(screen.getByRole('link', { name: 'Anterior' })).toHaveAttribute(
      'href',
      '/colecoes/brasil',
    );
    expect(screen.getByRole('link', { name: 'Próxima' })).toHaveAttribute(
      'href',
      '/colecoes/brasil?page=3',
    );
  });

  it.each([['abc'], ['0'], [['2', '3']]])(
    'página inválida (%j) mostra a primeira',
    async (page) => {
      const fetchMock = stubCollection(sampleCollectionDetail());

      await renderPage(page);

      expect(fetchMock).toHaveBeenCalledWith('/api/collections/brasil', expect.anything());
      expect(screen.getByRole('link', { name: 'Celeste' })).toBeInTheDocument();
    },
  );

  it('página além da última leva de volta à primeira', async () => {
    stubCollection(sampleCollectionDetail([], { page: 9, total: 30 }));

    await renderPage('9');

    expect(screen.getByRole('link', { name: 'Voltar para a primeira página' })).toHaveAttribute(
      'href',
      '/colecoes/brasil',
    );
  });

  it('coleção inexistente vai para a página de não encontrada', async () => {
    stubFetch(() => apiError(404, 'Coleção não encontrada.'));

    await expect(CollectionPage(props(undefined, 'nao-existe'))).rejects.toThrow(NOT_FOUND);
  });

  it('se a API falhar, avisa que o servidor está acordando, fora do índice dos buscadores', async () => {
    stubFetch(() => {
      throw new TypeError('fetch failed');
    });

    await renderPage('2');

    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('Não foi possível carregar a coleção');
    expect(alert).toHaveTextContent('O servidor está acordando');
    // Só depois das tentativas automáticas o link aparece (/colecoes/brasil?page=2).
    expect(screen.queryByRole('link', { name: 'Tentar de novo' })).not.toBeInTheDocument();
    expect(document.head.querySelector('meta[name="robots"][content="noindex"]')).not.toBeNull();
  });

  it('o título da aba é o nome da coleção, e a descrição vai nos metadados', async () => {
    stubCollection(sampleCollectionDetail());

    expect(await generateMetadata(props())).toEqual({
      title: 'Brasil',
      description: 'Folclore, povos originários, história e cotidiano do Brasil.',
      alternates: { canonical: '/colecoes/brasil' },
    });
  });

  it('a partir da página 2, o canonical é a própria página', async () => {
    stubCollection(sampleCollectionDetail([sampleGame()], { page: 2, total: 30 }));

    const metadata = await generateMetadata(props('2'));

    expect(metadata.alternates).toEqual({ canonical: '/colecoes/brasil?page=2' });
  });

  describe('Outras coleções', () => {
    const curation = [
      'brasil',
      'japao',
      'mitologia-nordica',
      'mitologia-grega',
      'folclore-eslavo',
    ].map((slug) => sampleCollection({ slug, name: `Coleção ${slug}` }));
    const stubWithList = (list: Response) =>
      stubFetch((path) =>
        path === '/api/collections' ? list : Response.json(sampleCollectionDetail(games(2))),
      );

    it('mostra as seguintes na ordem da curadoria (até 5), voltando ao começo, sem a atual', async () => {
      stubWithList(Response.json(curation));

      await renderPage(undefined, 'mitologia-grega');

      const section = screen.getByRole('region', { name: 'Outras coleções' });
      const names = within(section)
        .getAllByRole('heading', { level: 3 })
        .map((heading) => heading.textContent);
      expect(names).toEqual([
        'Coleção folclore-eslavo',
        'Coleção brasil',
        'Coleção japao',
        'Coleção mitologia-nordica',
      ]);
      expect(within(section).getByRole('link', { name: 'Ver todas as coleções' })).toHaveAttribute(
        'href',
        '/colecoes',
      );
    });

    it('some, sem aviso, se a lista de coleções falhar', async () => {
      stubWithList(apiError(500, 'Erro interno.'));

      await renderPage();

      expect(screen.getByRole('heading', { level: 1, name: 'Brasil' })).toBeInTheDocument();
      expect(screen.queryByRole('region', { name: 'Outras coleções' })).not.toBeInTheDocument();
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });
  });

  it('o mosaico do topo é decorativo: um canvas fora da árvore de acessibilidade, sem imagens', async () => {
    stubCollection(sampleCollectionDetail(games(3)));

    const { container } = await renderPage();

    const mosaic = container
      .querySelector('#collection-title')
      ?.closest('section')?.firstElementChild;
    expect(mosaic).toHaveAttribute('aria-hidden', 'true');
    expect(mosaic?.querySelector('canvas')).not.toBeNull();
    expect(mosaic?.querySelectorAll('img')).toHaveLength(0);
  });
});

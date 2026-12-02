import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { sampleCollection } from '@/test/catalog';
import { apiError, sampleUser, stubFetch } from '@/test/fetch';
import { sampleRecommendationOverview } from '@/test/recommendations';
import HomePage from './page';

let cookieNames: string[] = [];

vi.mock('next/headers', () => ({
  cookies: () => Promise.resolve({ has: (name: string) => cookieNames.includes(name) }),
}));

vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/navigation')>()),
  useRouter: () => ({ refresh: vi.fn() }),
}));

const COLLECTIONS = ['brasil', 'japao', 'egito-antigo', 'mundo-celta', 'nordico'].map((slug) =>
  sampleCollection({ slug, name: slug, coverImageIds: ['co1', 'co2', 'co3', 'co4'] }),
);

async function renderHome() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const page = await HomePage();
  await act(() => {
    render(<QueryClientProvider client={queryClient}>{page}</QueryClientProvider>);
    return Promise.resolve();
  });
}

const section = (name: string) => screen.getByRole('region', { name });

beforeEach(() => {
  cookieNames = [];
});

afterEach(() => vi.unstubAllGlobals());

describe('Página inicial', () => {
  it('abre com a proposta de valor e as duas chamadas, e as três provas vêm abaixo', async () => {
    stubFetch(() => Response.json(COLLECTIONS));
    await renderHome();

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'Descubra indies parecidos com os que você gosta, sabendo por quê e escolhendo o quanto fugir do óbvio',
    );
    const proofs = within(section('Por que a Penumbra'));
    expect(proofs.getByText(/Cada recomendação diz o que o jogo tem em comum/)).toBeInTheDocument();
    expect(
      proofs.getByText(/Três modos: Mais conhecidos, Só pelo seu gosto e Fora do óbvio\./),
    ).toBeInTheDocument();
    expect(proofs.getByText(/A ficha de cada jogo responde/)).toBeInTheDocument();
    const top = within(screen.getByRole('region', { name: /^Descubra indies/ }));
    expect(top.getByRole('link', { name: 'Experimentar com 3 jogos ou gostos' })).toHaveAttribute(
      'href',
      '/experimentar',
    );
    expect(top.getByRole('link', { name: 'Ver o catálogo' })).toHaveAttribute('href', '/catalogo');
    expect(
      top.getByText(
        'Sem conta. Escolha de 3 a 10 jogos ou gostos e veja a lista, com o motivo de cada jogo.',
      ),
    ).toBeInTheDocument();
  });

  it('sem o cookie da sessão, mostra o exemplo fixo sem perguntar nada à API além das coleções', async () => {
    const fetchMock = stubFetch(() => Response.json(COLLECTIONS));
    await renderHome();

    const example = within(section('Um exemplo real'));
    expect(
      example.getByText(
        'Exemplo: jogos parecidos com Celeste e o que eles têm em comum. Com uma conta, a lista é montada com o seu gosto.',
      ),
    ).toBeInTheDocument();
    const games = example.getAllByRole('listitem');
    expect(games).toHaveLength(5);
    expect(example.getByRole('link', { name: 'Wings of Vi' })).toHaveAttribute(
      'href',
      '/jogos/wings-of-vi',
    );
    expect(games[0]).toHaveTextContent('Em comum: Plataforma de Precisão, Difícil, Plataforma');
    expect(example.getByRole('link', { name: 'Ver a ficha de Celeste' })).toHaveAttribute(
      'href',
      '/jogos/celeste',
    );
    expect(example.queryByRole('link', { name: 'Celeste' })).toBeNull();
    expect(example.getByText('Todos têm Plataforma de Precisão')).toBeInTheDocument();
    expect(fetchMock.mock.calls.map(([path]) => path)).toEqual([
      expect.stringMatching(/\/api\/collections$/),
    ]);
  });

  it('mostra só as 4 primeiras coleções, com a contagem e 3 capas, sem a descrição', async () => {
    stubFetch(() => Response.json(COLLECTIONS));
    await renderHome();

    const collections = within(section('Explore por cultura'));
    const titles = collections.getAllByRole('heading', { level: 3 });
    expect(titles.map((title) => title.textContent)).toEqual([
      'brasil',
      'japao',
      'egito-antigo',
      'mundo-celta',
    ]);
    expect(collections.getAllByText('29 jogos')).toHaveLength(4);
    expect(section('Explore por cultura').querySelectorAll('img')).toHaveLength(12);
    expect(collections.queryByText(COLLECTIONS[0]!.description)).toBeNull();
    expect(collections.getByRole('link', { name: 'Ver todas as coleções' })).toHaveAttribute(
      'href',
      '/colecoes',
    );
  });

  it('sem as coleções, avisa na seção, sem tirar a página do índice', async () => {
    stubFetch(() => apiError(503, 'Fora do ar'));
    await renderHome();

    expect(section('Explore por cultura')).toHaveTextContent(
      'Não foi possível carregar as coleções',
    );
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
    expect(document.head.querySelector('meta[name="robots"][content="noindex"]')).toBeNull();
  });

  it('com o cookie da sessão, a amostra e a chamada vêm da conta', async () => {
    cookieNames = ['sid'];
    stubFetch((path) => {
      if (path === '/api/auth/me') {
        return Response.json({ ...sampleUser, onboardingCompletedAt: '2026-10-27T12:10:00.000Z' });
      }
      if (path.startsWith('/api/recommendations')) {
        return Response.json(sampleRecommendationOverview());
      }
      return Response.json(COLLECTIONS);
    });
    await renderHome();

    expect(await screen.findByRole('link', { name: 'Ver minhas recomendações' })).toHaveAttribute(
      'href',
      '/recomendacoes',
    );
    expect(await screen.findByRole('link', { name: 'Celeste' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Um exemplo real' })).toBeNull();
    expect(screen.queryByText(/^Sem conta./)).toBeNull();
  });

  it('continua com o WebSite do JSON-LD', async () => {
    stubFetch(() => Response.json(COLLECTIONS));
    await renderHome();

    const script = document.querySelector('script[type="application/ld+json"]');
    expect(JSON.parse(script!.textContent)).toMatchObject({ '@type': 'WebSite' });
  });
});

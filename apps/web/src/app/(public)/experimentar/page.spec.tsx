import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiError, stubFetch } from '@/test/fetch';
import TryPage from './page';

vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/navigation')>()),
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
}));

const OPTIONS = {
  genres: [{ slug: 'platform', name: 'Plataforma', gameCount: 8 }],
  themes: [{ slug: 'horror', name: 'Terror', gameCount: 5 }],
  tags: [],
};

async function renderPage() {
  const page = await TryPage();
  await act(() => {
    render(
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        {page}
      </QueryClientProvider>,
    );
    return Promise.resolve();
  });
}

afterEach(() => vi.unstubAllGlobals());

describe('Página do experimentar', () => {
  it('explica que nada é gravado e mostra os gostos das opções públicas', async () => {
    const fetchMock = stubFetch((path) =>
      path === '/api/auth/me' ? apiError(401, 'Sessão ausente') : Response.json(OPTIONS),
    );
    await renderPage();

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Experimente sem conta');
    expect(
      screen.getByText(/Nada é gravado: a lista é montada só para esta visita\./),
    ).toBeInTheDocument();
    expect(await screen.findByLabelText('Plataforma')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith('/api/preferences/options', expect.anything());
  });

  it('sem as opções, avisa que o servidor está acordando', async () => {
    stubFetch(() => apiError(503, 'Fora do ar'));
    await renderPage();

    expect(screen.getByRole('alert')).toHaveTextContent('Não foi possível carregar as opções');
  });
});

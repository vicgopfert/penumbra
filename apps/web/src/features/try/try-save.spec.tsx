import type { User } from '@indie/contracts';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { sampleUser } from '@/test/fetch';
import { renderWithQuery } from '@/test/render';
import { readStoredSelection, storeSelection, type TrySelection } from './choices';
import { SaveChoicesView } from './save-choices-view';
import { TrySave } from './try-save';

const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => router }));
vi.mock('@/features/metrics/tracker', () => ({ track: vi.fn() }));

const SELECTION: TrySelection = {
  games: [{ slug: 'celeste', name: 'Celeste' }],
  genres: ['platform', 'puzzle'],
  themes: [],
  tags: [],
};

const onboarded: User = { ...sampleUser, onboardingCompletedAt: '2026-10-27T12:10:00.000Z' };

// A sessão `user` (null responde 401); `save` responde o PUT das escolhas e guarda o corpo.
function stubAccount(
  user: User | null,
  save: () => Response = () => new Response(null, { status: 204 }),
) {
  const saved: unknown[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn((path: string, init?: RequestInit) =>
      Promise.resolve().then(() => {
        if (path === '/api/me/onboarding/choices') {
          saved.push(JSON.parse(init?.body as string));
          return save();
        }
        if (path === '/api/auth/me') {
          return user
            ? Response.json(user)
            : Response.json(
                { statusCode: 401, error: 'Erro', message: 'Sessão ausente', requestId: 'r' },
                { status: 401 },
              );
        }
        return Response.json({});
      }),
    ),
  );
  return saved;
}

const conflict = () =>
  Response.json(
    {
      statusCode: 409,
      error: 'Conflict',
      message: 'Esta conta já tem gostos escolhidos; as escolhas da prévia não foram salvas.',
      requestId: 'r',
    },
    { status: 409 },
  );

beforeEach(() => {
  sessionStorage.clear();
  router.push.mockReset();
  router.replace.mockReset();
});
afterEach(() => vi.unstubAllGlobals());

describe('TrySave', () => {
  it('com conta sem a partida a frio, grava direto as escolhas e vai às recomendações', async () => {
    const saved = stubAccount(sampleUser);
    renderWithQuery(<TrySave selection={SELECTION} />);

    await userEvent.setup().click(await screen.findByRole('button', { name: 'Salvar e ver tudo' }));

    await waitFor(() => expect(router.push).toHaveBeenCalledWith('/recomendacoes'));
    expect(saved).toEqual([
      { games: ['celeste'], genres: ['platform', 'puzzle'], themes: [], tags: [] },
    ]);
  });

  it('com a partida a frio concluída, não salva e leva às recomendações da conta', async () => {
    stubAccount(onboarded);
    renderWithQuery(<TrySave selection={SELECTION} />);

    expect(await screen.findByRole('link', { name: 'Ver minhas recomendações' })).toHaveAttribute(
      'href',
      '/recomendacoes',
    );
    expect(screen.getByText('Estas escolhas não mudam a sua conta.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Salvar e ver tudo' })).toBeNull();
  });
});

describe('SaveChoicesView', () => {
  it('depois do cadastro, grava as escolhas da aba, apaga-as e segue para as recomendações', async () => {
    const saved = stubAccount(sampleUser);
    storeSelection(SELECTION);
    renderWithQuery(<SaveChoicesView />);

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/recomendacoes'));
    expect(saved).toHaveLength(1);
    expect(readStoredSelection()).toBeNull();
  });

  it('com a partida a frio já concluída, avisa que não salvou e descarta as escolhas', async () => {
    stubAccount(onboarded, conflict);
    storeSelection(SELECTION);
    renderWithQuery(<SaveChoicesView />);

    expect(
      await screen.findByText(
        'Esta conta já tem gostos escolhidos; as escolhas da prévia não foram salvas.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ver minhas recomendações' })).toBeInTheDocument();
    expect(readStoredSelection()).toBeNull();
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('sem escolhas na aba, oferece experimentar de novo', async () => {
    const saved = stubAccount(sampleUser);
    renderWithQuery(<SaveChoicesView />);

    expect(await screen.findByRole('link', { name: 'Experimentar de novo' })).toHaveAttribute(
      'href',
      '/experimentar',
    );
    expect(saved).toEqual([]);
  });
});

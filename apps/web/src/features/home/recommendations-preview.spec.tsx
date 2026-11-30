import type { User } from '@indie/contracts';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { track } from '@/features/metrics/tracker';
import { sampleGame } from '@/test/catalog';
import { apiError, sampleUser, stubFetch } from '@/test/fetch';
import { sampleRecommendation, sampleRecommendationOverview } from '@/test/recommendations';
import { renderWithQuery } from '@/test/render';
import { AccountCall } from './account-call';
import { RecommendationsPreview } from './recommendations-preview';

vi.mock('@/features/metrics/tracker', () => ({ track: vi.fn() }));

const onboarded: User = { ...sampleUser, onboardingCompletedAt: '2026-10-27T12:10:00.000Z' };

const FIVE = ['a', 'b', 'c', 'd', 'e'].map((slug, i) =>
  sampleRecommendation({
    game: sampleGame({
      slug,
      name: `Jogo ${slug}`,
      releaseStatus: i === 0 ? 'UPCOMING' : 'RELEASED',
    }),
    lowKnown: i === 1,
  }),
);

// Uma API com a sessão `user` (null responde 401); `overview` responde a visão geral.
function stubAccount(user: User | null, overview: () => Response = () => Response.json({})) {
  return stubFetch((path) => {
    if (path === '/api/auth/me') {
      return user ? Response.json(user) : apiError(401, 'Sessão ausente ou expirada');
    }
    return overview();
  });
}

const preview = () => within(screen.getByRole('region'));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.mocked(track).mockClear();
});

describe('RecommendationsPreview', () => {
  it('com a sessão vencida, mostra o exemplo fixo', async () => {
    stubAccount(null);
    renderWithQuery(<RecommendationsPreview />);

    expect(await screen.findByRole('heading', { name: 'Um exemplo real' })).toBeInTheDocument();
  });

  it('sem a partida a frio, convida a escolher os gostos, sem pedir as recomendações', async () => {
    const fetchMock = stubAccount(sampleUser);
    renderWithQuery(<RecommendationsPreview />);

    expect(await screen.findByRole('link', { name: 'Escolher meus gostos' })).toHaveAttribute(
      'href',
      '/boas-vindas',
    );
    expect(fetchMock.mock.calls.map(([path]) => path)).toEqual(['/api/auth/me']);
  });

  it('mostra os 5 jogos da principal com os selos, o modo e o link para a página completa', async () => {
    stubAccount(onboarded, () => Response.json(sampleRecommendationOverview({ items: FIVE })));
    renderWithQuery(<RecommendationsPreview />);

    expect(await screen.findByRole('link', { name: 'Jogo a' })).toBeInTheDocument();
    const items = preview().getAllByRole('listitem');
    expect(items).toHaveLength(5);
    expect(items[0]).toHaveTextContent('Em breve');
    expect(items[1]).toHaveTextContent('Pouco conhecido');
    expect(items[2]).not.toHaveTextContent(/Em breve|Pouco conhecido/);
    expect(preview().getByText('Modo: Só pelo seu gosto.')).toBeInTheDocument();
    expect(preview().getByRole('link', { name: 'Ver todas as recomendações' })).toHaveAttribute(
      'href',
      '/recomendacoes',
    );
  });

  it('com a lista de populares, explica por quê no lugar do modo', async () => {
    stubAccount(onboarded, () =>
      Response.json(sampleRecommendationOverview({ basis: 'popular', items: FIVE })),
    );
    renderWithQuery(<RecommendationsPreview />);

    expect(await screen.findByText(/Suas notas ainda não mostram/)).toBeInTheDocument();
    expect(screen.queryByText(/^Modo:/)).toBeNull();
  });

  it('com o perfil vazio, convida a escolher os gostos', async () => {
    stubAccount(onboarded, () =>
      Response.json(sampleRecommendationOverview({ basis: 'empty', items: [] })),
    );
    renderWithQuery(<RecommendationsPreview />);

    expect(await screen.findByRole('link', { name: 'Escolher meus gostos' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Ver todas as recomendações' })).toBeNull();
  });

  it('com o índice indisponível, mostra a mensagem da API e tenta de novo', async () => {
    let calls = 0;
    stubAccount(onboarded, () =>
      ++calls === 1
        ? apiError(503, 'Recomendações indisponíveis no momento.')
        : Response.json(sampleRecommendationOverview({ items: FIVE })),
    );
    renderWithQuery(<RecommendationsPreview />);

    expect(await screen.findByText('Recomendações indisponíveis no momento.')).toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole('button', { name: 'Tentar de novo' }));
    expect(await screen.findByRole('link', { name: 'Jogo a' })).toBeInTheDocument();
  });

  it('o clique num jogo vai como recomendação da principal, com a página inicial', async () => {
    stubAccount(onboarded, () => Response.json(sampleRecommendationOverview({ items: FIVE })));
    renderWithQuery(<RecommendationsPreview />);

    await userEvent.setup().click(await screen.findByRole('link', { name: 'Jogo c' }));

    expect(track).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: 'RECOMMENDATION_CLICK',
        game: 'c',
        list: 'MAIN',
        position: 3,
        page: 'HOME',
      }),
    );
  });

  it('o link para a página completa registra o destino', async () => {
    stubAccount(onboarded, () => Response.json(sampleRecommendationOverview({ items: FIVE })));
    renderWithQuery(<RecommendationsPreview />);

    await userEvent
      .setup()
      .click(await screen.findByRole('link', { name: 'Ver todas as recomendações' }));

    expect(track).toHaveBeenCalledWith({ kind: 'HOME_CLICK', target: 'RECOMMENDATIONS' });
  });
});

describe('AccountCall', () => {
  it.each([
    [onboarded, 'Ver minhas recomendações', '/recomendacoes'],
    [sampleUser, 'Escolher meus gostos', '/boas-vindas'],
    [null, 'Criar conta e escolher meus gostos', '/cadastrar?next=%2Frecomendacoes'],
  ])('leva ao próximo passo da conta (%#)', async (user, name, href) => {
    stubAccount(user);
    renderWithQuery(<AccountCall />);

    expect(await screen.findByRole('link', { name })).toHaveAttribute('href', href);
  });
});

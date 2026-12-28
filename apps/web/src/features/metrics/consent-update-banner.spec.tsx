import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SESSION_QUERY_KEY } from '@/features/auth/hooks';
import { apiError, sampleUser, stubFetch } from '@/test/fetch';
import { renderWithQuery } from '@/test/render';
import { ConsentUpdateBanner } from './consent-update-banner';

const consenting = (usageMetricsConsentVersion: number | null) => ({
  ...sampleUser,
  usageMetricsConsentAt: '2026-11-25T15:00:00.000Z',
  usageMetricsConsentVersion,
});

function renderBanner(user: typeof sampleUser | null) {
  stubFetch(() => (user ? Response.json(user) : apiError(401, 'Sessão ausente ou expirada')));
  return renderWithQuery(<ConsentUpdateBanner />);
}

const banner = () => screen.queryByRole('region', { name: 'Mudança nas métricas de uso' });

describe('ConsentUpdateBanner', () => {
  it('avisa quem deu a permissão ao texto anterior e leva à pergunta no perfil', async () => {
    renderBanner(consenting(1));

    const link = await screen.findByRole('link', { name: 'Ver o que mudou' });
    expect(link).toHaveAttribute('href', '/perfil#metricas-de-uso');
    expect(banner()).toHaveTextContent(
      'O texto das métricas de uso mudou: agora cita também as ações nos cards das recomendações.',
    );
  });

  it.each([
    ['sem sessão', null],
    ['sem a permissão', sampleUser],
    ['com a permissão ao texto atual', consenting(2)],
  ])('não aparece %s', async (_, user) => {
    const { queryClient } = renderBanner(user);

    await vi.waitFor(() =>
      expect(queryClient.getQueryState(SESSION_QUERY_KEY)?.status).toBe('success'),
    );
    expect(banner()).not.toBeInTheDocument();
  });

  it('some quando a sessão chega com a resposta', async () => {
    const { queryClient } = renderBanner(consenting(1));
    await screen.findByRole('link', { name: 'Ver o que mudou' });

    queryClient.setQueryData(SESSION_QUERY_KEY, consenting(2));

    await vi.waitFor(() => expect(banner()).not.toBeInTheDocument());
  });
});

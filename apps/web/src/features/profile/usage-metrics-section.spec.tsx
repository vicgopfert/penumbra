import { QueryClientProvider } from '@tanstack/react-query';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { SESSION_QUERY_KEY } from '@/features/auth/hooks';
import { apiError, sampleUser, stubFetch } from '@/test/fetch';
import { renderWithQuery } from '@/test/render';
import { UsageMetricsSection } from './usage-metrics-section';

const consenting = {
  ...sampleUser,
  usageMetricsConsentAt: '2026-11-25T15:00:00.000Z',
  usageMetricsConsentVersion: 2,
};
const outdated = { ...consenting, usageMetricsConsentVersion: 1 };
const question = () => screen.queryByRole('group', { name: /O texto das métricas de uso mudou/ });

describe('UsageMetricsSection', () => {
  it('liga a permissão e atualiza a sessão', async () => {
    const fetchMock = stubFetch(() => Response.json(consenting));
    const { queryClient } = renderWithQuery(<UsageMetricsSection user={sampleUser} />);
    expect(screen.getByText('Permissão desligada.')).toBeInTheDocument();

    await userEvent
      .setup()
      .click(
        screen.getByRole('checkbox', { name: 'Usar a minha conta nas métricas de uso (opcional)' }),
      );

    await waitFor(() => expect(queryClient.getQueryData(SESSION_QUERY_KEY)).toEqual(consenting));
    const [path, init] = fetchMock.mock.calls[0]!;
    expect([path, init?.method, init?.body]).toEqual([
      '/api/me',
      'PATCH',
      JSON.stringify({ usageMetricsConsent: true, usageMetricsConsentVersion: 2 }),
    ]);
    expect(question()).not.toBeInTheDocument();
  });

  describe('com a permissão dada ao texto anterior (B-107)', () => {
    it('pergunta de novo, com o que mudou, e diz que vale o texto anterior', () => {
      stubFetch(() => Response.json(consenting));
      renderWithQuery(<UsageMetricsSection user={outdated} />);

      expect(question()).toHaveAccessibleDescription(
        'Agora o texto cita também as ações nos cards das recomendações: o "Já joguei" (sem a nota), o "Não me interessa" e o "Desfazer". Até você responder, vale o texto que você aceitou, sem essas ações.',
      );
      expect(
        screen.getByText('Permissão ligada em 25 de novembro de 2026, para o texto anterior.'),
      ).toBeInTheDocument();
    });

    it('aceitar manda a versão do texto novo, tira a pergunta e leva o foco à caixa', async () => {
      const fetchMock = stubFetch(() => Response.json(consenting));
      renderWithQuery(<UsageMetricsSection user={outdated} />);

      await userEvent.setup().click(screen.getByRole('button', { name: 'Aceitar o texto novo' }));

      await waitFor(() => expect(question()).not.toBeInTheDocument());
      expect(fetchMock.mock.calls[0]?.[1]?.body).toBe(
        JSON.stringify({ usageMetricsConsent: true, usageMetricsConsentVersion: 2 }),
      );
      expect(screen.getByRole('checkbox')).toHaveFocus();
      expect(screen.getByRole('checkbox')).toBeChecked();
      expect(screen.getByText('Permissão ligada em 25 de novembro de 2026.')).toBeInTheDocument();
    });

    it('vindo do aviso, rola até a pergunta e põe o foco nela só depois que o perfil carrega', () => {
      stubFetch(() => Response.json(consenting));
      const scroll = vi.fn();
      Element.prototype.scrollIntoView = scroll;
      window.location.hash = '#metricas-de-uso';
      const { rerender, queryClient } = renderWithQuery(
        <UsageMetricsSection user={outdated} settled={false} />,
      );
      expect(question()).not.toHaveFocus();
      expect(scroll).not.toHaveBeenCalled();

      rerender(
        <QueryClientProvider client={queryClient}>
          <UsageMetricsSection user={outdated} settled />
        </QueryClientProvider>,
      );

      expect(question()).toHaveFocus();
      expect(scroll).toHaveBeenCalledTimes(1);
      window.location.hash = '';
    });

    it('recusar desliga tudo, porque é uma pergunta só', async () => {
      const fetchMock = stubFetch(() => Response.json(sampleUser));
      renderWithQuery(<UsageMetricsSection user={outdated} />);

      await userEvent.setup().click(screen.getByRole('button', { name: 'Desligar as métricas' }));

      expect(
        await screen.findByText(
          'Permissão desligada. O que estava registrado na sua conta foi apagado.',
        ),
      ).toBeInTheDocument();
      expect(fetchMock.mock.calls[0]?.[1]?.body).toBe(
        JSON.stringify({ usageMetricsConsent: false }),
      );
      expect(question()).not.toBeInTheDocument();
      expect(screen.getByRole('checkbox')).not.toBeChecked();
    });
  });

  it('mostra a data da permissão e avisa que desligar apagou os registros', async () => {
    stubFetch(() => Response.json(sampleUser));
    renderWithQuery(<UsageMetricsSection user={consenting} />);
    expect(screen.getByText('Permissão ligada em 25 de novembro de 2026.')).toBeInTheDocument();

    await userEvent.setup().click(screen.getByRole('checkbox'));

    expect(
      await screen.findByText(
        'Permissão desligada. O que estava registrado na sua conta foi apagado.',
      ),
    ).toBeInTheDocument();
  });

  it('mostra o erro da API', async () => {
    stubFetch(() => apiError(500, 'Erro interno'));
    renderWithQuery(<UsageMetricsSection user={sampleUser} />);

    await userEvent.setup().click(screen.getByRole('checkbox'));

    expect(await screen.findByRole('alert')).toHaveTextContent('Erro interno');
  });
});

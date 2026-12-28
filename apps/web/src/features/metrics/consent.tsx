import { type User, USAGE_METRICS_CONSENT_VERSION } from '@indie/contracts';
import type { ReactNode } from 'react';

// O texto do consentimento das métricas de uso, o mesmo no cadastro e no perfil. A transferência
// para os EUA vem destacada, separada das outras finalidades (LGPD, art. 33, VIII). Este é o texto
// USAGE_METRICS_CONSENT_VERSION; mudar o que ele cita é uma versão nova, que pede a permissão de
// novo a quem aceitou a anterior (B-107, docs/privacidade.md).
export const USAGE_METRICS_LABEL = 'Usar a minha conta nas métricas de uso (opcional)';

export const USAGE_METRICS_ANCHOR = 'metricas-de-uso';

export function UsageMetricsDescription({ policyLink }: { policyLink: ReactNode }) {
  return (
    <>
      <span className="block">
        Com a permissão, a Penumbra liga à sua conta as páginas que você vê, os jogos das
        recomendações que aparecem na sua tela e o que você faz com eles: os cliques, o &quot;Quero
        jogar&quot;, o &quot;Já joguei&quot; (sem a nota), o &quot;Não me interessa&quot; e o
        &quot;Desfazer&quot;, e os cliques nos links para lojas e sites oficiais. Serve para medir,
        no trabalho de conclusão de curso, se as recomendações ajudam e se as pessoas voltam ao
        site.
      </span>
      <span className="block font-medium">
        Esses registros ficam em servidores nos Estados Unidos, como o resto da conta, por até 12
        meses.
      </span>
      <span className="block">
        Sem a permissão, nada disso é registrado enquanto você estiver na conta. Você pode desligar
        no seu perfil quando quiser, e desligar apaga o que já foi registrado. Mais detalhes na{' '}
        {policyLink}.
      </span>
    </>
  );
}

// O que mudou do texto 1 para o 2, destacado para quem aceitou o 1.
export const USAGE_METRICS_CHANGE =
  'Agora o texto cita também as ações nos cards das recomendações: o "Já joguei" (sem a nota), o ' +
  '"Não me interessa" e o "Desfazer". Até você responder, vale o texto que você aceitou, sem essas ações.';

// Deu a permissão a um texto anterior ao atual: a pergunta volta, e só o texto aceito vale.
export const consentOutdated = (user: User) =>
  user.usageMetricsConsentAt !== null &&
  (user.usageMetricsConsentVersion ?? 1) < USAGE_METRICS_CONSENT_VERSION;

import { USAGE_METRICS_CONSENT_VERSION, UserSchema } from '@indie/contracts';
import { apiFetch } from '@/lib/api-client';

// Desligar apaga, na API, os eventos de uso ligados à conta. A permissão vai com a versão do texto
// mostrado, que fica gravada com ela (B-107).
export const saveUsageMetricsConsent = (usageMetricsConsent: boolean) =>
  apiFetch('/me', {
    method: 'PATCH',
    body: usageMetricsConsent
      ? { usageMetricsConsent, usageMetricsConsentVersion: USAGE_METRICS_CONSENT_VERSION }
      : { usageMetricsConsent },
    schema: UserSchema,
  });

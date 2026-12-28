import { UpdateMeSchema, UserSchema } from '@indie/contracts';
import { DiscoveryMode } from '../../generated/prisma/client';

describe('UpdateMeSchema', () => {
  it('aceita os três modos do banco', () => {
    for (const discoveryMode of Object.values(DiscoveryMode)) {
      expect(UpdateMeSchema.parse({ discoveryMode })).toEqual({ discoveryMode });
    }
  });

  it('recusa modo em minúsculas ou desconhecido', () => {
    for (const body of [{ discoveryMode: 'balanced' }, { discoveryMode: 'RANDOM' }]) {
      expect(UpdateMeSchema.safeParse(body).error?.issues[0]?.message).toBe(
        'Modo deve ser POPULAR, BALANCED ou DISCOVERY.',
      );
    }
  });

  it('aceita o consentimento das métricas de uso, sozinho ou com o modo', () => {
    expect(UpdateMeSchema.parse({ usageMetricsConsent: false })).toEqual({
      usageMetricsConsent: false,
    });
    expect(UpdateMeSchema.parse({ discoveryMode: 'POPULAR', usageMetricsConsent: true })).toEqual({
      discoveryMode: 'POPULAR',
      usageMetricsConsent: true,
    });
  });

  it('aceita a versão do texto junto com o consentimento dado (B-107)', () => {
    expect(
      UpdateMeSchema.parse({ usageMetricsConsent: true, usageMetricsConsentVersion: 2 }),
    ).toEqual({ usageMetricsConsent: true, usageMetricsConsentVersion: 2 });
  });

  it('recusa versão do texto desconhecida, ou sem o consentimento dado (B-107)', () => {
    for (const usageMetricsConsentVersion of [0, 3, 1.5, '2']) {
      expect(
        UpdateMeSchema.safeParse({ usageMetricsConsent: true, usageMetricsConsentVersion }).error
          ?.issues[0]?.message,
      ).toBe('Versão do texto do consentimento inválida.');
    }
    for (const body of [
      { usageMetricsConsent: false, usageMetricsConsentVersion: 2 },
      { discoveryMode: 'POPULAR', usageMetricsConsentVersion: 2 },
    ]) {
      expect(UpdateMeSchema.safeParse(body).error?.issues[0]?.message).toBe(
        'A versão do texto vai só com o consentimento dado.',
      );
    }
  });

  it('recusa consentimento que não é booleano', () => {
    expect(UpdateMeSchema.safeParse({ usageMetricsConsent: 'sim' }).error?.issues[0]?.message).toBe(
      'Informe true ou false.',
    );
  });

  it('recusa o corpo sem nenhum dos campos', () => {
    expect(UpdateMeSchema.safeParse({}).error?.issues[0]?.message).toBe(
      'Informe o modo de descoberta ou o consentimento das métricas de uso.',
    );
  });
});

describe('UserSchema', () => {
  const user = {
    id: '6f1c2a3b-4d5e-4f60-8a7b-9c0d1e2f3a4b',
    email: 'pessoa@example.com',
    displayName: 'Pessoa',
    role: 'USER',
    discoveryMode: 'BALANCED',
    onboardingCompletedAt: null,
    emailConfirmedAt: null,
    usageMetricsConsentAt: '2026-11-25T12:00:00.000Z',
    createdAt: '2026-11-25T12:00:00.000Z',
  };

  // A web é publicada antes da API (B-107).
  it('aceita o usuário da API anterior, sem a versão', () => {
    expect(UserSchema.parse(user).usageMetricsConsentVersion).toBeNull();
  });

  it('mantém a versão quando a API a manda', () => {
    expect(
      UserSchema.parse({ ...user, usageMetricsConsentVersion: 2 }).usageMetricsConsentVersion,
    ).toBe(2);
  });
});

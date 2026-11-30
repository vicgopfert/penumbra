'use client';

import { Button } from '@/components/ui/button';
import { useSession } from '@/features/auth/hooks';
import { ONBOARDING_PATH } from '@/features/onboarding/paths';
import { RECOMMENDATIONS_PATH } from '@/features/recommendations/lists';
import { SignUpButton } from './home-calls';
import { HomeLink } from './home-links';

// Com o cookie da sessão: enquanto ela carrega, fica a chamada mais provável; sessão vencida volta
// à de criar conta.
export function AccountCall() {
  const { data: user, isPending } = useSession();
  if (!isPending && !user) return <SignUpButton />;

  if (user && !user.onboardingCompletedAt) {
    return (
      <Button asChild size="lg">
        <HomeLink href={ONBOARDING_PATH} homeTarget="ONBOARDING">
          Escolher meus gostos
        </HomeLink>
      </Button>
    );
  }

  return (
    <Button asChild size="lg">
      <HomeLink href={RECOMMENDATIONS_PATH} homeTarget="RECOMMENDATIONS">
        Ver minhas recomendações
      </HomeLink>
    </Button>
  );
}

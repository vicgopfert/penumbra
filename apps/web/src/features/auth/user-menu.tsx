'use client';

import { LogIn } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { PROFILE_PATH } from '@/features/profile/paths';
import { UserAvatar } from '@/features/profile/user-avatar';
import { withRedirect } from '@/lib/safe-redirect';
import { useLogout, useSession } from './hooks';

const AUTH_PAGES = ['/entrar', '/cadastrar'];

// No celular, "Criar conta" e "Sair" ficam também no menu (MobileMenu); aqui aparecem a partir de
// 640 px, para o cabeçalho caber numa linha a 390 px.
export function UserMenu() {
  const pathname = usePathname();
  const { data: user, isPending } = useSession();
  const logout = useLogout();

  // Reserva o espaço enquanto a sessão carrega, para não mostrar "Entrar" a quem já entrou.
  if (isPending) return <div aria-hidden="true" className="h-11 w-24 sm:w-56" />;

  if (!user) {
    const next = AUTH_PAGES.includes(pathname) ? '/' : pathname;
    return (
      <nav aria-label="Conta" className="flex items-center gap-2">
        <Button asChild variant="ghost">
          <Link href={withRedirect('/entrar', next)}>
            <LogIn aria-hidden className="hidden sm:block" />
            Entrar
          </Link>
        </Button>
        <Button asChild variant="outline" className="hidden sm:inline-flex">
          <Link href={withRedirect('/cadastrar', next)}>Criar conta</Link>
        </Button>
      </nav>
    );
  }

  return (
    <div className="flex items-center gap-2">
      {/* Abaixo de 640 px, só o avatar aparece; o nome continua no link para o leitor de tela. Acima,
          ele tem até 50 caracteres e é cortado com reticências. */}
      <Link
        href={PROFILE_PATH}
        title={user.displayName}
        className="group flex h-11 items-center gap-2.5 rounded-full pr-1 pl-1 text-[0.9375rem] text-mist transition-colors hover:text-light sm:pr-3.5"
      >
        <UserAvatar name={user.displayName} size="sm" />
        <span className="sr-only sm:not-sr-only sm:max-w-40 sm:truncate">{user.displayName}</span>
      </Link>
      <Button
        variant="ghost"
        onClick={() => logout.mutate()}
        disabled={logout.isPending}
        className="hidden sm:inline-flex"
      >
        {logout.isPending ? 'Saindo…' : 'Sair'}
      </Button>
      {logout.isError && (
        <span role="alert" className="text-sm text-danger">
          Não foi possível sair; tente de novo.
        </span>
      )}
    </div>
  );
}

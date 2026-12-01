'use client';

import { LogIn, LogOut, Menu, UserRound, X } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Dialog } from 'radix-ui';
import { useState } from 'react';
import { Logo } from '@/components/brand/logo';
import { Button } from '@/components/ui/button';
import { useLogout, useSession } from '@/features/auth/hooks';
import { PROFILE_PATH } from '@/features/profile/paths';
import { withRedirect } from '@/lib/safe-redirect';
import { cn } from '@/lib/utils';
import { isCurrentSection, MAIN_SECTIONS } from './sections';

const AUTH_PAGES = ['/entrar', '/cadastrar'];

// Abaixo de 1024 px (celular e tablet), a navegação e a conta ficam num painel de tela cheia. O
// Dialog do Radix prende o foco dentro dele, fecha com Esc e devolve o foco ao botão. Escolher um
// link fecha o painel.
export function MobileMenu({ className }: { className?: string }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const { data: user } = useSession();
  const logout = useLogout();
  const next = AUTH_PAGES.includes(pathname) ? '/' : pathname;
  const close = () => setOpen(false);

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <Button variant="ghost" size="icon" aria-label="Abrir menu" className={className}>
          <Menu aria-hidden className="size-6" />
        </Button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/70 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <Dialog.Content className="fixed inset-x-0 top-0 z-50 flex max-h-dvh flex-col gap-8 overflow-y-auto rounded-b-xl bg-umbra-800 px-4 pt-3 pb-8 shadow-[0_16px_40px_rgb(0_0_0/0.6)] data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:slide-out-to-top-4 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:slide-in-from-top-4 [--eclipse-shadow:var(--color-umbra-800)]">
          <div className="flex h-11 items-center justify-between">
            <Logo />
            <Dialog.Close asChild>
              <Button variant="ghost" size="icon" aria-label="Fechar menu">
                <X aria-hidden className="size-6" />
              </Button>
            </Dialog.Close>
          </div>
          <Dialog.Title className="sr-only">Menu</Dialog.Title>
          <Dialog.Description className="sr-only">Seções do site e a sua conta.</Dialog.Description>
          <nav aria-label="Seções do site">
            <ul className="flex flex-col gap-1">
              {MAIN_SECTIONS.map(({ href, label, icon: Icon }) => {
                const current = isCurrentSection(pathname, href);
                return (
                  <li key={href}>
                    <Link
                      href={href}
                      onClick={close}
                      aria-current={current ? 'page' : undefined}
                      className={cn(
                        'flex h-14 items-center gap-4 rounded-lg px-3 font-display text-[1.75rem] font-semibold tracking-[-0.01em]',
                        current ? 'bg-umbra-700 text-light' : 'text-mist hover:text-light',
                      )}
                    >
                      <Icon aria-hidden className={cn('size-6', current && 'text-lume')} />
                      {label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
          <div className="flex flex-col gap-3 border-t border-umbra-700 pt-6">
            {user ? (
              <>
                <Button asChild variant="outline" size="lg">
                  <Link href={PROFILE_PATH} onClick={close}>
                    <UserRound aria-hidden />
                    Meu perfil
                  </Link>
                </Button>
                <Button
                  variant="ghost"
                  size="lg"
                  onClick={() => logout.mutate(undefined, { onSuccess: close })}
                  disabled={logout.isPending}
                >
                  <LogOut aria-hidden />
                  {logout.isPending ? 'Saindo…' : 'Sair'}
                </Button>
              </>
            ) : (
              <>
                <Button asChild size="lg">
                  <Link href={withRedirect('/cadastrar', next)} onClick={close}>
                    Criar conta
                  </Link>
                </Button>
                <Button asChild variant="outline" size="lg">
                  <Link href={withRedirect('/entrar', next)} onClick={close}>
                    <LogIn aria-hidden />
                    Entrar
                  </Link>
                </Button>
              </>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

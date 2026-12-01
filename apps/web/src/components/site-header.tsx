import Link from 'next/link';
import { Logo } from '@/components/brand/logo';
import { MainNav } from '@/components/navigation/main-nav';
import { MobileMenu } from '@/components/navigation/mobile-menu';
import { siteConfig } from '@/config/site';
import { UserMenu } from '@/features/auth/user-menu';

// Cabeçalho fixo e translúcido, com as capas passando por baixo. Abaixo de 1024 px, a navegação vai
// para o menu; o cabeçalho fica com a marca, a conta e o botão do menu.
export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 bg-umbra-900/72 shadow-[inset_0_-1px_0_var(--color-umbra-800)] backdrop-blur-md">
      <div className="shell flex h-16 items-center gap-4 lg:gap-8">
        <Link
          href="/"
          aria-label={siteConfig.name}
          className="shrink-0 rounded-md transition-opacity hover:opacity-85"
        >
          <Logo />
        </Link>
        <MainNav className="hidden lg:flex" />
        <div className="ml-auto flex items-center gap-2">
          <UserMenu />
          <MobileMenu className="lg:hidden" />
        </div>
      </div>
    </header>
  );
}

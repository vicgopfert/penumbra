'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import { isCurrentSection, MAIN_SECTIONS } from './sections';

// A página atual vem da rota no navegador, e não de um cookie lido no servidor: assim as páginas
// públicas continuam saindo do cache (B-102).
export function MainNav({ className }: { className?: string }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Principal" className={cn('items-center gap-1', className)}>
      {MAIN_SECTIONS.map(({ href, label, icon: Icon }) => {
        const current = isCurrentSection(pathname, href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={current ? 'page' : undefined}
            className={cn(
              'relative flex h-11 items-center gap-2 rounded-full px-3.5 text-[0.9375rem] transition-colors duration-[160ms]',
              'after:absolute after:bottom-0.5 after:left-1/2 after:size-1 after:-translate-x-1/2 after:rounded-full after:bg-lume after:opacity-0 after:transition-opacity',
              current
                ? 'font-semibold text-light after:opacity-100'
                : 'text-mist hover:bg-umbra-850 hover:text-light',
            )}
          >
            <Icon aria-hidden className="size-[18px]" />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

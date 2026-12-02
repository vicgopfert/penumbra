import Link from 'next/link';
import { Logo } from '@/components/brand/logo';
import { MAIN_SECTIONS } from '@/components/navigation/sections';
import { siteConfig } from '@/config/site';
import { HOW_IT_WORKS_PATH } from '@/features/how-it-works/sections';
import { PRIVACY_PATH, TERMS_PATH } from '@/features/legal/paths';

export function SiteFooter() {
  return (
    <footer className="mt-auto shadow-[inset_0_1px_0_var(--color-umbra-800)]">
      <div className="shell flex flex-wrap items-start justify-between gap-x-12 gap-y-8 py-10 text-sm text-ash">
        <div className="flex max-w-sm flex-col gap-3">
          <Link
            href="/"
            aria-label={siteConfig.name}
            className="w-fit rounded-md [--eclipse-shadow:var(--color-umbra-900)]"
          >
            <Logo />
          </Link>
          <p>Jogos independentes, com o motivo de cada recomendação.</p>
        </div>
        <div className="flex flex-wrap gap-x-12 gap-y-6">
          <nav aria-label="Seções do site">
            <ul className="flex flex-col gap-2.5">
              {MAIN_SECTIONS.map(({ href, label }) => (
                <li key={href}>
                  <Link href={href} className="text-mist transition-colors hover:text-light">
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <nav aria-label="Rodapé">
            <ul className="flex flex-col gap-2.5">
              <li>
                <Link
                  href={HOW_IT_WORKS_PATH}
                  className="text-mist transition-colors hover:text-light"
                >
                  Como funciona
                </Link>
              </li>
              <li>
                <Link href={PRIVACY_PATH} className="text-mist transition-colors hover:text-light">
                  Privacidade
                </Link>
              </li>
              <li>
                <Link href={TERMS_PATH} className="text-mist transition-colors hover:text-light">
                  Termos de uso
                </Link>
              </li>
            </ul>
          </nav>
        </div>
        <p className="w-full border-t border-umbra-800 pt-6">
          Dados de jogos fornecidos pelo{' '}
          <a
            href="https://www.igdb.com"
            target="_blank"
            rel="noopener noreferrer"
            className="text-mist underline underline-offset-4 hover:text-light"
          >
            IGDB.com
          </a>
          .
        </p>
      </div>
    </footer>
  );
}

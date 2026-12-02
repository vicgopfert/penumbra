import { ArrowUpRight, ChevronDown } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { type HowItWorksSectionId, sectionTitle } from './sections';

// As peças da página "Como funciona" (identidade, "Página de texto"): seções com título em
// Fraunces, texto na largura de leitura, listas longas fechadas num <details> e links de fonte.

export function Section({ id, children }: { id: HowItWorksSectionId; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-24 space-y-5">
      <h2 id={`${id}-title`} className="title-2">
        {sectionTitle(id)}
      </h2>
      {children}
    </section>
  );
}

export function Prose({ children }: { children: ReactNode }) {
  return <div className="measure space-y-4 leading-relaxed text-mist">{children}</div>;
}

export function Subsection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="measure space-y-3">
      <h3 className="text-lg font-semibold text-light">{title}</h3>
      <div className="space-y-3 leading-relaxed text-mist">{children}</div>
    </div>
  );
}

export function Disclosure({ summary, children }: { summary: string; children: ReactNode }) {
  return (
    <details className="group rounded-lg bg-umbra-850 shadow-[inset_0_1px_0_rgb(255_255_255/0.04)]">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-4 rounded-lg px-5 py-3 font-semibold text-light transition-colors duration-100 hover:text-lume-bright [&::-webkit-details-marker]:hidden">
        {summary}
        <ChevronDown
          aria-hidden
          className="size-4.5 shrink-0 text-ash transition-transform duration-160 ease-standard group-open:rotate-180"
        />
      </summary>
      <div className="border-t border-umbra-800 px-5 pt-4 pb-5">{children}</div>
    </details>
  );
}

export function SourceLink({ href, about }: { href: string; about: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Fonte sobre ${about} (abre em nova aba)`}
      className="inline-flex items-center gap-0.5 text-lume underline underline-offset-4 hover:text-lume-bright"
    >
      Fonte
      <ArrowUpRight aria-hidden className="size-3.5" />
    </a>
  );
}

// Lista numerada com o número num círculo âmbar, para as condições da regra.
export function NumberedList({ items }: { items: ReactNode[] }) {
  return (
    <ol className="measure space-y-3">
      {items.map((item, index) => (
        <li key={index} className="grid grid-cols-[1.75rem_minmax(0,1fr)] gap-3 leading-relaxed">
          <span
            aria-hidden
            className="mt-0.5 grid size-6 place-items-center rounded-full bg-lume-tint text-xs font-semibold text-lume tabular-nums"
          >
            {index + 1}
          </span>
          <span className="text-mist">{item}</span>
        </li>
      ))}
    </ol>
  );
}

export function Strong({ children, className }: { children: ReactNode; className?: string }) {
  return <strong className={cn('font-semibold text-light', className)}>{children}</strong>;
}

export const formatNumber = (value: number) =>
  value < 0 ? `−${(-value).toLocaleString('pt-BR')}` : value.toLocaleString('pt-BR');

export const formatDate = (isoDate: string) =>
  new Date(`${isoDate}T00:00:00Z`).toLocaleDateString('pt-BR', { timeZone: 'UTC' });

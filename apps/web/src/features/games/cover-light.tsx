import Link from 'next/link';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

// A capa acesa, igual em todas as variantes: sobe 4 px (só com movimento permitido) e ganha o
// contorno âmbar e o brilho, numa camada à parte da qual só a opacidade anima. Cada variante diz o
// que acende a capa: as classes de -translate-y-1 na moldura e as de opacity-100 no brilho.
export const COVER_FRAME = 'relative transition-[translate] duration-160 ease-standard';

export function CoverGlow({ glowOn }: { glowOn: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'absolute inset-0 rounded-md opacity-0 shadow-[0_0_0_1px_rgb(255_181_71/0.4),0_12px_32px_rgb(255_181_71/0.35)] transition-opacity duration-160 ease-standard',
        glowOn,
      )}
    />
  );
}

// Nos cards com painel (Linha e Destaque), o painel é group/card, o link do nome leva
// CARD_NAME_ATTRIBUTE, e a capa acende no hover dela e no foco por teclado do nome, para quem navega
// pelo Tab ver o mesmo sinal.
export const CARD_NAME_ATTRIBUTE = 'data-card-name';
const CARD_LIFT =
  'motion-safe:group-hover/cover:-translate-y-1 motion-safe:group-has-[[data-card-name]:focus-visible]/card:-translate-y-1';
const CARD_GLOW =
  'group-hover/cover:opacity-100 group-has-[[data-card-name]:focus-visible]/card:opacity-100';

// A capa como segundo link para a ficha, fora do Tab e do leitor de tela: o link de verdade é o do
// nome.
export function CardCoverLink({
  href,
  className,
  children,
}: {
  href: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      tabIndex={-1}
      aria-hidden="true"
      className={cn('group/cover block shrink-0 rounded-md', className)}
    >
      <div className={cn(COVER_FRAME, CARD_LIFT)}>
        <CoverGlow glowOn={CARD_GLOW} />
        <div className="relative">{children}</div>
      </div>
    </Link>
  );
}

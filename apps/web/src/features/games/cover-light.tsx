import { cn } from '@/lib/utils';

// A capa acesa, igual nas variantes Capa e Linha: sobe 4 px (só com movimento permitido) e ganha o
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

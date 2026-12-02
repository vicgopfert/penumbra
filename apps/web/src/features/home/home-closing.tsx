import { useId } from 'react';
import { Reveal } from '@/components/motion/reveal';
import { ExploreCatalogButton, TRY_WRAP_SMALL, TryButton } from './home-calls';

export const HOME_CLOSING = 'Nem todo grande jogo está sob os holofotes.';

// O fecho da página, para quem rolou até o fim: a frase e uma chamada, com o eclipse grande e
// apagado ao fundo. Sem sessão, o "Experimentar" do topo de novo; com sessão, o catálogo (a chamada
// da conta já está no topo).
export function HomeClosing({ signedIn }: { signedIn: boolean }) {
  const id = useId();
  return (
    <Reveal
      as="section"
      aria-labelledby={id}
      className="relative isolate flex flex-col items-start gap-5 overflow-hidden rounded-xl bg-umbra-950 p-7 md:p-14"
    >
      <ClosingEclipse />
      <h2
        id={id}
        className="max-w-160 font-display text-[clamp(1.75rem,1.2rem+2.2vw,2.5rem)] leading-[1.1] font-semibold tracking-[-0.02em]"
      >
        {HOME_CLOSING}
      </h2>
      {signedIn ? <ExploreCatalogButton /> : <TryButton wrap={TRY_WRAP_SMALL} />}
    </Reveal>
  );
}

// O eclipse da marca, como na prancha: a luz de brasa a âmbar desfocada e o disco de sombra nítido,
// na cor da faixa, saindo pelo canto de cima, à direita.
function ClosingEclipse() {
  const id = useId();
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 64 64"
      className="pointer-events-none absolute -top-20 -right-15 -z-10 size-60 opacity-35 md:size-95"
    >
      <defs>
        <linearGradient id={`${id}-light`} x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" style={{ stopColor: 'var(--color-ember)' }} />
          <stop offset="1" style={{ stopColor: 'var(--color-lume)' }} />
        </linearGradient>
        <filter id={`${id}-blur`} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="3" />
        </filter>
      </defs>
      <circle cx="32" cy="32" r="21" fill={`url(#${id}-light)`} filter={`url(#${id}-blur)`} />
      <circle cx="39" cy="26" r="19.5" style={{ fill: 'var(--color-umbra-950)' }} />
    </svg>
  );
}

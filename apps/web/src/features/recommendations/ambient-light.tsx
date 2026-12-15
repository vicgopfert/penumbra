import type { DiscoveryMode } from '@indie/contracts';

// A luz ambiente do modo (B-140): âmbar forte na luz plena, brasa na meia-luz e luar fraco na
// penumbra, que também escurece o fundo. Fica atrás de tudo, inclusive do cabeçalho translúcido,
// por isso sobe os 64 px dele; o main não pode criar um contexto de empilhamento. Sem o dial
// (lista vazia ou de populares), não há luz. As cores e a transição estão em globals.css.
export function AmbientLight({ mode }: { mode: DiscoveryMode | null }) {
  return (
    <div
      aria-hidden="true"
      data-mode={mode ?? undefined}
      className="ambient-light pointer-events-none absolute inset-x-0 -top-16 bottom-0 -z-10"
    />
  );
}

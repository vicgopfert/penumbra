'use client';

import dynamic from 'next/dynamic';
import { type ReactNode, useRef } from 'react';
import { usePointerMotion } from './use-pointer-motion';

// O efeito fica fora do pacote inicial: no celular, com "reduzir movimento" ou sem mouse, o código
// dele nem é baixado.
const PortalTiltEffect = dynamic(
  () => import('./portal-tilt-effect').then(({ PortalTiltEffect }) => PortalTiltEffect),
  { ssr: false },
);

// A inclinação e o reflexo dos cards de portal (identidade, "Movimento"), em toda a lista de uma vez:
// vale para cada elemento [data-tilt] dentro dela. Não ocupa caixa na página (display: contents).
export function PortalTilt({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const enabled = usePointerMotion();

  return (
    <div ref={ref} className="contents">
      {children}
      {enabled && <PortalTiltEffect area={ref} />}
    </div>
  );
}

'use client';

import { useEffect, useState } from 'react';

const MOUSE = '(hover: hover) and (pointer: fine)';
const REDUCE = '(prefers-reduced-motion: reduce)';

// Os efeitos que seguem o ponteiro (identidade, "Movimento") só ligam com mouse e sem "reduzir
// movimento", e só depois que o navegador fica ocioso, para não disputar a carga da página. Desligam
// se a preferência ou o dispositivo mudar.
export function usePointerMotion(): boolean {
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    if (typeof matchMedia !== 'function') return;
    const mouse = matchMedia(MOUSE);
    const reduce = matchMedia(REDUCE);
    let idle: number | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const cancel = () => {
      if (idle !== undefined) cancelIdleCallback(idle);
      clearTimeout(timer);
    };
    const update = () => {
      cancel();
      if (!mouse.matches || reduce.matches) {
        setEnabled(false);
        return;
      }
      if (typeof requestIdleCallback === 'function') {
        idle = requestIdleCallback(() => setEnabled(true), { timeout: 2000 });
      } else {
        timer = setTimeout(() => setEnabled(true), 300);
      }
    };
    update();
    mouse.addEventListener('change', update);
    reduce.addEventListener('change', update);
    return () => {
      cancel();
      mouse.removeEventListener('change', update);
      reduce.removeEventListener('change', update);
    };
  }, []);

  return enabled;
}

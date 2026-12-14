'use client';

import { type RefObject, useEffect } from 'react';

// Até 3° no eixo X e 4° no Y, como na prancha.
const MAX_X = 3;
const MAX_Y = 4;

// Carregado à parte (portal-tilt.tsx). Cada card [data-tilt] ganha um pointermove, limitado a um por
// quadro, que grava a inclinação (--rx, --ry) e a posição do reflexo (--mx, --my). O CSS do card só
// inclina com data-tilt="on"; ao sair, as variáveis voltam a 0 e a transição do card faz a volta.
export function PortalTiltEffect({ area }: { area: RefObject<HTMLDivElement | null> }) {
  useEffect(() => {
    const root = area.current;
    if (!root) return;
    const cards = [...root.querySelectorAll<HTMLElement>('[data-tilt]')];
    const detach = cards.map(attach);
    return () => detach.forEach((stop) => stop());
  }, [area]);

  return null;
}

function attach(card: HTMLElement): () => void {
  let frame = 0;
  let point = { x: 0, y: 0 };
  card.dataset.tilt = 'on';

  const onMove = (event: PointerEvent) => {
    if (event.pointerType !== 'mouse') return;
    point = { x: event.clientX, y: event.clientY };
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      const { left, top, width, height } = card.getBoundingClientRect();
      const px = clamp((point.x - left) / width);
      const py = clamp((point.y - top) / height);
      card.style.setProperty('--rx', `${((0.5 - py) * 2 * MAX_X).toFixed(2)}deg`);
      card.style.setProperty('--ry', `${((px - 0.5) * 2 * MAX_Y).toFixed(2)}deg`);
      card.style.setProperty('--mx', `${Math.round(px * 100)}%`);
      card.style.setProperty('--my', `${Math.round(py * 100)}%`);
    });
  };
  const onLeave = () => {
    cancelAnimationFrame(frame);
    frame = 0;
    for (const name of ['--rx', '--ry', '--mx', '--my']) card.style.removeProperty(name);
  };

  card.addEventListener('pointermove', onMove);
  card.addEventListener('pointerleave', onLeave);
  return () => {
    onLeave();
    card.dataset.tilt = '';
    card.removeEventListener('pointermove', onMove);
    card.removeEventListener('pointerleave', onLeave);
  };
}

const clamp = (value: number) => Math.min(1, Math.max(0, value));

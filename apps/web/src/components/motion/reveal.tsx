'use client';

import { type HTMLAttributes, type ReactNode, useEffect, useRef } from 'react';

// A entrada escalonada abaixo da dobra: o grupo só se esconde se, ao montar, estiver abaixo da tela,
// e entra (data-reveal="shown", com o CSS de globals.css) quando aparece. Por padrão fica visível: sem
// JavaScript, antes da hidratação, com "reduzir movimento" ou já na tela, nada some. A decisão espera
// dois quadros, para a volta pelo "voltar" já ter restaurado a rolagem.
export function Reveal({
  as: Tag = 'div',
  children,
  ...props
}: HTMLAttributes<HTMLElement> & { as?: 'div' | 'section' | 'ul'; children: ReactNode }) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const element = ref.current;
    if (
      !element ||
      typeof IntersectionObserver === 'undefined' ||
      matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    let observer: IntersectionObserver | undefined;
    let frame = 0;
    frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        if (element.getBoundingClientRect().top < innerHeight) return;
        element.dataset.reveal = 'pending';
        observer = new IntersectionObserver(
          ([entry]) => {
            if (!entry?.isIntersecting) return;
            element.dataset.reveal = 'shown';
            observer?.disconnect();
          },
          { rootMargin: '0px 0px -10% 0px' },
        );
        observer.observe(element);
      });
    });
    return () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
    };
  }, []);

  return (
    <Tag ref={ref as never} {...props}>
      {children}
    </Tag>
  );
}

'use client';

import { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';
import { HOW_IT_WORKS_SECTIONS } from './sections';

// O sumário: no celular, a lista de links no topo; a partir de 1024 px, fixo ao lado do texto, com
// a seção que está na faixa de leitura (de 25% a 40% da altura da tela) marcada.
export function PageContents() {
  const [current, setCurrent] = useState<string>();

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.find((entry) => entry.isIntersecting);
        if (visible) setCurrent(visible.target.id);
      },
      { rootMargin: '-25% 0px -60% 0px' },
    );
    for (const { id } of HOW_IT_WORKS_SECTIONS) {
      const section = document.getElementById(id);
      if (section) observer.observe(section);
    }
    return () => observer.disconnect();
  }, []);

  return (
    <nav aria-labelledby="how-it-works-contents" className="lg:sticky lg:top-24 lg:self-start">
      <h2 id="how-it-works-contents" className="eyebrow mb-3">
        Nesta página
      </h2>
      <ol className="grid gap-x-6 sm:grid-cols-2 lg:grid-cols-1 lg:border-l lg:border-umbra-800">
        {HOW_IT_WORKS_SECTIONS.map(({ id, title }) => (
          <li key={id}>
            <a
              href={`#${id}`}
              aria-current={current === id ? 'location' : undefined}
              className={cn(
                'block rounded-md py-1.5 text-sm text-mist transition-colors duration-100 hover:text-light lg:-ml-px lg:border-l-2 lg:border-transparent lg:py-1.5 lg:pl-4',
                'aria-[current=location]:text-light lg:aria-[current=location]:border-lume',
              )}
            >
              {title}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}

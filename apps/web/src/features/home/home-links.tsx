'use client';

import type { HomeTarget } from '@indie/contracts';
import Link from 'next/link';
import type { ComponentProps, MouseEvent, ReactNode } from 'react';
import { track } from '@/features/metrics/tracker';

// Os cliques da página inicial vão só pelo destino (B-104). Só leem o clique, de passagem: quem
// navega é o link.
export function HomeLink({
  homeTarget,
  ...props
}: ComponentProps<typeof Link> & { homeTarget: HomeTarget }) {
  return <Link {...props} onClick={() => track({ kind: 'HOME_CLICK', target: homeTarget })} />;
}

// Para os links de uma prévia inteira, como as capas do exemplo ou as coleções.
export function HomeClickArea({
  homeTarget,
  className,
  children,
}: {
  homeTarget: HomeTarget;
  className?: string;
  children: ReactNode;
}) {
  const onClick = (event: MouseEvent) => {
    if ((event.target as Element).closest('a')) track({ kind: 'HOME_CLICK', target: homeTarget });
  };
  return (
    <div onClickCapture={onClick} className={className}>
      {children}
    </div>
  );
}

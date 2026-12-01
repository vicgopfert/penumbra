import { Compass, Earth, LayoutGrid, type LucideIcon } from 'lucide-react';

// As três seções do site, na ordem do cabeçalho, do menu do celular e do rodapé. Módulo comum (sem
// 'use client') para o rodapé, que é componente de servidor, ler a lista.
export const MAIN_SECTIONS: { href: string; label: string; icon: LucideIcon }[] = [
  { href: '/catalogo', label: 'Catálogo', icon: LayoutGrid },
  { href: '/colecoes', label: 'Coleções', icon: Earth },
  { href: '/recomendacoes', label: 'Recomendações', icon: Compass },
];

// A seção vale para as páginas dela: /colecoes/brasil marca Coleções.
export const isCurrentSection = (pathname: string, href: string) =>
  pathname === href || pathname.startsWith(`${href}/`);

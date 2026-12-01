import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { MainNav } from './main-nav';
import { isCurrentSection } from './sections';

const pathname = vi.hoisted(() => ({ current: '/colecoes/brasil' }));
vi.mock('next/navigation', () => ({ usePathname: () => pathname.current }));

describe('MainNav', () => {
  it('marca a seção da página atual, também nas páginas dela', () => {
    render(<MainNav />);

    expect(screen.getByRole('link', { name: 'Coleções' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Catálogo' })).not.toHaveAttribute('aria-current');
    expect(screen.getByRole('link', { name: 'Recomendações' })).not.toHaveAttribute('aria-current');
  });

  it('não marca nenhuma seção fora delas', () => {
    pathname.current = '/jogos/celeste';
    render(<MainNav />);

    expect(screen.queryByRole('link', { current: 'page' })).toBeNull();
  });

  it('não confunde uma seção com outra que começa igual', () => {
    expect(isCurrentSection('/catalogo', '/catalogo')).toBe(true);
    expect(isCurrentSection('/catalogo/x', '/catalogo')).toBe(true);
    expect(isCurrentSection('/catalogos', '/catalogo')).toBe(false);
  });
});

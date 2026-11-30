import { render, screen } from '@testing-library/react';
import Link from 'next/link';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { track } from '@/features/metrics/tracker';
import { HomeClickArea, HomeLink } from './home-links';

vi.mock('@/features/metrics/tracker', () => ({ track: vi.fn() }));

const stay = (event: { preventDefault: () => void }) => event.preventDefault();

afterEach(() => vi.mocked(track).mockClear());

describe('cliques da página inicial', () => {
  it('o link registra só o destino', async () => {
    render(
      <HomeLink href="/catalogo" homeTarget="CATALOG" onClickCapture={stay}>
        Ver o catálogo
      </HomeLink>,
    );

    await userEvent.setup().click(screen.getByRole('link', { name: 'Ver o catálogo' }));

    expect(track).toHaveBeenCalledWith({ kind: 'HOME_CLICK', target: 'CATALOG' });
  });

  it('na área, conta o clique em qualquer link e ignora o resto', async () => {
    render(
      <HomeClickArea homeTarget="COLLECTION">
        <p>Brasil</p>
        <Link href="/colecoes/brasil" onClick={stay}>
          29 jogos
        </Link>
      </HomeClickArea>,
    );

    await userEvent.setup().click(screen.getByText('Brasil'));
    expect(track).not.toHaveBeenCalled();

    await userEvent.setup().click(screen.getByRole('link', { name: '29 jogos' }));
    expect(track).toHaveBeenCalledWith({ kind: 'HOME_CLICK', target: 'COLLECTION' });
  });
});

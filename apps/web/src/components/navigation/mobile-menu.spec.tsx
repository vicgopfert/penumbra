import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiError, sampleUser, stubFetch } from '@/test/fetch';
import { renderWithQuery } from '@/test/render';
import { MobileMenu } from './mobile-menu';

vi.mock('next/navigation', () => ({ usePathname: () => '/catalogo' }));

afterEach(() => vi.unstubAllGlobals());

const openMenu = async () => {
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: 'Abrir menu' }));
  return { user, menu: await screen.findByRole('dialog', { name: 'Menu' }) };
};

describe('MobileMenu', () => {
  it('abre com as seções, marca a atual e fecha com Esc, devolvendo o foco ao botão', async () => {
    stubFetch(() => apiError(401, 'Sessão ausente ou expirada'));
    renderWithQuery(<MobileMenu />);

    const { user, menu } = await openMenu();
    const sections = within(menu).getByRole('navigation', { name: 'Seções do site' });
    expect(
      within(sections)
        .getAllByRole('link')
        .map((link) => link.textContent),
    ).toEqual(['Catálogo', 'Coleções', 'Recomendações']);
    expect(within(sections).getByRole('link', { name: 'Catálogo' })).toHaveAttribute(
      'aria-current',
      'page',
    );

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('button', { name: 'Abrir menu' })).toHaveFocus();
  });

  it('sem sessão, leva a criar conta e a entrar, voltando para a página atual', async () => {
    stubFetch(() => apiError(401, 'Sessão ausente ou expirada'));
    renderWithQuery(<MobileMenu />);

    const { menu } = await openMenu();
    expect(await within(menu).findByRole('link', { name: 'Criar conta' })).toHaveAttribute(
      'href',
      '/cadastrar?next=%2Fcatalogo',
    );
    expect(within(menu).getByRole('link', { name: 'Entrar' })).toHaveAttribute(
      'href',
      '/entrar?next=%2Fcatalogo',
    );
  });

  it('com sessão, leva ao perfil e permite sair', async () => {
    stubFetch(() => Response.json(sampleUser));
    renderWithQuery(<MobileMenu />);

    const { menu } = await openMenu();
    expect(await within(menu).findByRole('link', { name: 'Meu perfil' })).toHaveAttribute(
      'href',
      '/perfil',
    );
    expect(within(menu).getByRole('button', { name: 'Sair' })).toBeInTheDocument();
  });

  it('fecha ao escolher um link', async () => {
    stubFetch(() => apiError(401, 'Sessão ausente ou expirada'));
    renderWithQuery(<MobileMenu />);

    const { user, menu } = await openMenu();
    const link = within(menu).getByRole('link', { name: 'Coleções' });
    link.addEventListener('click', (event) => event.preventDefault());
    await user.click(link);

    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

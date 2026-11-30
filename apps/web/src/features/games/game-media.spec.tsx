import type { GameMedia } from '@indie/contracts';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, describe, expect, it } from 'vitest';
import { ArtworkBand, GameGallery, GameVideos } from './game-media';

const media = (overrides: Partial<GameMedia> = {}): GameMedia => ({
  screenshots: ['sc1', 'sc2', 'sc3'],
  artwork: 'ar1',
  videos: [{ youtubeId: 'aaaaaaaaaaa', name: 'Launch Trailer' }],
  ...overrides,
});

const images = (container: HTMLElement) =>
  [...container.querySelectorAll('img')].map((img) => img.getAttribute('src'));

// O jsdom ainda não abre o <dialog> modal.
beforeAll(() => {
  const dialog = HTMLDialogElement.prototype;
  if (!('showModal' in dialog)) {
    Object.assign(dialog, {
      showModal(this: HTMLDialogElement) {
        this.open = true;
      },
    });
  }
  if (!('close' in dialog)) {
    Object.assign(dialog, {
      close(this: HTMLDialogElement) {
        this.open = false;
        this.dispatchEvent(new Event('close'));
      },
    });
  }
});

describe('ArtworkBand', () => {
  it('é decorativa e vem da CDN da IGDB em vários tamanhos', () => {
    const { container } = render(<ArtworkBand artwork="ar1" />);

    const img = container.querySelector('img')!;
    expect(img).toHaveAttribute('alt', '');
    expect(img.getAttribute('srcset')).toContain(
      'https://images.igdb.com/igdb/image/upload/t_1080p/ar1.jpg 1920w',
    );
  });
});

describe('GameVideos', () => {
  it('antes do clique, nada do YouTube: só o pôster da IGDB e o botão', () => {
    const { container } = render(<GameVideos media={media()} />);

    expect(screen.getByRole('heading', { name: 'Vídeo' })).toBeInTheDocument();
    expect(screen.getByText('O vídeo abre no player do YouTube.')).toBeInTheDocument();
    expect(container.querySelector('iframe')).toBeNull();
    expect(images(container)).toEqual([
      'https://images.igdb.com/igdb/image/upload/t_screenshot_big/sc1.jpg',
    ]);
  });

  it('o clique troca o pôster pelo player sem cookies, com a origem da página', async () => {
    const { container } = render(<GameVideos media={media()} />);

    await userEvent.click(screen.getByRole('button', { name: 'Assistir: Launch Trailer' }));

    const iframe = container.querySelector('iframe')!;
    expect(iframe).toHaveAttribute(
      'src',
      'https://www.youtube-nocookie.com/embed/aaaaaaaaaaa?autoplay=1',
    );
    expect(iframe).toHaveAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
    expect(iframe).toHaveAttribute('title', 'Launch Trailer');
  });

  it('com dois vídeos, a seção vira "Vídeos" e só o primeiro tem pôster', () => {
    const { container } = render(
      <GameVideos
        media={media({
          videos: [
            { youtubeId: 'aaaaaaaaaaa', name: 'Trailer' },
            { youtubeId: 'bbbbbbbbbbb', name: null },
          ],
        })}
      />,
    );

    expect(screen.getByRole('heading', { name: 'Vídeos' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Assistir: Trailer' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Assistir ao vídeo' })).toBeInTheDocument();
    expect(images(container)).toHaveLength(1);
  });

  it('sem captura, o pôster é a arte; sem as duas, só o botão', () => {
    const withArtwork = render(<GameVideos media={media({ screenshots: [] })} />);
    expect(images(withArtwork.container)).toEqual([
      'https://images.igdb.com/igdb/image/upload/t_screenshot_big/ar1.jpg',
    ]);
    withArtwork.unmount();

    const bare = render(<GameVideos media={media({ screenshots: [], artwork: null })} />);
    expect(images(bare.container)).toEqual([]);
  });

  it('sem vídeo, a seção não aparece', () => {
    const { container } = render(<GameVideos media={media({ videos: [] })} />);

    expect(container).toBeEmptyDOMElement();
  });
});

describe('GameGallery', () => {
  const dialog = () => document.querySelector('dialog')!;

  it('as miniaturas são botões com o número da captura e o nome do jogo', () => {
    const { container } = render(<GameGallery name="Celeste" screenshots={['sc1', 'sc2']} />);

    const section = screen.getByRole('region', { name: 'Imagens' });
    expect(
      within(section)
        .getAllByRole('button')
        .map((b) => b.getAttribute('aria-label')),
    ).toEqual(['Captura 1 de 2 de Celeste', 'Captura 2 de 2 de Celeste']);
    expect(images(container)[0]).toBe(
      'https://images.igdb.com/igdb/image/upload/t_screenshot_med/sc1.jpg',
    );
  });

  it('abre a captura grande, passa pelos botões e pelas setas, e volta o foco ao fechar', async () => {
    render(<GameGallery name="Celeste" screenshots={['sc1', 'sc2', 'sc3']} />);
    const big = () => within(dialog()).getByRole('img');

    await userEvent.click(screen.getByRole('button', { name: 'Captura 2 de 3 de Celeste' }));
    expect(dialog().open).toBe(true);
    expect(big()).toHaveAttribute(
      'src',
      'https://images.igdb.com/igdb/image/upload/t_screenshot_huge/sc2.jpg',
    );
    expect(big()).toHaveAccessibleName('Captura 2 de 3 de Celeste');

    await userEvent.click(within(dialog()).getByRole('button', { name: 'Próxima' }));
    expect(big()).toHaveAccessibleName('Captura 3 de 3 de Celeste');
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Próxima' }));
    expect(big()).toHaveAccessibleName('Captura 1 de 3 de Celeste');

    within(dialog()).getByRole('button', { name: 'Anterior' }).focus();
    await userEvent.keyboard('{ArrowLeft}');
    expect(big()).toHaveAccessibleName('Captura 3 de 3 de Celeste');

    await userEvent.click(within(dialog()).getByRole('button', { name: 'Fechar' }));
    expect(dialog().open).toBe(false);
    expect(screen.getByRole('button', { name: 'Captura 3 de 3 de Celeste' })).toHaveFocus();
  });

  it('sem capturas, a seção não aparece', () => {
    const { container } = render(<GameGallery name="Celeste" screenshots={[]} />);

    expect(container).toBeEmptyDOMElement();
  });
});

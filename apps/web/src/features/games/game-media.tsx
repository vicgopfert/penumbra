'use client';

import type { GameMedia, GameVideo } from '@indie/contracts';
import { type KeyboardEvent, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { igdbImageUrl, igdbWideSrcSet } from '@/lib/igdb';

// O player sem cookies de rastreamento do YouTube; mesmo assim, o Google recebe o IP de quem clica.
export const youtubeEmbedUrl = (youtubeId: string) =>
  `https://www.youtube-nocookie.com/embed/${youtubeId}?autoplay=1`;

// Decorativa: o nome do jogo está logo abaixo, no título da ficha.
export function ArtworkBand({ artwork }: { artwork: string }) {
  return (
    // As imagens vêm em vários tamanhos da CDN da IGDB, que o otimizador do Next não serve.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={igdbImageUrl(artwork, 'screenshot_big')}
      srcSet={igdbWideSrcSet(artwork)}
      sizes="100vw"
      alt=""
      // Teto provisório com o site em largura cheia; a ficha nova (B-142) redesenha a faixa.
      className="aspect-21/9 max-h-[min(26rem,45vh)] w-full rounded-md bg-muted object-cover"
    />
  );
}

// Nada do YouTube carrega antes do clique: o pôster é uma captura da CDN da IGDB, e o player só
// entra no lugar dele quando a pessoa pede.
export function GameVideos({ media }: { media: GameMedia }) {
  if (media.videos.length === 0) return null;
  const poster = media.screenshots[0] ?? media.artwork;
  return (
    <section aria-labelledby="game-videos" className="space-y-3">
      <h2 id="game-videos" className="font-medium">
        {media.videos.length === 1 ? 'Vídeo' : 'Vídeos'}
      </h2>
      <p className="text-sm text-muted-foreground">O vídeo abre no player do YouTube.</p>
      <ul className="max-w-3xl space-y-4">
        {media.videos.map((video, index) => (
          <li key={video.youtubeId}>
            <VideoPlayer video={video} poster={index === 0 ? poster : null} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function VideoPlayer({ video, poster }: { video: GameVideo; poster: string | null }) {
  const [playing, setPlaying] = useState(false);
  const label = video.name ? `Assistir: ${video.name}` : 'Assistir ao vídeo';
  if (playing) {
    return (
      <iframe
        src={youtubeEmbedUrl(video.youtubeId)}
        title={video.name ?? 'Vídeo do jogo'}
        // O YouTube recusa o player sem a origem da página.
        referrerPolicy="strict-origin-when-cross-origin"
        allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
        allowFullScreen
        className="aspect-video w-full rounded-md"
      />
    );
  }
  return (
    <div className="space-y-2">
      {poster && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={igdbImageUrl(poster, 'screenshot_big')}
          alt=""
          loading="lazy"
          className="aspect-video w-full rounded-md bg-muted object-cover"
        />
      )}
      <Button type="button" variant="outline" onClick={() => setPlaying(true)}>
        <span aria-hidden="true">▶</span> {label}
      </Button>
    </div>
  );
}

export function GameGallery({ name, screenshots }: { name: string; screenshots: string[] }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const thumbs = useRef<(HTMLButtonElement | null)[]>([]);
  const [current, setCurrent] = useState(0);
  if (screenshots.length === 0) return null;

  const total = screenshots.length;
  const label = (index: number) => `Captura ${index + 1} de ${total} de ${name}`;
  const open = (index: number) => {
    setCurrent(index);
    dialog.current?.showModal();
  };
  const step = (delta: number) => setCurrent((index) => (index + delta + total) % total);
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'ArrowLeft') step(-1);
    if (event.key === 'ArrowRight') step(1);
  };

  return (
    <section aria-labelledby="game-images" className="space-y-3">
      <h2 id="game-images" className="font-medium">
        Imagens
      </h2>
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {screenshots.map((imageId, index) => (
          <li key={imageId}>
            <button
              type="button"
              ref={(button) => {
                thumbs.current[index] = button;
              }}
              aria-label={label(index)}
              onClick={() => open(index)}
              className="block w-full rounded-md focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={igdbImageUrl(imageId, 'screenshot_med')}
                alt=""
                loading="lazy"
                className="aspect-video w-full rounded-md bg-muted object-cover"
              />
            </button>
          </li>
        ))}
      </ul>
      <dialog
        ref={dialog}
        aria-label={label(current)}
        onKeyDown={onKeyDown}
        onClose={() => thumbs.current[current]?.focus()}
        className="m-auto w-full max-w-5xl rounded-md bg-background p-4 backdrop:bg-black/80"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={igdbImageUrl(screenshots[current]!, 'screenshot_huge')}
          alt={label(current)}
          className="aspect-video w-full rounded-md bg-muted object-contain"
        />
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-muted-foreground" aria-live="polite">
            {current + 1} de {total}
          </p>
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={() => step(-1)}>
              Anterior
            </Button>
            <Button type="button" variant="outline" onClick={() => step(1)}>
              Próxima
            </Button>
            <Button type="button" onClick={() => dialog.current?.close()}>
              Fechar
            </Button>
          </div>
        </div>
      </dialog>
    </section>
  );
}

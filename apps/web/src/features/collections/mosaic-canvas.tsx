'use client';

import { useEffect, useRef, useState } from 'react';
import { igdbImageUrl } from '@/lib/igdb';
import { cn } from '@/lib/utils';

const COVER_RATIO = 374 / 264;
const GAP = 14;
const RADIUS = 10;

// O mosaico é desenhado num <canvas>, e não em <img>: com o desfoque, cada capa pintada ficava maior
// que a primeira capa da grade e virava o LCP, esperando uma imagem de prioridade baixa. Um canvas não
// conta para o LCP. As capas carregam depois da hidratação, com prioridade baixa, e o desenho entra
// de uma vez. Na largura do celular são 6 colunas; a partir de 768 px, 12.
export function MosaicCanvas({
  coverImageIds,
  className,
}: {
  coverImageIds: string[];
  className: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);
  // A lista de capas como texto: o efeito só refaz o desenho quando elas mudam.
  const key = coverImageIds.join(',');

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    let cancelled = false;
    let images: HTMLImageElement[] = [];

    const draw = () => {
      const context = canvas.getContext('2d');
      if (!context || images.length === 0) return;
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      canvas.width = width;
      canvas.height = height;
      const columns = width >= 768 ? 12 : 6;
      const tile = (width - GAP * (columns - 1)) / columns;
      const tileHeight = tile * COVER_RATIO;
      const rows = Math.ceil(height / (tileHeight + GAP));
      for (let row = 0; row < rows; row++) {
        for (let column = 0; column < columns; column++) {
          const image = images[(row * columns + column) % images.length]!;
          const x = column * (tile + GAP);
          const y = row * (tileHeight + GAP);
          context.save();
          context.beginPath();
          context.roundRect(x, y, tile, tileHeight, RADIUS);
          context.clip();
          drawCover(context, image, x, y, tile, tileHeight);
          context.restore();
        }
      }
    };

    void Promise.all(
      key.split(',').map(
        (id) =>
          new Promise<HTMLImageElement | null>((resolve) => {
            const image = new Image();
            image.fetchPriority = 'low';
            image.onload = () => resolve(image);
            image.onerror = () => resolve(null);
            image.src = igdbImageUrl(id, 'cover_small');
          }),
      ),
    ).then((loaded) => {
      if (cancelled) return;
      images = loaded.filter((image): image is HTMLImageElement => image !== null);
      if (images.length === 0) return;
      draw();
      setReady(true);
    });

    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(draw);
    observer?.observe(canvas);
    return () => {
      cancelled = true;
      observer?.disconnect();
    };
  }, [key]);

  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      data-ready={ready ? '' : undefined}
      className={cn(className, !ready && 'invisible')}
    />
  );
}

// Preenche a célula como object-fit: cover.
function drawCover(
  context: CanvasRenderingContext2D,
  image: HTMLImageElement,
  x: number,
  y: number,
  width: number,
  height: number,
) {
  const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight);
  const drawWidth = image.naturalWidth * scale;
  const drawHeight = image.naturalHeight * scale;
  context.drawImage(
    image,
    x + (width - drawWidth) / 2,
    y + (height - drawHeight) / 2,
    drawWidth,
    drawHeight,
  );
}

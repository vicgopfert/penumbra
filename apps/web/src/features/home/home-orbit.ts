import type { CSSProperties } from 'react';

// A coluna da direita do topo, igual com e sem sessão: no celular, uma fileira que rola; a partir de
// 768 px, uma caixa em que a capa principal fica no centro e as outras em volta. Os tamanhos e as
// alturas são medidos pela altura da caixa (cqh), e as posições horizontais se espalham pela
// largura: as capas dos lados vão às bordas, a do centro fica no meio. De 768 a 1279 px a caixa é
// quadrada; ao lado do texto, ela ocupa a largura da coluna, com altura de até 21rem.
// A partir de 1536 px, a caixa tem proporção fixa de 6:5, até 760 px de largura, e as capas ficam em
// órbita: cada uma tem ângulo, raio (fração da largura da caixa) e escala, e os tamanhos são medidos
// pela largura da caixa (cqw), com limites em px.
export const ORBIT_WIDTH = 'md:max-w-[35rem] xl:max-w-none 2xl:max-w-[760px]';
export const ORBIT_BOX =
  'relative md:aspect-square md:w-full md:max-w-[35rem] md:[container-type:size] xl:aspect-auto xl:h-[min(100cqw,21rem)] xl:max-w-none 2xl:aspect-[6/5] 2xl:h-auto 2xl:max-w-[760px]';
export const ORBIT_LIST =
  '-mx-gutter flex snap-x snap-mandatory scroll-px-gutter gap-3 overflow-x-auto px-gutter pt-1 pb-3 md:static md:m-0 md:block md:overflow-visible md:p-0';
export const ORBIT_ITEM =
  'w-[40%] shrink-0 snap-start md:absolute md:top-(--y) md:left-[calc((100%-var(--w))*var(--fx))] md:w-(--w) 2xl:top-(--py) 2xl:left-(--px) 2xl:w-(--pw)';

// A órbita (a partir de 1536 px). O centro é o ponto do meio da capa principal, em % da caixa.
export type PolarCenter = { x: number; y: number };
export type PolarSlot = { angle: number; radius: number; scale: number };

const BOX_RATIO = 5 / 6;
const MAIN_SIZE = 'clamp(120px,23cqw,180px)';
const AROUND_SIZE = {
  example: 'clamp(76px,13cqw,130px)',
  forYou: 'clamp(76px,15cqw,130px)',
} as const;
const HALF_HEIGHT = 374 / 264 / 2;

// As variáveis de posição da capa principal, no centro da órbita.
export const polarCenterStyle = ({ x, y }: PolarCenter) =>
  ({
    '--pw': MAIN_SIZE,
    '--px': `calc(${x}cqw - var(--pw) / 2)`,
    '--py': `calc(${y * BOX_RATIO}cqw - var(--pw) * ${HALF_HEIGHT})`,
  }) as CSSProperties;

// As variáveis de posição de uma capa em volta: 0° é a direita, e o ângulo cresce no sentido do
// relógio.
export const polarStyle = (
  { x, y }: PolarCenter,
  { angle, radius, scale }: PolarSlot,
  size: keyof typeof AROUND_SIZE,
) => {
  const rad = (angle * Math.PI) / 180;
  const dx = Math.cos(rad) * radius * 100;
  const dy = Math.sin(rad) * radius * 100;
  return {
    '--pw': `calc(${AROUND_SIZE[size]} * ${scale})`,
    '--px': `calc(${x + dx}cqw - var(--pw) / 2)`,
    '--py': `calc(${y * BOX_RATIO + dy}cqw - var(--pw) * ${HALF_HEIGHT})`,
  } as CSSProperties;
};

// Sem sessão: Celeste um pouco fora do centro, e os cinco semelhantes na ordem do exemplo, com as
// capas em volta a 13cqw. Ângulos e raios ajustados a partir do ponto de partida combinado, por uma
// busca que confere, para caixas de 510 a 760 px, que capas, nomes e pílulas não se tocam (a pílula
// só na própria capa, e a 12 px de Celeste), ficam na largura da caixa e não se alinham.
export const EXAMPLE_POLAR_CENTER: PolarCenter = { x: 49, y: 52 };
export const EXAMPLE_POLAR: PolarSlot[] = [
  { angle: -150, radius: 0.4, scale: 0.9 },
  { angle: -54, radius: 0.39, scale: 1 },
  { angle: -15, radius: 0.44, scale: 0.85 },
  { angle: 26, radius: 0.41, scale: 0.95 },
  { angle: 165, radius: 0.42, scale: 1 },
];

// Com sessão: a 1ª recomendação no centro e as outras sobre o anel, menores pela ordem, com as capas
// em volta a 15cqw (ângulos ajustados pela mesma busca).
export const FOR_YOU_POLAR_CENTER: PolarCenter = { x: 46, y: 48 };
export const FOR_YOU_RING = 0.4;
export const FOR_YOU_POLAR: PolarSlot[] = [
  { angle: -140, radius: FOR_YOU_RING, scale: 0.95 },
  { angle: -45, radius: FOR_YOU_RING, scale: 0.88 },
  { angle: 20, radius: FOR_YOU_RING, scale: 0.82 },
  { angle: 145, radius: FOR_YOU_RING, scale: 0.76 },
];

// Na órbita, nomes e pílulas vão de 12 a 14 px, pela largura da caixa.
export const POLAR_TEXT = '2xl:text-[clamp(12px,1.8cqw,14px)]';

// Sob as capas pequenas, o nome e o que vem abaixo dele podem passar um pouco da largura da capa,
// para o lado livre (a capa do centro fica longe o bastante), em vez de quebrar ou ser cortados.
export const ORBIT_SPREAD = {
  start: 'md:w-[136%]',
  center: 'md:-mx-[18%] md:w-[136%] md:text-center',
  end: 'md:-ml-[36%] md:w-[136%] md:text-right',
} as const;

// fx: de 0 (encostada à esquerda) a 1 (encostada à direita); y e w em % da altura da caixa.
export type OrbitSlot = { fx: number; y: number; w: number; align: 'start' | 'center' | 'end' };

export const slotStyle = ({ fx, y, w }: OrbitSlot) =>
  ({ '--fx': fx, '--y': `${y}cqh`, '--w': `${w}cqh` }) as CSSProperties;

const COVER_RATIO = 374 / 264;

// O centro da capa, em px, numa caixa de largura width e altura height.
export const coverCenter = ({ fx, y, w }: OrbitSlot, width: number, height: number) => {
  const coverWidth = (w * height) / 100;
  return {
    x: (width - coverWidth) * fx + coverWidth / 2,
    y: (y * height) / 100 + (coverWidth * COVER_RATIO) / 2,
  };
};

// O centro da capa em CSS, para o que se posiciona sem medir a caixa.
export const coverCenterStyle = ({ fx, y, w }: OrbitSlot) => ({
  left: `calc((100% - ${w}cqh) * ${fx} + ${w / 2}cqh)`,
  top: `${y + (w * COVER_RATIO) / 2}cqh`,
});

const CENTER = 37;
const AROUND = 22;

// Exemplo sem sessão: Celeste embaixo, no centro, e os cinco semelhantes em volta, um acima dela e
// dois de cada lado, na ordem do exemplo.
export const EXAMPLE_SOURCE_SLOT: OrbitSlot = { fx: 0.5, y: 44, w: CENTER, align: 'center' };
export const EXAMPLE_SLOTS: OrbitSlot[] = [
  { fx: 0, y: 10, w: AROUND, align: 'start' },
  { fx: 0.5, y: 0, w: AROUND, align: 'center' },
  { fx: 1, y: 10, w: AROUND, align: 'end' },
  { fx: 1, y: 56, w: AROUND, align: 'end' },
  { fx: 0, y: 56, w: AROUND, align: 'start' },
];

// "Para você": a primeira recomendação no centro e as outras quatro em arco, nos cantos, de 1 a 5
// no sentido do relógio a partir do canto de cima, à esquerda. Cada canto tem a altura de uma Capa
// com o nome em duas linhas e o ano (cerca de metade da caixa).
export const FOR_YOU_SLOTS: OrbitSlot[] = [
  { fx: 0.5, y: 14, w: CENTER, align: 'center' },
  { fx: 0, y: 0, w: AROUND, align: 'start' },
  { fx: 1, y: 0, w: AROUND, align: 'end' },
  { fx: 1, y: 51, w: AROUND, align: 'end' },
  { fx: 0, y: 51, w: AROUND, align: 'start' },
];

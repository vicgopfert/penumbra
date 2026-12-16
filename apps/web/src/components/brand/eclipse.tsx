import { type CSSProperties, useId } from 'react';
import { cn } from '@/lib/utils';

// O eclipse é o símbolo da Penumbra: um disco de luz coberto em parte por um disco de sombra. A marca
// usa a cobertura "mark"; os modos de descoberta usam as outras três, da luz plena (Mais conhecidos)
// à penumbra (Fora do óbvio). Geometria num quadro de 64 × 64.
const SHADOWS = {
  mark: { cx: 39, cy: 26, r: 19 },
  full: { cx: 64, cy: 12, r: 20 },
  half: { cx: 50, cy: 20, r: 20 },
  ring: { cx: 36, cy: 28, r: 19 },
} as const;

// O degradê da luz vem do <BrandDefs>, posto uma vez no layout; sem ele, fica o âmbar liso.
const LIGHTS = {
  brand: 'url(#penumbra-light) #ffb547',
  lume: 'var(--color-lume)',
  ember: 'var(--color-ember)',
  moon: 'var(--color-moon)',
} as const;

export type EclipseCoverage = keyof typeof SHADOWS;

// A sombra tem a cor do que está atrás dela; sobre outra superfície, a classe do pai define
// --eclipse-shadow (por exemplo, [--eclipse-shadow:var(--color-umbra-850)]). Sobre um fundo que muda
// (a placa do dial das recomendações), cutout recorta a sombra da luz numa máscara, e nada é pintado
// fora do disco de luz.
const shadowStyle: CSSProperties = { fill: 'var(--eclipse-shadow, var(--color-umbra-900))' };

export function Eclipse({
  coverage = 'mark',
  tone = 'brand',
  halo = false,
  cutout = false,
  className,
}: {
  coverage?: EclipseCoverage;
  tone?: keyof typeof LIGHTS;
  halo?: boolean;
  cutout?: boolean;
  className?: string;
}) {
  const maskId = `eclipse-cut-${useId().replace(/[^\w-]/g, '')}`;
  const shadow = SHADOWS[coverage];
  const light = LIGHTS[tone];
  return (
    <svg
      viewBox="0 0 64 64"
      aria-hidden="true"
      focusable="false"
      className={cn('shrink-0 overflow-visible', className)}
    >
      {cutout && (
        <mask id={maskId} maskUnits="userSpaceOnUse" x="-16" y="-16" width="96" height="96">
          <rect x="-16" y="-16" width="96" height="96" fill="white" />
          <circle cx={shadow.cx} cy={shadow.cy} r={shadow.r} fill="black" />
        </mask>
      )}
      <g mask={cutout ? `url(#${maskId})` : undefined}>
        {halo && (
          <circle
            cx="32"
            cy="32"
            r="21"
            fill={light}
            opacity="0.5"
            style={{ filter: 'blur(4px)' }}
          />
        )}
        <circle cx="32" cy="32" r="20" fill={light} />
      </g>
      {!cutout && <circle cx={shadow.cx} cy={shadow.cy} r={shadow.r} style={shadowStyle} />}
    </svg>
  );
}

// Definições compartilhadas pelos símbolos da página: um só <svg> invisível no layout.
export function BrandDefs() {
  return (
    <svg aria-hidden="true" focusable="false" width="0" height="0" className="absolute">
      <defs>
        <linearGradient id="penumbra-light" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="#ff8a6e" />
          <stop offset="1" stopColor="#ffb547" />
        </linearGradient>
      </defs>
    </svg>
  );
}

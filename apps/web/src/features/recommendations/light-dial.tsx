import type { DiscoveryMode } from '@indie/contracts';
import { type ReactNode, useId } from 'react';
import { Eclipse } from '@/components/brand/eclipse';
import { cn } from '@/lib/utils';
import { MODE_ECLIPSE, MODE_LIGHT } from './mode-eclipse';
import { DISCOVERY_MODE_TEXTS } from './modes';

const TONE_TEXT = { lume: 'text-lume', ember: 'text-ember', moon: 'text-moon' } as const;

const TONE_LIGHT = {
  lume: '[--dial-light:var(--color-lume)]',
  ember: '[--dial-light:var(--color-ember)]',
  moon: '[--dial-light:var(--color-moon)]',
} as const;

// A placa desliza até o modo, com a tinta e o brilho da cor dele.
const PLATE: Record<DiscoveryMode, string> = {
  POPULAR:
    'translate-x-0 bg-[rgb(255_181_71/0.16)] shadow-[inset_0_0_0_1px_rgb(255_181_71/0.5),0_0_28px_rgb(255_181_71/0.25)]',
  BALANCED:
    'translate-x-full bg-[rgb(255_138_110/0.14)] shadow-[inset_0_0_0_1px_rgb(255_138_110/0.45),0_0_24px_rgb(255_138_110/0.2)]',
  DISCOVERY:
    'translate-x-[200%] bg-[rgb(169_177_255/0.12)] shadow-[inset_0_0_0_1px_rgb(169_177_255/0.4),0_0_24px_rgb(169_177_255/0.16)]',
};

export type ModeDialState = {
  // O modo gravado, que os botões marcam como pressionado.
  mode: DiscoveryMode;
  // O modo que a placa, o eclipse e a luz mostram: o escolhido, enquanto grava.
  shown: DiscoveryMode;
  saving: boolean;
  onSelect: (mode: DiscoveryMode) => void;
};

// O "dial de luz": o eclipse grande com o modo e a frase dele, e a trilha dos três modos. Botões de
// alternar, e não de opção: cada seta do teclado num grupo de opções gravaria um modo. O nome
// acessível de cada botão é só o nome do modo, e a frase é a descrição; o cabeçalho repete o que
// os botões já dizem e fica fora do leitor de tela. Enquanto grava, os botões ficam aria-disabled,
// e não disabled, para o foco do teclado não cair da página. Abaixo de 768 px, o dial é compacto: o eclipse
// menor, e a trilha embaixo, sem o nível de luz. A variante fina (slim, no "ver mais") fica numa linha
// só: o eclipse de 72 px, o texto e a trilha sem o nível de luz, com o aviso alinhado à direita; a
// trilha desce para baixo do texto quando os dois não cabem lado a lado (cerca de 960 px).
export function LightDial({
  dial: { mode, shown, saving, onSelect },
  status,
  slim = false,
}: {
  dial: ModeDialState;
  status: ReactNode;
  slim?: boolean;
}) {
  const id = useId();
  const descriptionId = (option: DiscoveryMode) => `${id}-${option}`;
  const shownText = DISCOVERY_MODE_TEXTS.find((text) => text.mode === shown);
  const { tone } = MODE_ECLIPSE[shown];

  return (
    <div
      className={cn(
        'flex flex-col gap-3.5 rounded-3xl bg-umbra-850 p-4 shadow-[inset_0_1px_0_rgb(255_255_255/0.05)]',
        slim
          ? 'md:flex-row md:flex-wrap md:items-center md:gap-x-10 md:gap-y-4 md:py-4.5 md:pr-5 md:pl-6'
          : 'md:flex-row md:flex-wrap md:items-center md:gap-x-10 md:gap-y-6 md:rounded-[28px] md:px-7 md:py-6',
      )}
    >
      <div
        aria-hidden="true"
        className={cn('flex min-w-0 items-center gap-4', slim ? 'md:flex-[1_1_360px]' : 'md:gap-6')}
      >
        <DialEclipse mode={shown} className={cn('size-16', slim ? 'md:size-18' : 'md:size-26')} />
        <div className="flex min-w-0 flex-col gap-1.5">
          <span className="eyebrow">
            Modo de descoberta ·{' '}
            <span className={cn('transition-colors duration-600', TONE_TEXT[tone])}>
              {MODE_LIGHT[shown].level}
            </span>
          </span>
          <span
            className={cn(
              'font-display text-2xl leading-[1.1] font-semibold',
              !slim && 'md:text-[1.875rem]',
            )}
          >
            {shownText?.name}
          </span>
          <span
            className={cn(
              'max-w-[44ch] text-[0.8125rem] text-mist',
              !slim && 'md:text-[0.9375rem]',
            )}
          >
            {shownText?.description}
          </span>
        </div>
      </div>
      <div
        className={cn(
          'flex min-w-0 flex-col gap-3.5 md:ml-auto md:max-w-[68rem] md:flex-[1_1_560px]',
          slim ? 'md:gap-1.5 md:[&>[aria-live]]:text-right' : 'md:gap-2',
        )}
      >
        <div
          role="group"
          aria-label="Modo de descoberta"
          className="relative flex rounded-3xl bg-umbra-900 p-1.5 shadow-[inset_0_0_0_1px_var(--color-umbra-700)]"
        >
          <span
            aria-hidden="true"
            className={cn(
              'absolute inset-y-1.5 left-1.5 w-[calc((100%-12px)/3)] rounded-[18px]',
              'transition-[translate,background-color,box-shadow] duration-480 ease-out-soft',
              PLATE[shown],
            )}
          />
          {DISCOVERY_MODE_TEXTS.map(({ mode: option, name }) => (
            <button
              key={option}
              type="button"
              aria-pressed={option === mode}
              aria-describedby={descriptionId(option)}
              aria-disabled={saving || undefined}
              data-lit={option === shown || undefined}
              onClick={() => !saving && option !== mode && onSelect(option)}
              className={cn(
                'relative flex min-h-14 flex-1 flex-col items-center justify-center gap-1.5 rounded-[18px] px-1 text-center text-mist',
                'transition-colors duration-160 hover:text-light data-lit:text-light',
                !slim && 'md:min-h-18',
              )}
            >
              <Eclipse
                {...MODE_ECLIPSE[option]}
                cutout
                className={cn('size-[22px]', !slim && 'md:size-[26px]')}
              />
              <span
                className={cn(
                  'text-[0.8125rem] leading-tight font-semibold',
                  !slim && 'md:text-[0.9375rem]',
                )}
              >
                {name}
              </span>
              <span
                aria-hidden="true"
                className={cn(
                  'hidden text-[0.6875rem] tracking-[0.08em] text-ash uppercase',
                  !slim && 'md:block',
                )}
              >
                {MODE_LIGHT[option].level}
              </span>
            </button>
          ))}
        </div>
        {DISCOVERY_MODE_TEXTS.map(({ mode: option, description }) => (
          <p key={option} id={descriptionId(option)} className="sr-only">
            {description}
          </p>
        ))}
        {status}
      </div>
    </div>
  );
}

// O eclipse grande do dial: o disco de sombra parte do anel e desliza até a cobertura do modo (só
// transform), e a luz e o halo trocam de cor. Aqui a sombra é um disco pintado na cor do painel, que
// passa da borda da luz de propósito; os eclipses dos botões usam recorte (cutout).
function DialEclipse({ mode, className }: { mode: DiscoveryMode; className?: string }) {
  const haloId = `dial-halo-${useId().replace(/[^\w-]/g, '')}`;
  const [x, y] = MODE_LIGHT[mode].shadowShift;
  const lightTransition = 'transition-[fill,stop-color] duration-600';

  return (
    <svg
      viewBox="0 0 64 64"
      aria-hidden="true"
      focusable="false"
      className={cn('shrink-0 overflow-visible', TONE_LIGHT[MODE_ECLIPSE[mode].tone], className)}
    >
      <defs>
        <radialGradient id={haloId}>
          <stop
            offset="55%"
            stopOpacity={0.35}
            className={cn('[stop-color:var(--dial-light)]', lightTransition)}
          />
          <stop
            offset="100%"
            stopOpacity={0}
            className={cn('[stop-color:var(--dial-light)]', lightTransition)}
          />
        </radialGradient>
      </defs>
      <circle cx="32" cy="32" r="32" fill={`url(#${haloId})`} />
      <circle cx="32" cy="32" r="20" className={cn('fill-(--dial-light)', lightTransition)} />
      <circle
        cx="36"
        cy="28"
        r="19.5"
        className="fill-umbra-850 transition-transform duration-600 ease-out-soft"
        style={{ transform: `translate(${x}px, ${y}px)` }}
      />
    </svg>
  );
}

// A barra do modo, fixa logo abaixo do cabeçalho enquanto o dial está fora da tela: "Modo" e os
// três botões, com o eclipse de cada um; o nome aparece em todos a partir de 768 px e, abaixo, só no
// ativo (nos outros, vai para o leitor de tela). Os mesmos botões de alternar e o mesmo estado do
// dial. Entra descendo 8 px em 280 ms; com "reduzir movimento", aparece direto.
export function ModeBar({ dial: { mode, shown, saving, onSelect } }: { dial: ModeDialState }) {
  return (
    <div className="pointer-events-none fixed inset-x-0 top-16 z-30 motion-safe:animate-[mode-bar-in_280ms_var(--ease-out-soft)]">
      <div className="shell flex justify-center py-2.5 max-md:bg-[linear-gradient(var(--color-umbra-900)_70%,transparent)]">
        <div
          role="group"
          aria-label="Modo de descoberta"
          className="pointer-events-auto flex items-center gap-1 rounded-full bg-umbra-850/86 py-2 pr-2 pl-3.5 shadow-[inset_0_0_0_1px_var(--color-umbra-700),0_12px_32px_-16px_rgb(0_0_0/0.8)] backdrop-blur-md md:gap-2"
        >
          <span aria-hidden="true" className="eyebrow mr-1">
            Modo
          </span>
          {DISCOVERY_MODE_TEXTS.map(({ mode: option, name }) => (
            <button
              key={option}
              type="button"
              aria-pressed={option === mode}
              aria-disabled={saving || undefined}
              data-lit={option === shown || undefined}
              onClick={() => !saving && option !== mode && onSelect(option)}
              className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-[0.8125rem] font-semibold text-mist transition-colors duration-160 hover:text-light data-lit:bg-umbra-700 data-lit:text-light"
            >
              <Eclipse {...MODE_ECLIPSE[option]} cutout className="size-4" />
              <span className={cn(option !== shown && 'max-md:sr-only')}>{name}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

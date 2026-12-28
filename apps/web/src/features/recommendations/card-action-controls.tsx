'use client';

import { type GameSummary, RATING_MAX, RATING_MIN } from '@indie/contracts';
import { BookmarkCheck, BookmarkPlus, Ellipsis, EyeOff, Star, Undo2 } from 'lucide-react';
import { Dialog, DropdownMenu } from 'radix-ui';
import {
  type FormEvent,
  type ReactNode,
  type RefObject,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react';
import { Button, buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { CardActionDone, CardActionRequest, CardActions } from './card-actions';

const SCORES = Array.from({ length: RATING_MAX - RATING_MIN + 1 }, (_, i) => RATING_MIN + i);

// "Já joguei" não vale para um jogo que ainda não saiu.
const canPlay = (game: GameSummary) => game.releaseStatus !== 'UPCOMING';

// O rótulo do palco com mouse, a partir de 768 px: fechado, só o ícone aparece; o botão se abre no
// hover e no foco do teclado. O texto continua no nome acessível o tempo todo.
const STAGE_LABEL =
  'md:whitespace-nowrap md:can-hover:max-w-0 md:can-hover:overflow-hidden md:can-hover:opacity-0 md:can-hover:motion-safe:transition-[max-width,opacity,margin,padding] md:can-hover:motion-safe:duration-240 md:can-hover:motion-safe:ease-standard md:can-hover:group-hover/action:ml-2 md:can-hover:group-hover/action:max-w-48 md:can-hover:group-hover/action:pr-1 md:can-hover:group-hover/action:opacity-100 md:can-hover:group-focus-visible/action:ml-2 md:can-hover:group-focus-visible/action:max-w-48 md:can-hover:group-focus-visible/action:pr-1 md:can-hover:group-focus-visible/action:opacity-100';

// As três ações, com o nome do jogo para o leitor de tela. bar: a fileira no pé da Linha, com o
// ícone sobre o rótulo; stage: os botões do palco, em pílula ao lado do "Ver a ficha" (leading) e,
// no celular, em três colunas abaixo do palco.
export function CardActionButtons({
  game,
  actions,
  variant,
  className,
  firstButton,
  leading,
}: {
  game: GameSummary;
  actions: CardActions;
  variant: 'bar' | 'stage';
  className?: string;
  firstButton?: RefObject<HTMLButtonElement | null>;
  leading?: ReactNode;
}) {
  const [playing, setPlaying] = useState<HTMLElement | null>(null);
  const played = canPlay(game);
  const button =
    variant === 'bar'
      ? 'flex min-h-11 flex-1 flex-col items-center justify-start gap-1 rounded-lg px-1 py-1.5 text-center text-xs leading-tight font-semibold text-mist transition-colors duration-160 hover:bg-[rgb(255_255_255/0.08)] hover:text-light disabled:opacity-40 [&_svg]:size-4.5 [&_svg]:text-lume'
      : buttonVariants({
          variant: 'outline',
          size: null,
          className:
            'group/action h-11 gap-1.5 px-3.5 text-sm max-md:h-auto max-md:min-h-11 max-md:flex-1 max-md:flex-col max-md:gap-1 max-md:rounded-2xl max-md:px-1 max-md:py-2 max-md:text-xs md:can-hover:gap-0 md:can-hover:px-[13px] [&_svg]:text-lume',
        });
  const label = variant === 'stage' ? STAGE_LABEL : undefined;

  const group = (
    <div
      role="group"
      aria-label={`Ações para ${game.name}`}
      className={cn(
        variant === 'bar'
          ? 'flex gap-1 rounded-xl bg-umbra-950/45 p-1 shadow-[inset_0_0_0_1px_rgb(255_255_255/0.05)]'
          : 'flex gap-2 max-md:flex-1 md:flex-wrap',
      )}
    >
      <button
        ref={firstButton}
        type="button"
        disabled={actions.saving}
        className={button}
        onClick={(event) => actions.perform({ action: 'WANT_TO_PLAY' }, event.currentTarget)}
      >
        <BookmarkPlus aria-hidden />
        <span className={label}>
          Quero jogar<span className="sr-only">: {game.name}</span>
        </span>
      </button>
      {played && (
        <button
          type="button"
          disabled={actions.saving}
          aria-haspopup="dialog"
          className={button}
          onClick={(event) => setPlaying(event.currentTarget)}
        >
          <Star aria-hidden />
          <span className={label}>
            Já joguei<span className="sr-only">: {game.name}</span>
          </span>
        </button>
      )}
      <button
        type="button"
        disabled={actions.saving}
        className={button}
        onClick={(event) => actions.perform({ action: 'NOT_INTERESTED' }, event.currentTarget)}
      >
        <EyeOff aria-hidden />
        <span className={label}>
          Não me interessa<span className="sr-only">: {game.name}</span>
        </span>
      </button>
    </div>
  );

  return (
    <div className={className}>
      {leading ? (
        <div className="flex items-center gap-2">
          {leading}
          {group}
        </div>
      ) : (
        group
      )}
      <ActionError
        actions={actions}
        hidden={playing !== null}
        className={leading ? 'md:absolute md:top-full' : undefined}
      />
      {played && (
        <PlayedDialog
          game={game}
          actions={actions}
          opener={playing}
          onClose={() => setPlaying(null)}
        />
      )}
    </div>
  );
}

// Na Capa, as ações ficam num menu: o botão redondo no canto da capa aparece sempre no toque e, com
// o mouse, no hover e no foco.
export function CoverActionsMenu({
  game,
  actions,
  trigger,
}: {
  game: GameSummary;
  actions: CardActions;
  trigger: RefObject<HTMLButtonElement | null>;
}) {
  const [playing, setPlaying] = useState<HTMLElement | null>(null);
  const played = canPlay(game);
  const chosen = useRef(false);
  const choose = (request: CardActionRequest) => {
    chosen.current = true;
    actions.perform(request, trigger.current);
  };
  const item =
    'flex min-h-11 cursor-pointer items-center gap-3 rounded-xl px-3 text-sm font-semibold text-light outline-none select-none data-disabled:opacity-40 data-highlighted:bg-umbra-700 [&_svg]:size-4.5 [&_svg]:shrink-0 [&_svg]:text-lume';

  return (
    <>
      <DropdownMenu.Root>
        <DropdownMenu.Trigger asChild>
          <button
            ref={trigger}
            type="button"
            aria-label={`Ações para ${game.name}`}
            disabled={actions.saving}
            className="absolute top-0.5 right-0.5 z-10 grid size-11 place-items-center rounded-full transition-[opacity,translate] duration-160 ease-standard can-hover:opacity-0 can-hover:group-hover/tile:opacity-100 can-hover:group-has-[a:focus-visible]/tile:opacity-100 can-hover:focus-visible:opacity-100 can-hover:data-[state=open]:opacity-100 motion-safe:group-hover/tile:-translate-y-1 motion-safe:data-[state=open]:-translate-y-1"
          >
            <span className="grid size-8 place-items-center rounded-full bg-umbra-950/80 text-light shadow-[inset_0_0_0_1px_rgb(255_255_255/0.14)] backdrop-blur-sm">
              <Ellipsis aria-hidden className="size-4.5" />
            </span>
          </button>
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content
            // Escolhida uma ação, o foco só volta ao botão do menu se ela ainda não foi gravada;
            // gravada, ele já está no "Desfazer", e o botão, escondido sob o painel.
            onCloseAutoFocus={(event) => {
              if (!chosen.current) return;
              chosen.current = false;
              event.preventDefault();
              if (actions.awaitingFocus()) trigger.current?.focus();
            }}
            align="end"
            sideOffset={4}
            collisionPadding={12}
            className="z-50 min-w-52 rounded-2xl bg-umbra-800 p-1.5 shadow-[0_16px_40px_rgb(0_0_0/0.6),inset_0_0_0_1px_var(--color-line)] motion-safe:data-[state=open]:animate-in motion-safe:data-[state=open]:fade-in-0 motion-safe:data-[state=open]:zoom-in-95"
          >
            <DropdownMenu.Label className="line-clamp-1 px-3 pt-1.5 pb-1 text-xs text-ash">
              {game.name}
            </DropdownMenu.Label>
            <DropdownMenu.Item className={item} onSelect={() => choose({ action: 'WANT_TO_PLAY' })}>
              <BookmarkPlus aria-hidden />
              Quero jogar
            </DropdownMenu.Item>
            {played && (
              <DropdownMenu.Item className={item} onSelect={() => setPlaying(trigger.current)}>
                <Star aria-hidden />
                Já joguei
              </DropdownMenu.Item>
            )}
            <DropdownMenu.Item
              className={item}
              onSelect={() => choose({ action: 'NOT_INTERESTED' })}
            >
              <EyeOff aria-hidden />
              Não me interessa
            </DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
      {played && (
        <PlayedDialog
          game={game}
          actions={actions}
          opener={playing}
          onClose={() => setPlaying(null)}
        />
      )}
    </>
  );
}

// A nota de 1 a 5 é obrigatória; "Terminei" põe o jogo também em Concluídos. Só "Salvar" grava.
// Fechado sem salvar, o foco volta a quem abriu; salvo, vai ao "Desfazer" do painel.
function PlayedDialog({
  game,
  actions,
  opener,
  onClose,
}: {
  game: GameSummary;
  actions: CardActions;
  opener: HTMLElement | null;
  onClose: () => void;
}) {
  const [score, setScore] = useState<number | null>(null);
  const [completed, setCompleted] = useState(false);
  const saved = useRef(false);
  // Quem abriu o diálogo, guardado para o foco voltar a ele depois que o diálogo some.
  const lastOpener = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (opener) lastOpener.current = opener;
  }, [opener]);
  const open = opener !== null;

  const onOpenChange = (next: boolean) => {
    if (next) return;
    if (actions.saving) return;
    onClose();
  };
  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (score === null) return;
    actions.perform({ action: 'PLAYED', score, completed }, opener, {
      onSuccess: () => {
        saved.current = true;
        onClose();
      },
    });
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/70 motion-safe:data-[state=open]:animate-in motion-safe:data-[state=open]:fade-in-0" />
        <Dialog.Content
          onOpenAutoFocus={() => {
            saved.current = false;
            setScore(null);
            setCompleted(false);
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            if (saved.current) actions.focusUndo();
            else lastOpener.current?.focus();
          }}
          className="fixed top-1/2 left-1/2 z-50 flex w-[min(26rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 flex-col gap-5 rounded-3xl bg-umbra-800 p-6 shadow-[0_24px_60px_-12px_rgb(0_0_0/0.7),inset_0_0_0_1px_var(--color-line)] motion-safe:data-[state=open]:animate-in motion-safe:data-[state=open]:fade-in-0 motion-safe:data-[state=open]:zoom-in-95"
        >
          <div className="flex flex-col gap-1.5">
            <Dialog.Title className="font-display text-2xl leading-tight font-semibold tracking-[-0.01em]">
              Já joguei <span className="text-lume">{game.name}</span>
            </Dialog.Title>
            <Dialog.Description className="text-sm text-mist">
              Dê uma nota de 1 a 5. O jogo sai das suas recomendações.
            </Dialog.Description>
          </div>
          <form onSubmit={onSubmit} className="flex flex-col gap-5">
            <StarPicker score={score} disabled={actions.saving} onPick={setScore} />
            <label className="flex min-h-11 cursor-pointer items-center gap-3 text-[0.9375rem]">
              <input
                type="checkbox"
                checked={completed}
                disabled={actions.saving}
                onChange={(event) => setCompleted(event.target.checked)}
                className="size-5 accent-lume"
              />
              Terminei
              <span className="text-sm text-ash">(vai também para Concluídos)</span>
            </label>
            {actions.error && (
              <p role="alert" className="text-sm text-danger-bright">
                {actions.error}
              </p>
            )}
            <div className="flex justify-end gap-2">
              <Dialog.Close asChild>
                <Button type="button" variant="ghost" disabled={actions.saving}>
                  Cancelar
                </Button>
              </Dialog.Close>
              <Button type="submit" disabled={score === null || actions.saving}>
                {actions.saving ? 'Salvando…' : 'Salvar'}
              </Button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function StarPicker({
  score,
  disabled,
  onPick,
}: {
  score: number | null;
  disabled: boolean;
  onPick: (score: number) => void;
}) {
  const labelId = useId();
  return (
    <div className="flex flex-col gap-2">
      <span id={labelId} className="text-sm font-semibold">
        Sua nota
      </span>
      <div role="group" aria-labelledby={labelId} className="-ml-1.5 flex">
        {SCORES.map((option) => {
          const lit = score !== null && option <= score;
          return (
            <button
              key={option}
              type="button"
              aria-pressed={score === option}
              aria-label={`${option} de ${RATING_MAX}`}
              disabled={disabled}
              onClick={() => onPick(option)}
              className="grid size-11 place-items-center rounded-full transition-colors duration-160 hover:bg-umbra-700 disabled:opacity-40"
            >
              <Star
                aria-hidden
                className={cn('size-7', lit ? 'fill-lume text-lume' : 'text-ash')}
              />
            </button>
          );
        })}
      </div>
    </div>
  );
}

function ActionError({
  actions,
  hidden,
  className,
}: {
  actions: CardActions;
  hidden?: boolean;
  className?: string | undefined;
}) {
  if (!actions.error || hidden) return null;
  return (
    <p role="alert" className={cn('mt-2 text-xs text-danger-bright', className)}>
      {actions.error}
    </p>
  );
}

export function CoverActionError({ actions }: { actions: CardActions }) {
  return <ActionError actions={actions} />;
}

const DETAILS: Record<CardActionDone['action'], (done: CardActionDone) => string> = {
  WANT_TO_PLAY: () => 'Está em Quero jogar, no seu perfil.',
  PLAYED: ({ completed }) =>
    completed ? 'A nota foi salva, e o jogo está em Concluídos.' : 'A nota foi salva.',
  NOT_INTERESTED: () => 'Está em Ocultados, no seu perfil.',
};

const ICONS: Record<CardActionDone['action'], ReactNode> = {
  WANT_TO_PLAY: <BookmarkCheck aria-hidden />,
  PLAYED: <Star aria-hidden />,
  NOT_INTERESTED: <EyeOff aria-hidden />,
};

const PANELS = {
  card: {
    box: 'gap-3 rounded-xl p-4',
    text: 'text-[0.9375rem]',
    detail: true,
  },
  tile: {
    box: 'justify-between gap-2 rounded-xl p-3',
    text: 'text-xs leading-snug',
    detail: false,
  },
  queue: {
    box: 'justify-center gap-1.5 rounded-2xl p-1.5 xl:flex-row xl:items-center xl:justify-between xl:px-3',
    text: 'line-clamp-3 text-xs leading-snug xl:line-clamp-2',
    detail: false,
  },
  stage: {
    box: 'justify-center gap-4 rounded-3xl p-6 md:p-8',
    text: 'font-display text-2xl leading-tight font-semibold tracking-[-0.01em] text-balance md:text-3xl xl:text-4xl',
    detail: true,
  },
} as const;

// No lugar do jogo, do mesmo tamanho, até a próxima carga da lista: o que aconteceu e o "Desfazer".
export function ActionPanel({
  game,
  actions,
  done,
  size,
  className,
}: {
  game: GameSummary;
  actions: CardActions;
  done: CardActionDone;
  size: keyof typeof PANELS;
  className?: string;
}) {
  const id = useId();
  const { undoRef, undo, saving, error } = actions;
  const panel = PANELS[size];
  return (
    <div
      className={cn(
        'flex flex-col items-start bg-umbra-850 shadow-[inset_0_0_0_1px_var(--color-umbra-700)]',
        size === 'stage' && 'bg-umbra-900/85 backdrop-blur-sm',
        panel.box,
        className,
      )}
    >
      {size !== 'queue' && (
        <span className="grid size-9 place-items-center rounded-full bg-umbra-700 text-lume [&_svg]:size-4.5">
          {ICONS[done.action]}
        </span>
      )}
      <div id={id} className="flex flex-col gap-1">
        <p className={cn('text-light', panel.text)}>
          <span className="font-semibold">{game.name}</span> saiu das suas recomendações.
        </p>
        {panel.detail && <p className="text-sm text-mist">{DETAILS[done.action](done)}</p>}
      </div>
      <Button
        ref={undoRef}
        type="button"
        variant="outline"
        size={size === 'tile' || size === 'queue' ? 'xs' : 'sm'}
        aria-describedby={id}
        disabled={saving}
        onClick={undo}
        className={cn((size === 'tile' || size === 'queue') && 'h-11 w-full xl:w-auto')}
      >
        <Undo2 aria-hidden />
        {saving ? 'Desfazendo…' : 'Desfazer'}
      </Button>
      {error && (
        <p role="alert" className="text-xs text-danger-bright">
          {error}
        </p>
      )}
    </div>
  );
}

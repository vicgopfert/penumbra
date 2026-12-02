import { Gamepad2, Languages, Lightbulb, Monitor, Store } from 'lucide-react';
import type { ReactNode } from 'react';
import { Eclipse } from '@/components/brand/eclipse';
import { Reveal } from '@/components/motion/reveal';
import { Badge } from '@/components/ui/badge';
import { DISCOVERY_MODE_TEXTS } from '@/features/recommendations/modes';
import { cn } from '@/lib/utils';
import { HOME_EXAMPLE_GAMES } from './home-example';
import { commonTerms } from './shared-term';

const modeNames = DISCOVERY_MODE_TEXTS.map(({ name }) => name);
const MODES_SENTENCE = `${modeNames.slice(0, -1).join(', ')} e ${modeNames.at(-1)}`;

// Os termos do painel "Com motivo." são os mais frequentes no exemplo real de Celeste.
const EXAMPLE_TERMS = commonTerms(HOME_EXAMPLE_GAMES, 3);

// As três provas da proposta de valor, em painéis abaixo do topo (prancha Home). A ilustração de
// cada painel repete o que o texto diz, por isso fica fora do leitor de tela.
export function HomeProofs() {
  return (
    <Reveal
      as="section"
      aria-label="Por que a Penumbra"
      className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,18.75rem),1fr))] gap-5"
    >
      <ProofPanel
        icon={<Lightbulb aria-hidden className="size-5.5 text-lume" />}
        iconClassName="bg-lume-tint"
        title="Com motivo."
        illustration={EXAMPLE_TERMS.map(({ slug, name }) => (
          <Badge key={slug} tone="lume">
            {name}
          </Badge>
        ))}
        illustrationClassName="gap-1.5"
      >
        Cada recomendação diz o que o jogo tem em comum com o seu gosto: gêneros, temas e etiquetas.
      </ProofPanel>
      <ProofPanel
        icon={<Eclipse coverage="ring" tone="moon" className="size-6" />}
        iconClassName="bg-moon-tint [--eclipse-shadow:var(--color-moon-tint)]"
        title="Você escolhe o quanto fugir do óbvio."
        illustration={
          <>
            <IconLabel icon={<Eclipse coverage="full" tone="lume" className="size-4" />}>
              Luz plena
            </IconLabel>
            <IconLabel icon={<Eclipse coverage="half" tone="ember" className="size-4" />}>
              Meia-luz
            </IconLabel>
            <IconLabel icon={<Eclipse coverage="ring" tone="moon" className="size-4" />}>
              Penumbra
            </IconLabel>
          </>
        }
      >
        Três modos: {MODES_SENTENCE}.
      </ProofPanel>
      <ProofPanel
        icon={<Languages aria-hidden className="size-5.5 text-lume" />}
        iconClassName="bg-lume-tint"
        title="Tem português? Onde jogar?"
        illustration={
          <>
            <IconLabel icon={<Monitor aria-hidden className="size-4" />}>PC</IconLabel>
            <IconLabel icon={<Gamepad2 aria-hidden className="size-4" />}>Console</IconLabel>
            <IconLabel icon={<Store aria-hidden className="size-4" />}>Lojas oficiais</IconLabel>
          </>
        }
      >
        A ficha de cada jogo responde, com as plataformas e as lojas.
      </ProofPanel>
    </Reveal>
  );
}

function ProofPanel({
  icon,
  iconClassName,
  title,
  illustration,
  illustrationClassName,
  children,
}: {
  icon: ReactNode;
  iconClassName: string;
  title: string;
  illustration: ReactNode;
  illustrationClassName?: string;
  children: ReactNode;
}) {
  return (
    <article className="flex flex-col gap-3.5 rounded-lg bg-umbra-850 p-7 shadow-[inset_0_1px_0_rgb(255_255_255/0.04)] [--eclipse-shadow:var(--color-umbra-850)]">
      <div className={cn('grid size-11 place-items-center rounded-[12px]', iconClassName)}>
        {icon}
      </div>
      <h2 className="text-lg font-semibold">{title}</h2>
      <p className="text-[0.9375rem] leading-relaxed text-mist">{children}</p>
      <div
        aria-hidden="true"
        className={cn(
          'flex flex-wrap gap-x-3.5 gap-y-2 text-[0.8125rem] text-mist',
          illustrationClassName,
        )}
      >
        {illustration}
      </div>
    </article>
  );
}

function IconLabel({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      {icon}
      {children}
    </span>
  );
}

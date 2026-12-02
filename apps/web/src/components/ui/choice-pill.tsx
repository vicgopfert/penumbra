import { Check } from 'lucide-react';
import type { ComponentProps } from 'react';

// Opção única em pílula (identidade, "Campos"): um rádio nativo, escondido só da vista (focável e
// com as setas), e o rótulo como chip de 32 px. Marcada, tinta âmbar com o visto.
export function ChoicePill({
  label,
  ...radio
}: { label: string } & Omit<ComponentProps<'input'>, 'type' | 'className'>) {
  return (
    <label className="inline-flex">
      <input type="radio" className="peer sr-only" {...radio} />
      <span className="inline-flex h-8 items-center gap-1.5 rounded-full bg-umbra-700 px-3.5 text-[0.8125rem] text-mist transition-colors duration-100 peer-checked:bg-lume-tint peer-checked:text-lume-bright peer-checked:shadow-[inset_0_0_0_1px_rgb(255_181_71/0.45)] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-lume hover:text-light [&>svg]:hidden peer-checked:[&>svg]:block">
        <Check aria-hidden className="size-3.5" strokeWidth={2.25} />
        {label}
      </span>
    </label>
  );
}

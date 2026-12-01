import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';
import { Slot } from 'radix-ui';

// Botões em pílula da identidade Penumbra (docs/identidade-visual.md). Os nomes das variantes e dos
// tamanhos são os do shadcn, para nenhuma chamada mudar: default é o principal, em âmbar, e outline é
// o secundário. Alvo de toque de 44 px em todos os tamanhos usados em telas de toque (default, sm,
// icon); xs fica para áreas densas, sem toque como uso principal.
const buttonVariants = cva(
  "relative inline-flex shrink-0 items-center justify-center gap-2 rounded-full font-semibold whitespace-nowrap transition-[background-color,color,box-shadow,scale] duration-[160ms] ease-standard select-none active:scale-[0.98] disabled:pointer-events-none disabled:opacity-40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-[18px]",
  {
    variants: {
      variant: {
        default:
          'bg-lume text-on-lume hover:bg-lume-bright hover:shadow-[0_0_0_1px_rgb(255_181_71/0.4),0_12px_32px_-12px_rgb(255_181_71/0.55)] active:bg-lume-deep',
        destructive:
          'bg-danger-tint text-danger-bright shadow-[inset_0_0_0_1px_rgb(255_107_107/0.35)] hover:shadow-[inset_0_0_0_1px_var(--color-danger)]',
        outline:
          'bg-umbra-800 text-light shadow-[inset_0_0_0_1px_var(--color-line)] hover:bg-umbra-700',
        secondary: 'bg-umbra-700 text-light hover:bg-umbra-800',
        ghost: 'text-mist hover:bg-umbra-850 hover:text-light',
        link: 'rounded-sm text-lume underline-offset-4 hover:text-lume-bright hover:underline',
      },
      size: {
        default: 'h-11 px-5 text-[0.9375rem] has-[>svg]:px-4',
        xs: "h-8 gap-1 px-3 text-xs [&_svg:not([class*='size-'])]:size-3.5",
        sm: 'h-11 gap-1.5 px-4 text-sm has-[>svg]:px-3.5',
        lg: 'h-13 px-6 text-base has-[>svg]:px-5',
        icon: 'size-11',
        'icon-xs': "size-8 [&_svg:not([class*='size-'])]:size-3.5",
        'icon-sm': 'size-10',
        'icon-lg': 'size-13',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
);

function Button({
  className,
  variant = 'default',
  size = 'default',
  asChild = false,
  ...props
}: React.ComponentProps<'button'> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
  }) {
  const Comp = asChild ? Slot.Root : 'button';

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Button, buttonVariants };

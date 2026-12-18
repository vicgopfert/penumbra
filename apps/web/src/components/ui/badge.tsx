import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

// Selos de 24 px, sempre com texto (o ícone, quando houver, é decorativo): âmbar para o que está
// chegando à luz ("Em breve"), luar para o que está fora do óbvio ("Pérola escondida"), neutro para o
// resto.
const badgeVariants = cva(
  'inline-flex h-6 w-fit shrink-0 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium whitespace-nowrap [&_svg]:size-3.5 [&_svg]:shrink-0',
  {
    variants: {
      tone: {
        lume: 'bg-lume-tint text-lume-bright',
        moon: 'bg-moon-tint text-moon-bright',
        neutral: 'bg-umbra-700 text-mist',
      },
    },
    defaultVariants: {
      tone: 'neutral',
    },
  },
);

function Badge({
  className,
  tone,
  ...props
}: React.ComponentProps<'span'> & VariantProps<typeof badgeVariants>) {
  return <span data-slot="badge" className={cn(badgeVariants({ tone }), className)} {...props} />;
}

export { Badge, badgeVariants };

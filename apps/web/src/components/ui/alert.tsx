import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { CircleCheck, Info, type LucideIcon, TriangleAlert } from 'lucide-react';
import { cn } from '@/lib/utils';

// Alertas com a tinta de cada função (docs/identidade-visual.md) e o ícone dela: a cor nunca vai
// sozinha. icon={null} tira o ícone; outro ícone, ou o eclipse animado, entra pela mesma prop.
const alertVariants = cva(
  'relative grid w-full grid-cols-[0_1fr] items-start gap-y-1 rounded-lg px-4 py-3.5 text-sm has-[>svg]:grid-cols-[1.25rem_1fr] has-[>svg]:gap-x-3 [&>svg]:size-5 [&>svg]:translate-y-px',
  {
    variants: {
      variant: {
        default:
          'bg-umbra-850 text-light shadow-[inset_0_0_0_1px_var(--color-line)] [&>svg]:text-mist',
        destructive:
          'bg-danger-tint text-danger-bright shadow-[inset_0_0_0_1px_rgb(255_107_107/0.3)] [&>svg]:text-danger',
        success:
          'bg-success-tint text-success-bright shadow-[inset_0_0_0_1px_rgb(94_214_160/0.3)] [&>svg]:text-success',
        info: 'bg-moon-tint text-moon-bright shadow-[inset_0_0_0_1px_rgb(169_177_255/0.3)] [&>svg]:text-moon',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
);

type AlertVariant = NonNullable<VariantProps<typeof alertVariants>['variant']>;

const ICONS: Record<AlertVariant, LucideIcon> = {
  default: Info,
  destructive: TriangleAlert,
  success: CircleCheck,
  info: Info,
};

function Alert({
  className,
  variant,
  icon,
  children,
  ...props
}: React.ComponentProps<'div'> &
  VariantProps<typeof alertVariants> & {
    icon?: React.ReactNode;
  }) {
  const DefaultIcon = ICONS[variant ?? 'default'];
  return (
    <div
      data-slot="alert"
      role="alert"
      className={cn(alertVariants({ variant }), className)}
      {...props}
    >
      {icon === undefined ? <DefaultIcon aria-hidden /> : icon}
      {children}
    </div>
  );
}

function AlertTitle({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="alert-title"
      className={cn('col-start-2 min-h-5 leading-5 font-semibold', className)}
      {...props}
    />
  );
}

function AlertDescription({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="alert-description"
      className={cn(
        'col-start-2 grid justify-items-start gap-2 text-sm text-light/85 [&_p]:leading-relaxed',
        className,
      )}
      {...props}
    />
  );
}

export { Alert, AlertTitle, AlertDescription };

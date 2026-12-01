import * as React from 'react';
import { cn } from '@/lib/utils';

// Campo de 48 px sobre a superfície, com a borda de 3:1 (borda-campo) e, no foco, a borda âmbar com
// um anel a 25%. Texto de 16 px em todas as larguras, para o iOS não aproximar a página no foco.
function Input({ className, type, ...props }: React.ComponentProps<'input'>) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        'h-12 w-full min-w-0 rounded-md bg-umbra-850 px-3.5 text-base text-light shadow-[inset_0_0_0_1px_var(--color-field-border)] transition-[box-shadow] duration-[160ms] ease-standard outline-none placeholder:text-ash disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50',
        'file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-light',
        'focus-visible:shadow-[inset_0_0_0_1px_var(--color-lume),0_0_0_4px_rgb(255_181_71/0.25)]',
        'aria-invalid:shadow-[inset_0_0_0_1px_var(--color-danger)] aria-invalid:focus-visible:shadow-[inset_0_0_0_1px_var(--color-danger),0_0_0_4px_rgb(255_107_107/0.25)]',
        className,
      )}
      {...props}
    />
  );
}

export { Input };

import { cn } from '@/lib/utils';
import { initials } from './initials';

const SIZES = { sm: 'size-8 text-xs', lg: 'size-16 text-xl' };

// Decorativo: o nome sempre aparece ao lado, ou no texto do link, para o leitor de tela. As iniciais
// sobre a sombra, com um anel fino no degradê crepúsculo da marca (a borda transparente mostra o
// degradê do fundo da borda por baixo do fundo liso do conteúdo).
export function UserAvatar({ name, size }: { name: string; size: keyof typeof SIZES }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full border border-transparent font-semibold text-light select-none',
        '[background:linear-gradient(var(--color-umbra-700),var(--color-umbra-700))_padding-box,linear-gradient(135deg,var(--color-lume),var(--color-ember)_50%,var(--color-moon))_border-box]',
        SIZES[size],
      )}
    >
      {initials(name)}
    </span>
  );
}

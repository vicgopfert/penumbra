import Link from 'next/link';
import { buttonVariants } from '@/components/ui/button';
import { COLLECTIONS_PATH } from '@/features/collections/paths';

// O topo da página da coleção, sem o mosaico, e a saída para a vitrine como botão.
export default function CollectionNotFound() {
  return (
    <main className="shell pt-9 pb-16 md:pt-24 md:pb-24">
      <div className="flex max-w-190 flex-col items-start gap-2.5 md:gap-4">
        <p className="eyebrow text-mist">Coleção</p>
        <h1 className="font-display text-[clamp(2.5rem,1.879rem+2.652vw,4rem)] leading-[1.05] font-semibold tracking-[-0.02em] text-balance">
          Coleção não encontrada
        </h1>
        <p className="max-w-[65ch] text-base leading-[1.55] text-light/85 md:text-[1.1875rem]">
          O endereço pode estar errado, ou a coleção não tem mais jogos no catálogo.
        </p>
        <Link href={COLLECTIONS_PATH} className={buttonVariants({ className: 'mt-2 md:mt-4' })}>
          Ver todas as coleções
        </Link>
      </div>
    </main>
  );
}

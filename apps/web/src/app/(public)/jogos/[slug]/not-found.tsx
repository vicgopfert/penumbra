import Link from 'next/link';
import { CATALOG_PATH } from '@/features/catalog/search-params';

export default function GameNotFound() {
  return (
    <main className="shell space-y-4 py-8 md:py-12">
      <h1 className="title-1">Jogo não encontrado</h1>
      <p>O endereço pode estar errado, ou o jogo saiu do catálogo.</p>
      <Link href={CATALOG_PATH} className="underline">
        Ver o catálogo
      </Link>
    </main>
  );
}

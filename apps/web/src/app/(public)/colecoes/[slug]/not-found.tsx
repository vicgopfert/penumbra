import Link from 'next/link';
import { COLLECTIONS_PATH } from '@/features/collections/paths';

export default function CollectionNotFound() {
  return (
    <main className="shell space-y-4 py-8 md:py-12">
      <h1 className="title-1">Coleção não encontrada</h1>
      <p>O endereço pode estar errado, ou a coleção não tem mais jogos no catálogo.</p>
      <Link href={COLLECTIONS_PATH} className="underline">
        Ver todas as coleções
      </Link>
    </main>
  );
}

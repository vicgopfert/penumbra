import Link from 'next/link';
import { RECOMMENDATIONS_PATH } from '@/features/recommendations/lists';

export default function RecommendationListNotFound() {
  return (
    <main className="shell space-y-4 py-8 md:py-12">
      <h1 className="title-1">Lista não encontrada</h1>
      <p>O endereço não corresponde a nenhuma lista de recomendações.</p>
      <Link href={RECOMMENDATIONS_PATH} className="underline">
        Ver suas recomendações
      </Link>
    </main>
  );
}

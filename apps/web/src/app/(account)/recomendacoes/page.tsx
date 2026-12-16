import type { Metadata } from 'next';
import { RecommendationsView } from '@/features/recommendations/recommendations-view';

export const metadata: Metadata = { title: 'Recomendações', robots: { index: false } };

// relative, para a luz ambiente do modo; sem criar um contexto de empilhamento, para ela ficar
// atrás do cabeçalho.
export default function RecommendationsPage() {
  return (
    <main className="shell relative flex flex-col gap-6 pt-7 pb-24 xl:gap-8 xl:pt-10">
      <RecommendationsView />
    </main>
  );
}

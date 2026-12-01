import type { Metadata } from 'next';
import { RecommendationsView } from '@/features/recommendations/recommendations-view';

export const metadata: Metadata = { title: 'Recomendações', robots: { index: false } };

export default function RecommendationsPage() {
  return (
    <main className="shell space-y-6 py-8 md:py-12">
      <h1 className="title-1">Recomendações</h1>
      <RecommendationsView />
    </main>
  );
}

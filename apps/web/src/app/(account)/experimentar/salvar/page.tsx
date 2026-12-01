import type { Metadata } from 'next';
import { SaveChoicesView } from '@/features/try/save-choices-view';

export const metadata: Metadata = { title: 'Salvar escolhas', robots: { index: false } };

export default function SaveChoicesPage() {
  return (
    <main className="shell space-y-6 py-8 md:py-12">
      <h1 className="title-1">Salvar escolhas</h1>
      <SaveChoicesView />
    </main>
  );
}

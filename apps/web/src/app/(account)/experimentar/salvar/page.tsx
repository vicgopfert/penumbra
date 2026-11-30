import type { Metadata } from 'next';
import { SaveChoicesView } from '@/features/try/save-choices-view';

export const metadata: Metadata = { title: 'Salvar escolhas', robots: { index: false } };

export default function SaveChoicesPage() {
  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-8">
      <h1 className="text-2xl font-semibold">Salvar escolhas</h1>
      <SaveChoicesView />
    </main>
  );
}

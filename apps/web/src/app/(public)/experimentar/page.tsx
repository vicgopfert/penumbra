import type { Metadata } from 'next';
import { ServerWaking } from '@/components/server-waking';
import { getTryOptionsOrNull } from '@/features/try/api';
import { TRY_PATH } from '@/features/try/paths';
import { TryView } from '@/features/try/try-view';

export const metadata: Metadata = {
  title: 'Experimente sem conta',
  description:
    'Escolha de 3 a 10 jogos ou gostos e veja recomendações de jogos independentes, com o motivo de cada uma, sem criar conta.',
  alternates: { canonical: TRY_PATH },
};

// Renderizada a cada pedido, com as opções de gostos do cache de dados (B-102): sem ir à API no
// build, e sem esperar por ela enquanto o cache vale. A prévia vem do navegador.
export const revalidate = 0;

export default async function TryPage() {
  const options = await getTryOptionsOrNull();
  return (
    <main className="shell space-y-6 py-8 md:py-12">
      <h1 className="title-1">Experimente sem conta</h1>
      <p>
        Escolha de 3 a 10 jogos de que você gosta ou gostos (gêneros, temas e etiquetas). Nada é
        gravado: a lista é montada só para esta visita.
      </p>
      {options ? (
        <TryView options={options} />
      ) : (
        <ServerWaking title="Não foi possível carregar as opções" retryHref={TRY_PATH} />
      )}
    </main>
  );
}

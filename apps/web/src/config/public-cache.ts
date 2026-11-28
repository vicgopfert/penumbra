import type { PublicCache } from '@/lib/api-client';

const HOUR = 60 * 60;
const DAY = 24 * HOUR;

// Só expiração por tempo, sem revalidação sob demanda: na Vercel, depois de um revalidateTag, a
// página esperava a API em vez de entregar a cópia anterior (docs/cache.md). Vencido o prazo, o
// Next entrega a cópia anterior e busca a nova em segundo plano, então o dado da ingestão diária
// aparece em até um prazo.
export const PUBLIC_CACHE = {
  game: { revalidate: DAY },
  collections: { revalidate: HOUR },
  catalogSearch: { revalidate: HOUR },
  catalogOptions: { revalidate: DAY },
  sitemap: { revalidate: DAY },
} satisfies Record<string, PublicCache>;

// Sem o dado no cache, a página espera a API até este limite e depois avisa que o servidor está
// acordando: o Render dorme sem uso e leva até um minuto para voltar.
export const SERVER_WAIT_MS = 8_000;

export const serverWait = () => AbortSignal.timeout(SERVER_WAIT_MS);

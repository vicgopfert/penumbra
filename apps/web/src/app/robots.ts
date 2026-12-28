import type { MetadataRoute } from 'next';
import { absoluteUrl } from '@/lib/site-url';

// Robôs que coletam páginas para modelos de IA, sem trazer visitantes: pediam mais de mil fichas
// diferentes por dia, e cada uma consulta o banco, que assim não suspendia (B-149, docs/seo.md).
const BLOCKED_BOTS = ['Reflectionbot', 'ShapBot'];

// /api leva ao Render: um robô ali acordaria a API e, ao renderizar a página, gravaria eventos de
// visita (B-100). Os filtros do catálogo geram combinações sem fim; as fichas vêm pelo sitemap. As
// páginas da conta não entram: já têm noindex, e bloqueadas o robô não o veria (docs/seo.md).
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: '*', allow: '/', disallow: ['/api/', '/catalogo?'] },
      { userAgent: BLOCKED_BOTS, disallow: '/' },
    ],
    sitemap: absoluteUrl('/sitemap.xml'),
  };
}

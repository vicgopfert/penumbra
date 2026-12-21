import type { RecommendationReason } from '@indie/contracts';
import { Lightbulb } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { joinNames, reasonSentence } from './reason-text';

// O motivo completo, no cartão do "ver mais" e no palco: os jogos curtidos parecidos, se houver
// (B-106), e os atributos. Os atributos vão em texto: o motivo não diz qual é gênero, tema ou
// etiqueta, e o filtro do catálogo precisa saber. O leitor de tela lê a frase; a linha, o
// sobretítulo e os selos são só visuais. A linha dos jogos quebra normalmente.
export function ReasonTerms({ reason }: { reason: RecommendationReason }) {
  return (
    <div className="space-y-2.5">
      <p className="sr-only">{reasonSentence(reason)}</p>
      <div aria-hidden="true" className="space-y-2.5">
        {reason.anchors.length > 0 && (
          <p className="flex items-start gap-1.5 text-sm leading-snug text-mist">
            <Lightbulb className="mt-0.5 size-4 shrink-0 text-lume-bright" />
            <span>
              <span className="font-semibold text-lume-bright">Parecido com</span>{' '}
              {joinNames(reason.anchors.map(({ name }) => name))}
            </span>
          </p>
        )}
        <div className="space-y-1.5">
          <p className="eyebrow">Recomendado por</p>
          <p className="flex flex-wrap gap-1.5">
            {reason.features.map(({ slug, name }) => (
              <Badge key={slug} tone="lume">
                {name}
              </Badge>
            ))}
          </p>
        </div>
      </div>
    </div>
  );
}

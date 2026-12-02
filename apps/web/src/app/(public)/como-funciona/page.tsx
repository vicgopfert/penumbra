import type { Metadata } from 'next';
import {
  ControlledStudiosSection,
  CriterionSection,
  MajorCompaniesSection,
  NeutralitySection,
  OverridesSection,
} from '@/features/how-it-works/catalog-rules';
import { PageContents } from '@/features/how-it-works/page-contents';
import {
  DataSourcesSection,
  RecommendationSection,
  SimilarGamesSection,
} from '@/features/how-it-works/recommendation-rules';
import { INDIE_RULES, RECOMMENDATION_NUMBERS } from '@/features/how-it-works/rules';
import { HOW_IT_WORKS_PATH } from '@/features/how-it-works/sections';

export const metadata: Metadata = {
  title: 'Como funciona',
  description:
    'Que jogos entram no catálogo, quais empresas e estúdios ficam de fora, como as recomendações são montadas e de onde vêm os dados.',
  alternates: { canonical: HOW_IT_WORKS_PATH },
};

// Gerada no build, a partir dos arquivos de critério e de recomendação do mesmo commit (B-25).
export const dynamic = 'force-static';

export default function HowItWorksPage() {
  return (
    <main className="shell py-8 md:py-12">
      <header className="measure space-y-4">
        <p className="eyebrow">Regras e dados</p>
        <h1 className="title-1">Como funciona</h1>
        <p className="text-lg leading-relaxed text-mist">
          O que entra no catálogo, como a sua lista é montada e de onde vêm os dados. As listas e os
          números desta página saem dos mesmos arquivos que o sistema usa: quando a regra muda, a
          página muda junto.
        </p>
      </header>
      <div className="mt-10 grid grid-cols-[minmax(0,1fr)] gap-12 md:mt-14 lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-16 xl:grid-cols-[15rem_minmax(0,1fr)]">
        <PageContents />
        <div className="max-w-5xl space-y-16 md:space-y-20">
          <CriterionSection rules={INDIE_RULES} />
          <MajorCompaniesSection rules={INDIE_RULES} />
          <ControlledStudiosSection rules={INDIE_RULES} />
          <OverridesSection rules={INDIE_RULES} />
          <NeutralitySection />
          <RecommendationSection numbers={RECOMMENDATION_NUMBERS} />
          <SimilarGamesSection numbers={RECOMMENDATION_NUMBERS} />
          <DataSourcesSection />
        </div>
      </div>
    </main>
  );
}

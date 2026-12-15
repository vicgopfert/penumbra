import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { sampleCollection } from '@/test/catalog';
import { CollectionPortalCard } from './collection-portal-card';
import { nextCollections, OtherCollectionsSkeleton } from './other-collections';

const curation = ['brasil', 'japao', 'egito-antigo', 'mundo-celta'].map((slug) =>
  sampleCollection({ slug }),
);
const slugs = (list: { slug: string }[]) => list.map(({ slug }) => slug);

describe('nextCollections', () => {
  it('volta ao começo da lista depois da última', () => {
    expect(slugs(nextCollections(curation, 'mundo-celta'))).toEqual([
      'brasil',
      'japao',
      'egito-antigo',
    ]);
  });

  it('com poucas coleções, mostra as que houver, sem a atual', () => {
    expect(slugs(nextCollections(curation.slice(0, 2), 'brasil'))).toEqual(['japao']);
  });

  it('sem a atual na lista, mostra as primeiras', () => {
    expect(slugs(nextCollections(curation, 'nao-existe'))).toEqual([
      'brasil',
      'japao',
      'egito-antigo',
      'mundo-celta',
    ]);
  });
});

describe('OtherCollectionsSkeleton', () => {
  it('anuncia o carregamento só para o leitor de tela, sem links', () => {
    render(<OtherCollectionsSkeleton />);

    expect(screen.getByRole('status')).toHaveTextContent('Carregando coleções…');
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.queryByRole('heading')).not.toBeInTheDocument();
  });
});

describe('card breve de "Outras coleções"', () => {
  it('tem o nome como nome acessível, só a contagem como descrição e 3 capas decorativas', () => {
    render(
      <CollectionPortalCard
        collection={sampleCollection({ coverImageIds: ['co1', 'co2', 'co3', 'co4'] })}
        variant="brief"
      />,
    );

    const link = screen.getByRole('link', { name: 'Brasil' });
    expect(link).toHaveAccessibleDescription('29 jogos');
    expect(link).toHaveAttribute('href', '/colecoes/brasil');
    expect(screen.queryByText(/Folclore/)).not.toBeInTheDocument();
    const covers = link.querySelectorAll('[aria-hidden="true"] img');
    expect(covers).toHaveLength(3);
  });
});

import type { CollectionSummary } from '@indie/contracts';
import { render, screen } from '@testing-library/react';
import { Suspense } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { sampleCollection } from '@/test/catalog';
import { renderAwaitingData } from '@/test/render';
import {
  CollectionCount,
  CollectionShowcase,
  CollectionShowcaseSkeleton,
} from './collection-showcase';

vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/navigation')>()),
  useRouter: () => ({ refresh: vi.fn() }),
}));

const renderShowcase = (collections: CollectionSummary[] | null) =>
  renderAwaitingData(
    <Suspense fallback={<p>Carregando</p>}>
      <CollectionShowcase
        collections={Promise.resolve(collections)}
        titleAs="h2"
        retryHref="/colecoes"
      />
    </Suspense>,
  );

describe('CollectionShowcase', () => {
  it('mostra cada coleção na ordem recebida, com a descrição, a contagem e o link', async () => {
    await renderShowcase([
      sampleCollection(),
      sampleCollection({
        slug: 'mundo-celta',
        name: 'Mundo celta',
        description: 'Mitos e lendas celtas.',
        gameCount: 1,
      }),
    ]);

    const titles = await screen.findAllByRole('heading', { level: 2 });
    expect(titles.map((title) => title.textContent)).toEqual(['Brasil', 'Mundo celta']);
    expect(screen.getByRole('link', { name: 'Brasil' })).toHaveAttribute(
      'href',
      '/colecoes/brasil',
    );
    expect(screen.getByText('Mitos e lendas celtas.')).toBeInTheDocument();
    expect(screen.getByText('29 jogos')).toBeInTheDocument();
    expect(screen.getByText('1 jogo')).toBeInTheDocument();
  });

  it('cada card é um link com o nome como nome acessível, a descrição e a contagem como descrição, e capas decorativas', async () => {
    await renderShowcase([
      sampleCollection({ coverImageIds: ['co1aaa', 'co1bbb', 'co1ccc', 'co1ddd'] }),
    ]);

    const link = await screen.findByRole('link', { name: 'Brasil' });
    expect(link).toHaveAccessibleDescription(
      'Folclore, povos originários, história e cotidiano do Brasil. 29 jogos',
    );
    const covers = link.querySelectorAll('img');
    expect(covers).toHaveLength(4);
    covers.forEach((cover) => {
      expect(cover).toHaveAttribute('alt', '');
      expect(cover.closest('[aria-hidden="true"]')).not.toBeNull();
    });
  });

  it('se a API falhar, avisa que o servidor está acordando, sem tirar a página do índice', async () => {
    await renderShowcase(null);

    expect(await screen.findByText(/Não foi possível carregar as coleções/)).toBeInTheDocument();
    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('Não foi possível carregar as coleções');
    expect(alert).toHaveTextContent('O servidor está acordando');
    // Só depois das tentativas automáticas o link aparece (/colecoes).
    expect(screen.queryByRole('link', { name: 'Tentar de novo' })).not.toBeInTheDocument();
    expect(document.head.querySelector('meta[name="robots"][content="noindex"]')).toBeNull();
  });
});

describe('CollectionCount', () => {
  const renderCount = (collections: CollectionSummary[] | null) =>
    renderAwaitingData(
      <Suspense fallback={null}>
        <CollectionCount collections={Promise.resolve(collections)} />
      </Suspense>,
    );

  it('conta as coleções pela lista, não pelos jogos', async () => {
    const list = Array.from({ length: 10 }, (_, i) =>
      sampleCollection({ slug: `colecao-${i}`, gameCount: 100 }),
    );
    const { container } = await renderCount(list);

    expect(container).toHaveTextContent(/^10 coleções$/);
  });

  it('usa o singular com uma coleção e não mostra nada se a lista falhar', async () => {
    const single = await renderCount([sampleCollection()]);
    expect(single.container).toHaveTextContent(/^1 coleção$/);
    single.unmount();

    const failed = await renderCount(null);
    expect(failed.container).toBeEmptyDOMElement();
  });
});

describe('CollectionShowcaseSkeleton', () => {
  it('anuncia o carregamento e reserva os 10 cards fora da árvore de acessibilidade', () => {
    const { container } = render(<CollectionShowcaseSkeleton />);

    expect(screen.getByRole('status')).toHaveTextContent('Carregando coleções…');
    const grid = container.querySelector('[aria-hidden="true"]');
    expect(grid?.children).toHaveLength(10);
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });
});

import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Reveal } from './reveal';

let observed: { callback: IntersectionObserverCallback; targets: Element[] } | undefined;

class FakeIntersectionObserver {
  constructor(callback: IntersectionObserverCallback) {
    observed = { callback, targets: [] };
  }
  observe(target: Element) {
    observed!.targets.push(target);
  }
  disconnect() {}
}

const stubMotion = (reduce: boolean) =>
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: reduce && query.includes('reduce') }));

const placeAt = (top: number) =>
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ top } as DOMRect);

const renderList = () =>
  render(
    <Reveal as="ul" aria-label="Coleções">
      <li>Brasil</li>
      <li>Japão</li>
    </Reveal>,
  );

describe('Reveal', () => {
  beforeEach(() => {
    observed = undefined;
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
      callback(0);
      return 1;
    });
    vi.stubGlobal('cancelAnimationFrame', () => {});
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('sem IntersectionObserver, mostra os filhos na ordem, sem esconder nada', () => {
    renderList();

    const list = screen.getByRole('list', { name: 'Coleções' });
    expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      'Brasil',
      'Japão',
    ]);
    expect(list).not.toHaveAttribute('data-reveal');
  });

  it('abaixo da tela, espera e entra quando aparece', () => {
    vi.stubGlobal('IntersectionObserver', FakeIntersectionObserver);
    stubMotion(false);
    placeAt(innerHeight + 200);
    renderList();

    const list = screen.getByRole('list', { name: 'Coleções' });
    expect(list).toHaveAttribute('data-reveal', 'pending');
    act(() =>
      observed!.callback(
        [{ isIntersecting: true, target: list } as unknown as IntersectionObserverEntry],
        {} as IntersectionObserver,
      ),
    );
    expect(list).toHaveAttribute('data-reveal', 'shown');
  });

  it('já na tela (como na volta pelo "voltar"), não some', () => {
    vi.stubGlobal('IntersectionObserver', FakeIntersectionObserver);
    stubMotion(false);
    placeAt(120);
    renderList();

    expect(screen.getByRole('list', { name: 'Coleções' })).not.toHaveAttribute('data-reveal');
    expect(observed).toBeUndefined();
  });

  it('com "reduzir movimento", não esconde nada', () => {
    vi.stubGlobal('IntersectionObserver', FakeIntersectionObserver);
    stubMotion(true);
    placeAt(innerHeight + 200);
    renderList();

    expect(screen.getByRole('list', { name: 'Coleções' })).not.toHaveAttribute('data-reveal');
  });
});

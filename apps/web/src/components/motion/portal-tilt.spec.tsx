import { act, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PortalTilt } from './portal-tilt';

const { mounted } = vi.hoisted(() => ({ mounted: vi.fn() }));
vi.mock('./portal-tilt-effect', () => ({
  PortalTiltEffect: () => {
    mounted();
    return null;
  },
}));

const stubDevice = ({ mouse, reduce }: { mouse: boolean; reduce: boolean }) =>
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes('reduce') ? reduce : mouse,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));

const renderList = () =>
  render(
    <PortalTilt>
      <ul aria-label="Coleções">
        <li data-tilt="">Brasil</li>
      </ul>
    </PortalTilt>,
  );

describe('PortalTilt', () => {
  beforeEach(() => {
    mounted.mockClear();
    vi.stubGlobal('requestIdleCallback', (callback: () => void) => {
      callback();
      return 1;
    });
    vi.stubGlobal('cancelIdleCallback', () => {});
  });

  it('com mouse e sem "reduzir movimento", carrega a inclinação quando o navegador fica ocioso', async () => {
    stubDevice({ mouse: true, reduce: false });
    renderList();

    expect(screen.getByRole('list', { name: 'Coleções' })).toBeInTheDocument();
    await waitFor(() => expect(mounted).toHaveBeenCalled());
  });

  it('sem mouse (toque), não carrega a inclinação', async () => {
    stubDevice({ mouse: false, reduce: false });
    renderList();
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));

    expect(mounted).not.toHaveBeenCalled();
    expect(screen.getByText('Brasil')).toHaveAttribute('data-tilt', '');
  });

  it('com "reduzir movimento", não carrega a inclinação', async () => {
    stubDevice({ mouse: true, reduce: true });
    renderList();
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));

    expect(mounted).not.toHaveBeenCalled();
  });
});

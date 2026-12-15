import { render, screen } from '@testing-library/react';
import { useRef } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PortalTiltEffect } from './portal-tilt-effect';

function List() {
  const ref = useRef<HTMLDivElement>(null);
  return (
    <div ref={ref}>
      <div data-tilt="" data-testid="card" />
      <PortalTiltEffect area={ref} />
    </div>
  );
}

const pointer = (type: string, pointerType: string, clientX = 0, clientY = 0) =>
  Object.assign(new Event(type), { pointerType, clientX, clientY });

describe('PortalTiltEffect', () => {
  beforeEach(() => {
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
      callback(0);
      return 1;
    });
    vi.stubGlobal('cancelAnimationFrame', () => {});
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
      left: 100,
      top: 100,
      width: 200,
      height: 100,
    } as DOMRect);
  });

  it('liga a inclinação no card e, com o mouse no canto de cima à direita, inclina até o limite', () => {
    render(<List />);
    const card = screen.getByTestId('card');
    expect(card).toHaveAttribute('data-tilt', 'on');

    card.dispatchEvent(pointer('pointermove', 'mouse', 300, 100));

    expect(card.style.getPropertyValue('--rx')).toBe('3.00deg');
    expect(card.style.getPropertyValue('--ry')).toBe('4.00deg');
    expect(card.style.getPropertyValue('--mx')).toBe('100%');
    expect(card.style.getPropertyValue('--my')).toBe('0%');
  });

  it('ignora o toque e a caneta', () => {
    render(<List />);
    const card = screen.getByTestId('card');

    card.dispatchEvent(pointer('pointermove', 'touch', 300, 100));

    expect(card.style.getPropertyValue('--rx')).toBe('');
  });

  it('ao sair, solta as variáveis (a transição do card volta a 0); ao desmontar, desliga', () => {
    const { unmount } = render(<List />);
    const card = screen.getByTestId('card');
    card.dispatchEvent(pointer('pointermove', 'mouse', 150, 120));

    card.dispatchEvent(pointer('pointerleave', 'mouse'));
    expect(card.style.getPropertyValue('--rx')).toBe('');
    expect(card.style.getPropertyValue('--mx')).toBe('');

    card.dispatchEvent(pointer('pointermove', 'mouse', 150, 120));
    unmount();
    expect(card.style.getPropertyValue('--ry')).toBe('');
  });
});

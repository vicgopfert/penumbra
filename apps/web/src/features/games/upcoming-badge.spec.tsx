import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { LowKnownBadge } from '@/features/recommendations/low-known-badge';
import { UpcomingBadge } from './upcoming-badge';

describe('selos', () => {
  it('"Em breve" só aparece para jogos não lançados, com o ícone escondido do leitor de tela', () => {
    const { container, rerender } = render(<UpcomingBadge releaseStatus="UPCOMING" />);

    expect(screen.getByText('Em breve')).toBeInTheDocument();
    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');

    rerender(<UpcomingBadge releaseStatus="RELEASED" />);
    expect(screen.queryByText('Em breve')).toBeNull();
  });

  it('"Pouco conhecido" tem o texto e o ícone decorativo', () => {
    const { container } = render(<LowKnownBadge />);

    expect(container).toHaveTextContent('Pouco conhecido');
    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });
});

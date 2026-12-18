import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { GemBadge } from '@/features/recommendations/gem-badge';
import { ReleaseBadge } from './release-badge';

describe('selos', () => {
  it('"Em breve" só aparece para jogos não lançados, com o ícone escondido do leitor de tela', () => {
    const { container, rerender } = render(<ReleaseBadge releaseStatus="UPCOMING" />);

    expect(screen.getByText('Em breve')).toBeInTheDocument();
    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');

    rerender(<ReleaseBadge releaseStatus="RELEASED" />);
    expect(screen.queryByText('Em breve')).toBeNull();
    expect(container).toBeEmptyDOMElement();
  });

  it('"Acesso antecipado" é neutro, com o texto no title e o ícone decorativo', () => {
    const { container } = render(<ReleaseBadge releaseStatus="EARLY_ACCESS" />);

    const badge = screen.getByTitle('Acesso antecipado');
    expect(badge).toHaveTextContent('Acesso antecipado');
    expect(badge).toHaveClass('bg-umbra-700');
    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });

  it('"Pérola escondida" tem o texto, o title e o ícone decorativo', () => {
    const { container } = render(<GemBadge />);

    expect(container).toHaveTextContent('Pérola escondida');
    expect(screen.getByTitle('Pérola escondida')).toHaveClass('bg-moon-tint');
    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });
});

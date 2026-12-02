import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

// As métricas de uso não saem nos testes; os do módulo de métricas conferem o envio pelo mock.
vi.mock('@/features/metrics/transport', () => ({ sendEvents: vi.fn() }));

afterEach(cleanup);

// O jsdom esconde todo popover fechado, mas não tem a API para abri-lo. Nos testes, os popovers
// ficam visíveis, como o painel dos filtros do catálogo no desktop, onde ele é a coluna lateral.
const popoverStyle = document.createElement('style');
popoverStyle.textContent = '[popover] { display: block !important; }';
document.head.append(popoverStyle);

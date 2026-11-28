import { DISCOVERY_MODES } from '@indie/contracts';
import { describe, expect, it } from 'vitest';
import { DISCOVERY_MODE_TEXTS } from './modes';

describe('DISCOVERY_MODE_TEXTS', () => {
  it('tem um texto para cada modo da API, na ordem dela', () => {
    expect(DISCOVERY_MODE_TEXTS.map(({ mode }) => mode)).toEqual(DISCOVERY_MODES);
  });
});

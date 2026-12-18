import { DISCOVERY_MODES } from '@indie/contracts';
import { describe, expect, it } from 'vitest';
import { DISCOVERY_MODE_TEXTS, lowKnownEffect } from './modes';

describe('DISCOVERY_MODE_TEXTS', () => {
  it('tem um texto para cada modo da API, na ordem dela', () => {
    expect(DISCOVERY_MODE_TEXTS.map(({ mode }) => mode)).toEqual(DISCOVERY_MODES);
  });
});

describe('lowKnownEffect', () => {
  it('conta os jogos marcados entre os da página', () => {
    expect(lowKnownEffect(6, 20, 0)).toBe(
      '6 destes 20 jogos entraram por serem pouco conhecidos: só pelo seu gosto, ficariam de fora.',
    );
  });

  it('com um jogo marcado, vai no singular', () => {
    expect(lowKnownEffect(1, 20, 0)).toBe(
      '1 destes 20 jogos entrou por ser pouco conhecido: só pelo seu gosto, ficaria de fora.',
    );
  });

  it('com a página de um jogo só, fala dele', () => {
    expect(lowKnownEffect(1, 1, 0)).toBe(
      'Este jogo entrou por ser pouco conhecido: só pelo seu gosto, ficaria de fora.',
    );
  });

  it('sem nenhum marcado, diz que a página não mudou pelo modo', () => {
    expect(lowKnownEffect(0, 20, 0)).toBe(
      'Nesta página, nenhum jogo entrou por ser pouco conhecido.',
    );
  });

  it('conta também as pérolas escondidas entre os marcados, no plural e no singular (B-109)', () => {
    expect(lowKnownEffect(6, 20, 2)).toBe(
      '6 destes 20 jogos entraram por serem pouco conhecidos: só pelo seu gosto, ficariam de fora. 2 deles são pérolas escondidas.',
    );
    expect(lowKnownEffect(6, 20, 1)).toBe(
      '6 destes 20 jogos entraram por serem pouco conhecidos: só pelo seu gosto, ficariam de fora. 1 deles é pérola escondida.',
    );
    expect(lowKnownEffect(1, 20, 1)).toBe(
      '1 destes 20 jogos entrou por ser pouco conhecido: só pelo seu gosto, ficaria de fora. Ele é pérola escondida.',
    );
  });
});

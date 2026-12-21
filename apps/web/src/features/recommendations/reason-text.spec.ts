import { describe, expect, it } from 'vitest';
import { sampleRecommendation } from '@/test/recommendations';
import { coverReason, joinNames, reasonSentence } from './reason-text';

const anchors = [
  { slug: 'celeste', name: 'Celeste' },
  { slug: 'hollow-knight', name: 'Hollow Knight' },
];
const reason = sampleRecommendation().reason!;
const withAnchors = { ...reason, anchors };

describe('joinNames', () => {
  it('junta com vírgulas e "e" antes do último', () => {
    expect(joinNames([])).toBe('');
    expect(joinNames(['Celeste'])).toBe('Celeste');
    expect(joinNames(['Celeste', 'Hades'])).toBe('Celeste e Hades');
    expect(joinNames(['Celeste', 'Hades', 'Inside'])).toBe('Celeste, Hades e Inside');
  });
});

describe('coverReason', () => {
  it('com âncora, a linha da Capa cita os jogos curtidos', () => {
    expect(coverReason(withAnchors)).toEqual({
      kind: 'anchors',
      terms: ['Celeste', 'Hollow Knight'],
    });
  });

  it('sem âncora, ou na prateleira por jogo, até dois atributos', () => {
    const three = {
      ...withAnchors,
      features: [...reason.features, { slug: 'pixel-art', name: 'Pixel Art' }],
    };

    expect(coverReason(reason)).toEqual({ kind: 'features', terms: ['Plataforma', 'Fantasia'] });
    expect(coverReason(three, { anchors: false })).toEqual({
      kind: 'features',
      terms: ['Plataforma', 'Fantasia'],
    });
  });

  it('sem motivo, sem linha', () => {
    expect(coverReason(null)).toBeUndefined();
  });
});

describe('reasonSentence', () => {
  it('as âncoras primeiro, se houver, e os atributos', () => {
    expect(reasonSentence(reason)).toBe('Recomendado por: Plataforma, Fantasia');
    expect(reasonSentence(withAnchors)).toBe(
      'Parecido com Celeste e Hollow Knight. Recomendado por: Plataforma, Fantasia',
    );
  });
});

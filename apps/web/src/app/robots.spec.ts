import { describe, expect, it } from 'vitest';
import robots from './robots';

describe('robots', () => {
  it('libera o site, bloqueia a API e os filtros do catálogo, e aponta o sitemap', () => {
    const { rules, sitemap } = robots();

    expect(rules).toContainEqual({ userAgent: '*', allow: '/', disallow: ['/api/', '/catalogo?'] });
    expect(sitemap).toBe('https://penumbraindie.com.br/sitemap.xml');
  });

  // B-149: coletores para modelos de IA mantinham o banco ligado o dia todo.
  it('bloqueia o Reflectionbot e o ShapBot no site inteiro', () => {
    expect(robots().rules).toContainEqual({
      userAgent: ['Reflectionbot', 'ShapBot'],
      disallow: '/',
    });
  });

  it('não bloqueia o Google nem o Brave', () => {
    const rules = [robots().rules].flat();
    const agents = rules.flatMap((rule) => [rule.userAgent ?? []].flat());

    expect(agents).not.toEqual(expect.arrayContaining([expect.stringMatching(/google|brave/i)]));
    expect(rules).toHaveLength(2);
  });
});

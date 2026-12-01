import localFont from 'next/font/local';

// As duas famílias da identidade (docs/identidade-visual.md), servidas pelo próprio site: nenhum
// pedido a outro domínio e o build não depende de rede. Arquivos com o recorte latino, que cobre o
// português; licença OFL ao lado deles.

// Fraunces com a suavidade (SOFT 100) e o "wonky" (WONK 0) fixos no arquivo; ficam variáveis o peso
// (400 a 700) e o tamanho óptico, que o navegador ajusta sozinho ao tamanho do texto.
export const displayFont = localFont({
  src: '../fonts/fraunces-soft-latin.woff2',
  variable: '--font-fraunces',
  weight: '400 700',
  display: 'swap',
  adjustFontFallback: 'Times New Roman',
});

export const sansFont = localFont({
  src: '../fonts/hanken-grotesk-latin.woff2',
  variable: '--font-hanken',
  weight: '100 900',
  display: 'swap',
  adjustFontFallback: 'Arial',
});

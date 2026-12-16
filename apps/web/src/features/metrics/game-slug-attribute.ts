// Os itens das listas medidas marcam o jogo com este atributo (CoverRow e RecommendationGrid). Fica
// fora do componente cliente para os componentes do servidor lerem o valor, e não uma referência.
export const GAME_SLUG_ATTRIBUTE = 'data-game-slug';

// Um item com este atributo conta o clique para o jogo, mas não a exibição: o palco do "Para você"
// mostra o mesmo jogo da fila, e a exibição já conta pela fila.
export const CLICK_ONLY_ATTRIBUTE = 'data-click-only';

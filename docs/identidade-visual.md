# Identidade visual

Referência da identidade da Penumbra no código: conceito, tokens, tipos, componentes, movimento e
acessibilidade. A direção visual foi aprovada pelo autor em 30/11/2026, com a prancha de
referência (paleta, tipos, componentes, cards e as telas de login e da página inicial). Os tokens
moram em `apps/web/src/app/globals.css`; este documento diz como usá-los. Implantação por etapas, no
épico E15 do `BACKLOG.md` (B-135 a B-143).

## Conceito

**A interface é a sombra; os jogos são a luz.** Penumbra é a zona de sombra parcial, nem o holofote
nem o escuro total: é onde vivem os jogos independentes que a plataforma quer mostrar. Cinco
princípios valem para qualquer tela nova:

1. **A interface é palco, os jogos são a luz.** Fundos, painéis e bordas recuam em tons de sombra;
   capas, títulos e o acento quente são o que aparece.
2. **Luz quente, sombra fria.** O âmbar (`lume`) marca ação, foco e destaque; o azul-lilás (`moon`)
   marca o que está fora do óbvio ou pouco conhecido.
3. **Bordas suaves.** Degradês de luz, brilhos difusos, cantos arredondados e a Fraunces com a
   suavidade no máximo; nunca sombras duras nem contornos grossos.
4. **Descobrir é revelar.** As interações "trazem para a luz": a capa acende no hover e no foco.
5. **Curadoria, não vitrine.** Tom de cineclube e de editora, não de loja.

O símbolo é o eclipse (`components/brand/eclipse.tsx`): um disco de luz coberto em parte por um
disco de sombra. As coberturas `full`, `half` e `ring` desenham os três modos de descoberta, da luz
plena (Mais conhecidos, `lume`) à penumbra (Fora do óbvio, `moon`), passando pela meia-luz (Só pelo
seu gosto, `ember`).

## Decisões

| Data | Decisão | Motivo |
| --- | --- | --- |
| 30/11/2026 | Tema só escuro | O conceito é noturno, e um tema é metade do trabalho de dois. As variáveis do shadcn continuam como camada semântica, então um tema claro é possível depois sem refazer componentes |
| 30/11/2026 | Fontes pelo `next/font/local`, com os arquivos no repositório, no lugar do `next/font/google` previsto na proposta | O build não depende de rede (o ambiente de desenvolvimento usado no redesign bloqueia o Google Fonts). O resultado para quem visita é igual: nos dois casos a fonte sai do próprio site |
| 30/11/2026 | A página ocupa a largura da tela, com margens fluidas (16 px a 64 px), no lugar do contêiner de 1280 px da proposta | Pedido do autor: o site preenche a tela em vez de ficar centralizado com faixas vazias. Texto corrido continua limitado a cerca de 65 caracteres por linha (`measure`) |
| 30/11/2026 | Ícones do Lucide (`lucide-react`, já instalado), só de contorno | Hoje o site é quase todo texto; os ícones entram onde a pessoa procura algo com os olhos |
| 30/11/2026 | Nenhuma biblioteca de animação | CSS, um observador de entrada e o `<ViewTransition>` do React 19.3 cobrem o que a identidade pede |
| 01/12/2026 | Nos cards, os tamanhos da escala do documento (selo de 24 px, textos de 12 e 14 px), a subida de 4 px e o brilho da proposta, no lugar dos valores da prancha (selo de 22 px, subida de 6 px) | A prancha é a referência visual; a escala e a proposta são as regras |
| 01/12/2026 | Fileira com colunas de no máximo 18rem, alinhadas à esquerda | Em tela larga, cinco capas esticadas ficariam com mais de 300 px cada |
| 01/12/2026 | As fileiras das recomendações continuam sem motivo e sem selos | É o item (1) do B-106; adiantar agora contaminaria a comparação de cliques antes e depois que ele pede |
| 01/12/2026 | A Linha mostra a data completa ("Lançado em 25 de jan. de 2018"), não só o ano da prancha | A data prevista importa para "Em breve", e os testes usam o texto |
| 01/12/2026 | "Capa vira ficha" (`<ViewTransition>`) fica para o B-142 | Pede ligar a opção experimental do Next e mexer na ficha |
| 01/12/2026 | Na Linha e no Destaque, a capa é um segundo link para a ficha, fora do Tab e do leitor de tela | O nome continua o único link acessível, e a capa, o maior alvo do card, também abre a ficha |
| 01/12/2026 | Toda capa mantém a proporção 264:374, inclusive a da ficha | A IGDB entrega as capas em 3:4; sem a proporção fixa, a altura saía do arquivo |
| 01/12/2026 | O sobretítulo é `eyebrow`, não `overline` | No Tailwind, `overline` é o traço sobre o texto, e as duas classes se somavam |

## Cor

A paleta é 85% sombra, 10% luz (texto) e no máximo 5% acento. Contraste calculado pela fórmula da
WCAG 2.2 sobre o fundo (`umbra-900`); o pior caso entre as superfícies está anotado quando cai.
Os nomes do código estão em inglês, como o resto do código (`CONTRIBUTING.md`); o nome da proposta
fica ao lado.

| Token | Nome na proposta | HEX | Uso | Contraste |
| --- | --- | --- | --- | --- |
| `umbra-950` | umbra-950 | `#08080D` | Vinheta, painéis de arte | — |
| `umbra-900` | umbra-900 | `#0D0D14` | Fundo da página | — |
| `umbra-850` | umbra-850 | `#14141D` | Superfície: cards, painéis, campos | — |
| `umbra-800` | umbra-800 | `#1C1C28` | Superfície elevada: menus, botão secundário, divisórias | — |
| `umbra-700` | umbra-700 | `#262634` | Chips, selo neutro, hover | — |
| `line` | linha | `#34344A` | Bordas decorativas | 1,6:1 (decorativa) |
| `field-border` | borda-campo | `#6A6A88` | Borda de campos e controles | 3,7:1; 3,5:1 na superfície |
| `light` | luz | `#F3EEE6` | Texto principal | 16,8:1 |
| `mist` | névoa | `#AEAABD` | Texto secundário (`text-muted-foreground`) | 8,6:1 |
| `ash` | cinza | `#918EA6` | Metadados, sobretítulos | 6,1:1; 4,7:1 sobre `umbra-700` |
| `lume` | lume | `#FFB547` | Ação principal, foco, destaque | 11,0:1 |
| `lume-bright` | lume-claro | `#FFC874` | Hover do principal; texto sobre a tinta âmbar | 12,7:1 |
| `lume-deep` | lume-escuro | `#F0A23A` | Principal pressionado | — |
| `on-lume` | sobre-lume | `#1A1206` | Texto sobre o âmbar | 10,6:1 sobre `lume` |
| `ember` | brasa | `#FF8A6E` | Meio do degradê; modo "Só pelo seu gosto" | 8,4:1 |
| `moon` | luar | `#A9B1FF` | "Pouco conhecido", "Fora do óbvio", informação | 9,6:1 |
| `moon-bright` | — | `#C3C9FF` | Texto sobre a tinta luar | 9,5:1 sobre a tinta |
| `danger` / `danger-bright` | erro | `#FF6B6B` / `#FF9A9A` | Erro; texto sobre a tinta de erro | 7,0:1 / 8,0:1 sobre a tinta |
| `success` / `success-bright` | sucesso | `#5ED6A0` / `#8DE6BD` | Sucesso; texto sobre a tinta | 10,7:1 / 10,2:1 sobre a tinta |
| `lume-tint`, `moon-tint`, `danger-tint`, `success-tint` | tintas | `#2F251B`, `#232435`, `#2F1A20`, `#182928` | Fundo de selos e alertas (a cor a 14% sobre o fundo) | — |

Regras:

- **Degradê "crepúsculo"** (`lume` → `ember` → `moon`): só em elementos de marca (anel do avatar,
  trilho do seletor de modo). Nunca em fundo grande nem em texto. O degradê da luz do eclipse vem do
  `<BrandDefs>`, posto uma vez no layout.
- **Texto sobre capa** só na faixa inferior com degradê de `umbra-950` a 85% ou mais.
- **Cor nunca sozinha:** todo selo e todo alerta têm texto, e o ícone ao lado.
- **Aviso** não tem cor própria (um amarelo ficaria perto do âmbar): usa o âmbar com ícone.
- As variáveis do shadcn (`--background`, `--primary`, `--ring`…) apontam para os tokens; componente
  novo usa os tokens direto (`bg-umbra-850`, `text-mist`).

## Tipografia

| Família | Uso | Arquivo |
| --- | --- | --- |
| Fraunces | Títulos | `apps/web/src/fonts/fraunces-soft-latin.woff2` (57 KB): o arquivo variável do Fontsource 5.3.0, recorte latino, instanciado com o `fontTools` com `SOFT 100` e `WONK 0` fixos e o peso de 400 a 700; o tamanho óptico (`opsz`) continua variável |
| Hanken Grotesk | Interface e texto | `apps/web/src/fonts/hanken-grotesk-latin.woff2` (35 KB): recorte latino, peso variável |

As duas são OFL 1.1 (licenças em `apps/web/src/fonts/`). O recorte latino cobre o português e a
pontuação usada nos textos. Carregadas em `apps/web/src/config/fonts.ts`, com `display: swap` e
fonte de reserva ajustada, para a troca não deslocar o layout.

| Classe | Família | Tamanho (390 → 1280 px) | Peso | Linha | Uso |
| --- | --- | --- | --- | --- | --- |
| `title-display` | Fraunces | 40 → 72 px | 600 | 1,02 | Topo da página inicial e do login |
| `title-1` | Fraunces | 32 → 48 px | 600 | 1,08 | Título de página (`h1`) |
| `title-2` | Fraunces | 24 → 30 px | 560 | 1,15 | Seções e prateleiras (`h2`) |
| `text-lg font-semibold` | Hanken | 18 px | 600 | 1,3 | Nome do jogo em card grande |
| `text-base` | Hanken | 16 px | 400 | 1,6 | Texto corrido |
| `text-sm` | Hanken | 14 px | 400 | 1,5 | Metadados, descrições |
| `text-xs` | Hanken | 12 px | 500 | 1,4 | Selos, contagens |
| `eyebrow` | Hanken | 12 px | 600, maiúsculas, +0,08 em | 1,2 | Sobretítulo (rótulo acima de título); não `overline`, que no Tailwind é o traço sobre o texto |

Regras: texto corrido com `measure` (68ch); Fraunces nunca abaixo de 20 px (o nome do jogo nos cards
fica em Hanken); números com `tabular-nums`; ênfase por peso ou pela cor `lume`, e sublinhado só para
link dentro de texto.

## Espaço e composição

- Base de 4 px, nos passos da escala do Tailwind: 4, 8, 12, 16, 24, 32, 48, 64, 96 e 128 px.
- `shell`: largura da tela, com margens de `clamp(1rem, 4vw, 4rem)`. Cabeçalho, rodapé e páginas
  usam o mesmo `shell`, para a borda esquerda ser uma só. A margem é o token `gutter`
  (`px-gutter`, `-mx-gutter`), que o que sangra até a borda da tela usa para sair do `shell`.
- Espaço entre seções: 48 px no celular, 64 px no tablet, 96 px no desktop.
- Alvos de toque de 44 px no mínimo.
- Larguras de conferência: 390, 768 e 1280 px.

## Forma e profundidade

| Raio | Valor | Onde |
| --- | --- | --- |
| `rounded-sm` | 6 px | Miniaturas |
| `rounded-md` | 10 px | Capas, campos |
| `rounded-lg` | 16 px | Cards, alertas |
| `rounded-xl` | 24 px | Painéis grandes, menu do celular |
| `rounded-full` | — | Botões, chips, selos |

No escuro, sombra preta não aparece: **a profundidade vem da luz.** Superfície mais alta é mais
clara e tem um filete de luz no topo (branco a 4%); o que recebe atenção ganha contorno âmbar a 40%
e brilho âmbar difuso. Transparência só no cabeçalho fixo (`umbra-900` a 72% com desfoque) e no
fundo dos diálogos. O fundo da página tem um grão fino (ruído SVG a cerca de 3,5%), que esconde as
faixas dos degradês escuros.

## Ícones

Lucide (`lucide-react`), traço padrão, 18 px nos botões e na navegação, 14 px nos selos. Ícone soma,
não substitui: o texto continua na tela ou para o leitor de tela, e o ícone vai com `aria-hidden`.
Preenchimento só no estado ligado (favorito, nota). Um ícone, um sentido.

| Elemento | Ícone |
| --- | --- |
| Catálogo · Coleções · Recomendações | `LayoutGrid` · `Earth` · `Compass` |
| Menu · Fechar · Entrar · Sair · Perfil | `Menu` · `X` · `LogIn` · `LogOut` · `UserRound` |
| Em breve · Pouco conhecido | `Sunrise` · `Eclipse` |
| Erro · Informação · Sucesso · Tentar de novo | `TriangleAlert` · `Info` · `CircleCheck` · `RotateCw` |
| Anterior · Próxima | `ChevronLeft` · `ChevronRight` |

O mapa completo, com os metadados dos cards, a biblioteca e os filtros, está no plano do redesign e
entra em cada etapa. Na série 1.x do Lucide, `Filter` passou a `Funnel`, `AlertTriangle` a
`TriangleAlert` e `Trash2` a `Trash`. Lojas e plataformas continuam sem logotipo de terceiros.

## Componentes

| Componente | Arquivo | Notas |
| --- | --- | --- |
| Botão | `components/ui/button.tsx` | Pílula. `default` é o principal (âmbar), `outline` o secundário, `ghost`, `link`, `destructive`. 44 px (`default`, `sm`, `icon`), 52 px (`lg`). Pressionado encolhe para 98% |
| Campo | `components/ui/input.tsx` | 48 px, borda `field-border`, foco com borda âmbar e anel a 25%, erro em vermelho |
| Alerta | `components/ui/alert.tsx` | `default`, `destructive`, `success`, `info`, com o ícone da função (`icon={null}` tira) |
| Selo | `components/ui/badge.tsx` | `lume`, `moon`, `neutral`; 24 px; sempre com texto. Sobre a Capa estreita, quebra em duas linhas com `rounded-md` (seção "Cards de jogo") |
| Esqueleto | `components/ui/skeleton.tsx` | Formato do conteúdo, com a faixa de luz que varre |
| Eclipse, carregamento, logotipo | `components/brand/` | O carregamento é o disco de sombra passando sobre o de luz |
| Navegação | `components/navigation/` | Seção atual pela rota no navegador (`usePathname`), sem cookie no servidor, por causa do cache das páginas públicas (B-102); menu abaixo de 1024 px (celular e tablet) no Dialog do Radix |

## Cards de jogo

Uma família de variantes sobre os dados do `GameSummary`, mais o motivo e o "pouco conhecido" das
recomendações. Os arquivos estão em `features/games/` e, os que dependem do motivo, em
`features/recommendations/`.

**Aceso** (`cover-light.tsx`). O mesmo em todas as variantes: a capa sobe 4 px (só com movimento
permitido) e ganha o contorno âmbar a 40% e o brilho `0 12px 32px` a 35%, numa camada à parte da qual
só a opacidade anima. Cada variante diz o que acende a capa.

### Capa (`GameTile`)

- Capa 264:374 com `rounded-md` e vinheta na base; selos no canto superior esquerdo.
- Abaixo, sempre visíveis: o nome em Hanken 14/600, em até duas linhas, e "2014 · Aventura" em `ash`,
  com algarismos tabulares.
- O link inteiro tem o nome como nome acessível; o ano, os selos e o motivo entram por
  `aria-describedby`.
- Hover e foco: o aceso, e uma faixa sobe na base com `Lightbulb` e "Em comum" e os termos (sem
  motivo, os gêneros). Sob o texto da faixa, `umbra-950` a 88% ou mais.
- Toque (`can-hover`, a variante de `@media (hover: hover)`): o motivo vira uma linha abaixo do ano,
  sempre visível; é o mesmo nó, que muda de lugar na grade do card.
- Selos em capa estreita: a moldura da capa é um `@container`, e o selo que não cabe numa linha (8 px
  de folga de cada lado) quebra em duas e troca a pílula por `rounded-md`. "Em breve" quebra abaixo
  de 106,7 px de capa, "Pouco conhecido" abaixo de 148 px.
- **Limite:** quebrado, "Pouco conhecido" ainda pede capa de 112 px. A fileira de 6 fica abaixo disso
  entre 640 e cerca de 820 px, por isso **a fileira de 6 não recebe o selo "Pouco conhecido"**. Hoje
  ela só mostra os semelhantes da ficha, que não têm esse selo; um item que levar o selo aos
  semelhantes precisa rever esse limite.

### Fileira (`CoverRow`) e grade (`CoverGrid`)

- Fileira: no celular, rola na horizontal com encaixe até a borda da tela, com capas de 40% da
  largura (a terceira aparece cortada); a partir de 640 px, grade de 5 ou 6 colunas de no máximo
  18rem, alinhadas à esquerda. `showReason` mostra o "Em comum" e `showBadges` os selos.
- Grade: `auto-fill` com colunas de no mínimo 148 px e intervalo de 12, 16 e 20 px. No catálogo
  (denso), 2 colunas no celular e 5 a 1280 px ao lado dos filtros; na coleção (`density="roomy"`),
  160 px a partir de 768 px, com 4 colunas a 768 px e 6 a 1280 px. As 6 primeiras capas carregam de
  início, porque uma delas costuma ser o LCP.
- Esqueletos no formato da Capa (`GameTileSkeleton`, `CoverGridSkeleton`).

### Linha (`GameCard`)

- Painel `umbra-850`, `rounded-lg`, filete de luz no topo, capa de 96 × 136 px.
- Nome em `text-lg` semibold com os selos ao lado (`badges`); data completa com `CalendarDays` e
  gêneros com `Shapes` (`GameMeta`).
- "Recomendado por" (`ReasonTerms`): sobretítulo e termos em selos âmbar, só visuais; o leitor de
  tela lê a frase "Recomendado por: …".
- As ações (notas, listas) chegam como filhos, no fim do painel, alinhadas à esquerda.
- A capa é um segundo link para a ficha (`CardCoverLink`), com `tabIndex={-1}` e `aria-hidden`; acende
  no hover dela e no foco por teclado do nome. Sem link (jogo fora do catálogo), nem nome nem capa
  abrem a ficha.

### Destaque (`FeaturedGameCard`)

- Para o primeiro jogo de "Para você" (posicionado no B-140). Painel `rounded-xl` com a própria capa
  pequena ao fundo, ampliada, desfocada e a 50%, sob um véu de `umbra-900` que vai de 55% atrás da
  capa a 80% onde o texto começa.
- Sob o texto, mesmo com uma capa toda branca, o fundo não passa de 38/255 em nenhum canal. Medido
  no navegador com uma capa clara e uma escura, a 375, 768 e 1280 px: nome 13,7:1 ou mais,
  metadados (`mist`) 7,0:1, sobretítulo (`ash`) 5,0:1, selos e termos 9,5:1.
- Capa de 96, 144 e 176 px, com o texto sempre ao lado; nome em Fraunces (`title-2`), selos acima do
  nome, data e gêneros, e "Recomendado por". Aceso e link da capa como na Linha.

## Movimento

| Token | Duração | Curva | Uso |
| --- | --- | --- | --- |
| instante | 100 ms | saída suave | Cor e opacidade de texto e ícone |
| rápido | 160 ms | `ease-standard` | Hover de card e de botão |
| médio | 280 ms | `ease-out-soft` | Seletor de modo, painéis, troca de lista |
| lento | 480 ms | `ease-out-soft` | Entrada de seções |
| ambiente | 1,6 s a 60 s | linear | Carregamento, esqueleto, mural do login |

Só `transform` e `opacity` (e as propriedades `translate` e `scale`) são animados. Com
`prefers-reduced-motion: reduce`, nada se desloca, inclina, rola ou varre; o bloco em `globals.css`
zera também as transições de página do `<ViewTransition>`, que não respeitam a preferência sozinhas.
Todo efeito de hover acontece também no foco por teclado.

## Acessibilidade

- Foco por teclado único em todo o site: contorno `lume` de 2 px, afastado 2 px; campos com o anel
  próprio.
- `color-scheme: dark`, para barra de rolagem, `<select>` e campos nativos acompanharem o tema;
  caixas de seleção e rádios no âmbar pelo `accent-color`.
- Contrastes da tabela de cor medidos; texto de 12 px só em `ash` ou mais claro.

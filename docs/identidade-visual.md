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
| 01/12/2026 | Em capa de menos de 112 px, os selos ficam só com o ícone | Quebrado em duas linhas, "Pouco conhecido" pedia 112 px, e as capas em volta da prévia da página inicial ficam abaixo disso; o texto continua no `title` e na descrição do link |
| 01/12/2026 | A prévia da página inicial usa a mesma caixa com e sem sessão, e a órbita só começa em 1536 px | Entrar ou sair da conta não muda o lugar do título; abaixo de 1536 px, a coluna ao lado do texto é estreita demais para capas, nomes e pílulas em volta sem se tocarem |
| 01/12/2026 | Na órbita, as capas diminuíram e os ângulos foram ajustados por uma busca que confere as sobreposições | Pedido do autor: a primeira versão, maior, desalinhava o topo e deixava pílulas sobre a capa do centro |
| 02/12/2026 | O card de portal cresce com a largura só a partir de 336 px | Até essa largura (o celular e as 2 colunas a 768 px) ficam as medidas da prancha; acima, a pilha de 84 px ficava pequena no card de 1920 px |
| 02/12/2026 | O fecho repete a chamada principal sem sessão e, com sessão, chama para o catálogo ("Explorar o catálogo") | Decisão do autor: com sessão, a chamada da conta já está no topo |
| 02/12/2026 | A entrada da página inicial acontece a cada vez que ela monta, e a luz no cursor só existe com mouse | Decisão do autor. O código da luz é carregado à parte (`next/dynamic`), depois que o navegador fica ocioso, e nem é baixado no celular ou com "reduzir movimento" |
| 02/12/2026 | O "Como funciona" lê as listas e os números no build, dos mesmos arquivos da API, por um esquema só dos campos públicos | Decisão do autor: a página fica estática, não espera a API acordar e mostra sempre a regra em vigor; nada interno do arquivo chega ao navegador |
| 02/12/2026 | Na página de texto, as listas longas ficam fechadas num `<details>` e o sumário fica fixo a partir de 1024 px | Decisão do autor: 53 empresas e 59 estúdios abertos soterrariam o texto |
| 02/12/2026 | O painel de filtros do celular é um popover nativo, e não um `<details>` | O mesmo formulário precisa ficar aberto como coluna no desktop e fechado no celular; um `<details>` não faz isso só com CSS em todos os navegadores. O popover abre sem JavaScript e dá o Esc e o clique fora (decisão do autor) |
| 02/12/2026 | Caixas de marcar, pílulas e o menu Ordenar desenhados, no lugar dos controles nativos do plano | Prancha do catálogo (decisão do autor): nenhum controle abre a lista branca do sistema; os nomes acessíveis continuam os de antes |
| 02/12/2026 | O "Explore por cultura" sai do catálogo | Decisão do autor: o catálogo fica com a busca e os filtros |
| 03/12/2026 | As análises da Steam aparecem na ficha, na Linha e no Destaque, e não na Capa (B-108) | Decisão do autor: além do espaço, a Capa é o card das fileiras de recomendações, e um dado novo ali mudaria os cliques antes da medição do B-106; volta a ser avaliado depois dele |
| 03/12/2026 | O selo "Acesso antecipado" é neutro (`umbra-700`), com `SunDim`, e a data aparece na precisão gravada ("Previsto para o 1º tri. de 2027", "Lançado em 1998"); a Capa continua só com o ano (B-110) | Decisão do autor: o âmbar fica para o que está chegando ("Em breve"), e o jogo em acesso antecipado já se joga; um dia inventado para uma data de ano ou trimestre diria mais do que se sabe |
| 11/12/2026 | Nos cards do catálogo a 1280 px, o selo "Acesso antecipado" fica em duas linhas, por enquanto (B-110) | Decisão do autor: a Capa ali tem ~156 px, abaixo dos 158 px em que o selo cabe numa linha, e a regra de quebra continua a da seção "Cards de jogo" |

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
| Em breve · Acesso antecipado · Pouco conhecido | `Sunrise` · `SunDim` · `Eclipse` |
| Erro · Informação · Sucesso · Tentar de novo | `TriangleAlert` · `Info` · `CircleCheck` · `RotateCw` |
| Anterior · Próxima | `ChevronLeft` · `ChevronRight` |
| Análises da Steam | `ThumbsUp` |

O mapa completo, com os metadados dos cards, a biblioteca e os filtros, está no plano do redesign e
entra em cada etapa. Na série 1.x do Lucide, `Filter` passou a `Funnel`, `AlertTriangle` a
`TriangleAlert` e `Trash2` a `Trash`. Lojas e plataformas continuam sem logotipo de terceiros.

## Componentes

| Componente | Arquivo | Notas |
| --- | --- | --- |
| Botão | `components/ui/button.tsx` | Pílula. `default` é o principal (âmbar), `outline` o secundário, `ghost`, `link`, `destructive`. 44 px (`default`, `sm`, `icon`), 52 px (`lg`). Pressionado encolhe para 98% |
| Campo | `components/ui/input.tsx` | 48 px, borda `field-border`, foco com borda âmbar e anel a 25%, erro em vermelho |
| Alerta | `components/ui/alert.tsx` | `default`, `destructive`, `success`, `info`, com o ícone da função (`icon={null}` tira) |
| Selo | `components/ui/badge.tsx` | `lume`, `moon`, `neutral`; 24 px; sempre com texto, na tela ou no `title`. Sobre a Capa estreita, quebra em duas linhas com `rounded-md` ou fica só o ícone (seção "Cards de jogo") |
| Esqueleto | `components/ui/skeleton.tsx` | Formato do conteúdo, com a faixa de luz que varre |
| Eclipse, carregamento, logotipo | `components/brand/` | O carregamento é o disco de sombra passando sobre o de luz |
| Navegação | `components/navigation/` | Seção atual pela rota no navegador (`usePathname`), sem cookie no servidor, por causa do cache das páginas públicas (B-102); menu abaixo de 1024 px (celular e tablet) no Dialog do Radix |
| Paginação | `components/pagination.tsx` | Pílulas "Anterior" e "Próxima" (`ChevronLeft` e `ChevronRight`) centralizadas, com "Página 3 de 120" no meio. Sem ter para onde ir, a pílula fica a 45%, com `aria-disabled` e sem link |

### Campos e controles

Nenhum controle abre uma lista branca do sistema: não há `<select>` nativo, e as barras de rolagem
seguem a cor `line` (`scrollbar-color` no `html`), finas nas listas internas.

- **Caixa de marcar** (`check-box`, em `globals.css`): continua `input type="checkbox"`, desenhada
  com `appearance: none`. Quadrado de 20 px, raio de 6 px, fundo `umbra-850` e borda `field-border`
  de 1,5 px; marcada, fundo `lume` com o visto em `on-lume`; foco com o contorno âmbar.
- **Linha de opção:** 40 px ou mais, raio de 10 px, a caixa, o nome em 14 px e a contagem à direita em
  `ash`, 13 px, algarismos tabulares; no hover, `umbra-800`. A contagem visível fica com `aria-hidden`
  e vai para o leitor de tela num `sr-only` entre parênteses: o nome acessível é "Switch (4.783)".
- **Pílula de opção única** (`components/ui/choice-pill.tsx`): um rádio nativo escondido só da vista
  (focável, com as setas) e o rótulo como chip de 32 px, fundo `umbra-700`, texto `mist` em 13 px;
  marcada, `lume-tint` com contorno âmbar a 45%, texto `lume-bright` e `Check`. Os rádios ficam num
  `fieldset` com `legend`.
- **Menu de opção única** (o Ordenar do catálogo): um botão secundário que abre um popover nativo de
  240 px, `umbra-800` com contorno `line` e sombra; as opções são rádios escondidos em linhas de
  40 px, e a marcada fica em `lume-bright`, semibold, com `Check` à direita.
- **Cursor:** mão em botões, `[role="button"]`, `summary`, caixas, rádios, os rótulos deles e
  `input type="submit"`; desabilitado, `not-allowed` (regra no `@layer base`).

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
- Selos em capa estreita: a moldura da capa é um `@container`, e a medida é a da capa, não a da tela.
  O selo que não cabe numa linha (8 px de folga de cada lado) quebra em duas e troca a pílula por
  `rounded-md`: "Em breve" abaixo de 106,7 px de capa, "Pouco conhecido" abaixo de 148 px e "Acesso
  antecipado" abaixo de 158 px (medido na vitrine: o selo tem 142 px).
- Abaixo de 112 px de capa, o selo fica só com o ícone, num círculo de 24 px com o mesmo fundo e a
  mesma cor. O texto vai no `title` e continua para o leitor de tela, na descrição do link. Vale em
  qualquer fileira ou grade, inclusive na fileira de 6 entre 640 e cerca de 820 px.
- `lit` deixa a capa acesa em repouso (brilho a 80%), para o destaque do "Para você" da página
  inicial.

### Fileira (`CoverRow`) e grade (`CoverGrid`)

- Fileira: no celular, rola na horizontal com encaixe até a borda da tela, com capas de 40% da
  largura (a terceira aparece cortada); a partir de 640 px, grade de 5 ou 6 colunas de no máximo
  18rem, alinhadas à esquerda. `showReason` mostra o "Em comum" e `showBadges` os selos.
- Grade: `auto-fill` com colunas de no mínimo 148 px. No catálogo (denso), intervalo de 12 × 24 px
  no celular e 20 × 28 px a partir de 1024 px, 2 colunas no celular e 6 a 1440 px ao lado dos
  filtros; na coleção (`density="roomy"`), intervalo de 12, 16 e 20 px e colunas de
  160 px a partir de 768 px, com 4 colunas a 768 px e 6 a 1280 px. As 6 primeiras capas carregam de
  início, porque uma delas costuma ser o LCP.
- Esqueletos no formato da Capa (`GameTileSkeleton`, `CoverGridSkeleton`).

### Linha (`GameCard`)

- Painel `umbra-850`, `rounded-lg`, filete de luz no topo, capa de 96 × 136 px.
- Nome em `text-lg` semibold com os selos ao lado (`badges`); data na precisão gravada com
  `CalendarDays` (o dia, o mês, o trimestre ou o ano: `release-label.ts`), gêneros com `Shapes` e
  análises da Steam com `ThumbsUp` (`GameMeta`).
- Análises (`SteamReviewsMeta`): à vista o texto curto, "94% positivas (11.448)", com o milhar em
  português e números tabulares; o leitor de tela lê a frase inteira, "94% positivas em 11.448
  análises da Steam". Abaixo de 10 análises, "Poucas análises (7)", sem porcentagem, como a
  Steam. Sem análises, nada aparece. Quebra para a linha de baixo quando não cabe.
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
  nome, data, gêneros e análises, e "Recomendado por". Aceso e link da capa como na Linha.

### Análises na ficha (`SteamReviewsLine`)

- Logo abaixo da data, em 14 px: `ThumbsUp` de 16 px em `lume` e a frase inteira em `light` ("97%
  positivas em 135.139 análises da Steam"), seguida do link "Ver na Steam" em `ash` sublinhado,
  que abre a página do jogo na loja em nova aba (o nome acessível avisa). A atribuição cita a
  Steam sem sugerir endosso da Valve, como nas etiquetas. Sem id da Steam, a frase fica sem o link.

## Página inicial

Os arquivos estão em `features/home/`. O título, as provas, as coleções e o fecho são os mesmos com
e sem sessão; mudam só a prévia do topo e as chamadas.

### Topo e prévia

- Título em duas partes: a primeira oração em `title-display` (66 px de 1280 a 1399 px, para caber ao
  lado da prévia) e o resto na Fraunces menor, em `mist`, com "fugir do óbvio" em `lume`. Para o
  leitor de tela e a busca, é um título só.
- O texto do topo não tem imagem, para caber sem rolar a 390 px. Sem sessão, "Experimentar com 3
  jogos ou gostos" e o catálogo; com sessão, a chamada da conta, decidida no navegador.
- A prévia ocupa a coluna da direita, na mesma caixa com e sem sessão: sem sessão, o exemplo fixo de
  Celeste e cinco semelhantes; com sessão, os cinco primeiros de "Para você", o primeiro maior e
  aceso (`lit`).
- No celular, a prévia é a fileira de capas. De 768 a 1535 px, as capas ficam em volta da principal
  numa caixa quadrada (ao lado do texto a partir de 1280 px, com até 21rem de altura). A partir de
  1536 px, ficam numa órbita de proporção 6:5 e até 760 px, com ângulo, raio e escala por capa,
  medidos pela largura da caixa (`cqw`), com limites em px.
- No exemplo, uma linha liga Celeste a cada semelhante, e a pílula do termo que só ele tem fica presa
  ao canto da capa voltado para Celeste, a pelo menos 12 px dela. O termo que todos têm vai no
  cabeçalho. No hover ou no foco de um jogo, a linha dele acende e aparecem todos os termos.
- Em "Para você" não há linhas nem pílulas. As outras quatro capas ficam nos cantos, sobre um anel
  apagado; a partir de 1536 px, sobre o anel, menores pela ordem, com a luz do eclipse na cobertura
  `ring`. Selos sim, motivo não (B-106).

### Provas

Três painéis `umbra-850` em `rounded-lg`, lado a lado quando cada um tem 300 px: ícone num quadrado
de 44 px no tom da prova, título em 18/600, texto em `mist` e uma ilustração que repete o texto, fora
do leitor de tela (os três termos mais frequentes do exemplo; os três modos, com o eclipse de cada um;
plataformas e lojas).

### Coleções e card de portal

- "Explore por cultura", com "Ver todas as coleções" ao lado do título a partir de 768 px. Fileira que
  rola no celular, duas colunas a partir de 768 px e quatro a partir de 1280 px.
- Card de portal (`features/collections/collection-portal-card.tsx`, que o B-139 reaproveita): o card
  inteiro é o link, com o nome como nome acessível e a contagem como descrição. Nome e contagem em
  cima; embaixo, numa faixa própria, a pilha de até três capas presa ao canto de baixo, à direita, em
  leque (−10°, −2° e 7°; opacidade de 75%, 90% e 100%).
- O card é um `@container`. Até 336 px de largura, ficam as medidas da prancha (capa de 84 px, passo
  de 30 px); acima, a capa cresce até 128 px, e o passo na mesma proporção. Altura de 0,6 da largura,
  de 220 a 280 px. O nome fica em 26 px e só diminui no card mais estreito; um nome longo faz o card
  crescer e nunca encosta nas capas.

### Fecho

Faixa `umbra-950` em `rounded-xl` com "Nem todo grande jogo está sob os holofotes." e uma chamada:
sem sessão, "Experimentar com 3 jogos ou gostos" de novo; com sessão, "Explorar o catálogo"
(`LayoutGrid`). O eclipse da marca, grande e a 35%, sai pelo canto de cima, à direita: a luz de brasa
a âmbar desfocada e o disco de sombra na cor da faixa.

## Catálogo

Prancha do catálogo (desktop, lista no celular e painel de filtros no celular). Os arquivos estão em
`features/catalog/` e `app/(public)/catalogo/`.

- **Topo:** "Catálogo" em `title-1` (36 px no celular) com a contagem dos resultados ao lado, em
  `mist` e algarismos tabulares. Abaixo, a busca pelo nome: pílula de 52 px (48 no celular) e até
  640 px, `Search` à esquerda. Ela fica fora do `<form>` e se liga a ele pelo atributo `form`, então o
  Enter envia a busca com os filtros; sem o formulário (filtros inválidos, API fora do ar), tem o
  próprio. O "Explore por cultura" não aparece no catálogo.
- **Coluna de filtros (a partir de 1024 px):** painel `umbra-850` de 280 px, `rounded-lg`, fixo a
  88 px do topo, com rolagem própria e o pé fixo com "Filtrar" (principal) e "Limpar filtros". Cada
  grupo de caixas é um `<details>` separado por `umbra-800`, com o título de 48 px, o ícone
  (Plataforma `Gamepad2`, Gênero `Shapes`, Tema `BookOpen`, Etiquetas `Tags`, País `MapPin`), o
  número de marcados num selo `lume` de 20 px e a seta que gira; abre sozinho quando tem algo
  marcado. A lista rola dentro do grupo (até 260 px; 240 no celular). Etiquetas têm a busca pelo nome.
  Situação (`CalendarDays`) e Português (`Languages`) são grupos de pílulas.
- **Celular e tablet (abaixo de 1024 px):** os botões "Filtros" (`SlidersHorizontal` e o selo com os
  marcados) e "Ordenar" lado a lado acima da grade. "Filtros" abre o mesmo formulário num popover
  nativo de tela cheia (`umbra-900`): título "Filtros" em Fraunces, "Fechar filtros" e o pé fixo com
  "Limpar filtros" e "Filtrar". Abre e fecha sem JavaScript, o Esc fecha e devolve o foco ao botão, e
  a página por trás não rola.
- **Ordenar** (`ListFilter`): "Ordenar: Mais populares", com o valor em `lume-bright`, à direita da
  barra dos resultados; no celular, só o valor. O menu é um popover preso ao botão pelo
  posicionamento por âncora (onde ele não existe, aparece no centro da tela). Os rádios se ligam ao
  formulário pelo atributo `form`: com JavaScript, escolher envia; sem, vale o "Filtrar".
- **Filtros ativos:** acima da grade, só quando há filtro. "Filtros ativos" em sobretítulo (só no
  desktop), um chip por valor (32 px, `lume-tint`, contorno âmbar a 45%, texto `lume-bright`, `X` num
  círculo âmbar a 16%), cada um um link montado no servidor para a URL sem aquele valor, de volta à
  página 1, com o nome acessível "Remover filtro: Switch". No fim, "Limpar filtros" discreto.
- **"Limpar filtros"** é sempre botão com `X`, nunca link sublinhado: na barra (discreto), no pé dos
  filtros e no estado sem resultados (secundário).
- **Estados:** sem resultados, um painel `umbra-850` com `Telescope`, a frase e "Limpar filtros"; na
  página além da última, a frase e "Voltar para a primeira página"; esqueleto com o topo, a coluna
  e a grade.

## Página de texto

O "Como funciona" (`app/(public)/como-funciona`, peças em `features/how-it-works/`) é o modelo das
páginas de leitura; o B-142 o reaproveita em termos e privacidade.

- **Topo:** sobretítulo (`eyebrow`), `title-1` e um parágrafo de abertura em 18 px, `mist`, na
  largura de leitura.
- **Corpo:** seções com `title-2` e subtítulos em Hanken 18/600; texto em `mist`, entrelinha 1,625,
  limitado por `measure`. O que é lista ou tabela pode passar da largura de leitura, até 64rem.
- **Sumário:** "Nesta página", com um link por seção. No celular e no tablet, fica no topo, em duas
  colunas a partir de 640 px; a partir de 1024 px, fica fixo à esquerda, com um filete de
  `umbra-800`, e a seção que está na faixa de leitura ganha o filete `lume` e o texto `light`
  (`aria-current="location"`).
- **Listas longas** num `<details>` fechado, com a contagem no resumo ("Ver os 59 estúdios"): painel
  `umbra-850` em `rounded-lg`, resumo de 48 px e a seta que gira ao abrir. Funciona sem JavaScript e
  pelo teclado.
- **Tabela:** cabeçalho em 12 px `ash`, linhas separadas por `umbra-800`, o nome da linha como
  cabeçalho dela. Abaixo de 768 px, cada linha vira um bloco com o rótulo antes do valor; os papéis
  explícitos (`role="table"` e os demais) mantêm a tabela para o leitor de tela. O estilo das células
  fica na tabela, uma vez só, para não repetir as classes em cada linha.
- **Fonte:** link "Fonte" em `lume`, sublinhado, com `ArrowUpRight`; abre em nova aba, e o nome
  acessível diz do quê ("Fonte sobre Growtopia (abre em nova aba)").
- **Condições numeradas:** o número num círculo `lume-tint` de 24 px.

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

**Entrada escalonada** (`globals.css`). `enter-item` sobe 8 px e aparece em 480 ms (`ease-out-soft`);
`enter-fade` só aparece, com o atraso de `--enter-delay`; `enter-stagger` dá aos oito primeiros filhos
40 ms de atraso a mais cada um (`--enter-from` diz de onde contar). Na página inicial, a prévia do topo
entra a cada vez que a página monta: a capa principal, as capas em volta e, depois, as linhas, o anel
e as pílulas.

**Abaixo da dobra** (`components/motion/reveal.tsx`). `<Reveal>` só esconde o grupo se, ao montar, ele
estiver abaixo da tela; quando ele aparece, os filhos entram com o mesmo escalonamento. A decisão
espera dois quadros, para a volta pelo "voltar" do navegador já ter restaurado a rolagem: o que já
estava na tela não some. Sem JavaScript, antes da hidratação e com "reduzir movimento", nada some.

**Luz no cursor** (`components/motion/cursor-light.tsx`). No topo da página inicial, um holofote âmbar
largo atrás do conteúdo e um foco menor por cima, em `soft-light`, que clareia as capas por onde
passa. Só com mouse (`(hover: hover) and (pointer: fine)`) e sem "reduzir movimento"; as camadas são
carregadas à parte, depois que o navegador fica ocioso. Um `pointermove`, limitado a um por quadro,
grava `--mx` e `--my`, e as camadas andam por `translate`. Ao sair da área, a luz apaga em 280 ms.

## Acessibilidade

- Foco por teclado único em todo o site: contorno `lume` de 2 px, afastado 2 px; campos com o anel
  próprio.
- `color-scheme: dark`, para barra de rolagem, `<select>` e campos nativos acompanharem o tema;
  caixas de seleção e rádios no âmbar pelo `accent-color`.
- Contrastes da tabela de cor medidos; texto de 12 px só em `ash` ou mais claro.

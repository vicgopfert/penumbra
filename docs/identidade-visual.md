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
| 01/12/2026 | As fileiras das recomendações continuam sem motivo e sem selos | É o item (1) do B-106; adiantar agora contaminaria a comparação de cliques antes e depois que ele pede. **Feito em 21/12/2026 (B-106):** as fileiras ganharam o motivo e os selos |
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
| 14/12/2026 | A vitrine de coleções tem 3 colunas a partir de 1600 px (B-139) | Pedido do autor: em 1920 px, 2 colunas davam cards grandes e espaçados demais; abaixo de 1600 px, 3 colunas dariam cards na versão do celular |
| 14/12/2026 | Esqueletos na vitrine e em "Outras coleções", na altura exata dos cards prontos (B-139) | Decisão do autor: sem eles, o CLS da vitrine chegava a 0,43; o aumento do LCP pelo título em Fraunces ficou registrado no PR, como no B-137 |
| 15/12/2026 | "Outras coleções" segue a prancha: o card largo sem a descrição e com 3 capas, no lugar do compacto do plano (B-139) | Decisão do autor |
| 21/12/2026 | Na Capa das recomendações, o motivo tem o rótulo ("Parecido com" ou "Recomendado por") numa linha e os termos numa só abaixo, cortada com reticências, no toque e na faixa do hover (B-106) | Decisão do autor: as capas com e sem âncora ficam com a mesma altura na fileira; o texto inteiro continua na descrição do link |
| 21/12/2026 | Nas prateleiras "Porque você gostou de", a Capa mostra os atributos, e não a âncora (B-106) | O jogo já está no título; a âncora repetiria o mesmo nome em quase todas as capas |
| 21/12/2026 | Na linha do tempo de "Em breve", a Capa não leva o selo "Em breve" (B-106) | A data prevista já está no chip, no lugar do ano |
| 21/12/2026 | A prévia "Para você" da página inicial continua sem motivo (B-106) | O motivo entrou nas prateleiras das recomendações, onde a pessoa escolhe o que abrir; a prévia fica com os selos |
| 15/12/2026 | O mosaico da coleção é um `<canvas>`, e não imagens (B-139) | Com `<img>`, o desfoque fazia uma peça do mosaico virar o LCP (4,7 → 5,1 s); canvas não conta para o LCP |
| 15/12/2026 | O mosaico fica a 42% depois da entrada, como no plano (B-139) | A animação de entrada da prancha termina em 100% e deixa o mosaico mais vivo do que os 42% que ela declara |
| 15/12/2026 | A grade da coleção só usa colunas que dividem os 24 jogos da página, e "Outras coleções" ganha um 4º e um 5º card em telas largas (B-139) | Pedido do autor: com `auto-fill`, a 1309 px eram 7 colunas e a última fileira ficava com 3 jogos; os cards de "Outras coleções" passavam de 570 px a 1820 px |
| 18/12/2026 | O selo "Pouco conhecido" vira "Pérola escondida" (B-109) | Decisão do autor: o selo passa a exigir 80% ou mais de análises positivas da Steam, também na nota ajustada; o pouco conhecido sem isso fica sem selo e continua contado na faixa do Fora do óbvio. O texto novo mede 132,4 px, e a quebra em capa estreita foi de 148 para 148,4 px |
| 28/12/2026 | As ações do palco de "Para você" ficam ao lado do "Ver a ficha", só com o ícone, e cada botão se abre com o texto no hover e no foco do teclado (B-107) | Pedido do autor: a fileira de botões abaixo do palco mudava os espaçamentos aprovados no B-140. No toque, o texto fica sempre visível; abaixo de 768 px, as ações continuam em três colunas abaixo do palco |
| 28/12/2026 | A Linha sai de `umbra-850` para `umbra-800`, com contorno `line` a 55% e filete de luz a 6% (B-107) | Pedido do autor: os cards se misturavam com o fundo da página. Os metadados em `ash` ficam em cerca de 5,2:1 sobre o painel |
| 28/12/2026 | No "ver mais", a Linha tem a capa do jogo ampliada e desfocada como luz do painel, cantos de 24 px, a barra de ações numa faixa translúcida e o contorno âmbar no hover (B-107) | Pedido do autor: cards mais modernos e com a cor de cada jogo. É o recurso do Destaque, com o mesmo véu: sob o texto, o fundo não passa de 38/255 mesmo com uma capa branca |
| 28/12/2026 | A grade do "ver mais" tem 3 colunas de 1680 a 1920 px, com o card "Ver os próximos jogos" no lugar vazio da última fileira, e 4 colunas acima de 1920 px (B-107) | Pedido do autor: com 3 colunas, as 20 da página deixavam um espaço no fim; 4 colunas só acima de 1920 px. O tamanho da página não muda, porque o relatório das métricas calcula a posição dos cliques com ele |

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
| `moon` | luar | `#A9B1FF` | "Pérola escondida", "Fora do óbvio", informação | 9,6:1 |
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
| Em breve · Acesso antecipado · Pérola escondida | `Sunrise` · `SunDim` · `Eclipse` |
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

Uma família de variantes sobre os dados do `GameSummary`, mais o motivo e a pérola escondida das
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
- Hover e foco: o aceso, e uma faixa sobe na base com `Lightbulb`, o rótulo e os termos (sem
  motivo, os gêneros). Sob o texto da faixa, `umbra-950` a 88% ou mais.
- Toque (`can-hover`, a variante de `@media (hover: hover)`): o motivo vira uma linha abaixo do ano,
  sempre visível; é o mesmo nó, que muda de lugar na grade do card.
- O motivo tem três rótulos. "Em comum" é o dos jogos semelhantes, com os termos em até 3 linhas na
  faixa. Nas recomendações (B-106), "Parecido com" vem com até 2 jogos curtidos ("Celeste e Hollow
  Knight"), e, sem âncora, "Recomendado por" vem com até 2 atributos. Nesses dois, o rótulo fica
  numa linha e os termos numa só abaixo, cortada com reticências, no toque e na faixa. Assim as capas
  com e sem âncora têm a mesma altura (35 px no toque, medido a 375 e 768 px). O texto inteiro vai na
  descrição do link.
- Com `release` (a linha do tempo de "Em breve"), a data vai no chip e o selo "Em breve" sai.
- Selos em capa estreita: a moldura da capa é um `@container`, e a medida é a da capa, não a da tela.
  O selo que não cabe numa linha (8 px de folga de cada lado) quebra em duas e troca a pílula por
  `rounded-md`: "Em breve" abaixo de 106,7 px de capa, "Pérola escondida" abaixo de 148,4 px (o selo
  tem 132,4 px, medido no navegador em 18/12/2026) e "Acesso antecipado" abaixo de 158 px (medido
  na vitrine: o selo tem 142 px).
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
  filtros. Na coleção (`density="roomy"`), intervalo de 12, 16 e 20 px e só contagens de colunas
  que dividem a página de 24 jogos (2, 3, 4, 6, 8 e 12), escolhidas pela largura da própria grade
  (`@container`), para a última fileira fechar cheia: cada passo entra quando a coluna ainda tem
  148 px (até 4) ou 160 px (de 6 em diante). Ficam 2 colunas no celular, 4 a 768 px, 6 de 1280 a
  1440 px, 8 a 1920 px e 12 a partir de cerca de 2280 px. As 6 primeiras capas carregam de início,
  porque uma delas costuma ser o LCP.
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
- "Recomendado por" (`ReasonTerms`): com âncora, primeiro a linha "Parecido com Celeste e Hollow
  Knight" com `Lightbulb`, que quebra normalmente (B-106); depois o sobretítulo e os termos em selos
  âmbar. Tudo só visual: o leitor de tela lê a frase "Parecido com …. Recomendado por: …".
- As ações (notas, listas) chegam como filhos, no fim do painel, alinhadas à esquerda.
- **Painel (28/12/2026, B-107):** `umbra-800`, com o contorno `line` a 55% e o filete de luz a 6%.
- **Luz da capa (`ambient`, B-107):** nas recomendações, a capa a 50%, ampliada 1,5×, desfocada e
  com saturação de 200% fica atrás do painel, sob o véu de `umbra-900` que vai de 50% atrás da capa
  a 80% antes do texto e do pé do card. O painel tem raio de 24 px; os metadados vão em `mist`; no
  hover, o contorno âmbar a 28% e o brilho `0 24px 60px -24px` âmbar a 35%.
- **Ações no pé (B-107):** "Quero jogar", "Já joguei" e "Não me interessa" numa faixa `umbra-950` a
  45%, raio de 24 px, com o ícone sobre o rótulo; o hover clareia o botão em 8%.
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
  `ring`. Selos sim, motivo não (decisão do B-106, 21/12/2026).

### Provas

Três painéis `umbra-850` em `rounded-lg`, lado a lado quando cada um tem 300 px: ícone num quadrado
de 44 px no tom da prova, título em 18/600, texto em `mist` e uma ilustração que repete o texto, fora
do leitor de tela (os três termos mais frequentes do exemplo; os três modos, com o eclipse de cada um;
plataformas e lojas).

### Coleções e card de portal

- "Explore por cultura", com "Ver todas as coleções" ao lado do título a partir de 768 px. Fileira que
  rola no celular, duas colunas a partir de 768 px e quatro a partir de 1280 px.
- Card de portal compacto (`features/collections/collection-portal-card.tsx`; as outras variantes
  estão em "Coleções"): o card inteiro é o link, com o nome como nome acessível e a contagem como
  descrição. Nome e contagem em cima; embaixo, numa faixa própria, a pilha de até três capas presa ao
  canto de baixo, à direita, girada em repouso (−10°, −2° e 7°; opacidade de 75%, 90% e 100%). No card
  aberto, as capas acendem e abrem em leque (−12°, 0° e 12°), e o card inclina (B-139).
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

## Coleções

Pranchas da vitrine e da coleção, no desktop e no celular. Os arquivos estão em
`features/collections/` e `app/(public)/colecoes/`. Cada coleção é um portal escuro, e as capas
acendem quando recebem atenção; o que diferencia uma coleção da outra são as capas, sem cores nem
ornamentos por cultura.

### Card de portal

Três variantes do `CollectionPortalCard`, todas com o card inteiro como link, o nome como nome
acessível e as capas fora do leitor de tela:

- **Compacto** (página inicial): descrito em "Página inicial".
- **Largo** (`wide`, vitrine): painel `umbra-850` de raio 24 px com o filete de luz no topo. À
  esquerda, o nome em Fraunces 30/600, a descrição em `mist` (até 34ch) e, embaixo, a contagem com
  `Earth` e uma seta que anda 4 px e fica âmbar no card aberto; a descrição e a contagem são a
  descrição do link. À direita, 4 capas cortadas pela borda de baixo, giradas −6°, −2°, 2° e 6°, com
  brilho de 72% e saturação de 85%. O card é um `@container`: a partir de 448 px de card, capa de
  84 px (card de 459 px) a 104 px (577 px ou mais), 292 px de altura; abaixo, a versão do celular,
  com capa de 64 px, texto menor, sem a seta e com a ordem da pilha invertida (a capa mais perto do
  texto fica na frente).
- **Breve** (`brief`, "Outras coleções"): o largo sem a descrição e com 3 capas, como na prancha da
  coleção. Vira desktop a 352 px de card, com capa de 84 a 104 px (de 352 a 440 px), nome de 26 px e
  os mesmos 292 px de altura; abaixo, a versão do celular, de 144 px no mínimo.
- **Card aberto** (hover com mouse ou foco por teclado, a variante `portal-open`): o painel clareia
  para `umbra-800` e ganha o contorno âmbar a 28% e o brilho `0 24px 60px -24px` âmbar a 35%; as
  capas acendem e abrem em leque (de −15° a 15° no largo, com as do meio subindo mais), em 420 ms
  com `ease-out-soft`. Com "reduzir movimento", o leque não abre; só a cor e o brilho mudam.
- **Inclinação e reflexo** (`PortalTilt`, em "Movimento"): até 3° no eixo X e 4° no Y, com
  `perspective(1000px)`, e um reflexo âmbar a 13% que segue o mouse. Nunca na grade de capas.

### Vitrine (`/colecoes`)

- **Topo:** sobretítulo "Coleções curadas", "Explore por cultura" em Fraunces de 40 a 64 px
  (`clamp`), o texto em `mist` e, à direita (embaixo, no celular), "10 coleções" com `Earth`,
  contado pela lista: não soma os jogos, porque um jogo pode estar em mais de uma coleção. Ao fundo,
  uma luz âmbar e o eclipse em anel da marca, em `moon` a baixa opacidade, cortado pela borda; é o
  único ornamento.
- **Grade:** cards largos na ordem da curadoria, 1 coluna no celular, 2 a partir de 1024 px e 3 a
  partir de 1600 px, onde o card ainda tem 474 px ou mais e fica na versão larga. Intervalo de 14 px
  no celular e 24 px a partir de 640 px. Entrada escalonada da primeira pintura, com 60 ms entre os
  cards (`--enter-step`).
- **Esqueleto:** a contagem e a grade têm os próprios Suspense, e os esqueletos reservam a altura
  exata dos prontos (a contagem em 19,5 e 22,5 px; 10 cards largos com as capas como blocos, com
  borda na cor do painel para não se fundirem). "Carregando coleções…" fica só para o leitor de tela
  (`role="status"`). Com isso, o CLS foi de 0,43 (em 8 de 20 execuções) para 0.

### Página da coleção (`/colecoes/[slug]`)

- **Mosaico:** as capas dos jogos da página (`cover_small`), sem repetir, num grid de 6 colunas (12 a
  partir de 768 px) girado −6° e ampliado 1,25×, desfocado em 14 px, a 42% e com saturação de 110%.
  Uma máscara dissolve o mosaico para baixo, um véu escuro (radial no desktop, atrás do texto) fica
  sob o texto, e uma luz âmbar difusa fica atrás do título a partir de 768 px. Entra em 1,4 s e
  deriva por 60 s, ida e volta (`mosaic-drift`); com "reduzir movimento", fica parado. É decorativo
  (`aria-hidden`).
- **O mosaico é um `<canvas>`** (`mosaic-canvas.tsx`), desenhado depois da hidratação com as capas
  em prioridade baixa. Com `<img>`, o desfoque aumenta a área pintada de cada capa (50.793 px² contra
  47.715 da primeira capa da grade), uma peça do mosaico virava o LCP e o LCP passava de 4,7 para
  5,1 s, esperando uma imagem de prioridade baixa. Canvas não conta para o LCP. Sem JavaScript, o
  mosaico não aparece.
- **Topo:** a pílula "Todas as coleções" com `ArrowLeft` (44 px no celular, 40 px no desktop),
  sobretítulo "Coleção", o nome em Fraunces de 48 a 80 px (`clamp`), a descrição em `light` a 85%
  (até 65ch) e a meta com `Earth`, a contagem em `light` e, com mais de uma página, "• Página 1 de 6".
  O texto entra com `enter-item`. Contraste sobre o mosaico medido no pior ponto, em 4 coleções, a
  1440 e 390 px, com e sem "reduzir movimento": descrição 10,1:1, meta 7,2:1, sobretítulo 5,9:1 e
  pílula 6,3:1, ou mais.
- **Grade e paginação:** a `CoverGrid` (`roomy`) e a `Pagination`.
- **"Outras coleções":** no fim, separada por `umbra-800`: "Continue explorando", "Outras coleções"
  em Fraunces de 28 a 32 px e "Ver todas as coleções" com a seta âmbar. As coleções seguintes na
  ordem da curadoria, voltando ao começo, em cards breves: uma fileira que rola até 1023 px, com 3;
  em colunas, 3 a partir de 1024 px, 4 a partir de 1680 px e 5 a partir de 2240 px, para o card
  ficar perto dos 430 px da prancha em vez de crescer com a tela. Usa a mesma lista em cache da
  vitrine, num Suspense próprio com esqueleto; se a lista falhar, a seção não aparece, sem aviso.
- **Estados:** sem `loading.tsx`, para o 404 sair com o status certo: a página chega inteira, e só
  "Outras coleções" vem depois. "Coleção não encontrada" tem o topo novo, sem mosaico, com o título
  de 40 a 64 px e "Ver todas as coleções" como botão principal; na página além da última, a frase e
  "Voltar para a primeira página" como botão secundário.

## Recomendações

Pranchas "Recomendações" (B-140): a visão geral (`/recomendacoes`) e o "ver mais"
(`/recomendacoes/<lista>`), a 390, 768, 1440 e 1920 px.

### Topo e dial de luz (`LightDial`)

- **Topo:** sobretítulo "Suas recomendações" e o `h1` "Recomendações" em Fraunces de 34 a 56 px;
  à direita, "Ver e mudar meus gostos" como botão secundário, só com a visão geral carregada e um
  perfil com gostos.
- **Dial:** o seletor de modo como um painel `umbra-850` (raio de 24 px, 28 px a partir de 768 px).
  À esquerda, o eclipse grande do modo (64 px no celular, 104 px a partir de 768 px), o sobretítulo
  "Modo de descoberta · <nível de luz>" com o nível na cor do modo (Luz plena em `lume`, Meia-luz
  em `ember`, Penumbra em `moon`), o nome em Fraunces de 24 a 30 px e a frase do modo. À direita,
  a trilha `umbra-900` com borda `umbra-700` e três botões de mesma largura, cada um com o eclipse
  pequeno do modo, o nome e o nível de luz (o nível some abaixo de 768 px, onde a trilha desce para
  baixo do texto). Uma placa desliza até o modo marcado, com a tinta e o brilho da cor dele.
- **Acessibilidade:** `role="group"` "Modo de descoberta" com três botões de alternar
  (`aria-pressed`); o nome acessível é só o nome do modo, e a frase é a descrição. "Salvando…",
  "Atualizando…" e o erro ficam num `aria-live` embaixo da trilha. Enquanto grava, os botões ficam
  `aria-disabled`, sem tirar o foco.
- **Luz ambiente (`AmbientLight`):** um brilho radial no alto da página, na cor do modo: âmbar a
  16% na luz plena, brasa a 10% na meia-luz e luar a 7% na penumbra, que também escurece o fundo em
  15%. Fica atrás de tudo, inclusive do cabeçalho translúcido. Sem o dial (lista vazia ou de
  populares), não há luz.
- **Troca de modo:** a placa desliza em 480 ms, o disco de sombra do eclipse em 600 ms (só
  `transform`) e a luz em 900 ms, todos com `ease-out-soft`. Enquanto o modo novo grava e carrega,
  as listas ficam com `aria-busy`, 42% de opacidade e saturação a 60%, em 280 ms; as novas entram com
  fade de 420 ms e as capas em cascata. Com "reduzir movimento", tudo troca direto.

### Barra do modo (`ModeBar`)

Quando o dial passa para baixo do cabeçalho, ao rolar, uma pílula fixa logo abaixo dele, centrada:
`umbra-850` a 86% com desfoque, contorno `umbra-700`, o sobretítulo "Modo" e os três botões de
36 px com o eclipse de 16 px; o ativo fica em `umbra-700`. A partir de 768 px, os três mostram o
nome; abaixo, só o ativo, e os outros levam o nome só para o leitor de tela. São os mesmos botões de
alternar e o mesmo estado do dial. Entra descendo 8 px em 280 ms; com "reduzir movimento", aparece
direto. No celular, um degradê do fundo atrás da pílula esconde o que passa por baixo.

### Estados da visão geral

- **Carregando:** esqueletos com a altura do dial e de duas fileiras de capas, para a página não
  pular quando a lista chega (CLS perto de 0, medido em 5 larguras), e "Carregando suas
  recomendações…" só para o leitor de tela. A frase de espera longa (B-102) aparece acima deles.
- **Perfil vazio:** um painel `umbra-850` centralizado com o eclipse luar de 96 a 120 px, a frase
  "Conte do que você gosta para receber recomendações." em Fraunces e "Escolher meus gostos" como
  botão principal com a seta.
- **Lista de populares:** a frase numa faixa de informação `lume-tint` com `Info` e borda âmbar a
  25%, sem o dial.
- **Erro:** o alerta de sempre, com "Tentar de novo".

### Palco e fila de "Para você" (`ForYouSpotlight`)

- **Palco:** o jogo ativo com a capa inclinada 2°, o sobretítulo "Primeiro… Quinto da sua lista",
  o nome em Fraunces de 28 a 72 px, a meta, o motivo completo (`ReasonTerms`, até 36rem) e "Ver a
  ficha"; os selos "Em breve", "Acesso antecipado" e "Pérola escondida" ao lado do sobretítulo (B-106). Fica
  fora do leitor de tela e do Tab: quem lê a página usa a fila.
- **Ações do palco (B-107):** a partir de 768 px, ao lado do "Ver a ficha", três botões redondos de
  44 px só com o ícone; cada um se abre em 240 ms com o texto no hover e no foco do teclado, e os
  vizinhos deslizam. No toque, o texto fica sempre visível; com "reduzir movimento", abre sem
  animação. O nome acessível traz o texto e o jogo o tempo todo. Abaixo de 768 px, três colunas
  abaixo do palco, com o ícone sobre o rótulo.
- **Fila ("A fila de hoje"):** a partir de 1280 px, uma coluna com número, miniatura, nome e data;
  abaixo, uma fileira rolável de miniaturas. O mouse ou o foco num item põe o jogo no palco. Cada
  item descreve, para o leitor de tela, a data, os selos e o motivo inteiro (B-106).
- **Troca automática (decisão do autor, 15/12/2026):** o palco passa ao jogo seguinte a cada 6 s e
  para enquanto o mouse ou o foco estão no palco ou na fila. O botão de pausa, ao lado de "Ver
  mais", fica âmbar quando pausado (WCAG 2.2.2). Com "reduzir movimento", nada troca sozinho e o
  botão não aparece.
- **Fundo (pedido do autor, 16/12/2026):** por baixo, a capa do jogo ativo ampliada e desfocada dá a
  cor; por cima, a arte e as capturas do jogo passam uma a cada 3 s, com 45% de opacidade, dissolvidas
  para a esquerda, onde ficam a capa e o nome, e um pouco à direita, atrás da fila. A troca cruza em
  1,2 s, e a imagem atual se aproxima até 108% em 9 s. Continua passando com o mouse em cima, que é
  quando a pessoa olha o jogo; para com a pausa. Com "reduzir movimento", fica a primeira imagem,
  parada. Sem imagens, só a capa desfocada.

### Prateleiras (`ShelfTrack`, `ShelfRow`, `UpcomingTimeline`)

- **Título:** Fraunces de 24 a 30 px, com o jogo ou o atributo em `lume`. É um link para a lista
  completa, com um sublinhado âmbar fino (60%) no hover e no foco.
- **Trilho (pedido do autor, 16/12/2026):** cada prateleira é uma fileira contínua com os jogos da
  visão geral e os seguintes da lista completa, até 29, e o card "Ver a lista toda" no fim (painel
  `umbra-850`, seta âmbar num círculo, contorno âmbar no hover). Rola com encaixe até a borda da
  tela, sem barra, pelo toque, pelo trackpad, pelo foco do teclado e pelas setas. Capas de 132 px
  no celular e 150 px no tablet; a partir de 1280 px, 6 capas cabem na largura até 1680 px (cerca
  de 260 px cada), e telas mais largas mostram mais capas do mesmo tamanho, sem sobra à direita.
- **Setas:** dois botões redondos de 44 px (36 px a partir de 1280 px) à esquerda do "Ver mais",
  com a seta âmbar. Cada uma passa a largura visível do trilho, com rolagem suave só com o
  movimento permitido; na borda, ficam em cinza a 40%. Quando o trilho inteiro cabe na tela, somem,
  e o espaço fica.
- **"Em breve no seu gosto":** faixa de raio 28 px com degradê âmbar de 7% a 1,5% e borda âmbar a
  10%, o sol nascendo no título, e a linha do tempo no mesmo trilho, que rola até a borda da faixa,
  com um marcador aceso por ano. O trilho inteiro vai em ordem de data, e cada capa troca o ano e o
  gênero por um chip com a data prevista.

### "Ver mais" (`RecommendationListView`)

- **Topo:** "Voltar às recomendações" como pílula ghost de 40 px com `ArrowLeft` (`mist`, fundo
  `umbra-850` no hover) e o `h1` em Fraunces de 34 a 48 px, com o jogo ou o atributo em `lume`.
- **Dial fino:** a variante `slim` do `LightDial`, numa linha só: o eclipse de 72 px, o nível de
  luz, o nome em 24 px e a frase, e à direita a trilha sem o nível de luz, com "Salvando…" e
  "Atualizando…" alinhados à direita embaixo dela, sem altura reservada. A trilha desce para baixo
  do texto quando os dois não cabem lado a lado; abaixo de 768 px, é o dial compacto. A barra do
  modo aparece ao rolar, como na visão geral, e a luz ambiente do modo fica atrás da página.
- **Faixa do Fora do óbvio:** a frase do efeito do modo (quantos entraram por serem pouco
  conhecidos e quantos deles são pérolas escondidas, B-109) numa faixa `moon-tint`, raio
  de 16 px, borda luar a 25% e o eclipse em anel de 22 px, logo abaixo do dial. Só no Fora do óbvio;
  a frase dos populares usa a faixa âmbar com `Info`.
- **Cartões:** as Linhas, com a luz da capa e as ações, em 1 coluna no celular, 2 a partir de 768
  px, 3 de 1680 a 1920 px e 4 acima disso, com 20 px de intervalo, e a paginação de sempre. Com 3
  colunas, as 20 da página deixam um lugar na última fileira: quando há próxima página, ele recebe
  o card "Ver os próximos jogos", no formato do card de fim das prateleiras (B-107).
- **Estados:** carregando, esqueletos com a altura do dial fino e de duas linhas de cartões; perfil
  vazio, o mesmo painel da visão geral; a lista nova do modo entra com o fade de 420 ms.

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

**Só com mouse** (`components/motion/use-pointer-motion.ts`). `usePointerMotion` liga os efeitos que
seguem o ponteiro só com `(hover: hover) and (pointer: fine)`, sem "reduzir movimento" e depois que o
navegador fica ocioso; desliga se a preferência ou o dispositivo mudar. Vale para a luz no cursor e a
inclinação dos cards.

**Inclinação dos cards de portal** (`components/motion/portal-tilt.tsx`). `<PortalTilt>` envolve uma
lista (`display: contents`) e, com `usePointerMotion`, carrega à parte o efeito, que dá a cada
`[data-tilt]` um `pointermove` limitado a um por quadro: grava `--rx` e `--ry` (a inclinação) e `--mx`
e `--my` (o reflexo). Ao sair, as variáveis somem e o card volta em 280 ms. No celular, o código nem é
baixado.

**Listas de cards** usam `--enter-step: 60ms` entre um card e o seguinte, no lugar dos 40 ms.

## Acessibilidade

- Foco por teclado único em todo o site: contorno `lume` de 2 px, afastado 2 px; campos com o anel
  próprio.
- `color-scheme: dark`, para barra de rolagem, `<select>` e campos nativos acompanharem o tema;
  caixas de seleção e rádios no âmbar pelo `accent-color`.
- Contrastes da tabela de cor medidos; texto de 12 px só em `ash` ou mais claro.

# Recomendação: núcleo de pontuação (B-32), rota (B-33), página (B-35), listas por interesse (B-71), estilos (B-74), etiquetas (B-78), recomendações específicas (B-79), testes de ponta a ponta (B-36) e partida a frio (B-34)

O núcleo são funções puras em `apps/api/src/modules/recommendation/scoring/`, com os pesos
na seção `scoring` de `apps/api/config/recommendation.json`. Ele recebe o índice de
conteúdo (B-31) e o estado do usuário já carregado (avaliações, listas, preferências e modo)
e devolve a lista ordenada, com o motivo de cada jogo. O `GenerateRecommendationsUseCase`
lê o estado no banco, chama o núcleo e monta a resposta de `GET /api/recommendations`
(seção "A rota").

## Como funciona

1. **Peso de cada jogo da biblioteca:** `w = (nota − 3) + bônus das listas`. Sem nota,
   ficam só os bônus: favorito 2, concluído 1, quero jogar 0,5. Um jogo em duas listas
   (favorito com concluído ou com quero jogar) **soma os dois bônus**, porque cada lista é
   um sinal independente. Notas 1 e 2 afastam o perfil daqueles atributos; nota 3 é neutra.
2. **Perfil:** `u = Σ w_i · v_i + β · Σ e_f`, com `e_f` o vetor unitário de cada gênero ou
   tema escolhido na partida a frio e β = 1. O perfil é um vetor denso, com uma posição por
   atributo do índice. **Alterado em 11/11/2026 (B-34):** também de cada etiqueta escolhida
   (seção "Partida a frio").
3. **Candidatos:** os jogos do índice que o usuário não avaliou e que não estão em nenhuma
   lista, com vetor não vazio e **cosseno acima de zero**, para que todo jogo recomendado
   tenha ao menos um atributo a favor. Com poucos candidatos, a lista sai menor, sem
   completar com outros jogos. **Alterado em 18/12/2026 (B-109):** o jogo abaixo do piso de
   qualidade também fica de fora, em todos os modos (seção "Piso de qualidade e pérola escondida
   (B-109)").
4. **Pontuação:** `score = cos(u, v_j) − λ_modo · pop_j`, com λ de −0,3 em Populares, 0 em
   Equilibrado e +0,2 em Descobertas, calibrados no B-37 (`docs/avaliacao-offline.md`); eram
   −0,2 e +0,3, os valores iniciais da proposta. Os vetores dos jogos têm norma 1, então
   `cos = u · v_j / ‖u‖`.
5. **Desempate:** sorteio fixo por usuário, pelo hash SHA-256 de `userId:gameId`, com o id
   do jogo como último critério.
6. **"Pouco conhecido":** só no modo Descobertas. Marca o jogo que está na lista mas ficaria
   fora dela se a ordem fosse só pelo cosseno (o mesmo corte, com λ = 0). **Alterado em
   18/12/2026 (B-109):** o selo na tela é o da pérola escondida, o pouco conhecido com análises
   muito positivas (`gem`); o `lowKnown` continua na resposta e na linha do efeito do modo.
7. **Motivo:** ver a seção abaixo.

**Nomes dos modos na interface (B-113, 28/11/2026, D5, decisão do autor):** Populares passou a se
chamar "Mais conhecidos", Equilibrado, "Só pelo seu gosto", e Descobertas, "Fora do óbvio". Os
valores da API (`popular`, `balanced`, `discovery`; `POPULAR`, `BALANCED`, `DISCOVERY` no banco)
não mudaram. Este documento, `docs/avaliacao-offline.md` e o relatório do script de avaliação
mantêm os nomes antigos, que são os do momento de cada medição.
8. **Perfil sem nenhuma componente positiva** (só notas negativas ou neutras, que anulam
   também as preferências): os mais populares dos gêneros e temas preferidos, se algum
   candidato tiver um deles, ou do catálogo inteiro. O modo não muda essa lista, e o motivo
   são os preferidos que o jogo tem; no catálogo inteiro, não há motivo.

O núcleo indica a base da lista: `profile` (pelo perfil) ou `popular` (o caso 8, que
inclui o perfil vazio). A rota acrescenta `empty`, decidido antes do núcleo (seção "A
rota").

## Desempate: por que o sorteio não contradiz o B-12

O B-12 decidiu que a **popularidade não entra no desempate**: ela já está no λ do modo e,
no desempate, contaria duas vezes, uma delas invisível. O sorteio por usuário respeita
isso, porque não usa nenhum dado do jogo além do id.

O que mudou foi o critério entre empatados. O B-12 previa o identificador do jogo. Como o
id é um UUID aleatório, essa ordem já era arbitrária, mas era a mesma para todos os
usuários: quem tem gosto parecido veria sempre os mesmos empatados. Com o hash de
`userId + gameId`, a ordem continua determinística (o mesmo estado gera a mesma lista), mas
muda de um usuário para outro, o que aumenta a cobertura do catálogo, uma das métricas do
B-37.

## Motivo da recomendação

- **Gêneros e temas:** os até 3 de maior contribuição positiva, `u_k · v_jk / (‖u‖ · ‖v_j‖)`,
  da maior para a menor.
- **Palavras-chave nunca viram motivo**, nem como reserva. Elas não têm tradução no
  `feature-labels.json` e, raras, pesam mais justamente nos jogos com poucas etiquetas, o
  que reabriria o problema do B-12: motivos como "anxiety" e "rock climbing", em inglês e às
  vezes constrangedores.
- **Reserva, quando nenhum gênero ou tema contribui a favor:** "Porque você gostou de
  `<jogo>`", o jogo da biblioteca de maior contribuição positiva para o candidato,
  `w_i · cos(v_i, v_j)`, calculada só para os jogos da lista final. Ela existe sempre que o
  cosseno é positivo: a contribuição veio de um atributo que algum jogo de peso positivo da
  biblioteca também tem.
- **Perfil só de preferências declaradas:** não há jogo da biblioteca para a reserva, e ela
  não faz falta. As únicas componentes positivas do perfil são os gêneros e temas
  preferidos, então o motivo são os preferidos que batem com o jogo.
- **Blocos futuros:** a reserva também cobre os blocos do B-62 (modo de jogo e
  perspectiva) e do B-63 (palavras do resumo), que não viram motivo. Um jogo que só pontua
  por eles recebe "Porque você gostou de `<jogo>`". **Alterado em 11/11/2026:** os dois blocos
  foram para a Fase B (seção "Modo de jogo, perspectiva e palavras do resumo"); a reserva
  vale para qualquer bloco que entre depois.

## Medições no catálogo local (02/11/2026)

Catálogo local com 22.825 jogos, todos com vetor, e 43 gêneros e temas. Perfis sorteados
com semente fixa, lista de 20 itens:

- **por avaliações:** 200 perfis, cada um com quatro jogos sorteados, avaliados com 5, 5,
  4 e 1;
- **só por preferências:** 200 perfis, cada um com três gêneros ou temas sorteados.

**Tempo de uma recomendação**, em Node 24 local, fora da API:

| Perfis | Populares | Equilibrado | Descobertas |
| --- | --- | --- | --- |
| Por avaliações, mediana (p95) | 9,7 ms (13,0) | 8,9 ms (13,0) | 14,7 ms (18,8) |
| Só por preferências, mediana (p95) | 4,3 ms (7,4) | 4,3 ms (7,1) | 5,6 ms (10,9) |

A primeira versão ordenava todos os candidatos e levava de 43 a 93 ms de mediana, com picos
de 210 ms: calculava o hash do desempate em grupos de empate bem abaixo do corte. A versão
final só ordena os jogos que alcançam a pontuação do 20º; nos 400 perfis, as listas saíram
idênticas às da ordenação completa. Descobertas custa mais porque faz o segundo corte, só
pelo cosseno, para o "pouco conhecido". O tempo em produção é medido no M2 (RNF-03); a
carga do índice lá foi cerca de dez vezes mais lenta que a local (B-31).

**Empates no corte do top-20:**

| Perfis | Modo | Perfis com empate no corte | Tamanho do grupo empatado, mediana (p90) | Itens do top-20 decididos pelo sorteio, mediana |
| --- | --- | --- | --- | --- |
| Por avaliações | Populares | 31 de 200 | 3 (4) | 1 |
| Por avaliações | Equilibrado | 151 de 200 | 34 (416) | 13 |
| Por avaliações | Descobertas | 125 de 200 | 15 (102) | 6 |
| Só por preferências | Populares | 26 de 200 | 3 (4) | 1 |
| Só por preferências | Equilibrado | 120 de 200 | 11 (74) | 5 |
| Só por preferências | Descobertas | 99 de 200 | 11 (55) | 4 |

No Equilibrado, que não usa a popularidade, o sorteio decide a maior parte da lista nos
perfis por avaliações. A causa é a já registrada no B-12: muitos jogos têm vetores
idênticos, por terem poucas etiquetas (21,1% do catálogo tem vetor idêntico ao de 10 ou
mais jogos). Os blocos do B-62 e do B-63 diminuem esses empates, e o B-37 mede o efeito.
**Alterado em 11/11/2026:** com as etiquetas do B-78, o vetor idêntico ao de 10 ou mais caiu para
0,9% do catálogo, e os dois blocos foram para a Fase B (seção "Modo de jogo, perspectiva e
palavras do resumo").

**Motivos e "pouco conhecido":**

- A reserva "Porque você gostou de" não apareceu em nenhum dos 24 mil itens: todo jogo
  recomendado tinha ao menos um gênero ou tema a favor.
- No modo Descobertas, 62% dos itens dos perfis por avaliações (2.494 de 4.000) e 39% dos
  perfis só por preferências (1.546 de 4.000) saíram marcados como "pouco conhecido". Com
  λ = 0,3, a popularidade muda a maior parte da lista. O B-37 calibrou o λ do Descobertas em
  0,2 (`docs/avaliacao-offline.md`), e a
  forma de exibir a marca é do B-35.

## A rota (B-33)

`GET /api/recommendations?mode=&limit=`, autenticada. O contrato está em
`packages/contracts/src/recommendation.ts` e no Swagger.

1. **Índice indisponível:** com o índice carregando ou com falha, responde 503 com "As
   recomendações ainda não estão disponíveis; tente novamente em alguns instantes.", nunca
   lista vazia, que o jogador leria como falta de jogos para o gosto dele. O filtro de erros
   mantém a mensagem de um 5xx lançado de propósito e o registra como aviso; erro inesperado
   e 500 continuam com a mensagem genérica.
2. **Modo e limite:** `mode` em minúsculas e opcional; sem ele, vale o salvo no usuário. A
   consulta não grava a escolha: quem grava é o `PATCH /api/me`. `limit` de 1 a 50, padrão
   20.
3. **Estado do usuário:** avaliações, listas e preferências numa só transação. Nota e listas
   do mesmo jogo viram uma interação só.
4. **Partida a frio (`empty`):** decidida pelo que está gravado, e não pelo que o índice
   reconhece. Uma preferência sem posição no índice (um gênero que caiu abaixo do mínimo de
   jogos, com IDF zero) é ignorada; se só sobrar ela, o perfil fica vazio e a lista é a de
   populares, em vez de mandar de volta para a partida a frio quem acabou de fazê-la.
5. **Jogo da biblioteca fora do catálogo:** o índice só tem os jogos do catálogo, mas o jogo
   que saiu dele continua na biblioteca (B-27) e no perfil. Os atributos dele vêm do banco, e
   o vetor é montado com o mesmo `tfidfVector` e o IDF do índice: atributo fora do índice fica
   de fora, como nos outros jogos. O índice e os filtros de candidatos do B-32 não mudam.
   - **Por que importa:** pelas medições do B-61 e do B-13, entram cerca de 65 jogos por dia
     na carência, e de 84% a 89% deles saem 180 dias depois, a partir de abril de 2027. São
     os jogos que mais vão estar nas bibliotecas; deixá-los fora do perfil o pioraria aos
     poucos, sem erro visível.
   - **No motivo:** "Porque você gostou de" pode citar esse jogo. Ele vem com
     `inCatalog: false`, e a interface o mostra sem link, como na biblioteca.
6. **Resposta:** o resumo de cada jogo, como no catálogo, numa consulta só para os itens e os
   jogos citados nos motivos. Os gêneros e temas do motivo vêm com o nome em português, na
   ordem da contribuição, e os escondidos dos filtros ficam de fora. Um jogo que saiu do
   catálogo depois da última carga do índice sai da lista, que fica menor até a recarga.
7. **Pontuação:** não sai na resposta. Não é informação para o jogador, e o B-37 chama as
   funções puras direto.

### Tempo de resposta no catálogo local (03/11/2026)

Os mesmos perfis da medição do B-32 (semente fixa), gravados como contas de teste no banco
local e apagados depois: 200 por avaliações e 200 só por preferências, 20 itens, os três
modos. A API rodou com o build de produção (`node dist/main.js`), e o tempo inclui o banco,
a pontuação e a montagem da resposta.

| Perfis | Populares | Equilibrado | Descobertas |
| --- | --- | --- | --- |
| Por avaliações, mediana (p95) | 17,5 ms (20,8) | 16,8 ms (20,1) | 21,0 ms (25,6) |
| Só por preferências, mediana (p95) | 11,3 ms (14,6) | 11,1 ms (14,9) | 12,5 ms (17,8) |

A tabela traz o tempo medido pelo cliente, na mesma máquina. No log da API, as 1.200 requisições ficaram
em 15 ms de mediana, 21 ms no p95 e 54 ms no máximo.

### Tempo de resposta em produção (03/11/2026)

Medido logo depois do deploy do B-33, das 15:05 às 15:07 UTC, com o Render já acordado:
instância gratuita (0,1 CPU e 512 MB) e catálogo com 22.834 jogos. Duas contas de teste foram
criadas pela própria API, porque não há acesso direto ao banco de produção, e ficam lá até
existir a exclusão de conta (B-52): `medicao-m2-preferencias@example.com` e
`medicao-m2-avaliacoes@example.com`.

- **Só por preferências:** Quebra-cabeça, Plataforma e Terror.
- **Por avaliações:** quatro jogos sorteados do catálogo com semente fixa, com notas 5, 5, 4
  e 1, como na medição local: `time-for-bed`, `lavaloop`, `foundlings` e `banebush`.

Foram 30 chamadas por modo e por caminho, 20 itens, depois de 5 de aquecimento. O cliente
estava no Brasil e chamou a API direto no Render e pela Vercel, que é o caminho do navegador.
Todas as respostas vieram com `basis: profile` e 20 itens.

**Tempo medido pelo cliente, mediana (p95):**

| Perfil | Modo | Direto no Render | Pela Vercel |
| --- | --- | --- | --- |
| Por avaliações | Populares | 206 ms (795) | 293 ms (803) |
| Por avaliações | Equilibrado | 204 ms (701) | 218 ms (603) |
| Por avaliações | Descobertas | 202 ms (685) | 284 ms (694) |
| Só por preferências | Populares | 179 ms (209) | 205 ms (482) |
| Só por preferências | Equilibrado | 175 ms (313) | 205 ms (328) |
| Só por preferências | Descobertas | 177 ms (574) | 213 ms (790) |
| `GET /api/health`, para comparar | — | 139 ms (162) | 181 ms (274) |

**Tempo no servidor** (`durationMs` do log do Render), nas 360 requisições medidas, mediana
(p90):

| Perfil | Modo | Direto no Render | Pela Vercel |
| --- | --- | --- | --- |
| Por avaliações | Populares | 64 ms (167) | 65 ms (150) |
| Por avaliações | Equilibrado | 59 ms (415) | 32 ms (227) |
| Por avaliações | Descobertas | 64 ms (148) | 96 ms (209) |
| Só por preferências | Populares | 37 ms (71) | 33 ms (102) |
| Só por preferências | Equilibrado | 32 ms (69) | 32 ms (39) |
| Só por preferências | Descobertas | 37 ms (107) | 37 ms (102) |

No conjunto, o perfil por avaliações ficou em 62 ms de mediana e 658 ms no p95, e o só por
preferências em 33 ms e 213 ms.

**Leitura:**

- **Rede:** a maior parte do tempo. A rota de saúde, que só faz um `SELECT 1`, já leva
  139 ms daqui até o Render, e a Vercel acrescenta de 10 a 90 ms.
- **Servidor:** de 2 a 4 vezes o tempo local (15 ms), coerente com a carga do índice no Render,
  que também foi muito mais lenta que na máquina local (B-31).
- **Picos:**
  - **o que se vê:** acima de 400 ms no servidor, 18 das 180 requisições do perfil por
    avaliações (de 415 a 816 ms, cerca de 1 em 10) e 7 das 180 do só por preferências (de 497
    a 695 ms). Aparecem em todos os modos e nos dois caminhos, em intervalos regulares de cerca
    de 3 s no perfil por avaliações, e a rota de saúde não teve nenhum;
  - **causa provável:** a falta de CPU da instância gratuita, que fica limitada depois de um
    pico de uso, ou a coleta de lixo do Node. Não foi isolada.
- **Conclusão (RNF-03):** sem espera perceptível na demonstração. Fim a fim, a mediana ficou
  em cerca de 200 ms direto e de 205 a 293 ms pela Vercel. O pior caso fica abaixo de 1,1 s, e
  o jogador abre a lista uma vez por visita, não em sequência.
- **Se o pico aparecer no teste de usabilidade:** medir a coleta de lixo com `perf_hooks` e o
  limite de CPU, e reduzir a alocação por candidato no `rankCandidates`, que cria um objeto
  para cada um dos cerca de 22 mil jogos a cada requisição.

## Na interface (B-35)

A página `/recomendacoes` está descrita na seção 5 da proposta técnica ("Frontend e mesma
origem"). Sobre o que vem do núcleo:

- **Motivo:** "Recomendado por: Roguelike, Fantasia", em texto, na ordem da contribuição. Os
  gêneros e temas não viram links para o catálogo, porque o motivo não diz qual é gênero e
  qual é tema. "Porque você gostou de <jogo>" tem link só se o jogo continua no catálogo.
- **"Pouco conhecido":** um selo no cartão e, só no modo Descobertas, a frase "Pouco
  conhecido: o jogo entrou na lista por ser menos popular." acima da lista. A frase existe
  porque a marca é frequente: 62% dos itens nas medições do B-32. Na conferência local do
  B-35, um perfil com três jogos avaliados (`time-for-bed` e `lavaloop` com 5, `foundlings`
  com 4) teve os 20 itens marcados, e nenhum jogo em comum com a lista do Equilibrado. Em
  produção, o mesmo perfil teve 18 de 20 itens marcados (90%) e só 2 jogos em comum com o
  Equilibrado. É um indício de que o λ de 0,3 está dominando a afinidade. **Verificado no B-37:**
  com 0,3, o "pouco conhecido" passou de 50% do top-20 nos perfis coerentes, e o λ do
  Descobertas foi calibrado em 0,2 (`docs/avaliacao-offline.md`). Na conferência em produção
  do B-37 (16/11/2026), uma conta nova com o mesmo perfil teve 6 de 20 itens marcados (30%) e
  14 jogos em comum com o Equilibrado. **Alterado em 28/11/2026 (B-113):** a frase virou a
  linha do efeito do modo, só no "ver mais" do Fora do óbvio, com a contagem da página: "6 destes
  20 jogos entraram por serem pouco conhecidos: só pelo seu gosto, ficariam de fora." (decisão do
  autor). Na visão geral, com 5 capas e sem selo, não há contagem. **Conferido em produção em
  28/11/2026:** na conta `b76-producao-2`, "11 destes 20 jogos entraram por serem pouco
  conhecidos…", com 11 selos e 11 `lowKnown` na resposta da API, o mesmo número da conferência
  do B-37 nessa conta; a 390 e a 1280 px, sem rolagem horizontal. **Alterado em 18/12/2026
  (B-109):** o selo passou a ser "Pérola escondida", só no pouco conhecido com 80% ou mais de
  análises positivas, também na nota ajustada; a linha do efeito continua contando os pouco
  conhecidos e diz quantos deles são pérolas: "6 destes 20 jogos entraram por serem pouco
  conhecidos: só pelo seu gosto, ficariam de fora. 2 deles são pérolas escondidas." (decisão do
  autor). O número das pérolas é o dos selos na tela.
- **Listas `empty` e `popular`:** sem o seletor de modo, porque o modo não as muda.

## Limitação identificada (03/11/2026)

Em produção, um perfil com vários jogos de RPG e aventura bem avaliados e alguns de terror
recebeu só RPG e aventura no top-20.

- **Causa:** o perfil é um vetor único, `u = Σ w · v + β · Σ e_f`. O cosseno favorece o gosto
  dominante: um jogo de terror sem RPG nem aventura tem produto escalar pequeno com `u`, mesmo
  com a componente de terror positiva. O gosto secundário fica diluído.
- **Efeito:** os jogos que atendem o gosto secundário, justamente os menos expostos, quase nunca
  aparecem, o que contraria a proposta da plataforma. O corte fixo de 20 itens também prende o
  jogador.
- **Correção:** prateleiras por interesse, lista principal que intercala os interesses na
  proporção do peso de cada um e "ver mais" paginado, no B-71 (API) e no B-72 (interface). A
  regra e o registro do desvio estão na seção 12 da proposta técnica, item 4. No plano do
  B-71, a escolha dos interesses passou a ser pela cobertura da biblioteca (seção abaixo).

## Listas por interesse (B-71)

O núcleo deixa de devolver uma lista só e passa a montar, a partir do mesmo conjunto de
candidatos, a lista principal "Para você", a prateleira "Em breve no seu gosto" e uma
prateleira "Porque você curte `<atributo>`" para cada interesse. As funções estão em
`scoring/interests.ts` (interesses), `scoring/lists.ts` (prateleiras e intercalação) e
`scoring/overview.ts` (visão geral e páginas); os tamanhos, no bloco `scoring.lists` de
`config/recommendation.json`.

### Interesses pela cobertura da biblioteca

O registro da correção previa os interesses pelos maiores `u_k`. **Desvio decidido pelo autor
no plano do B-71:** o gosto dominante aparece como um grupo de atributos que andam juntos nos
mesmos jogos (RPG, Aventura, Fantasia e Ação). Pelos maiores `u_k`, com teto de 4, esse grupo
pode ocupar todas as vagas, e o gosto secundário (o terror do caso de produção) fica sem
prateleira; as cotas `u_k / Σ u` também dividiam o gosto dominante entre vários atributos e
encolhiam o secundário. Isso manteria o problema que o B-71 existe para resolver.

1. **Itens a cobrir:** cada jogo da biblioteca com peso `w > 0` e vetor, e cada preferência da
   partida a frio, como um item de peso β que só tem o próprio atributo.
2. **Candidatos:** os gêneros e temas com `u_k > 0`, sem os escondidos dos filtros (Indie) e
   sem os presentes em mais de 40% do catálogo (`interestMaxDocumentRatio`). A condição
   `u_k > 0` fica para que uma nota negativa possa anular um atributo. O limite de frequência
   foi decidido pelo autor depois da conferência no navegador (seção "Atributos genéricos",
   abaixo); a fração de cada atributo é contada na carga do índice, sem consulta nova, e vale
   só para a escolha dos interesses: os atributos genéricos continuam na pontuação, no perfil e
   no motivo.
3. **Escolha gulosa:** a cada passo entra o candidato com a maior soma dos pesos dos itens
   ainda não cobertos que o contêm; no empate, o de maior `u_k` e depois o de menor posição.
   **Alterado no B-74:** o empate passou a ser decidido pelo peso na biblioteca e depois pelo
   atributo menos frequente (seção "Estilos na recomendação").
   Para no máximo da configuração ou quando nenhum candidato cobre peso novo.
4. **Cota de cada interesse:** o peso que ele cobriu ao entrar, dividido pelo total coberto.
   No caso de produção (seis jogos de RPG, Aventura, Fantasia e Ação e dois de terror, todos
   com nota 5), entram um atributo do grupo dominante e o terror, com cotas de 6w contra 2w
   (75% e 25%); Aventura e Fantasia ficam de fora por não cobrirem nenhum jogo novo.

Como a escolha gulosa só ganha menos a cada passo, a ordem de entrada já é a ordem das cotas,
e é a ordem das prateleiras na página.

### Listas

- **Prateleira de um interesse:** os candidatos com o atributo, na ordem da pontuação do perfil
  inteiro, com o mesmo desempate; sobem primeiro os que também batem com os outros gostos (no
  caso de produção, o jogo de RPG e terror abre a prateleira de terror). "Em breve": os
  candidatos não lançados, na mesma ordem; desde o B-110, sem os em acesso antecipado, que já se
  jogam. Desde o B-111, cortada em 200, a prateleira traz primeiro os jogos com data prevista e
  depois os sem data, cada grupo nessa ordem (seção "'Em breve': datados primeiro (B-111)").
- **Lista principal:** posição a posição, entra o próximo jogo ainda não usado da prateleira
  com o maior déficit em relação à cota (`cota · n − c_k`); no empate, a de maior cota.
  Esgotadas as prateleiras, segue pelos candidatos restantes, na ordem da pontuação. Com cotas
  de 75% e 25%, o gosto secundário entra na 3ª, na 7ª e na 11ª posições. Com menos de 2
  interesses, é a ordem da pontuação, como antes.
- **Cortes:** cada prateleira é cortada em 200 e a principal em 100. As prateleiras bastam para
  preencher a principal: uma prateleira dá no máximo 100 jogos a ela, e no máximo 100 jogos já
  foram usados pelas outras. A configuração recusa um teto da principal acima do das
  prateleiras.
- **Visão geral sem repetição:** a principal mostra 20; depois, "Em breve" e os interesses, na
  ordem das cotas, cada um com até 10 jogos que ainda não apareceram. A prateleira com menos de
  4 some, e os jogos dela continuam livres para as seguintes. **Alterado em 05/11/2026 (ajuste
  de design do B-72):** a principal mostra 5, e cada prateleira até 5.
- **"Ver mais":** páginas de 20 da lista completa, com repetição; além do teto, a página vem
  vazia. A chave que não é uma lista atual do perfil (inclusive malformada) responde 404.
- **"Pouco conhecido":** no modo Descobertas, cada lista é montada também com λ = 0 (a
  principal, com as mesmas cotas). O jogo é marcado se não estaria entre os N primeiros dessa
  versão, N a posição do último jogo mostrado na lista completa.
- **Determinismo:** a soma do perfil passou a seguir a ordem do id do jogo. Antes, as
  interações vinham do banco sem ordem garantida, e a soma em ponto flutuante dependia dela; o
  teste usa uma combinação do fixture em que a ordem muda o último bit (subitem do B-36, trazido
  para o B-71 por decisão do autor).

### Valores iniciais

| Valor | Inicial | Justificativa |
| --- | --- | --- |
| Interesses | 4 | Meio da faixa de 3 a 5 do registro; a partida a frio exige 3 preferências, e com 5 a visão geral passaria de 80 cartões |
| Frequência máxima de um interesse no catálogo | 40% | Um atributo em quase metade do catálogo cobre a biblioteca inteira e impede a escolha dos outros interesses, e a prateleira dele não ajuda a descobrir nada; hoje tira só Aventura (54%) e o tema Ação (53%), e 30% daria o mesmo resultado |
| Mínimo por prateleira | 4 | Com 1 a 3 jogos, a prateleira parece quebrada |
| Visão geral | 5 na principal e 5 por prateleira (eram 20 e 10 até o ajuste de design do B-72, em 05/11/2026) | Com 5, cada lista vira uma fileira de capas e várias cabem na primeira tela; o corte das métricas do B-37 (@20) é a primeira página do "ver mais" da principal |
| Página do "ver mais" | 20 | — |
| Tetos | 100 na principal, 200 nas prateleiras | Nas páginas fundas a afinidade cai muito (registro da correção) |

### Atributos genéricos

A conferência no navegador reproduziu o caso de produção no catálogo local: seis jogos de RPG
com fantasia e dois de tiro com terror, todos com nota 5. Saiu um interesse só, Aventura: ela
estava nos oito jogos (os de terror eram 7 Days to Die e Amnesia: The Bunker) e cobriu a
biblioteca inteira no primeiro passo. Com um interesse, a principal voltou a ser a ordem da
pontuação, e o terror ficou sem prateleira, justamente o problema que o B-71 corrige.

Aventura está em 54% do catálogo e o tema Ação em 53%; o próximo atributo, Simulação, em 26%.
**Decidido pelo autor:** um gênero ou tema acima de 40% do catálogo não vira interesse. O fixture
anterior não pegou o caso porque não tinha um atributo genérico comum aos dois gostos; o teste
de regressão usa seis jogos de RPG, Fantasia e Aventura e dois de Tiro, Terror e Aventura, com
Aventura em todo o catálogo: sem o limite sai só Aventura, e com ele o gosto secundário vira o
segundo interesse e entra na 3ª posição da principal.

Com o limite, a mesma conferência deu RPG e Quebra-cabeça como interesses, com as duas
prateleiras e o segundo interesse no começo da principal. RPG cobriu sete dos oito jogos; o
oitavo, Amnesia, tem Quebra-cabeça, Tiro, Terror, Mistério, Furtividade e Sobrevivência, que
empatam na cobertura. O desempate pelo `u_k` escolheu Quebra-cabeça, que também está em Tunic e
Undertale, à frente de Terror, que está em 7 Days to Die e Undertale; a fatia de gêneros (40%)
contra a de temas (30%) também pesa. É o efeito anotado para a calibração do B-37.

### Cobertura dos interesses (03/11/2026)

Nos 200 perfis por avaliações (quatro jogos sorteados com semente fixa, notas 5, 5, 4 e 1;
semente 71, porque a do B-32 não ficou registrada), com 4 interesses no máximo. As três linhas
registram como a regra chegou aqui:

| Regra | Jogos com peso positivo cobertos | Perfis com todos cobertos | Perfis com 1 / 2 / 3 interesses |
| --- | --- | --- | --- |
| Cobertura, sem atributos acima de 40% do catálogo (regra atual) | 556 de 600 (92,7%) | 159 de 200 | 22 / 129 / 49 |
| Cobertura, sem o limite | 598 de 600 (99,7%) | 198 de 200 | 55 / 131 / 14 |
| Maiores `u_k` (registro original) | 560 de 600 (93,3%) | 160 de 200 | — |

- **Sem o limite:** a cobertura é quase total, mas porque Aventura (76 perfis) e Ação (54) cobrem
  muito sozinhas: nos 55 perfis com um interesse só, Aventura é o único em 27 e Ação em 19.
- **Com o limite:** os perfis com um interesse só caem de 55 para 22, e os com três sobem de 14
  para 49. A cobertura cai para 92,7% porque há jogos cujo único gênero ou tema visível é
  Aventura ou Ação. Com limite de 30%, os números são os mesmos.
- **Maiores `u_k`:** 40 perfis ficam com um dos três jogos de que gostaram sem prateleira nem
  cota.
- Os dois jogos sem cobertura na regra sem limite têm todos os gêneros e temas anulados pela
  nota 1.

### Tempo de resposta no catálogo local (03/11/2026)

Os mesmos 400 perfis (200 por avaliações e 200 só por preferências), gravados como contas de
teste no banco local e apagados depois, com o build de produção (`node dist/main.js`). Para
comparar, a mesma medição rodou na `main` de antes do B-71 (lista única de 20), com os mesmos
perfis. A visão geral foi medida com a regra atual, já com o limite de frequência. Tempo medido
pelo cliente, mediana (p95):

| Perfis | Modo | Lista única | Visão geral (B-71) |
| --- | --- | --- | --- |
| Por avaliações | Populares | 17,4 ms (21,0) | 28,6 ms (35,3) |
| Por avaliações | Equilibrado | 17,0 ms (21,3) | 29,4 ms (34,8) |
| Por avaliações | Descobertas | 21,6 ms (27,1) | 37,7 ms (45,2) |
| Só por preferências | Populares | 11,9 ms (14,8) | 21,6 ms (26,7) |
| Só por preferências | Equilibrado | 11,6 ms (15,3) | 22,0 ms (28,0) |
| Só por preferências | Descobertas | 13,1 ms (18,5) | 26,2 ms (35,1) |

O "ver mais", no Equilibrado: 24,0 ms (31,2) na página 1 da principal, 23,6 ms (31,4) na página
1 da primeira prateleira de interesse e 23,6 ms (32,2) na página 5 dela.

No log da API, a visão geral ficou em 26 ms de mediana, 39 ms no p95 e 157 ms no máximo (1.210
requisições), contra 15, 23 e 180 ms da lista única; as páginas, em 23, 30 e 43 ms (1.200
requisições). O custo quase dobrou: cada lista é ordenada até o teto (até 200, contra 20 antes),
e o modo Descobertas monta todas de novo com λ = 0. Nos 400 perfis, todos tiveram a prateleira
"Em breve" na visão geral; as prateleiras de interesse visíveis foram 1 em 22 perfis, 2 em 166 e
3 em 212, e a visão geral teve 60 cartões na mediana.

### Conferência e tempo em produção (03/11/2026)

Depois do deploy, a mesma conferência do navegador rodou contra https://indie-discovery.vercel.app
com uma conta nova (`b71-producao-2026-11-03@example.com`, registrada no B-52): seis jogos de RPG
com fantasia e dois de tiro com terror, todos com nota 5. As 16 conferências passaram:
- prateleiras de RPG e Quebra-cabeça, com o segundo interesse no começo da principal;
- a visão geral sem repetição (50 cartões);
- a página 1 do "ver mais" igual à principal;
- os tetos de 100 e 200, a página vazia além do teto e o 404 da lista desconhecida;
- a mesma visão geral para o mesmo estado;
- a página `/recomendacoes` com a principal, inclusive ao trocar para Descobertas.

Tempo medido pelo cliente, 30 requisições por linha depois de uma de aquecimento, mediana (p95):

| Requisição | Direto no Render | Pela Vercel |
| --- | --- | --- |
| Visão geral, Populares | 389 ms (1.091) | 407 ms (1.095) |
| Visão geral, Equilibrado | 368 ms (1.152) | 316 ms (1.103) |
| Visão geral, Descobertas | 400 ms (1.188) | 435 ms (1.380) |
| "Ver mais", principal, página 1 | 357 ms (987) | 410 ms (1.181) |
| "Ver mais", prateleira, página 1 | 303 ms (1.087) | 375 ms (900) |
| "Ver mais", prateleira, página 5 | 313 ms (902) | 383 ms (994) |
| `GET /api/health`, para comparar | 145 ms (395) | 166 ms (409) |

- **Servidor:** descontada a rede (o `health`), a visão geral leva de 200 a 250 ms no servidor,
  contra 33 a 62 ms da lista única no B-33. A proporção bate com a local (26 ms contra 15 ms) e
  com a diferença de cerca de dez vezes entre a máquina local e a instância gratuita do Render
  (0,1 CPU). O log do Render (`durationMs`) confirma o tempo exato no servidor.
- **Conclusão (RNF-03):** a mediana fim a fim fica perto de 400 ms, ainda sem espera
  perceptível, mas o p95 passa de 1 s, contra 600 a 800 ms no B-33. Se incomodar na
  demonstração, os candidatos a otimização são ordenar cada lista só até a profundidade pedida
  (a visão geral usa 20 da principal e poucas dezenas de cada prateleira, e não os tetos de 100
  e 200) e guardar as listas por usuário e modo até a próxima alteração da biblioteca.

## Estilos na recomendação (B-74)

> **Substituído em 07/11/2026 pelo B-78:** as etiquetas da comunidade Steam entraram no vetor,
> no lugar das palavras-chave, e ocupam o lugar dos estilos nos interesses, nas prateleiras
> (`tag:<slug>`, "Porque você curte `<etiqueta>`") e no motivo. Os estilos saíram do código. A
> regra e as medições estão em `docs/etiquetas.md`, seção 10; esta seção fica como registro.

Os 49 estilos curados de `config/styles.json` (`docs/estilos.md`) entram nos interesses, nas
prateleiras e no motivo. O vetor não muda.

- **Atribuição:**
  - Na carga do índice, um estilo vai para o jogo por uma das palavras-chave dele (pelo slug, inclusive as descartadas pelo TF-IDF) ou por um termo exato do resumo, como palavra inteira.
  - A consulta da carga traz o resumo e, numa consulta à parte na mesma transação, só as palavras-chave que pertencem a algum estilo.
  - O jogo da biblioteca que saiu do catálogo recebe os estilos pela mesma regra, com as palavras-chave e o resumo lidos do banco.
- **Interesses:**
  - Os estilos concorrem ao lado dos gêneros e temas, com o limite de 40% do catálogo.
  - Um estilo só concorre se a soma dos pesos dos jogos da biblioteca que o têm for positiva, o equivalente ao `u_k > 0`.
  - As preferências da partida a frio continuam só com gêneros e temas; oferecer estilos nelas fica para o B-34. **Alterado em 11/11/2026 (B-34):** a partida a frio oferece as etiquetas que tomaram o lugar dos estilos (seção "Partida a frio").
- **Desempate da cobertura**, para todos os atributos: pelo peso na biblioteca, contando os jogos já cobertos; depois, pelo menos frequente no catálogo; e por fim pela posição, com os estilos depois dos gêneros e temas. O `u_k` saiu do desempate.
- **Prateleira:** "Porque você curte `<estilo>`", com a chave `style:<slug>` e os candidatos que têm o estilo, também os que só o têm pelo resumo.
- **Motivo:**
  - A contribuição do estilo é a soma das contribuições das palavras-chave dele no vetor do jogo, e só conta se for positiva.
  - O estilo que veio só do resumo não entra, porque não contribuiu para a pontuação.
  - Uma palavra-chave pertence a um estilo só, para a mesma contribuição não contar duas vezes.

### Interesses e cobertura (04/11/2026)

Nos 200 perfis por avaliações da semente 71, a escolha de interesses da API dá exatamente o
cenário F do B-73 (`docs/estilos.md`, seção 5): o `styles:measure` confere os 200 perfis.

| | B-71 | B-74 |
| --- | --- | --- |
| Perfis com 1 / 2 / 3 interesses | 22 / 129 / 49 | 19 / 129 / 52 |
| Interesses que são estilos | — | 143 de 433 (33%) |
| Jogos com peso positivo cobertos por algum interesse | 556 de 600 (92,7%) | 567 de 600 (94,5%) |

Na visão geral, 105 dos 200 perfis por avaliações veem ao menos uma prateleira de estilo; as
mais frequentes são Roguelike, Aconchegante, Incremental e idle e Alienígenas. Os perfis só por
preferências não têm estilos, porque as preferências são só gêneros e temas.

### Tempo de resposta no catálogo local (04/11/2026)

As duas versões foram medidas na mesma sessão, com os mesmos 400 perfis e o build de produção.
O B-71 foi medido a partir da `main` do mesmo dia. Mediana no log da API (p95):

| Requisição | B-71 | B-74 |
| --- | --- | --- |
| Visão geral | 27 ms (41) | 33 ms (50) |
| "Ver mais" | 24 ms (32) | 29 ms (40) |

Pelo cliente, a visão geral por avaliações no Equilibrado foi de 30,4 ms para 37,2 ms de mediana.
O custo a mais vem das prateleiras de estilo e da soma das palavras-chave no motivo.

### Carga do índice (04/11/2026)

| | B-71 | B-74 |
| --- | --- | --- |
| Carga na inicialização | 1.253 ms | 2.086 ms |
| Recargas seguintes (5) | de 677 a 1.438 ms | de 1.499 a 1.743 ms |
| Memória retida pelo índice, com coleta de lixo forçada | 13,5 MB | 17,9 MB |

- **Duas otimizações, antes da medição:**
  - A atribuição pelo resumo, com uma expressão por estilo, levava cerca de 1 s nos 22.825 resumos. Passou a uma passada por resumo, com todos os termos numa expressão do mais longo ao mais curto, e cai para cerca de 0,3 s. Os termos que começam no mesmo ponto ou dentro de outro são conferidos à parte; a atribuição saiu igual à da regra com evidência nos 22.825 jogos.
  - As palavras-chave de estilo, como subconsulta por jogo, custavam cerca de 400 ms a mais. Viraram uma consulta à parte e ficam no tempo da consulta sem estilos.
- **Resultado:** a carga fica cerca de 0,8 s mais longa no local. Em produção, onde a carga foi cerca de dez vezes mais lenta que a local no B-31, isso pode somar alguns segundos ao tempo em que a rota responde 503 depois de um deploy ou de a instância acordar. Vale medir no B-76.
- **Memória:** o índice retém 4,4 MB a mais, as listas de estilos de cada jogo. Os resumos só passam pela carga. As medidas de heap e RSS do log da carga são fotos antes da coleta de lixo e crescem a cada recarga, nas duas versões.

### Conferência e tempo em produção (05/11/2026)

Depois do deploy, a conferência rodou contra https://indie-discovery.vercel.app com uma conta nova
(`b74-producao-2026-11-05@example.com`, registrada no B-52): seis roguelikes com nota 5 (Hades,
Dead Cells, Slay the Spire, Enter the Gungeon, Spelunky 2 e Risk of Rain 2). As 10 conferências
passaram:
- a prateleira `style:roguelike` "Roguelike" na visão geral, com o atributo do tipo `STYLE`;
- o "ver mais" dela até o teto de 200, com os jogos da visão geral na lista;
- o motivo com estilo em 5 cartões, também na página `/recomendacoes` (Dwarf Journey: Fantasia,
  Plataforma, Roguelike);
- a visão geral sem repetição (40 cartões), o 404 do estilo desconhecido e a mesma visão geral
  para o mesmo estado.

Tempo medido pelo cliente, das 14:40 às 14:43 UTC, 30 requisições por linha depois de uma de
aquecimento, mediana (p95):

| Requisição | Direto no Render | Pela Vercel | B-71 (direto / Vercel) |
| --- | --- | --- | --- |
| Visão geral, Populares | 411 ms (1.317) | 335 ms (1.081) | 389 / 407 ms |
| Visão geral, Equilibrado | 397 ms (1.188) | 372 ms (1.126) | 368 / 316 ms |
| Visão geral, Descobertas | 408 ms (1.197) | 396 ms (1.200) | 400 / 435 ms |
| "Ver mais", principal, página 1 | 374 ms (890) | 301 ms (990) | 357 / 410 ms |
| "Ver mais", `style:roguelike`, página 1 | 390 ms (1.098) | 378 ms (1.002) | 303 / 375 ms (prateleira de gênero) |
| `GET /api/health`, para comparar | 217 ms (232) | 170 ms (195) | 145 / 166 ms |

A mediana ficou na faixa do B-71, perto de 400 ms, e o p95 continua acima de 1 s (B-76). A rede
estava mais lenta que no B-71 (o `health` direto foi de 145 para 217 ms).

**Carga do índice em produção**, pelo log do Render, a do B-71 e a do B-74 no mesmo deploy:

| | B-71 (sem estilos) | B-74 | Diferença |
| --- | --- | --- | --- |
| Tempo | 11.300 ms | 12.905 ms | +1,6 s (+14%) |
| Heap depois da carga | 68,9 MB (+35,8) | 73,6 MB (+40,3) | +4,7 MB |
| RSS depois da carga | 194,8 MB (+90,6) | 201,2 MB (+94,4) | +6,4 MB |

Os estilos somam 1,6 s à carga em produção, o dobro do local (0,8 s), e não as dez vezes da
estimativa acima: parte da carga é espera pelo banco, que não depende da CPU da instância. A rota
responde 503 por cerca de 13 s depois de um deploy ou de a instância acordar. O RSS fica em
201 MB dos 512 MB da instância gratuita.

## Revisão do módulo (B-76)

O B-71, o limite de 40% e o B-74 mudaram a mesma lógica em sequência. O B-76 revisou o módulo
antes da interface do B-72: limpeza sem mudar o comportamento e otimizações que mantêm a resposta
idêntica, conferida por uma foto das respostas antes e depois.

### Fluxo de uma requisição da visão geral

| # | Etapa | Arquivo e função |
| --- | --- | --- |
| 1 | Valida o modo; sem ele, vale o salvo no usuário | `recommendation.controller.ts`, `overview` |
| 2 | Índice pronto, ou 503 | `generate-recommendations.use-case.ts`, `recommend` |
| 3 | Notas, listas e preferências numa consulta; os jogos fora do índice, com atributos e resumo, numa segunda, só quando houver | `recommendation.repository.ts`, `findUserState` |
| 4 | Sem nota, lista nem preferência: `basis: empty` | caso de uso |
| 5 | Interações, preferências e atributos escondidos (estes, uma vez por índice) | `scoring/profile.ts`, `interactionsOf`; caso de uso, `hiddenPositions` |
| 6 | Perfil `u` | `scoring/profile.ts`, `buildProfile` |
| 7a | Perfil sem componente positiva: os mais populares | `scoring/fallback.ts`, `popularFallback` |
| 7b | Interesses pela cobertura da biblioteca | `scoring/interests.ts`, `pickInterests` |
| 8 | Cosseno e pontuação dos candidatos, em vetores paralelos, sem os abaixo do piso de qualidade (B-109) | `scoring/score.ts`, `scoreCandidates`, com `belowQualityFloor` (`scoring/quality.ts`) |
| 9 | Principal, "Em breve" e prateleiras; no Descobertas, também com λ = 0 | `scoring/lists.ts`, `buildLists`, com `topBy` (`scoring/top.ts`) e `interleave` |
| 10 | Visão geral sem repetição e "pouco conhecido"; a pérola escondida, no caso de uso | `scoring/overview.ts`, `overview`; caso de uso, `present`, com `hasGemReviews` |
| 11 | Motivo dos jogos mostrados | `scoring/explain.ts`, `explainer` |
| 12 | Resumos dos jogos mostrados numa consulta; rótulos e motivo | `recommendation.repository.ts`, `findGames`; caso de uso, `present` |

```mermaid
flowchart TD
  A["GET /api/recommendations?mode"] --> B["RecommendationController.overview"]
  B --> C["GenerateRecommendationsUseCase.overview"]
  C --> D{"Índice pronto?"}
  D -- não --> E["503"]
  D -- sim --> F["findUserState: notas, listas, preferências"]
  F --> G{"Tem nota, lista ou preferência?"}
  G -- não --> H["basis: empty"]
  G -- sim --> I["interactionsOf, preferências, atributos escondidos"]
  I --> J["buildProfile: perfil u"]
  J --> K{"Componente positiva?"}
  K -- não --> L["popularFallback: basis popular"]
  K -- sim --> M["pickInterests: cobertura da biblioteca"]
  M --> N["scoreCandidates: cos(u,v) − λ·pop, sem os abaixo do piso"]
  N --> O["buildLists: principal, em breve, prateleiras; λ = 0 no Descobertas"]
  L --> P["overview: sem repetição, pouco conhecido e pérola"]
  O --> P
  P --> Q["explainer: motivo dos jogos mostrados"]
  Q --> R["findGames: resumos no banco"]
  R --> S["toSummary, rótulos, motivo"]
  S --> T["JSON da visão geral"]
```

Valores de `config/recommendation.json` em cada etapa:

| Etapa | Valores |
| --- | --- |
| Carga do índice | `tfidf.normalization` e `blockShares` (`globalTypeWeights` no modo global); os limites de frequência e as palavras-chave excluídas valem na ingestão |
| Perfil | `listBonus`, `preferenceWeight` |
| Interesses | `lists.maxInterests`, `lists.interestMaxDocumentRatio`, `preferenceWeight` |
| Pontuação | `popularityWeightByMode` |
| Listas e populares | `lists.mainCap`, `lists.shelfCap` |
| Visão geral | `overviewMainSize`, `overviewShelfSize`, `shelfMinItems` |
| "Ver mais" | `pageSize` |

### Diagnóstico (05/11/2026)

Medido no catálogo local (22.825 jogos), nos 400 perfis da semente 71 × 3 modos, com as funções
do módulo na ordem do caso de uso. Num perfil por avaliações no Equilibrado, a visão geral levava
26,7 ms de mediana: 13,9 na montagem das listas, 4,8 na pontuação, 5,1 na consulta dos resumos e
1,7 na leitura do estado; o resto ficava abaixo de 0,4 ms. No Descobertas, a segunda montagem com
λ = 0 somava cerca de 7,8 ms. Cada requisição alocava 8,3 MB no Equilibrado e 11,3 MB no
Descobertas, quase tudo na pontuação (um objeto por candidato, cerca de 17 mil) e nas listas. Pelo
perfil de CPU, a montagem das listas gastava 47% no `topBy` (ordenar todos os valores de cada
lista para achar o corte), 31% em achar a prateleira de cada atributo de cada candidato num `Map`
e 13% no desempate. Cada visão geral fazia 8 idas ao banco, além da sessão.

**Carga do índice:** com a CPU limitada a 0,1 núcleo no local (um *job object* do Windows), a
carga falhou: a transação passou do tempo-limite de 5 s do Prisma, e o índice ficou em `failed`.

**Produção (hipótese):** a instância gratuita tem 0,1 CPU, que o Linux entrega como cerca de
10 ms a cada 100 ms. A visão geral usava cerca de 25 ms de CPU, três janelas, o que bate com os
200 a 250 ms no servidor; a lista única do B-33 cabia em uma, e por isso a razão entre produção e
local não é fixa. O banco (Neon) está na mesma região da API (AWS US East). A medição em produção
com a metodologia do B-33 decide o critério.

### O que mudou

- **Carga do índice:**
  - tempo-limite da transação explícito, de 60 s, com a justificativa no código;
  - na inicialização, a carga que falha é tentada de novo depois de 10 s e de 30 s, e o health fica em `failed` enquanto não houver índice;
  - o log mostra cada tentativa e separa o tempo da transação e o da montagem.
- **Pontuação:** os candidatos em vetores paralelos (posição do jogo, cosseno e pontuação), sem um objeto por candidato.
- **Listas:**
  - a prateleira de cada atributo vem de uma tabela pela posição dele;
  - cada lista é um conjunto de índices de candidato;
  - o corte do `topBy` vem de uma seleção, sem ordenar todos os valores;
  - o resultado é o mesmo: os maiores pelo valor, com os empates pelo desempate do usuário.
- **Banco:** notas, listas e preferências numa consulta só, que já é um instantâneo, e os resumos dos jogos mostrados numa só. De 8 idas por visão geral para 2.
- **Limpeza, sem mudar o comportamento:**
  - um tipo para o atributo exibido (`DisplayedAttribute`) e um para o catálogo (`AttributeCatalog`), no lugar de dois de cada;
  - uma função para "gênero ou tema" (`isLabeledFeatureType`), no lugar de quatro definições;
  - uma conversão de rótulo no caso de uso, e o "Em breve" lido do tipo da lista;
  - a chave de estilo nos desempates num lugar só (`attributeKey`);
  - o estilo de cada palavra-chave e os atributos escondidos calculados uma vez por índice;
  - `interactionsOf` como função pura do perfil;
  - os campos da carga obrigatórios e a leitura do arquivo de config num lugar só (`recommendation-config.ts`);
  - `rank.ts` virou `score.ts`, o `topBy` saiu de `tie-break.ts` para `top.ts`, e o motivo interno passou a se chamar `ScoredReason`, sem colidir com o do contrato.
- **Contrato da API e `config/recommendation.json`:** sem mudança.

### Comparação das respostas

`pnpm --filter @indie/api recommendations:snapshot` (`src/snapshot-recommendations.ts`):
- **Contas:** cria as 400 contas da semente 71 no banco local, com ids fixos, porque o desempate depende do usuário, e as apaga no fim.
- **Chamadas:** chama o caso de uso para a visão geral e o "ver mais" de cada lista, nos três modos.
- **Saída e comparação:** grava o hash do JSON de cada resposta; `--compare` aponta as diferenças entre duas fotos.
- **Proteção:** como os e2e, recusa rodar fora de localhost.
- **Escopo:** a foto completa traz todas as páginas; a rápida, a primeira e a última.

| Passo | Foto | Respostas iguais à linha de base |
| --- | --- | --- |
| Linha de base (`main`) | completa | 47.541 (hash `9b3b37ef…`); a rápida, de outra execução, bate em 11.976 de 11.976 |
| Carga com nova tentativa e tempo-limite | rápida | 11.976 de 11.976 |
| Tipos e nomes | rápida | 11.976 de 11.976 |
| Consultas por índice e interações | rápida | 11.976 de 11.976 |
| Pontuação e listas | completa | 47.541 de 47.541 |
| Uma consulta para o estado e uma para os resumos | completa | 47.541 de 47.541 |

### Tempo local (05/11/2026)

As duas versões foram medidas na mesma sessão, com os mesmos 400 perfis, o build de produção e
2.400 requisições cada: visão geral nos três modos e "ver mais" da principal e de uma prateleira
(páginas 1 e 5). A `main` foi medida pelo build dela, antes do B-76. Mediana (p95):

| Requisição | `main` | B-76 |
| --- | --- | --- |
| Visão geral, no servidor | 29 ms (43) | 19 ms (27) |
| "Ver mais", no servidor | 25 ms (34) | 17 ms (23) |
| Visão geral por avaliações, Equilibrado, no cliente | 32,6 ms (41,9) | 21,1 ms (26,0) |
| Visão geral por avaliações, Descobertas, no cliente | 40,6 ms (49,5) | 26,3 ms (32,8) |
| Visão geral por preferências, Equilibrado, no cliente | 23,9 ms (31,1) | 17,4 ms (23,8) |

No protótipo, medido sozinho, a pontuação e as listas foram de 17,3 para 8,1 ms de mediana, e a
alocação delas de 5,9 para 2,0 MB por requisição. A leitura do estado foi de 1,6 para 0,7 ms e a
dos resumos de 4,8 para 2,9 ms.

**Carga do índice:** não mudou. Na inicialização, 2.216 ms na `main` e 1.956 ms no B-76
(transação 1.188 ms, montagem 768 ms). Nas cinco recargas seguintes, de 1.273 a 1.429 ms na `main`
e de 1.257 a 1.338 ms no B-76 (transação de 664 a 751 ms, montagem de 571 a 633 ms).

**Produção:** pela hipótese da cota de CPU, a visão geral cairia de cerca de três janelas de
100 ms para duas. A medição está na seção seguinte.

### Conferência e tempo em produção (05/11/2026)

Depois do deploy (índice carregado às 18:29:50 UTC), duas rodadas com a metodologia do B-33,
direto no Render e pela Vercel. O perfil é o da conferência do B-74: seis roguelikes com nota 5.
As contas `b76-producao-2026-11-05@example.com` e `b76-producao-2-2026-11-05@example.com` estão
registradas no B-52. Nas duas rodadas, as 7 conferências passaram:
- a visão geral vem pelo perfil nos três modos, com a prateleira `style:roguelike`;
- o mesmo estado dá a mesma visão geral.

**Regra de decisão**, fixada pelo autor antes da segunda rodada:
1. todas as linhas de recomendação com p95 abaixo de 1 s: critério atingido;
2. alguma acima de 1 s, com cauda parecida na rota de saúde da mesma rodada: limitação da instância gratuita, e o item fecha como atingido no que depende do código;
3. alguma acima de 1 s sem essa cauda: parar e levar os números ao autor.

Mediana (p95), por linha:

| Requisição | 30 amostras, 18:31–18:34 UTC: direto | 30 amostras: Vercel | 100 amostras, 18:39–18:48 UTC: direto | 100 amostras: Vercel |
| --- | --- | --- | --- | --- |
| Visão geral, Populares | 205 ms (900) | 306 ms (1.082) | 201 ms (708) | 210 ms (786) |
| Visão geral, Equilibrado | 200 ms (889) | 214 ms (585) | 200 ms (788) | 206 ms (696) |
| Visão geral, Descobertas | 205 ms (811) | 224 ms (1.086) | 201 ms (698) | 288 ms (687) |
| "Ver mais", principal p. 1, Populares | 201 ms (723) | 221 ms (545) | 201 ms (791) | 207 ms (686) |
| "Ver mais", principal p. 1, Equilibrado | 202 ms (716) | 200 ms (608) | 200 ms (618) | 204 ms (675) |
| "Ver mais", principal p. 1, Descobertas | 202 ms (724) | 208 ms (610) | 203 ms (905) | 243 ms (711) |
| "Ver mais", `style:roguelike` p. 1, Populares | 202 ms (599) | 205 ms (806) | 201 ms (689) | 205 ms (515) |
| "Ver mais", `style:roguelike` p. 1, Equilibrado | 200 ms (904) | 207 ms (815) | 201 ms (708) | 209 ms (893) |
| "Ver mais", `style:roguelike` p. 1, Descobertas | 200 ms (811) | 206 ms (724) | 202 ms (807) | 213 ms (724) |
| Todas as de recomendação juntas | 201 ms (809) | 208 ms (806) | 201 ms (709) | 209 ms (696) |
| `GET /api/health` | 143 ms (344) | 168 ms (237) | 146 ms (152) | 164 ms (190) |

- **Resultado (regra 1):** nas 100 amostras, todas as 18 linhas de recomendação ficaram com p95
  abaixo de 1 s; a maior foi 905 ms. **Critério do B-76 atingido.**
- **Mediana:** cerca de 200 ms em todas as linhas, contra cerca de 400 ms no B-74 (seção
  "Conferência e tempo em produção" dos estilos). Ficou perto da rota de saúde (cerca de 145 ms):
  o servidor passou de cerca de 200 ms para cerca de 60 ms, como a hipótese da cota de CPU previa.
- **Primeira rodada:** com 30 amostras, o p95 é o segundo maior valor. Duas linhas passaram de 1 s
  por 82 e 86 ms, ambas pela Vercel, numa rodada em que a rota de saúde também teve cauda (p95 de
  344 ms).

**Carga do índice em produção**, pelo log do Render, com a divisão nova:

| | Local (inicialização) | Produção |
| --- | --- | --- |
| Total | 1.956 ms | 13.304 ms |
| Transação | 1.188 ms | 7.097 ms |
| Montagem | 768 ms | 6.207 ms |
| Heap depois da carga | — | 74,6 MB (+41,4) |
| RSS depois da carga | — | 184,3 MB (+78,0) |

- **Folga até o tempo-limite:** a transação usou 7,1 s dos 60 s (12%), com cerca de 53 s de
  folga, oito vezes a duração dela.
- **Proporção:** em produção, as duas etapas ficam perto de dez vezes as recargas locais
  (transação cerca de 0,7 s, montagem cerca de 0,6 s). A montagem é só CPU, o que reforça a
  hipótese da cota de CPU.

### Fora do B-76

Aprovado no plano:
- **Cache das listas por usuário e modo.** Na primeira rodada, a cauda apareceu também na rota de
  saúde, que quase não usa CPU, e o cache só acelera repetições: a primeira visão geral depois de
  uma avaliação continuaria igual. Na segunda rodada, o critério foi atingido sem ele.
- **Hash mais barato no desempate:** muda a ordem dos empatados.
- **Tetos e tamanhos menores:** mudam o config e o "ver mais".
- **Índice invertido de atributo para jogos:** cerca de 2 MB a mais no índice, por uns 3 ms.
- **Vetores da carga sem chave de texto:** risco de mudar o último bit dos pesos.
- **Estilos gravados na ingestão:** mudam a ingestão e o schema.
- **Consulta de sessão do guard:** é de outro módulo.
- **Plano pago do Render:** tem custo.

- **Lista de populares:** não respeita o modo, como previsto na proposta.
- **Filtros:** a rota não recebe filtros (por exemplo, só "em breve"), porque nenhuma tela do
  P0 os usa (decidido no B-33).

## Interface da visão geral e do "ver mais" (B-72)

A interface está descrita na seção 5 da proposta técnica. O módulo de recomendação só mudou num
ponto: a resposta do "ver mais" ganhou `basis`, como a da visão geral, para a página tratar a lista
de populares e a vazia. É a exceção ao "contrato sem mudança" do B-76, decidida pelo autor no plano
do B-72.

### Comparação das respostas (05/11/2026)

Depois da mudança, a foto completa foi comparada com a linha de base do B-76 (`--compare`). Uma
cópia da foto, só no ambiente de desenvolvimento, gravou também o hash de cada página sem o campo
`basis`:

| Comparação com a linha de base do B-76 (hash `9b3b37ef…`) | Respostas iguais |
| --- | --- |
| Visão geral (400 perfis, três modos) | 1.200 de 1.200 |
| Páginas do "ver mais", com `basis` | 0 de 46.341 |
| Páginas do "ver mais", sem `basis` | 46.341 de 46.341 |

A única diferença é o campo novo. A foto completa de depois do B-72 (47.541 respostas, hash
`118524c3…`) é a linha de base vigente para as próximas mudanças no módulo.

### Ajuste de design: listas em fileira de capas (05/11/2026)

Na visão geral, "Para você" e cada prateleira viraram uma fileira com as capas de 5 jogos
(`overviewMainSize` de 20 para 5 e `overviewShelfSize` de 10 para 5). A foto completa foi
comparada com a linha de base acima:

| Comparação com a linha de base do B-72 (hash `118524c3…`) | Respostas iguais |
| --- | --- |
| Visão geral (400 perfis, três modos) | 0 de 1.200 |
| Páginas do "ver mais" | 46.341 de 46.341 |

Só a visão geral mudou, como previsto: o "ver mais" não depende dos tamanhos da visão geral. A
mesma execução montou cada visão geral também com os tamanhos antigos (20 e 10):

| Perfis (visões gerais nos três modos) | Jogos na principal | Prateleiras por visão geral | Jogos nas prateleiras |
| --- | --- | --- | --- |
| 200 por avaliações (600) | de 20 para 5 | 3,17 antes e depois | de 31,6 para 15,8 |
| 200 por preferências (600) | de 20 para 5 | 3,81 antes e depois | de 38,1 para 19,1 |

Nenhuma visão geral ganhou ou perdeu prateleira. Com a principal mostrando 5, os outros 15 jogos
que ela mostrava ficam livres para as prateleiras abaixo, que continuam cheias, com 5 cada; o que
muda é quais jogos entram nelas. A foto nova (47.541 respostas, hash `8dc8b107…`) é a linha de
base vigente.

## Recomendações específicas (B-79)

Implementado em 08 e 09/11/2026, com as decisões do plano aprovadas pelo autor. A regra de
prateleiras, a conformidade com o protótipo do B-77, os critérios C1 a C5 e a troca dos nomes das
etiquetas estão em `docs/etiquetas.md` (seções 11 e 12).

### Prateleiras de interesse

A cobertura do B-71 deu lugar à regra de duas fases do B-77 (`pickInterests`), com até 6
prateleiras:
1. **Fase 1:** as etiquetas de gênero e subgênero (em até 10% do catálogo, com suporte de 2 jogos),
   a cada passo a que cobre mais peso da biblioteca ainda sem prateleira, sem repetir uma ideia nem
   os jogos da biblioteca de outra prateleira (Jaccard acima de 0,8). Depois, o gênero ou tema largo
   da IGDB (até 40%), só para os jogos que nenhuma etiqueta cobriu.
2. **Preferências da partida a frio**, isentas do suporte e dos limites, sem repetir uma ideia.
3. **Fase 2:** etiquetas de qualquer grupo que pode virar prateleira, pelo peso da biblioteca que
   sustentam, sem repetir uma ideia nem os jogos do catálogo de outra prateleira (Jaccard acima de
   0,5).

A prateleira é "Porque você curte `<título>`", com o título do vocabulário ou, sem ele, o nome. A
cota de cada uma na lista principal é o peso dos jogos que a sustentam.

### Prateleiras "Porque você gostou de `<jogo>`"

- **Quais jogos:** até 2, de jogos com nota 4 ou mais ou em favoritos, com peso positivo no perfil.
  Um jogo só em "quero jogar" ou só em "concluídos" nunca gera a prateleira, e um favorito com nota
  1 ou 2 também não (decisão do autor).
- **Ordem (decisões do autor):** primeiro os jogos que nenhuma prateleira de interesse cobre, o
  gosto de um jogo só; depois o de maior peso; no empate, o de data mais recente entre a nota e a
  entrada em favoritos; por fim, o id do jogo.
- **Jogos da prateleira:** os candidatos do perfil (cosseno positivo com ele, fora da biblioteca)
  com algum atributo do jogo de origem, por `cos(v_origem, v_j) − λ_modo · pop_j`, com o mesmo
  desempate e o mesmo "pouco conhecido". Ficam fora das cotas da lista principal.
- **Jogo de origem fora do catálogo:** a prateleira continua, com o nome sem link.
- **Chave e endereço:** `game:<slug>` na API e `/recomendacoes/jogo-<slug>` na página; a página do
  "ver mais" traz o jogo de origem (`game`).

### Ordem da página e motivo

- **Ordem:** principal, por jogo, por interesse e "Em breve no seu gosto", até 10 seções. A remoção
  dos repetidos segue essa ordem.
- **Motivo (decisão do autor):** a reserva "Porque você gostou de `<jogo>`" saiu do motivo, do
  contrato e do cartão. Todo candidato tem cosseno positivo, e todo atributo do vetor está num dos
  três grupos do motivo (B-78): o caminho não era alcançado.

### Comparação das respostas

- **Índice com as informações das etiquetas** (grupo, título e ideia): a foto rápida (11.865
  respostas) ficou idêntica à foto completa da `main` (46.452 respostas).
- **Otimização das prateleiras por jogo:** a foto completa depois da otimização ficou idêntica à
  foto completa da branch antes dela: 53.991 respostas, 0 diferentes, o mesmo hash.
- **Datas fixas na foto:** a data da nota desempata as prateleiras por jogo. A foto passou a gravar
  as notas com datas fixas, porque notas criadas no mesmo milissegundo mudariam a foto entre
  execuções.

### Tempo local (critério da decisão 8)

Critério, gravado antes de medir: a mediana do cálculo da visão geral, em processo, nos 400 perfis
da semente 71 e nos três modos, fica em até 1,5 vez a da `main`, medida na mesma sessão.

**Primeira versão (08/11/2026): reprovada.** Mediana de 21,2 e 20,7 ms contra 12,5 e 12,3 ms da
`main`, razão de 1,70 e 1,68. Pela regra de parada, nada mudou até a decisão do autor.

**Diagnóstico por etapa** (mediana, build da branch, todos os 1.200 cálculos):

| Etapa | Mediana |
| --- | --- |
| Perfil | 0,02 ms |
| Prateleiras de interesse (regra de duas fases) | 0,05 ms |
| Pontuação dos candidatos | 3,3 ms |
| Jogos de origem | 0,02 ms |
| Listas sem as prateleiras por jogo | 9,0 ms |
| Prateleiras por jogo (a mais) | 4,2 ms (média de 6,8 ms) |
| Visão geral e motivos | 0,10 ms |

A regra de duas fases não pesa. O acréscimo vem das 2 prateleiras por jogo: cada uma percorre cerca
de 15,5 mil candidatos (mediana), porque quase todo candidato divide algum atributo largo com o
jogo de origem, e o custo se divide entre o produto escalar e a ordenação.

**Otimização (decisão do autor, 09/11/2026):** as 2 prateleiras saem de uma só passada pelos
candidatos, com os pesos dos jogos de origem lado a lado por atributo e a soma de cada uma na mesma
ordem de antes. O corte do topo é por seleção sobre um vetor tipado de valores (`topIndices`, que
o `topBy` passou a usar). A foto completa ficou idêntica (critério de prova fixado pelo autor), e a
parada foi fixada antes de medir: se passasse de 1,5 vez, a otimização ficaria registrada como
reprovada, e o critério passaria a ser o p95 em produção.

| Rodada (09/11/2026) | `main` | Branch antes | Otimizada | Razão da otimizada |
| --- | --- | --- | --- | --- |
| 1 | 12,1 ms | 21,8 ms | 19,4 ms | 1,60 |
| 2 | 12,3 ms | 20,9 ms | 19,4 ms | 1,58 |

- **Resultado:** a otimização tirou cerca de 2 ms da mediana (p95 de 37 a 38 ms para 30 a 31,5 ms),
  mas a razão ficou acima de 1,5. **A otimização fica registrada como reprovada.**
- **Exceção explícita (decisão do autor, opção 2):** o critério local não é atendido, e quem
  decide é o p95 fim a fim em produção, pela metodologia do B-33 e pelas regras 1 a 3 do B-76. A
  otimização fica no código, porque a saída é a mesma e o tempo é menor. Se a produção falhar pela
  regra 3, entra a alternativa abaixo.

### Alternativa não aplicada: vizinhos na carga do índice

Por decisão do autor, fica registrada: se a medição em produção falhar pela regra 3 do B-76 (p95
acima de 1 s sem cauda parecida na rota de saúde), os vizinhos das prateleiras por jogo passam a
ser calculados na carga do índice, em vez de a cada requisição. Cada jogo guardaria os seus N
vizinhos mais parecidos, e a requisição só tiraria deles os jogos fora dos candidatos do perfil.
Isso custa memória no índice e muda a lista (o corte em N vem antes do filtro pelo perfil), e por
isso só seria adotado depois da medição em produção.

### Conferência no navegador local

Build de produção da API (porta 3001) e da web (porta 3006), banco local com os nomes novos das
etiquetas gravados como a ingestão faria. Conta nova com o caso Fantasia do B-78 (Hollow Knight,
Dead Cells, Hades, Celeste, Grim Dawn e Slay the Spire com nota 5, Hollow Knight também em
favoritos), Amnesia: The Bunker com nota 4, Inside só em "quero jogar" e Limbo só em "concluídos".
19 de 19 conferências passaram:
- **Ordem:** principal, "Porque você gostou de Hollow Knight", "Porque você gostou de Slay the
  Spire", seis prateleiras de interesse (Soulslike, roguelikes e roguelites, Puzzle Platformer,
  Terror, jogos difíceis, Metroidvania) e "Em breve no seu gosto": 10 seções, 50 jogos, nenhum
  repetido.
- **Jogos de origem:** todos estão cobertos por alguma prateleira de interesse (Grim Dawn e Amnesia
  têm o tema Terror, que virou prateleira); por isso vale o peso, e Hollow Knight (nota 5 e
  favorito) vem primeiro. Entre as notas 5, o desempate pela data trouxe Slay the Spire, o último
  avaliado. A primeira versão da conferência esperava Amnesia primeiro; a expectativa estava errada,
  e a regra do jogo não coberto continua testada nos testes de unidade, de caso de uso e e2e.
- **"Quero jogar" e "concluídos":** não geram prateleira, e `/recomendacoes/jogo-inside` volta
  para a visão geral.
- **"Ver mais" por jogo:** `/recomendacoes/jogo-hollow-knight` abre com "Porque você gostou de
  Hollow Knight" e 20 cartões, todos com "Recomendado por".
- **Títulos do vocabulário:** "Porque você curte jogos difíceis" e "roguelikes e roguelites".
- **Nomes novos:** a ficha de Hollow Knight mostra Difícil; no filtro do catálogo, a busca
  "impiedoso" encontra Difícil, "quebra-cabeca" encontra Puzzle e Puzzle Platformer, e "deckb"
  encontra Deckbuilding e Roguelike Deckbuilder.
- **Capas:** na captura da página inteira, as fileiras de baixo apareceram vazias. As capas têm
  `loading="lazy"`; rolando a página, as 50 carregaram.

### Medição em produção (09/11/2026): reprovada pela regra 3

Depois do merge do PR #78, do deploy, da ingestão (com os nomes novos das etiquetas) e da
conferência no navegador feita pelo autor. Critérios gravados antes de medir: metodologia do
B-33, 100 amostras por linha, direto no Render e pela Vercel, com a rota de saúde na mesma rodada,
e as regras de decisão 1 a 3 do B-76.

- **Conta e perfil:** a conta reutilizável, com o perfil da medição do B-76 (seis roguelikes com
  nota 5: Risk of Rain 2, Spelunky 2, Enter the Gungeon, Slay the Spire, Dead Cells e Hades). A
  visão geral tem 9 seções, com as prateleiras "Porque você gostou de Risk of Rain 2" e "de
  Spelunky 2". O arquivo de critérios supunha a biblioteca da conferência local; a correção foi
  registrada nele antes da medição completa, depois de um teste do script com 2 rodadas.
- **Janela:** 16:24:30 a 16:41:24 UTC. 2.600 requisições, todas com status 200 e base `profile`.

Mediana (p95), por linha:

| Requisição | Direto no Render | Pela Vercel |
| --- | --- | --- |
| Visão geral, Populares | 325 ms (991) | 374 ms (1.057) |
| Visão geral, Equilibrado | 301 ms (897) | 330 ms (1.087) |
| Visão geral, Descobertas | 310 ms (1.083) | 396 ms (998) |
| "Ver mais", principal p. 1, Populares | 297 ms (908) | 374 ms (991) |
| "Ver mais", principal p. 1, Equilibrado | 301 ms (985) | 313 ms (899) |
| "Ver mais", principal p. 1, Descobertas | 313 ms (1.003) | 396 ms (1.000) |
| "Ver mais", `tag:roguelike` p. 1, Populares | 298 ms (993) | 313 ms (1.024) |
| "Ver mais", `tag:roguelike` p. 1, Equilibrado | 299 ms (699) | 314 ms (1.091) |
| "Ver mais", `tag:roguelike` p. 1, Descobertas | 306 ms (1.010) | 392 ms (998) |
| "Ver mais", `game:risk-of-rain-2` p. 1, Populares | 299 ms (994) | 309 ms (989) |
| "Ver mais", `game:risk-of-rain-2` p. 1, Equilibrado | 298 ms (990) | 324 ms (988) |
| "Ver mais", `game:risk-of-rain-2` p. 1, Descobertas | 308 ms (994) | 401 ms (1.101) |
| Todas as de recomendação juntas | 304 ms (987) | 379 ms (1.000) |
| `GET /api/health` | 137 ms (251) | 175 ms (396) |

- **Resultado (regra 3):** várias linhas passaram de 1 s no p95, a maior com 1.101 ms, e a rota de
  saúde não teve cauda parecida (nenhuma amostra acima de 600 ms). **Reprovado.**
- **Comparação com o B-76**, mesma conta e mesmo perfil: a mediana passou de cerca de 200 para
  cerca de 300 ms, e o p95, de 600 a 900 ms para cerca de 1 s.
- **A cauda é constante:** de 7% a 9% das requisições de recomendação levaram 900 ms ou mais,
  cerca de 2 por rodada de 24, do começo ao fim da janela.
- **Todas as rotas pioraram igual:** o "ver mais" de qualquer lista montava todas as listas do
  perfil, inclusive as 2 varreduras das prateleiras por jogo.
- **Hipótese da cota de CPU** (não medida nesta rodada): na instância de 0,1 CPU, os cerca de 7 ms
  de CPU a mais por requisição medidos no local viram mais uma janela de cerca de 100 ms de
  espera, e parte das requisições cai na cauda. Para confirmar, o tempo no servidor
  (`durationMs` do log do Render) é comparado com o tempo do cliente.

**Opções levadas ao autor:**
1. Os vizinhos na carga do índice (a alternativa registrada). Custo estimado, não medido: cerca de
   23 mil varreduras de 2 a 3 ms no local a cada carga e recarga, possivelmente vários minutos com
   a CPU de produção; muda a saída e custa memória.
2. Reduzir o custo sem mudar a saída: o "ver mais" monta só a lista pedida, e a semelhança de cada
   jogo de origem fica guardada entre requisições.
3. Registrar como reprovado e aceitar como limitação da instância gratuita.

**Decisão do autor (09/11/2026): opção 2**, com critério e parada fixados antes de medir:
- prova: foto completa idêntica à da `main` atual;
- medição local antes do commit: visão geral na primeira chamada e repetida, "ver mais" de cada
  tipo de lista e memória do cache cheio;
- em produção: as mesmas 12 linhas e a rota de saúde, com 100 amostras, e as regras 1 a 3 do B-76;
  **alterado pelo autor em 10/11/2026, antes de medir:** saíram a medição da visão geral na primeira
  chamada depois de uma recarga e a comparação com o `durationMs` do log do Render, e por isso a
  hipótese da cota de CPU fica sem confirmação;
- parada: se reprovar de novo pela regra 3, não há nova otimização, e o autor decide entre uma
  prateleira por jogo em vez de duas e registrar como limitação da instância gratuita.

### Correção: "ver mais" só da lista pedida e semelhança guardada (10/11/2026)

**O que mudou, sem mudar a saída:**
- **"Ver mais" só da lista pedida:** a página monta só a lista da chave. A principal monta as
  prateleiras de interesse que alimentam as cotas; a prateleira por jogo, a de interesse e "Em
  breve", só a própria. A visão geral continua montando todas.
- **Semelhança guardada (`SimilarityCache`):** a semelhança de cada jogo de origem com os jogos do
  índice não depende do perfil. Ela é calculada uma vez por jogo, contra todos os jogos do índice, e
  fica guardada entre requisições e entre usuários. A requisição só a filtra pelos candidatos do
  perfil, na ordem deles, e aplica o λ do modo, com a mesma conta de antes.
- **Limite e invalidação:** o cache guarda os 100 jogos de origem usados mais recentemente
  (`likedGameCacheSize`, com a justificativa no config). A recarga do índice começa um cache
  vazio.

**Prova:** a foto completa da branch ficou idêntica à da `main` depois do merge do PR #78: 53.991
respostas, 0 diferentes e o mesmo hash.

**Tempo local** (10/11/2026), nos 400 perfis da semente 71 e nos três modos, pelo caminho do caso
de uso, com o estado já lido. "Primeira" é a visão geral com o cache vazio, como depois de uma
recarga. Mediana (p95), primeira rodada; a segunda ficou dentro de 0,8 ms:

| Requisição | `main` | Com o cache |
| --- | --- | --- |
| Visão geral, primeira chamada | 19,7 ms (30,5) | 19,4 ms (29,2) |
| Visão geral, repetida | 19,3 ms (31,1) | 14,5 ms (22,8) |
| "Ver mais", principal | 19,9 ms (30,8) | 11,1 ms (18,6) |
| "Ver mais", prateleira de interesse | 16,2 ms (30,6) | 7,7 ms (10,5) |
| "Ver mais", prateleira por jogo | 24,1 ms (33,8) | 5,2 ms (7,2) |
| "Ver mais", "Em breve" | 19,6 ms (30,6) | 8,3 ms (10,7) |

- A primeira chamada fica igual à da `main`: ela ainda faz as 2 varreduras, agora contra o índice
  inteiro, cerca de 23 mil jogos em vez de cerca de 17 mil candidatos.
- **Memória do cache cheio**, com 100 jogos de origem e cerca de 18 mil jogos por origem:
  `arrayBuffers` +20,3 MB e RSS +22,4 MB; o heap do V8 não muda, porque os vetores tipados ficam
  fora dele.

**Em produção:** seção seguinte.

### Segunda medição em produção (10/11/2026) e decisão

Depois do merge do PR #79 e do deploy, das 14:04:07 às 14:17:30 UTC, com os mesmos critérios, a
mesma conta e o mesmo perfil (seis roguelikes com nota 5): 2.600 requisições, todas com status 200
e base `profile`. Mediana (p95), 100 amostras por linha, com a primeira medição ao lado:

| Requisição | 09/11, direto | 09/11, Vercel | 10/11, direto | 10/11, Vercel |
| --- | --- | --- | --- | --- |
| Visão geral, Populares | 325 ms (991) | 374 ms (1.057) | 363 ms (1.087) | 371 ms (993) |
| Visão geral, Equilibrado | 301 ms (897) | 330 ms (1.087) | 361 ms (981) | 311 ms (801) |
| Visão geral, Descobertas | 310 ms (1.083) | 396 ms (998) | 398 ms (1.090) | 391 ms (1.204) |
| "Ver mais", principal p. 1, Populares | 297 ms (908) | 374 ms (991) | 297 ms (581) | 291 ms (594) |
| "Ver mais", principal p. 1, Equilibrado | 301 ms (985) | 313 ms (899) | 299 ms (711) | 287 ms (614) |
| "Ver mais", principal p. 1, Descobertas | 313 ms (1.003) | 396 ms (1.000) | 300 ms (910) | 297 ms (811) |
| "Ver mais", `tag:roguelike` p. 1, Populares | 298 ms (993) | 313 ms (1.024) | 290 ms (431) | 215 ms (699) |
| "Ver mais", `tag:roguelike` p. 1, Equilibrado | 299 ms (699) | 314 ms (1.091) | 291 ms (593) | 206 ms (493) |
| "Ver mais", `tag:roguelike` p. 1, Descobertas | 306 ms (1.010) | 392 ms (998) | 296 ms (501) | 210 ms (411) |
| "Ver mais", `game:risk-of-rain-2` p. 1, Populares | 299 ms (994) | 309 ms (989) | 233 ms (630) | 203 ms (600) |
| "Ver mais", `game:risk-of-rain-2` p. 1, Equilibrado | 298 ms (990) | 324 ms (988) | 236 ms (718) | 203 ms (493) |
| "Ver mais", `game:risk-of-rain-2` p. 1, Descobertas | 308 ms (994) | 401 ms (1.101) | 236 ms (385) | 204 ms (350) |
| Todas as de recomendação juntas | 304 ms (987) | 379 ms (1.000) | 294 ms (723) | 265 ms (718) |
| `GET /api/health` | 137 ms (251) | 175 ms (396) | 212 ms (297) | 176 ms (380) |

- **Resultado (regra 3):** reprovado de novo.
- **O que passou:** as 9 linhas de "ver mais" ficaram com p95 abaixo de 1 s, nos dois caminhos, e
  o p95 de todas as linhas de recomendação juntas caiu de 987 para 723 ms direto (de 1.000 para
  718 ms pela Vercel).
- **O que não passou:** a visão geral, em 3 de 6 linhas (Populares e Descobertas direto, Descobertas
  pela Vercel), com 6% a 8% das chamadas acima de 900 ms (23 de 300 direto e 18 de 300 pela
  Vercel). A rota de saúde não teve cauda parecida: no máximo 696 ms, p95 de 297 e 380 ms.
- **Decisão do autor (10/11/2026): a visão geral fica registrada como limitação da instância
  gratuita, sem nova otimização** (opção ii da parada fixada antes de medir).
- **Por que não uma prateleira por jogo em vez de duas (opção i):** a medição repete a mesma conta,
  com o cache de vizinhos já aquecido, e a visão geral falhou também nos modos sem a segunda
  montagem das listas (Populares, com 1.087 ms direto; a segunda montagem, pela semelhança, só
  existe no modo Descobertas). O custo que sobra é montar a visão geral inteira, não as prateleiras
  por jogo.
- **Causa provável (hipótese, não confirmada):** a cota de 0,1 de CPU da instância gratuita do
  Render. Ela é coerente com as medições do B-76 em diante (produção cerca de 10 vezes mais lenta
  que o local em trabalho de CPU, tempo em janelas de cerca de 100 ms), mas não foi confirmada
  pelo `durationMs` do log do Render, que o autor tirou da medição.
- **Trabalho futuro (Fase B):** guardar a visão geral pronta por usuário e modo, invalidada quando
  a biblioteca ou as preferências do usuário mudam e a cada recarga do índice.
- **Mitigação para a defesa:** instância paga do Render no período da defesa ou demonstração local,
  a decidir perto da data.

## Testes de ponta a ponta (B-36)

O e2e de recomendação passa pela rota inteira: sessão, banco de teste, índice carregado do banco,
caso de uso e resposta validada pelo contrato. O de antes (`apps/api/test/recommendations.e2e-spec.ts`)
cobre as regras uma a uma num catálogo de 6 jogos; o do B-36
(`apps/api/test/recommendation-lists.e2e-spec.ts`) cobre as listas juntas, num catálogo sintético
de 109 jogos (`test/support/recommendation-catalog.ts`) que gera a página completa com a
configuração real: a principal, as 2 prateleiras "Porque você gostou de", 3 de interesse (duas de
etiqueta e a preferência por Quebra-cabeça) e "Em breve". Cada família de etiqueta tem 10 jogos,
abaixo dos 10% das prateleiras específicas, com vetores iguais e popularidades diferentes, para
que os modos mudem a ordem.

### O que é coberto

- **O mesmo estado gera as mesmas listas.** A "foto" compara, nos três modos, a visão geral e cada
  página de cada lista que ela mostra, em quatro situações: duas leituras seguidas (a primeira sem a
  semelhança guardada, a segunda com ela); depois de recarregar o índice; com a biblioteca gravada
  de novo na ordem inversa, com as mesmas datas; e com a semelhança guardada por outra usuária que
  tem o mesmo jogo de origem (o cache do B-79 é compartilhado entre usuários). Os dois usuários não
  são comparados entre si, porque o desempate é sorteado por usuário (seção "Desempate").
- **Por que a biblioteca da ordem inversa é gravada pelo Prisma, e não pela API:** só assim a ordem
  das linhas e as datas ficam sob controle. As consultas do estado do usuário não têm `ORDER BY`, e
  as datas desempatam as prateleiras por jogo. Conferido na primeira execução: a leitura volta na
  ordem inversa, com as datas gravadas.
- **Avaliar um jogo muda a lista seguinte:** com a nota no primeiro jogo da principal, a principal
  muda e o jogo some de todas as páginas de todas as listas; ao tirar a nota, a foto volta a ser a
  de antes.
- **Recarga com catálogo novo:** um jogo novo parecido com o de origem aparece no "ver mais" da
  prateleira por jogo depois da recarga; a semelhança guardada não sobrevive ao índice antigo.
- **Modos:** as listas principais completas dos três modos são diferentes duas a duas, e só o
  Descobertas marca "pouco conhecido".
- **Visão geral:** as seções vêm na ordem da página (principal, em breve, por jogo, por interesse; B-112),
  sem repetir jogos, nos tamanhos da configuração; o que ela mostra de cada lista aparece no "ver
  mais" dela na mesma ordem (a principal é o começo da lista completa), e `hasMore` diz se a lista
  completa tem mais. Isso confere que o "ver mais" que monta só a lista pedida (B-79) coincide com a
  montagem completa. A prateleira por jogo responde 404 depois que a nota cai abaixo do mínimo.
- **Os tamanhos vêm da configuração carregada** (`overviewMainSize`, `overviewShelfSize`,
  `shelfMinItems`, `likedGameMinScore`), sem números fixos, para os testes continuarem válidos se o
  B-37 calibrar esses valores (decisão do autor).
- **Paginação com tetos reduzidos** (`pageSize` 3, `mainCap` 6, `shelfCap` 9), num app de teste que
  troca só esses três valores da configuração real: a principal e uma prateleira param no teto, de
  página em página, sem repetir jogos; a página além do teto vem vazia; nenhuma lista passa do
  teto dela; a página acima do máximo da rota responde 400. Os tetos reais (100 e 200) pediriam mais
  de 200 candidatos numa prateleira; o e2e prova que a rota respeita os tetos que a configuração
  disser, e os valores reais são validados pelo schema e pelo unitário de `listPage` (decisão do
  autor).

### Prova de que os testes pegam a falha (10/11/2026)

Cada mutação foi aplicada sozinha ao código da API, local e sem commit, e desfeita depois.

| Mutação | E2e de recomendação | Unitário |
| --- | --- | --- |
| (a) A soma do perfil sem a ordenação pelo id do jogo | Não pega | Pega: `buildProfile` (o mesmo vetor em qualquer ordem, até o último bit) e `pickInterests` (as mesmas prateleiras em qualquer ordem) |
| (b) O cache de semelhança sobrevive à recarga do índice | Pega: a recarga com um jogo novo no catálogo (e, conforme a posição sorteada do jogo novo, também o "Porque você gostou de" do e2e anterior) | Não pega |
| (c) O "ver mais" da principal sem as cotas das prateleiras | Pega: o que a visão geral mostra está no "ver mais", nos três modos | Pega: cada lista pedida sozinha é igual à da visão geral, nos três modos |
| (d) A principal cortada no teto das prateleiras | Pega: a principal para no teto, e nenhuma lista passa do teto | Pega: cada lista é cortada no teto da configuração |

- **(a) não aparece no e2e**, como o plano previa: o catálogo do e2e não tem uma combinação de pesos
  em que a ordem da soma mude o último bit. O guarda continua sendo o unitário do B-71, que usa uma
  combinação feita para isso; o catálogo do e2e não foi ajustado para pegá-la.
- **(b) dependia do sorteio:** a primeira versão do teste só conferia que o jogo novo aparecia, e o
  cache velho podia apontar, por acaso, para a posição dele. O teste passou a conferir o conjunto
  exato da prateleira, que é a família da Origem Fazenda mais o jogo novo, e pegou a mutação nas
  3 execuções seguidas, cada uma com ids sorteados de novo.

### Testes da web até o redesign

Diretriz do autor (10/11/2026), válida até a interface nova do redesign:

- **Testes de lógica, sim:** cliente HTTP, validação, destino do `?next=`, estado dos formulários e
  das listas.
- **Nada de testes de estrutura visual:** sem fotos de marcação, sem conferir classes, ordem de
  elementos de layout ou estilos, que o redesign vai refazer.
- **Localizar elementos por papel e texto** (`getByRole`, `getByLabelText`, `getByText`), nunca por
  classe ou estrutura do DOM.
- **Testes de fluxo no navegador e de acessibilidade ficam para depois da interface nova.**

## Partida a frio (B-34)

Implementada em 11/11/2026. A página `/boas-vindas` e as rotas estão na proposta técnica (seção
de rotas e o parágrafo da partida a frio); aqui fica o que toca a recomendação.

### Etiquetas nas preferências

- **Decisão do autor:** a escolha oferece, além dos gêneros e temas, as etiquetas da comunidade
  Steam que podem virar prateleira (`shelf` em `config/tags.json`). As etiquetas descrevem o gosto
  de forma mais específica que Aventura ou Ação, já estão no vetor desde o B-78, e o núcleo trata
  a preferência pela posição no vetor: nada muda na pontuação. A etiqueta visual ou vaga, que não
  vira prateleira, fica de fora, porque a preferência viraria prateleira por escolha do jogador.
- **Sem a mesma ideia em dois grupos (decisão do autor):** sai a etiqueta com `sameIdeaAs` apontando
  para um gênero ou tema oferecido, e fica o da IGDB (a etiqueta Puzzle sai, fica o gênero
  Quebra-cabeça). A rota de opções e a validação do `PUT /api/me/preferences` usam o mesmo
  conjunto. No catálogo local de 11/11/2026, são 22 gêneros, 21 temas e 230 etiquetas: as 41
  etiquetas com `sameIdeaAs` apontam todas para um gênero ou tema oferecido e saíram das 271.
- **Isenção do limite de 10%:** as preferências continuam isentas do suporte e dos limites das
  prateleiras, como decidido no B-77 (seção "Prateleiras de interesse", passo 2). O limite de 10%
  do catálogo (`specificMaxDocumentRatio`) vale para as etiquetas que a biblioteca sustenta, e não
  para as escolhidas: uma etiqueta escolhida acima dele vira prateleira por escolha do jogador. No
  catálogo local de 11/11/2026, duas das 230 passam do limite: Relaxante (12,2%) e Terror
  Psicológico (10,4%).
- **Congelamento:** compatível (decisão do autor). Não há fonte de dados nova nem regra nova de
  prateleira: a etiqueta já estava no vetor e nas prateleiras, e a preferência segue o caminho que
  os gêneros e temas já seguiam.
- **Para o B-37:** os 200 perfis por preferências da semente 71 só têm gêneros e temas. A
  calibração do β e das cotas precisa de perfis de partida a frio com etiquetas.

### Jogos para avaliar

`GET /api/me/onboarding/games` devolve até 60 jogos em rodadas: o mais popular de cada preferência,
depois o segundo de cada uma, e assim por diante; dentro da rodada, pela popularidade, depois pelo
nome e pelo id. O jogo de duas preferências fica na primeira rodada em que aparece. Assim cada
preferência aparece já nos primeiros jogos, em vez de uma preferência popular ocupar a tela toda.
Entram só os jogos lançados, que o jogador pode ter jogado, no catálogo e fora da biblioteca dele.

- **Fonte:** o banco, e não o índice. A etapa funciona com o índice carregando, e a ordem é a de
  `popular` do catálogo.
- **Exemplo (local, 11/11/2026):** com Plataforma, Terror e Roguelike, os 12 primeiros são Hollow
  Knight: Silksong, Hades, Little Nightmares, Hollow Knight, Undertale, Hades II, Stray, Soma,
  Dead Cells, Inside, Moonlighter e Celeste.

### Conferência no navegador local (11/11/2026)

Script fora do repositório (`check-b34.mjs`), a 390 e a 1280 px, com a API e a web compiladas e o
catálogo local de 23.001 jogos. Roteiro: cadastro → `/boas-vindas` → "Agora não" → lista vazia →
"Escolher meus gostos" → recusa sem escolhas → Plataforma, Terror e, pela busca, Roguelike →
"Pular" → visão geral → "Mudar meus gostos" → 4 notas → "Concluir". Resultado: 40 de 40
conferências, entre elas:

- o cadastro leva a `/boas-vindas`; as etiquetas começam com 24, e "Ver todas (230)" aparece;
- nenhuma ideia em dois grupos e só etiquetas de prateleira, conferido contra o vocabulário;
- o aviso do mínimo some quando a escolha muda (defeito achado nesta conferência e corrigido);
- na etapa 2, o foco vai para o título, e há 12 jogos e mais 12 em "Mostrar mais jogos";
- a visão geral, sem nenhuma nota, tem "Porque você curte roguelikes e roguelites" ao lado de
  Plataforma e Terror;
- ao refazer, a etapa 1 vem preenchida; com 4 notas, o 5º jogo não aceita nota até uma ser
  removida;
- depois das notas, a lista principal muda e não traz os jogos avaliados;
- todas as páginas cabem na largura, sem rolagem horizontal.

As contas de teste locais foram apagadas depois.

### Conferência em produção (11/11/2026)

Às 23:32 UTC, depois do merge do PR #85, o mesmo script, a 390 e a 1280 px, com o índice de
produção carregado (23.177 jogos): 40 de 40. As opções e os 12 primeiros jogos da etapa 2 foram os
mesmos da conferência local, e a visão geral, sem nenhuma nota, teve "Para você", "Porque você
curte roguelikes e roguelites", Plataforma, Terror e "Em breve no seu gosto". A conferência
cadastrou `b34-prod-390-202611112332@example.com` e `b34-prod-1280-202611112332@example.com`,
que ficam para o B-52 apagar; as senhas ficam fora do repositório.

## Modo de jogo, perspectiva e palavras do resumo (B-62 e B-63)

**Decisão (11/11/2026): os dois blocos vão para a Fase B**, pela regra que o autor fixou antes de
medir. Se o bloco reduzir em menos de 2 pontos percentuais as duas porcentagens abaixo, comparadas
com o vetor atual, o item vai para a Fase B; se reduzir 2 pontos ou mais em uma delas, segue o
plano. Os dois blocos reduziram menos de 2 pontos nas duas.

### O que mudou desde o M0

O M0 aprovou os dois blocos para distinguir os jogos de vetor pobre (relatório do M0, seção 8.9):
em 26/10/2026, 21,0% do catálogo tinha vetor idêntico ao de 10 ou mais jogos, e 17,8% tinha até 2
atributos no vetor. Esses números eram do vetor com as palavras-chave da IGDB. Com as etiquetas da
comunidade Steam no lugar delas (B-78), caíram para 0,9% e 1,9%. As etiquetas já fizeram quase
toda a distinção que os blocos fariam.

Efeito de piso: com o vetor atual abaixo de 2% nas duas porcentagens, nenhum bloco poderia
reduzir 2 pontos, nem zerando as duas. A linha de base já decidia a regra; a medição mostra
quanto cada bloco reduz.

### Resultado

Catálogo local de 23.001 jogos, em 11/11/2026. O bloco novo entra com as fatias de teste de 0,1 e
de 0,2, tirando o espaço das outras proporcionalmente: com 0,1, as fatias de 0,4, 0,3 e 0,3 viram
0,36, 0,27 e 0,27.

| Vetor | Idêntico ao de 10 ou mais | Até 2 atributos |
| --- | --- | --- |
| Atual (gênero, tema, etiquetas) | 211 (0,9%) | 429 (1,9%) |
| Com modo de jogo e perspectiva, a 0,1 ou a 0,2 | 66 (0,3%) | 202 (0,9%) |
| Com palavras do resumo, a 0,1 ou a 0,2 | 0 (0,0%) | 0 (0,0%) |

As fatias de 0,1 e de 0,2 deram o mesmo resultado: as duas porcentagens dependem de quais
atributos cada jogo tem, e não do peso deles. Os vetores foram calculados nas duas fatias para
confirmar. Como no M0, os números medem distinção, não qualidade.

### Modo de jogo e perspectiva (B-62)

Os campos `game_modes` e `player_perspectives` foram buscados na IGDB para os 23.001 jogos, e
ela respondeu para todos. O modo de jogo está em 22.872 jogos (99,4%) e a perspectiva em 17.032
(74,0%). Depois dos limites de frequência do vetor (mínimo de 3 jogos, máximo de 80%), 18.343
jogos (79,7%) ficam com ao menos um valor do bloco.

| Campo | Valor | Jogos | Passa nos limites |
| --- | --- | --- | --- |
| Modo | Single player | 21.976 (95,5%) | não |
| Modo | Multiplayer | 5.632 (24,5%) | sim |
| Modo | Co-operative | 4.119 (17,9%) | sim |
| Modo | Split screen | 557 (2,4%) | sim |
| Modo | Massively Multiplayer Online (MMO) | 499 (2,2%) | sim |
| Modo | Battle Royale | 110 (0,5%) | sim |
| Perspectiva | First person | 4.860 (21,1%) | sim |
| Perspectiva | Third person | 3.245 (14,1%) | sim |
| Perspectiva | Bird view / Isometric | 5.133 (22,3%) | sim |
| Perspectiva | Side view | 4.199 (18,3%) | sim |
| Perspectiva | Text | 997 (4,3%) | sim |
| Perspectiva | Auditory | 96 (0,4%) | sim |
| Perspectiva | Virtual Reality | 577 (2,5%) | sim |

Single player cai pelo limite de 80%: o bloco distinguiria sobretudo o multijogador, o
cooperativo e a perspectiva.

### Palavras do resumo (B-63)

Como previsto na seção 13 da proposta: TF-IDF binário, sem radicalização, com os mesmos limites
de frequência. A lista do M0 não ficou guardada, então a de palavras irrelevantes é a do inglês do
NLTK, mais os termos genéricos *game*, *games*, *player*, *players*, *play* e *playing*. Todos os
23.001 jogos têm resumo. Ficam 14.379 palavras e 590.400 ligações entre jogo e palavra; o M0
tinha 13.465 e 491.712, com 20.057 jogos. A mediana é de 23 palavras por jogo; 267 jogos (1,2%)
ficam com até 5, e 2 com nenhuma.

### Reprodução

Os scripts e os dados ficam fora do repositório, em `~/indie-discovery-b62/`:

- `measure-play.mjs` busca os dois campos na IGDB, guarda a resposta em `igdb-play-cache.json`
  e mede o B-62; a saída está em `resultado.txt`;
- `measure-words.mjs` mede o B-63; a saída está em `resultado-b63.txt`.

Os dois só leem o banco local, recusam outro banco e leem as credenciais do `.env` sem
imprimi-las. Uso: `node measure-play.mjs <repo>` e `node measure-words.mjs <repo>`.

### Na Fase B

Os dois blocos voltam como variantes do protocolo do B-37 e só entram no vetor se melhorarem o
acerto@10, o mesmo critério do M0. Até lá, o vetor fica com três blocos.

## Jogos semelhantes na ficha (B-50)

A ficha de cada jogo mostra até 6 jogos parecidos com ele (F-17), pela rota pública
`GET /api/games/:slug/similar`. É a recomendação de quem chega sem login e a partida a frio do
item: um jogo "Em breve", sem nenhuma avaliação, já aparece ao lado dos jogos parecidos.

### A regra

- **Ordem:** pelo cosseno com o jogo da ficha, sem termo de popularidade (λ = 0). A lista é uma
  propriedade do jogo: a mesma para qualquer visitante, com ou sem sessão, a mesma que os
  buscadores indexam e a que cabe num cache. Os jogos da biblioteca de quem está logado não são
  tirados: a exclusão é regra só das recomendações pessoais.
- **Quem entra:** nunca o próprio jogo; os jogos "Em breve" entram, com o selo; só entra quem tem
  cosseno de pelo menos 0,5 com o jogo da ficha (`similarGames.minSimilarity`).
- **Mínimo:** com menos de 4 jogos (`minItems`, igual ao `shelfMinItems` da visão geral), a
  resposta vem vazia e a ficha não mostra a seção. O mínimo vale depois de tirar os jogos que
  saíram do catálogo desde a última carga do índice.
- **Desempate (decisão do autor, 23/11/2026):** o mesmo sorteio fixo das recomendações, com o
  jogo da ficha como semente no lugar do usuário (`seededTieBreak`, hash de
  `<id do jogo da ficha>:<id do candidato>`). A lista é a mesma para todos, mas fichas com
  vizinhos empatados mostram empatados diferentes, o que aumenta a cobertura do catálogo, pelo
  mesmo argumento do B-32. A popularidade continua fora do desempate (B-12). No catálogo local,
  em 17,9% dos jogos o 6º vizinho empata com o 7º, e o desempate decide quem aparece.
- **"Em comum" (decisão do autor, 23/11/2026):** até 3 atributos, pela contribuição de cada um
  ao cosseno, `s_k · v_jk`, com o mesmo `explainer` e a mesma ordem de grupos do motivo das
  recomendações (B-78): primeiro as etiquetas que podem virar prateleira, depois as outras
  etiquetas, depois gêneros e temas da IGDB, sem os escondidos dos filtros. Sem nenhum, o item
  aparece sem a linha "Em comum".
- **Rota:** o jogo da ficha é procurado no índice pelo slug, sem consulta ao banco; fora do
  índice, 404 com "Jogo não encontrado.", a mesma mensagem da ficha. Com o índice carregando ou
  com falha, 503 com "Os jogos semelhantes ainda não estão disponíveis; tente novamente em alguns
  instantes." (mensagem própria, por decisão do autor: quem chama a rota não pediu
  recomendações).

### Cache próprio

`SimilarGamesCache` guarda só as posições dos até 6 vizinhos de cada jogo, separado do cache das
prateleiras por jogo (`SimilarityCache`, B-79), que guarda a varredura inteira, cerca de 0,2 MB
por jogo. Esta é a primeira rota pública que faz varredura no índice, e robôs de busca percorrendo
as fichas não podem tirar daquele cache os jogos de origem das prateleiras dos usuários. Os jogos
usados há mais tempo saem primeiro quando o cache passa da capacidade (`cacheSize`), e a recarga do
índice começa um cache vazio. A lista vazia também fica guardada, para não repetir a varredura.

### Medição no catálogo local (23/11/2026)

**Critérios fixados antes de medir** (aprovação do plano pelo autor, decisão 3; registrados às
14:56 UTC, antes da primeira execução):
- semelhança mínima: o maior valor da grade {0; 0,1; 0,2; 0,3; 0,4; 0,5} com no máximo 5% dos
  jogos do catálogo sem a seção;
- capacidade do cache: se o cache com o catálogo inteiro couber em até 10 MB medidos, 30.000;
  senão, a maior capacidade que caiba em 10 MB;
- só registro, sem regra: a fração de "Em breve" entre os vizinhos, os empates no corte, o tempo
  de cada varredura e uma amostra de 10 jogos.

**Reprodução:** `pnpm similar:measure` (em `apps/api`, depois do `build`), só leitura no banco.
Catálogo local de 23.001 jogos.

Cosseno do 1º e do 6º vizinho:

| Vizinho | p5 | p10 | p25 | p50 | p75 | p90 |
|---|---|---|---|---|---|---|
| 1º | 0,708 | 0,741 | 0,787 | 0,837 | 0,877 | 0,928 |
| 6º | 0,640 | 0,676 | 0,726 | 0,776 | 0,831 | 0,856 |

Jogos sem a seção, com o mínimo de 4 jogos:

| Semelhança mínima | Jogos sem a seção | Fração |
|---|---|---|
| 0 a 0,4 | 0 | 0,0% |
| 0,5 | 13 | 0,1% |

- **Semelhança mínima: 0,5, pela regra.** É o topo da grade: até 0,4 nenhum jogo perde a seção,
  porque o 6º vizinho fica acima de 0,64 em 95% dos jogos. Com o catálogo atual, o mínimo só tira
  vizinhos muito fracos dos 13 jogos com poucos atributos.
- **"Em breve":** 22,5% dos vizinhos mostrados (31.065 de 137.911), perto dos 25,3% do catálogo.
- **Tempo da seleção,** a varredura do índice inteiro: mediana de 4,0 ms e p95 de 5,4 ms no local.
- **Cache: 30.000, pela regra.** O cache cheio com os 23.001 jogos ocupa 6,0 MB (274 bytes por
  jogo, heap mais `arrayBuffers`, depois do gc). A capacidade cobre o catálogo com folga, e um robô
  percorrendo as fichas nunca tira um jogo do cache.

### Na ficha

- **Streaming na mesma resposta (decisão do autor):** a seção é um componente de servidor dentro
  de um `Suspense`, no fim da ficha. Os links já vêm no HTML da primeira resposta, o que os
  buscadores leem, e a ficha não espera pela seção. Ela só entra depois de a página decidir o 404,
  que continua com status 404.
- **Tempo-limite de 3 s (acrescentado pelo autor na aprovação do plano):** com o `Suspense`, a
  resposta da ficha fica aberta até a seção resolver, e numa API lenta o carregamento da página
  ficaria pendurado. A busca da seção usa `AbortSignal.timeout(3000)`
  (`SIMILAR_GAMES_TIMEOUT_MS`); passado o tempo, a ficha termina sem a seção, como nos outros
  casos de falha (503, erro, lista vazia).
- **Forma:** a fileira de capas das recomendações (`CoverRow`, agora em `features/games`), com 6
  colunas a partir de 640 px e, abaixo de cada capa, o selo "Em breve" e "Em comum: …". O visual
  definitivo fica com a designer.

### Conferência no navegador local (23/11/2026)

Build de produção da API (porta 3001) e da web (porta 3006), catálogo local. 27 de 27
conferências passaram, a 390 px e a 1280 px (roteiro `check-b50.mjs`, fora do repositório):
- a rota devolve 6 jogos para Disco Elysium, sem ele, e lista vazia para um dos 13 jogos sem a
  seção; slug inexistente dá 404;
- a mesma resposta sem sessão e com a sessão de uma conta local criada para a conferência e
  apagada no fim;
- o HTML da primeira resposta da ficha já traz a seção e os links; a ficha inexistente continua
  com status 404;
- a seção vem depois da ficha, com os mesmos jogos e a mesma ordem da API, o selo "Em breve" nos 4
  jogos em breve e o "Em comum" de cada um; a página não rola na horizontal;
- o link leva à ficha do semelhante, que também tem a seção; a ficha com lista vazia abre sem
  ela.

Observado na conferência: a seção chega no contêiner oculto do streaming e o React a mostra no
lugar logo depois do `load`; a navegação entre fichas pelo link traz a ficha nova em cerca de
0,3 s e a seção cerca de 0,1 s depois, sem bloquear a página.

### Tempo em produção (23/11/2026)

Pela metodologia do B-33 e pelas regras 1 a 3 do B-76, com 100 amostras por linha (decisão 9 do
plano). O desenho foi registrado às 15:47 UTC, antes de medir:
- **Amostra:** 200 jogos distintos do catálogo de produção (23.177 jogos), um de cada página
  sorteada de `GET /api/games?pageSize=48`, com semente fixa (50). O `hollow-knight`, pedido antes
  numa conferência avulsa, ficou de fora.
- **Cache vazio:** 100 jogos direto no Render e outros 100 pela Vercel, cada um pedido pela
  primeira vez.
- **Cache cheio:** os mesmos jogos pedidos de novo.
- **Saúde:** a rota de saúde nos dois caminhos em cada rodada.

Janela de 15:49:01 a 15:51:09 UTC. Mediana (p95):

| Linha | Direto no Render | Pela Vercel |
|---|---|---|
| Semelhantes, cache vazio | 142 ms (151) | 171 ms (238) |
| Semelhantes, cache cheio | 138 ms (150) | 170 ms (244) |
| `GET /api/health` | 134 ms (158) | 163 ms (201) |

- **Resultado (regra 1):** todas as linhas de semelhantes ficaram com p95 abaixo de 1 s; o maior
  foi 244 ms. **Atingido.** A alternativa dos vizinhos na carga do índice não é necessária.
- Os 400 pedidos responderam 200, e nenhum dos 200 jogos da amostra veio sem a seção. A saúde teve
  no máximo 805 ms.
- Com o cache vazio, a mediana ficou só 4 ms acima da do cache cheio e 8 ms acima da rota de saúde
  (direto no Render): na instância de produção, a varredura do índice pesa pouco perto da rede. De
  fora não dá para confirmar que cada pedido do cache vazio foi mesmo o primeiro daquele jogo; o
  sorteio entre cerca de 23 mil jogos torna improvável que um robô tenha pedido algum antes.

### Conferência em produção (23/11/2026)

O roteiro `check-b50.mjs` contra https://penumbraindie.com.br, a 390 px e a 1280 px: 26 de 26
conferências passaram. São as mesmas do local, sem criar conta: a comparação com e sem sessão usou
a conta reutilizável do B-76. Em produção, Disco Elysium também tem 6 semelhantes, 4 deles "Em
breve", e `how-do-you-do-it` continua sem a seção.

## Experimentar sem conta (B-105)

`POST /api/recommendations/preview` monta, sem conta e sem gravar nada, a lista de quem escolhe de
3 a 10 jogos do catálogo ou gostos (gêneros, temas e etiquetas da partida a frio) num modo. O
núcleo é o mesmo da visão geral: os jogos escolhidos entram como **favoritos** e os gostos como
preferências. A resposta tem a forma da visão geral, com a principal em até 20 jogos (a primeira
página do "ver mais") e até 2 prateleiras, na ordem dela (`config/recommendation.json`, `preview`).
A página é `/experimentar`, e a página inicial chama para ela.

**Por que favoritos (decisão do autor, 30/11/2026).** Antes de decidir, o autor pediu a conferência
de dois pontos no núcleo, e os dois valem:
- o peso de um jogo no perfil é (nota − 3) + o bônus das listas (`interactionWeight`); o favorito sem
  nota pesa 0 + 2 = **2**, o mesmo da nota 5 e o dobro da nota 4;
- a prateleira "Porque você gostou de" aceita nota 4 ou mais **ou** favorito (`pickLikedGames`), e
  as prateleiras de interesse contam como apoio todo jogo de peso positivo.

Assim a prévia não inventa nota, e a conta criada depois dela grava os jogos como favoritos, com a
mesma data, como na prévia.

**A mesma lista de uma conta.** O id da conta só entra no núcleo como semente do desempate. A prévia
usa como semente as escolhas em ordem, sem o modo. Um teste monta a prévia e a visão geral de uma
conta com os mesmos favoritos, os mesmos gostos e a mesma semente, nos três modos, e elas são iguais,
com as prateleiras da prévia cortadas em 2. No navegador local, depois do "Salvar e ver tudo", os 5
jogos da principal da conta nova estavam todos nos 20 da prévia.

**Salvar.** Sem conta, "Salvar e ver tudo" guarda as escolhas na aba e leva ao cadastro, que segue
para `/experimentar/salvar` sem a partida a frio: a página grava as escolhas por
`PUT /me/onboarding/choices`, que troca as preferências, põe os jogos em favoritos e conclui a
partida a frio numa transação. Sem o mínimo de 3 gostos da partida a frio, porque o mínimo da prévia
é sobre o total de escolhas. Quem já concluiu a partida a frio recebe 409, e as escolhas não mexem
na conta.

**Validação.** As mesmas regras do `PUT /me/preferences` para os gostos, e os jogos precisam estar
no catálogo. As opções de gostos contam os jogos de cada atributo no banco, cerca de 600 ms no
catálogo local inteiro: na prévia, elas ficam guardadas com o índice de conteúdo carregado, que a
ingestão recarrega, e uma falha não fica guardada. As rotas da conta continuam lendo do banco.

**Cache e limite.** A resposta fica guardada por combinação de escolhas e modo, sem nada de quem
pediu, e só depois de validada; a recarga do índice começa outro cache. Critério fixado pelo autor
antes de medir: com o cache cheio, no máximo 10 MB a mais de memória; se passar, a maior capacidade
que caiba. Medido no catálogo local em 30/11/2026 (`pnpm preview:measure`, 500 combinações
sorteadas, semente 105), duas execuções com o mesmo resultado:

| Medida | Valor |
| --- | --- |
| Memória por prévia no cache (heap e arrayBuffers, depois do gc) | 22,7 KB |
| Cache cheio com 500 prévias | 11,1 MB, acima do teto |
| Capacidade pela regra | **451** |
| Resposta em JSON | mediana 13,1 KB, máximo 16,7 KB |
| Prévia fora do cache, no processo | mediana 33 ms, p95 45 ms |
| Prévia do cache, no processo | mediana 0,006 ms |

A primeira medição comparava o heap antes e depois de encher o cache e chegou a dar um valor
negativo, com lixo de outras partes sendo coletado no meio; a medição final compara o cache cheio
com o mesmo processo logo depois de soltá-lo, na mediana de 3 rodadas. Antes de guardar as opções
com o índice, a prévia fora do cache levava 621 ms de mediana no local, quase tudo na contagem das
opções.

O limite é de 20 prévias por minuto por IP, só na memória da API, como os eventos de uso (B-100). Os
três tetos (10 escolhas, o limite por IP e o cache) respondem ao R-21.

**Conferência no navegador local (30/11/2026):** `check-b105.mjs`, fora do repositório, a 390 e a
1280 px, 31 de 31: a chamada da página inicial sem rolar, a escolha e o contador, a prévia com 20
cartões com o motivo e 2 prateleiras, a troca de modo, os eventos só com as quantidades, o "Salvar e
ver tudo" pelo cadastro até as recomendações, com o favorito sem nota e os gostos, a conta pronta sem
mudança, a prévia presa com o aviso de servidor acordando e o 429 dentro das 21 primeiras prévias do
minuto. O tempo em produção, pela metodologia do B-33, fica para depois do merge.

**p95 em produção (30/11/2026, 19:12 a 19:26 UTC).** Pela metodologia do B-33, com o critério
fixado antes de medir: p95 das prévias fora do cache, pela Vercel, abaixo de 1 s nos três modos. Por
modo e caminho, 5 prévias de aquecimento e 30 fora do cache, com combinações sorteadas sem repetir
(semente 105, entre os 240 jogos mais populares e as opções de gostos); à parte, 10 prévias
repetidas, do cache. Uma prévia a cada 3,2 s, por causa do limite por IP. Tempo medido pelo
cliente, mediana (p95):

| Caminho | Modo | Fora do cache | Do cache |
| --- | --- | --- | --- |
| Pela Vercel | Mais conhecidos | 486 ms (1.026) | 184 ms (285) |
| Pela Vercel | Só pelo seu gosto | 556 ms (1.373) | 189 ms (514) |
| Pela Vercel | Fora do óbvio | 451 ms (1.451) | 185 ms (550) |
| Direto no Render | Mais conhecidos | 408 ms (1.317) | 145 ms (382) |
| Direto no Render | Só pelo seu gosto | 311 ms (795) | 140 ms (147) |
| Direto no Render | Fora do óbvio | 387 ms (1.500) | 138 ms (147) |

**Pelo critério: reprovado.** Uma das 180 prévias fora do cache, pela Vercel, no modo Só pelo seu
gosto, voltou com 520. A resposta do cache, de 140 a 190 ms, é quase só rede; fora do cache, a
mediana fica de 300 a 400 ms acima disso, cerca de 10 vezes o tempo local (33 ms), na instância
gratuita de 0,1 de CPU. O tempo no servidor (`durationMs` do log do Render) não foi lido: o log só
o autor vê. A decisão sobre o resultado fica com o autor.

**Calcular só o que a prévia mostra (opção b, decisão do autor, 30/11/2026), descartado.** Com a
instância gratuita mantida (B-103), a primeira tentativa foi fazer a prévia montar só a principal e
as 2 primeiras prateleiras: as listas montadas só quando lidas, cada uma ordenada só até 40
posições (a principal mais o maior entre ela e as prateleiras mostradas, o que mantém o começo de
cada lista igual ao da conta) e a visão geral parando depois das prateleiras mostradas. Medida no
local, nas mesmas 500 combinações (`pnpm preview:measure`, duas execuções de cada lado):

| | Fora do cache, mediana | p95 |
| --- | --- | --- |
| Antes | 32 a 33 ms | 44 a 46 ms |
| Com a opção (b) | 31 a 32 ms | 42 a 43 ms |

Cerca de 3% de ganho. O perfil de CPU da medição (`node --cpu-prof`) mostrou o tempo nas passadas
lineares sobre todos os candidatos, que a prévia faz de qualquer jeito para montar o que mostra: a
semelhança dos favoritos com o catálogo, para "Porque você gostou de" (`rankLiked`, 12,6% da
medição), a separação das prateleiras de interesse que a principal intercala (`poolsOf`, 10,7%), a
pontuação do perfil (`scoreCandidates`, 8,3%) e as seleções (`top` e `topIndices`, cerca de 11%). O
corte de profundidade só poupa a ordenação final, que já era barata. Pelo ganho pequeno, o autor
descartou a mudança no código.

**Limitação registrada (decisão do autor, 30/11/2026).** O p95 da prévia em produção fica acima de
1 s (1,0 a 1,5 s fora do cache, pela Vercel) na instância gratuita de 0,1 de CPU, mantida por
limitação financeira do autor (B-103); o B-105 foi concluído com essa ressalva, também registrada
no RNF-03. Reescrever as passadas lineares do núcleo fica como possibilidade futura, sem item.

**Teste de identidade corrigido.** A versão anterior do teste que compara a prévia com a visão geral
de uma conta com o mesmo estado usava a principal de 20, e na base de teste não sobrava jogo para as
prateleiras: ela comparava prateleiras vazias. O teste passou a rodar com a principal de 6 e de 3,
prateleiras de 2 e mínimo de 1, e confere que a prévia mostra as 2 prateleiras, iguais às da conta,
nos três modos.

## "Em breve": datados primeiro (B-111)

A medição do B-111 (`docs/ingestao.md`, "Anúncios parados") mostrou que nenhum sinal automático
disponível decide se um anúncio sem data está parado. Por decisão do autor (11/12/2026), nenhum jogo
sai das recomendações: em "Em breve no seu gosto", os jogos com data prevista vêm antes dos sem
data, cada grupo na ordem da pontuação de antes.

- **Sem data:** a data não existe ou é "a definir" (TBD), a mesma regra da ficha e do catálogo
  desde o B-110. O índice de conteúdo guarda isso por jogo (`dated`), lido na mesma consulta.
- **Depois do teto:** a prateleira continua cortada em 200 pela pontuação, e só então é separada.
  Separar antes traria jogos datados de fora dos 200 e tiraria jogos sem data da lista.
- **Descobertas:** a lista com λ = 0, que decide o "pouco conhecido", recebe a mesma separação.
- **Onde vale:** na conta e na prévia sem conta (B-105), que montam as listas pelo mesmo código. O
  catálogo, a ficha, "Para você" e as outras prateleiras não mudam.

### Foto antes e depois (12/12/2026)

No banco local da ingestão de 11/12/2026 (23.366 jogos), nos 400 perfis da semente 71 e nos três
modos, com a mesma base antes e depois:

- **`recommendations:snapshot`:** das 55.029 respostas, 13.115 mudaram, todas da visão geral (1.151)
  ou do "ver mais" de `upcoming` (11.964). Nenhuma página de outra lista mudou.
- **Conteúdo, por um script de conferência fora do repositório** que guarda os jogos de cada lista
  nos 1.200 pares de perfil e modo:
  - a principal, as outras prateleiras da visão geral e a base são idênticas nos 1.200;
  - em `upcoming`, o conjunto de jogos e o tamanho são os mesmos nos 1.200, e só a ordem muda: os
    datados vêm todos antes dos sem data, e cada grupo mantém a ordem de antes;
  - a prateleira mostrada na visão geral (5 jogos) mudou em 1.151 pares, e em 1.107 deles vieram
    outros jogos da mesma lista, porque os datados sobem; o `hasMore` não mudou em nenhum.

| Prateleira mostrada | Sem data antes | Sem data depois | Abria com jogo sem data |
| --- | --- | --- | --- |
| Popular | 1.305 de 2.000 (65%) | 0 | 276 de 400 perfis |
| Equilibrado | 1.069 de 2.000 (53%) | 0 | 262 |
| Descobertas | 819 de 2.000 (41%) | 0 | 182 |

Na lista completa, os jogos sem data são 61% no Popular, 50% no Equilibrado e 41% no Descobertas.
The Last Night aparece em 75 listas; a posição mediana passou de 37 para 98.

**"Pouco conhecido" no Descobertas.** Como a lista de referência também foi separada, o selo mudou
nos 400 perfis do modo: de 41.425 para 29.388 marcados na lista completa e de 875 para 719 dos
2.000 jogos mostrados. Os datados que sobem para o começo das duas listas são em boa parte os
mesmos, e por isso menos deles ficam fora do começo da referência.

### Conferência em produção (12/12/2026)

Depois do merge do PR #129, com a sessão do autor e só com leituras:

- Nos três modos, a lista completa de "Em breve no seu gosto" tem 200 jogos, com todos os datados
  antes dos sem data: 76 datados no Mais conhecidos, 91 no Só pelo seu gosto e 104 no Fora do óbvio.
- A prateleira mostrada na visão geral tem só datados nos três modos.
- A página de recomendações e o "ver mais" não têm rolagem lateral a 375, 768 e 1280 px.
- Sem sessão, a prévia do "Experimentar" (B-105) mostra só as 2 primeiras prateleiras, e "Em breve",
  a última, não aparece nela.

## Fundo do palco (B-140)

Na página de recomendações, "Para você" virou um palco com o jogo em destaque e uma fila com os
5 jogos (`docs/identidade-visual.md`, seção "Recomendações"). A pedido do autor (16/12/2026), o fundo
do palco passa a arte e as capturas do jogo ativo, uma a uma, como nas vitrines de loja.

- **Contrato:** cada `Recommendation` ganhou o campo opcional `backdrop`, com ids de imagem da CDN
  da IGDB: a arte primeiro e depois as primeiras capturas, até `STAGE_BACKDROP_SCREENSHOTS` (4).
  Vem só nos jogos da lista principal da visão geral (`GET /api/recommendations`); as prateleiras,
  o "ver mais" e a prévia do "Experimentar" (B-105) ficam sem ele. Opcional porque a Vercel publica
  a web antes de o Render publicar a API, como no B-58 e no B-134: sem o campo, a web usa o fundo
  de antes, a capa desfocada.
- **Consulta:** uma a mais por visão geral, depois de montar a resposta, só com os 5 jogos de
  "Para você": `GameMedia` pelo slug do jogo, só `ARTWORK` e `SCREENSHOT`. São até 8 capturas e 1
  arte por jogo gravadas (B-134), então até 45 linhas. A ordem e o corte ficam numa função pura
  (`recommendation/backdrop.ts`), com o mesmo filtro de formato de id da ficha.
- **Tempo local (16/12/2026):** a rota inteira, no modo Só pelo seu gosto, com a conta de teste e os
  5 jogos com fundo, teve mediana de 40 ms e p90 de 68 ms em 30 pedidos seguidos pelo navegador,
  depois de um de aquecimento. A comparação com a rota de antes fica para a conferência em produção.
- **Na web:** só o jogo ativo e os vizinhos montam as imagens, e de cada um só a imagem atual e as
  vizinhas; o `sizes` pede no máximo a de 1280 px, porque a imagem fica apagada atrás do palco.
- **Trailer:** avaliado e não feito pelo YouTube (privacidade, elementos do player, peso e
  movimento); ficou para o B-146, com vídeo próprio.

## Trilho das prateleiras (B-140)

Pedido do autor em 16/12/2026: cada prateleira da visão geral vira um trilho contínuo, passado por
setas, com os jogos seguintes da lista completa (até 29 por prateleira, contando os mostrados) e o
card "Ver a lista toda" no fim. O campo opcional `more` de cada prateleira traz esses jogos: as
páginas do "ver mais" da mesma lista, sem os mostrados, como a web as pediria. Só a visão geral da
conta o traz; a prévia do "experimentar" e o "ver mais" ficam iguais.

- **Por que na visão geral:** a visão geral já monta as listas completas de todas as prateleiras;
  o campo é um recorte delas e uma busca a mais de jogos no banco, na mesma consulta. Pedir as
  páginas pela web seriam 18 pedidos a mais por visita (9 prateleiras, 2 páginas cada), cada um
  remontando a lista: no local, 21 a 24 ms cada e 258 a 552 ms os 18 em paralelo, que a API atende
  um de cada vez.
- **Critérios fixados antes de medir (16/12/2026, 20:53 UTC):** mediana da visão geral até 15 ms
  acima da linha de base em cada modo, e resposta comprimida até 40 KB. Se um falhasse, o trilho não
  seria feito assim.
- **Medição:** local, conta de teste, pela web, 3 pedidos de aquecimento e 30 seguidos por modo;
  linha de base com o mesmo build sem o campo.

| Modo | Mediana antes | Mediana depois | Diferença | Resposta (sem compressão / gzip) |
| --- | --- | --- | --- | --- |
| Mais conhecidos | 40,0 ms | 50,1 ms | +10,1 ms | 27,8 → 140,6 KB / 3,1 → 10,4 KB |
| Só pelo seu gosto | 37,9 ms | 49,0 ms | +11,1 ms | 26,7 → 136,6 KB / 3,1 → 10,1 KB |
| Fora do óbvio | 45,8 ms | 60,3 ms | +14,5 ms | 25,9 → 134,7 KB / 3,0 → 10,5 KB |

Os dois critérios foram atendidos; "Fora do óbvio" ficou perto do limite de tempo. O p90 subiu de
43 a 60 ms para 68 a 90 ms. A API em produção já responde comprimida (Brotli). A página inicial usa
a mesma visão geral e recebe o campo também, sem usá-lo; o cache das duas páginas é o mesmo.

**Produção (17/12/2026, 04:02 UTC, depois do PR #132).** Critério fixado antes de medir: resposta
comprimida até 40 KB; o tempo só registrado, sem critério, porque não há medição de produção sem o
campo. Conta do autor, só no modo dela (Fora do óbvio), pela web de produção, 3 pedidos de
aquecimento e 30 seguidos: 9 prateleiras, cada uma com 5 jogos mostrados e 24 em `more`;
128,4 KB sem compressão e 11,1 KB com gzip (critério atendido); mediana 402 ms, p95 1.212 ms,
mínimo 296 ms e máximo 1.390 ms. Esse tempo é a base da janela "antes" do B-106; o p95 acima de 1 s
é o da instância gratuita da API (B-105).

## Lista principal só com jogáveis (B-112)

Decisão do autor D4 (24/11/2026), plano aprovado em 17/12/2026. "Em breve" ocupava de 7% a 35% do
top-20 da principal, conforme o modo, e diluía o "o que jogo hoje".

- **Principal:** só jogos lançados e em acesso antecipado (`isPlayable` em `scoring/lists.ts`). Das
  prateleiras que entram nas cotas, vão para a principal só os jogáveis, na mesma ordem; a lista
  geral dos jogáveis completa o que faltar até o teto. As cotas não mudam. O "ver mais" da principal
  é a mesma lista e segue a regra.
- **Perfil sem gosto positivo:** a lista dos mais conhecidos dos gêneros preferidos também fica só
  com jogáveis; esse perfil não tem a prateleira "Em breve".
- **Ordem da página:** a principal, "Em breve no seu gosto", "Porque você gostou de" e os interesses.
  Como cada jogo aparece uma vez na visão geral, os anunciados mostrados em "Em breve" saem das
  prateleiras que vêm depois. As prateleiras de interesse e por jogo continuam com os anunciados.
- **Prévia do "experimentar" (B-105):** fica sem "Em breve"; as 2 prateleiras dela continuam as do
  gosto, a começar por "Porque você gostou de" o jogo escolhido.

### Medição (17/12/2026)

Critérios fixados antes de implementar e de medir (17/12/2026, 04:14 UTC), nos 400 perfis da semente
71 e nos três modos, no banco local; a avaliação offline em `docs/avaliacao-offline.md`, seção
"Efeito do B-112".

- **Foto completa (M1):** de 54.315 respostas, 7.030 mudaram, todas na visão geral (1.200 de 1.200)
  ou nas páginas do "ver mais" da principal (5.830 de 6.000). As páginas de "Em breve" (11.961),
  "Porque você gostou de" (12.000) e interesses (23.154) ficaram iguais. Critério atendido.
- **Regras (M2):** nenhum anunciado na principal nem em nenhuma página do "ver mais" dela; a
  principal completa continua com 100 jogos nos 1.200 pares em que tinha 100; "Em breve" é a primeira
  prateleira nos 1.200 pares em que aparece, os mesmos 1.200 de antes. Critério atendido. A foto não
  tem perfil sem gosto positivo; essa lista é coberta pelo teste unitário.
- **Fração de anunciados nas capas mostradas (M3):**

| Modo | Principal (visão geral) | Principal (top-20) | Por jogo | Interesse |
| --- | --- | --- | --- | --- |
| Mais conhecidos | 7,0% → 0% | 7,8% → 0% | 7,8% → 7,2% | 9,0% → 8,5% |
| Só pelo seu gosto | 23,3% → 0% | 23,9% → 0% | 22,4% → 21,9% | 24,7% → 24,3% |
| Fora do óbvio | 32,6% → 0% | 34,7% → 0% | 30,8% → 30,4% | 35,2% → 32,7% |

Contando o trilho inteiro de cada prateleira (as capas e os jogos seguintes, `more`), a fração não
muda: os jogos seguintes vêm da lista completa da prateleira, sem tirar os mostrados em outras
seções, e os 29 jogos do trilho são os mesmos; a regra muda só quais deles vão para as capas.

- **Tempo da visão geral (M5):** pela web local, conta de teste, 3 pedidos de aquecimento e 30
  seguidos por modo, as duas versões em seguida e sem outra medição na máquina. Mediana antes e
  depois: 48,4 → 45,1 ms (Mais conhecidos), 46,9 → 45,1 ms (Só pelo seu gosto) e 53,6 → 51,6 ms
  (Fora do óbvio). Critério (até 5% acima) atendido.

**Produção (18/12/2026, depois do PR #133).** Conta do autor, nos três modos pelo parâmetro da
consulta, sem mudar o modo gravado: a visão geral vem na ordem principal, "Em breve no seu gosto",
as 2 prateleiras por jogo e os 6 interesses; a principal da visão geral (5 jogos) e as 5 páginas do
"ver mais" dela (100 jogos) sem nenhum anunciado, com 9, 14 e 12 em acesso antecipado. A prévia do
"experimentar", com 2 jogos e 4 atributos, nos três modos: principal com 20 jogos, nenhum anunciado,
e só as 2 prateleiras por jogo. Na tela, a 375, 768, 1280 e 1920 px, "Em breve no seu gosto" logo
depois de "Para você", sem rolagem lateral; o "Como funciona" com a frase nova.

## Piso de qualidade e pérola escondida (B-109)

Decisão do autor D1 (24/11/2026), plano aprovado em 18/12/2026 com três ajustes do autor (o nome
"Pérola escondida", a condição dupla da pérola e a linha do "ver mais" com as pérolas). O Fora do
óbvio trocava conhecidos por desconhecidos sem saber se valiam a pena, e um jogo medíocre com as
mesmas etiquetas pontuava igual aos outros. As regras e os limiares foram gravados em 18/12/2026, às
14:21 UTC, antes de medir (D6), em `config/recommendation.json` (`scoring.quality`).

- **Nota ajustada** (`scoring/quality.ts`, do B-108): `q = (pos + m·μ) / (pos + neg + m)`, com
  `m` = 10 e `μ` = 0,806, a média simples da porcentagem de positivas dos jogáveis com 10 análises ou
  mais, lida da API pública do catálogo de produção em 18/12/2026 (18.757 jogáveis, 16.032 com nota,
  80,61%). O índice de conteúdo passou a carregar o total e a porcentagem das análises.
- **Mínimo de 10 análises:** abaixo dele, o jogo não tem nota. Não é cortado e não vira pérola; isso
  inclui os anunciados e os jogos sem análises da Steam.
- **Piso:** com nota e `q` < 0,40, o jogo sai dos candidatos, em todos os modos
  (`belowQualityFloor`, em `scoreCandidates` e na lista dos mais conhecidos). Vale para a principal e
  o "ver mais", as prateleiras por interesse e por jogo, a lista dos mais conhecidos, a prévia do
  "experimentar" e a lista de referência com λ = 0, que decide o "pouco conhecido". Não vale nos
  jogos semelhantes da ficha, no catálogo nem nas coleções. É piso, e não bônus: um termo de
  qualidade somado à pontuação puxaria os mais avaliados, que são os mais populares.
- **Pérola escondida** (`gem` na resposta, `hasGemReviews`): o jogo pouco conhecido (a regra de
  antes, que continua em `lowKnown`) com nota, `q` ≥ 0,80 e 80% ou mais de positivas na porcentagem
  da própria Steam. A segunda condição é do autor: com `μ` igual ou acima de 0,80, a nota ajustada
  sozinha levaria ao selo jogos com poucas análises abaixo de 80%. O selo na tela passa a ser só o da
  pérola; as fileiras de capas da visão geral continuavam sem selos (B-140), e o B-106 os ligou.
- **Linha do efeito do Fora do óbvio** (`lowKnownEffect` em `modes.ts`): continua contando os pouco
  conhecidos e diz quantos deles são pérolas, para que o número seja conferível pelos selos: "13
  destes 20 jogos entraram por serem pouco conhecidos: só pelo seu gosto, ficariam de fora. 2 deles
  são pérolas escondidas." O "ficariam de fora" fica junto dos pouco conhecidos, e não das pérolas
  (decisão do autor). No singular, "1 deles é pérola escondida"; com um só pouco conhecido, "Ele é
  pérola escondida."; sem pérolas, a última frase sai.
- **Contrato:** `gem: boolean`, com padrão falso, nos itens da visão geral e das listas; `lowKnown`
  não muda.

### Medição (18/12/2026)

Nos 400 perfis da semente 71 e nos três modos, no banco local, com o build sem o piso (antes) e a
versão do B-109 (depois); a avaliação offline está em `docs/avaliacao-offline.md`, rodada 4.

- **Q1, nenhum jogo abaixo do piso nas respostas:** na foto completa (54.315 respostas: visão geral e
  todas as páginas de todas as listas), 5.725 jogos mostrados estavam abaixo do piso antes (851 na
  principal, 590 na visão geral, 2.677 nas prateleiras de interesse, 1.585 nas por jogo e 22 em "Em
  breve", todos o mesmo anunciado, que já tem 31 análises na Steam, com 25% positivas); depois,
  nenhum. Critério atendido.
- **Q2, o piso corta no máximo 10% dos jogáveis com nota:** 156 de 15.654 no catálogo local (1,0%),
  39, 60, 46 e 11 por quartil de popularidade, do menos ao mais conhecido. Em produção, pela mesma
  leitura da API, 156 de 16.032 (0,97%). Critério atendido.
- **Q3, o acerto@20 não cai:** nos 15 casos com jogos escondidos, o intervalo de 95% da diferença
  não fica inteiro abaixo de zero em nenhum. Critério atendido.
- **Q4, tempo da visão geral até 5% acima:** pela web local, conta de teste, 3 pedidos de
  aquecimento e 30 seguidos por modo, as duas versões em seguida. Mediana antes e depois: 50,9 →
  50,9 ms (Mais conhecidos), 49,1 → 48,8 ms (Só pelo seu gosto) e 56,1 → 56,4 ms (Fora do óbvio).
  Critério atendido.
- **Respostas mudadas, sem contar o campo `gem`:** 16.060 de 54.315. Visão geral, 347 de 1.200;
  páginas da principal, 1.750 de 6.000; "Em breve", 112 de 11.961; por jogo, 4.991 de 12.000;
  interesse, 8.860 de 23.154. Um jogo cortado puxa os seguintes uma posição para cima, então a página
  em que ele estava e as depois dela mudam.
- **Pérolas:** na primeira página da principal no Fora do óbvio, 756 de 8.000 jogos (9,5%), para
  2.828 pouco conhecidos (35,4%). No catálogo local, 9.540 jogáveis com nota passam na regra da
  pérola pelas análises (9.797 em produção); o selo depende também de o jogo ser pouco conhecido na
  lista.
- **Na tela**, conta de teste local, a 375, 768, 1280 e 1920 px: no "ver mais" da principal, a linha
  com "2 deles são pérolas escondidas" e 2 selos "Pérola escondida" (132,4 px, uma linha), sem
  rolagem lateral; o "Como funciona" com o parágrafo do piso, a frase do selo e a linha das análises.

**Produção (18/12/2026, depois do PR #134).** Conta do autor, nos três modos pelo parâmetro da
consulta, sem mudar o modo gravado: a visão geral e todas as páginas de todas as listas (1.950 jogos
em 95 páginas por modo) sem nenhum jogo abaixo do piso; no Fora do óbvio, 979 pouco conhecidos e 197
pérolas, todas com nota ajustada e porcentagem da Steam de 80% ou mais, e nenhuma pérola nos outros
modos. Na tela, a 375, 768, 1280 e 1920 px, o "ver mais" da principal no Fora do óbvio com "13
destes 20 jogos entraram por serem pouco conhecidos: só pelo seu gosto, ficariam de fora. 6 deles
são pérolas escondidas." e 6 selos, sem rolagem lateral. A prévia do "experimentar", sem sessão, com
3 etiquetas, no Fora do óbvio: 2 selos, um no cartão e um na capa, que quebra em duas linhas com a
capa de cerca de 130 px. O "Como funciona" com o parágrafo do piso, a frase do selo e a linha das
análises.

## Motivo ancorado em jogos (B-106)

Decisão do autor D1 (24/11/2026), plano aprovado em 18/12/2026 com as decisões 1, 3, 5 e 10 e os
critérios R1 a R5, mais um complemento do autor sobre a linha da Capa. O motivo citava só
atributos, e a visão geral, só capas, não mostrava motivo nenhum. As regras e os critérios foram
gravados em 18/12/2026, às 17:58 UTC, antes de medir; o limiar está em
`config/recommendation.json` (`scoring.anchors`).

- **Quem pode ser âncora** (`scoring/anchors.ts`): um jogo da biblioteca curtido pela regra das
  prateleiras "Porque você gostou de" (nota 4 ou mais, ou favorito; `isLiked` em `liked-games.ts`),
  com peso positivo no perfil e vetor não vazio. Nunca o próprio jogo recomendado.
- **Cosseno mínimo:** 0,5, o mesmo dos jogos semelhantes da ficha (B-50).
- **Ordem:** pela contribuição `w_i · cos(v_i, v_j)`, do maior para o menor, com desempate pelo id
  do jogo da biblioteca; até 2 âncoras (`RECOMMENDATION_ANCHORS_MAX`).
- **Onde:** só nos jogos mostrados com base por perfil: a visão geral, com o trilho de cada
  prateleira, o "ver mais" e a prévia do "experimentar". O cálculo usa um vetor denso reaproveitado
  entre os jogos, e não percorre o catálogo. A lista de populares, o perfil só de preferências e os
  jogos semelhantes da ficha ficam sem âncora.
- **Contrato:** `reason.anchors`, lista de até 2 jogos com `slug` e `name`, com padrão vazio,
  porque a web é publicada antes da API.
- **Na tela:**
  - Na Capa das prateleiras, uma linha: "Parecido com" os jogos ou, sem âncora, "Recomendado por"
    até 2 atributos. O rótulo fica numa linha e os termos na de baixo, cortados com reticências.
  - Nas prateleiras "Porque você gostou de", a Capa fica com os atributos, porque o jogo já está no
    título.
  - O palco, o cartão do "ver mais" e a descrição da fila mostram os dois motivos.
  - A página inicial continua sem motivo.

### Medição (18/12/2026)

Nos 400 perfis da semente 71 (200 por avaliações) e nos três modos, no banco local, com o build de
antes e a versão do B-106, as duas medidas na mesma sessão.

- **R1, todo jogo mostrado tem motivo:** 73.731 de 73.731 jogos mostrados na visão geral dos
  perfis por avaliações (principal, prateleiras e trilho), com atributos ou âncora. Nenhum jogo
  estava sem motivo antes. Critério atendido.
- **R2, as âncoras seguem a regra:** 639.171 itens conferidos por um recálculo independente, na
  visão geral, no "ver mais" e na prévia: toda âncora é um jogo curtido do perfil, com cosseno de
  0,5 ou mais, nunca o próprio jogo, no máximo 2 e na ordem da regra. Nenhuma violação. Critério
  atendido.
- **R3, tempo da visão geral em processo, até 10% acima:** como no B-79, com os 400 perfis nos três
  modos (1.200 cálculos), em duas rodadas alternadas. Mediana antes e depois: 16,63 → 17,12 ms
  (+2,9%) e 16,69 → 17,21 ms (+3,1%). Critério atendido.
- **R4, só o campo novo muda:** de 56.515 respostas (1.200 visões gerais, 53.115 páginas de
  listas, 1.200 prévias e 1.000 listas de jogos semelhantes), 56.515 ficam iguais com
  `reason.anchors` tirado. Critério atendido.
- **Biblioteca grande (só registro):** perfis com 50 jogos curtidos, 300 cálculos. Mediana 28,35 →
  30,44 ms e 28,56 → 30,61 ms (+7,4% e +7,2%).
- **Cosseno da primeira âncora:** mediana 0,71, p5 0,53 e p95 0,85 (64.355 jogos).
- **Jogos mostrados com ao menos uma âncora e com duas:**

| Modo | Principal | "Em breve" | Por jogo | Interesse | Na tela |
| --- | --- | --- | --- | --- | --- |
| Mais conhecidos | 83,4% / 12,3% | 67,6% / 8,1% | 97,5% / 5,6% | 76,2% / 14,8% | 72,9% / 11,6% |
| Só pelo seu gosto | 91,8% / 16,7% | 74,5% / 9,1% | 99,5% / 5,9% | 83,4% / 17,8% | 80,0% / 13,8% |
| Fora do óbvio | 87,4% / 15,8% | 74,0% / 9,0% | 99,1% / 6,1% | 80,8% / 16,8% | 78,3% / 13,2% |

"Na tela" conta as capas que mostram a âncora: a principal, "Em breve" e os interesses, sem as
prateleiras por jogo, cujas capas mostram os atributos.

- **No navegador** (21/12/2026), com contas de teste locais, a 375, 768 e 1280 px, com e sem
  mouse:
  - No toque, todo bloco de motivo tem 35 px, com âncora ou com atributos, a 375 e a 768 px. Isso
    foi medido numa fileira que mistura os dois casos ("Porque você curte Visual novel").
  - As capas mudam de altura só quando o nome quebra em duas linhas, como antes.
  - Com dois nomes longos a 375 px, a linha corta com reticências, e o leitor de tela recebe o
    texto inteiro.
  - O "Como funciona" mostra o parágrafo novo.
  - Não houve rolagem lateral.
- **R5, taxa de clique da principal (só descritivo):** janela de antes do deploy do B-109
  (18/12/2026) ao deploy do B-106 (21/12/2026, merge às 17:15 UTC), e janela do mesmo tamanho
  depois, por `events:report`; fica registrada aqui depois da janela de depois. As duas janelas têm
  cerca de 3 dias, e a de depois termina em 24/12/2026, véspera de Natal, então o tráfego pode ser
  atípico. O número continua só descritivo.

**Produção (21/12/2026, depois do PR #135).** Conta do autor, nos três modos pelo parâmetro da
consulta, sem mudar o modo gravado: a visão geral e todas as páginas de todas as listas (95 páginas
por modo) sem nenhum jogo sem motivo; todas as âncoras entre os 11 jogos curtidos da conta, nunca o
próprio jogo, no máximo 2 e sem repetição. Nas capas que mostram a âncora, 186, 197 e 194 de 208
têm âncora (Mais conhecidos, Só pelo seu gosto e Fora do óbvio). Na tela, a 375 e 768 px com toque,
o motivo com 35 px em todas as prateleiras, inclusive em "Porque você curte Romance", que mistura
âncora e atributos; nas prateleiras "Porque você gostou de", os atributos. A 1280 px, a faixa do
hover com "Parecido com" e o nome cortado. O palco com a linha "Parecido com" acima do
"Recomendado por", a fila com o motivo na descrição, o cartão do "ver mais" com a linha e o "Como
funciona" com o parágrafo novo; sem rolagem lateral.

## Ações no card (B-107)

Decisão do autor D1 (24/11/2026) e D3: "Não me interessa" só tira o jogo dos candidatos, sem peso
no perfil. O plano foi aprovado em 22/12/2026, com as decisões 1 a 10 como recomendadas, a decisão
11 na opção (b) e os critérios A1 a A4, mais cinco ajustes do autor:
- o inventário de `ListEntry`;
- o mesmo jogo em vários lugares da página;
- o comportamento do palco;
- a conferência em produção feita pelo autor;
- a vigência e o histórico em `legal.ts`.

As regras e os critérios foram gravados em 22/12/2026, às 23:07:55 UTC, antes de medir.

- **As três ações:**
  - "Quero jogar" e a nota já existiam na ficha e usam as mesmas rotas (`PUT/DELETE
    /me/lists/:lista/:slug` e `/me/ratings/:slug`).
  - "Não me interessa" é o valor novo `DISMISSED` em `ListType`, pela rota de listas que já
    existia (`PUT/DELETE /me/lists/dismissed/:slug`), e entra na matriz de posse (B-30).
  - As três tiram o jogo dos candidatos. Só o "Quero jogar" (+0,5) e a nota (nota − 3) mudam o
    perfil.
- **O jogo ocultado só sai dos candidatos:**
  - não vira interação, não tem peso, não é âncora (B-106) e não conta como curtido;
  - não conta como biblioteca para pular a partida a frio nem para o "perfil vazio";
  - sai dos jogos da partida a frio.
  - O catálogo, as coleções e a ficha continuam mostrando o jogo. Os semelhantes da ficha não mudam,
    porque são iguais para todos (F-17).
- **Regra das marcas** (`EXCLUSIVE_LISTS` no repositório da biblioteca):
  - ocultar exclui qualquer outra marca do jogo: apaga a nota e o tira de "Favoritos",
    "Concluídos" e "Quero jogar";
  - qualquer marca nova (uma nota ou outra lista) tira o jogo de "Ocultados".
  - O filtro de `interactionsOf`, que ignora os jogos ocultados, fica como defesa, mesmo que a
    regra já impeça um jogo ocultado com outra marca.
- **Onde as ações aparecem** (decisão 2(a)):
  - no palco, três botões ao lado de "Ver a ficha", com o nome do jogo no nome acessível (ajuste do
    autor, 28/12/2026: só o ícone, abrindo com o texto no hover e no foco; abaixo de 768 px, em
    três colunas abaixo do palco);
  - na Linha do "ver mais", uma barra de três botões no fim do card;
  - nas capas das prateleiras, o botão "⋯" ("Ações para" o jogo), no canto superior direito, com
    um menu das três ações. No toque, fica sempre visível; com mouse, aparece no hover e no foco.
  - Ficam sem ações a prévia da página inicial e a do "experimentar", que não têm conta.
- **"Já joguei"** (decisão 5): a nota de 1 a 5 é obrigatória, e "Terminei", opcional, grava em
  "Concluídos". Só grava em "Salvar": clicar na estrela não grava sozinho. Não aparece em jogo
  "Em breve"; o acesso antecipado mantém a ação.
- **O painel do "Desfazer"** (decisão 3(a)):
  - Depois da ação, o card é trocado, no mesmo lugar e na mesma altura, por um painel com o ícone
    da ação, a frase e o botão "Desfazer", que recebe o foco.
  - Não há prazo: o painel fica até a próxima carga (WCAG 2.2.1).
  - Todas as ocorrências do jogo na página (palco, fila, prateleiras, trilho, "ver mais") mostram
    o painel, sem nova consulta, e o "Desfazer" de qualquer uma restaura todas.
  - No palco, o painel ocupa o palco (até 960 px de largura a partir de 1280 px), a troca
    automática fica parada enquanto ele aparece, e depois do "Desfazer" o foco volta ao botão que
    abriu a ação.
- **Recarga** (decisão 4): a lista na tela não é pedida de novo; o cache fica marcado como velho. A
  carga seguinte (outra página, troca de modo ou volta à página) já vem sem o jogo.
- **Desvio do backlog, aprovado pelo autor:** o backlog previa "Desfazer" por alguns segundos e a
  lista recarregada na hora. Ficou o painel sem prazo (decisão 3(a)) e a lista sem recarga
  (decisão 4).
- **Perfil** (decisão 7): a seção "Ocultados (N)", depois de "Quero jogar", com "Mostrar nas
  recomendações" em cada jogo.
- **Contrato e deploy** (decisão 9): `lists.DISMISSED` tem padrão vazio, porque a Vercel publica
  antes do Render. Nos minutos entre os dois deploys, "Não me interessa" responde 400 e mostra o
  erro no card; o intervalo foi aceito.

**Alerta: o "Desfazer" não devolve uma nota apagada ao ocultar.** Ocultar apaga a nota e as outras
marcas do jogo, e o "Desfazer" só tira a marca de "Ocultados". Hoje isso não acontece, porque os
cards só trazem jogos sem marca: um jogo com nota ou em lista já não é candidato. Qualquer
superfície futura com "Não me interessa" num jogo já marcado precisa tratar isso antes, por
exemplo confirmando com a pessoa ou guardando a nota para o desfazer.

### Inventário de `ListEntry`

Todo código que lê `ListEntry` ou as listas da biblioteca, com o comportamento de `DISMISSED` e o
teste que o cobre (ajuste 1 do autor):

| Ponto | Comportamento do jogo ocultado | Teste |
| --- | --- | --- |
| `interactionsOf` | Ignorado | `profile.spec` |
| Vetor do perfil e pesos | Não mudam | `profile.spec`, `generate-recommendations.use-case.spec` |
| Âncoras (B-106) | Nem âncora nem curtido, mesmo com nota e nos favoritos | `generate-recommendations.use-case.spec` |
| Candidatos | Excluído, sem mudar as prateleiras nem a ordem dos outros | `recommend.spec`, `generate-recommendations.use-case.spec`, `recommendations.e2e` |
| Lista de populares | Excluído | `recommend.spec`, `generate-recommendations.use-case.spec` |
| "Perfil vazio" e pular a partida a frio | Só ocultados conta como vazio | `generate-recommendations.use-case.spec` |
| Jogos da partida a frio | Excluído | `me.e2e` |
| Regra das marcas | Ocultar tira a nota e as outras listas; qualquer marca nova tira de "Ocultados" | `library.service.spec`, `me.e2e` |
| Biblioteca do perfil e estado do jogo na ficha (`/me/library`) | `DISMISSED` à parte, com padrão vazio | `me.e2e`, `ownership.e2e`, `library-contracts.spec` |
| Importação do "experimentar" | Não tira de "Ocultados" nem põe em "Quero jogar" | `try-without-account.e2e` |
| Jogos semelhantes da ficha | Não mudam | `similar-games.e2e` |
| Perfil na web | Seção "Ocultados", fora do "perfil vazio" | `profile-view.spec` |
| Exclusão da conta | Os ocultados saem com a conta, e só os dela | `account-deletion.e2e` |
| Prévia do "experimentar" | Não lê a biblioteca | — |
| Exportação | Não existe | — |

### Medição (22 e 23/12/2026)

Nos 400 perfis da semente 71 e nos três modos, no banco local, com o build da `main` e o da versão
do B-107. As medições começaram às 23:29:52 UTC de 22/12, depois dos critérios gravados.

- **A1, perfis sem ocultados não mudam:** 56.515 de 56.515 respostas iguais (as visões gerais e
  todas as páginas de todas as listas, as prévias e os semelhantes de 1.000 jogos). Os arquivos da
  foto de antes e de depois são idênticos byte a byte. Critério atendido.
- **A2, o jogo ocultado some:** em 100 perfis por avaliações nos três modos (300 pares), o 1º jogo
  da principal aparecia antes em todos e, ocultado, não apareceu em nenhum: nem na visão geral, com
  o trilho, nem em nenhuma página de nenhuma lista. 300 de 300. Critério atendido.
- **A3, o desfazer volta ao que era:** tirada a marca, 14.082 de 14.082 respostas iguais às de
  antes, nos 300 pares. Critério atendido.
- **A4, sem peso no perfil:** com o jogo ocultado, as chaves das prateleiras ficaram as mesmas nos
  300 pares. Um teste unitário confirma o vetor do perfil idêntico, e os testes do inventário
  confirmam que em nenhum ponto o jogo ocultado conta como interação, âncora ou biblioteca. Critério
  atendido.
- **Tempo da visão geral (só registro), mediana antes e depois:** Mais conhecidos 27,2 → 28,8 ms,
  Só pelo seu gosto 23,3 → 24,5 ms e Fora do óbvio 26,7 → 28,0 ms.
- **No navegador** (23/12/2026), com uma conta de teste local, a 375, 768, 1280, 1920 e 2560 px,
  com toque, mouse e teclado:
  - Um jogo em 8 lugares da página: a ação mostrou o painel em todos, e o "Desfazer" pela fila
    restaurou todos, com o foco no item da fila. Nenhuma recomendação foi pedida de novo.
  - No palco, o foco vai ao "Desfazer"; a troca automática ficou parada por 14 s com o painel
    visível; depois do "Desfazer", o foco volta ao botão da ação.
  - O painel tem a altura do que substitui: a seção do palco (713 px), o item da fila (99,3 px), o
    card do "ver mais" (265,4 px) e a capa no toque (295 px a 375, 305 px a 768). A altura da
    página não muda.
  - O menu "⋯": o Tab chega a ele, o Enter abre no primeiro item, as setas percorrem os itens, e o
    Esc fecha e devolve o foco. Em jogo "Em breve", tem só 2 itens. Nenhum selo coberto, em 70
    capas com selo por largura; o caso mais apertado ("Acesso antecipado" a 1280 px) tem 8 px de
    folga.
  - O "Já joguei" pelo teclado: "Salvar" fica desabilitado até haver nota.
  - Dois ajustes saíram da conferência: o painel do palco limitado a 960 px a partir de 1280 px, e
    os ícones da barra do "ver mais" alinhados no topo quando o rótulo quebra a 375 px.
  - O perfil: "Ocultados (1)", "Mostrar nas recomendações" lido com o nome do jogo, e o jogo de
    volta às recomendações, a 1280 px pelo teclado e a 375 px no toque, com o botão de 44 px.
  - Nenhuma rolagem lateral.

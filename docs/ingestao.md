# Ingestão do catálogo (B-13)

Aplicação Nest sem servidor HTTP (`apps/api/src/ingest.ts`) que monta o catálogo a partir
da IGDB. A API nunca consulta a IGDB nem conhece as credenciais dela.

```
pnpm --filter @indie/api ingest       # depois do build: node dist/ingest.js
pnpm --filter @indie/api ingest:dev   # direto do código, com tsx
```

Variáveis: `DATABASE_URL`, `IGDB_CLIENT_ID` e `IGDB_CLIENT_SECRET`. A saída é 0 quando a
execução termina como `SUCCEEDED` e 1 quando termina como `FAILED`.

**Em produção**, a ingestão roda pelo workflow "Ingestão" do GitHub Actions
(`.github/workflows/ingest.yml`), toda noite e também à mão (seção "Execução agendada"), só a
partir da `main`, com os secrets
`PRODUCTION_DATABASE_URL` (conexão direta do Neon), `IGDB_CLIENT_ID` e
`IGDB_CLIENT_SECRET`. Ele divide o grupo de concorrência com o job de migrations, para que
os dois nunca rodem juntos, e escreve no resumo da execução o registro do `IngestionRun`, a
composição do catálogo, a origem das etiquetas, as coleções, os alertas e o tamanho do banco.
O modo `sonda-steam` do mesmo workflow (B-78) roda de qualquer branch e só confere se a loja da
Steam responde ao Actions, numa amostra de 200 jogos do catálogo, sem gravar nada
(`apps/api/src/probe-steam.ts`; localmente, `pnpm --filter @indie/api tags:probe`).

## Uma execução

1. Abre um `IngestionRun` como `RUNNING`, com a versão do critério (hash de
   `config/indie-criteria.json`) e a data da avaliação.
2. Busca o conjunto candidato inteiro (`config/ingestion.json`, recorte R4 do M0), mapeia
   e avalia cada jogo pelo critério indie com a data da execução. **Todo jogo já gravado é
   reavaliado**, não só os novos.
3. Busca o "Want to Play" dos aceitos e dos rejeitados só por falta de sinal e reconstrói
   a contagem (seção "Popularidade"). Quem chega à contagem mínima do critério é reavaliado
   com ela: em memória, se já estava gravado, ou depois de buscado de novo pelo id (seção
   "'Want to Play' como sinal de interesse").
4. Sobe as cadeias de empresa-mãe das desenvolvedoras dos jogos aceitos. Busca no
   Wikidata o país dos jogos sem país na IGDB (seção "País do estúdio").
5. Busca na IGDB o id da Steam dos jogos aceitos e, na loja da Steam, as etiquetas da
   comunidade. Os jogos sem etiqueta aceita da Steam recebem a reserva pelas palavras-chave e
   pelo resumo (seção "Etiquetas da comunidade Steam").
   Busca na IGDB, pelo id, as capturas, as artes e os vídeos dos jogos aceitos (seção "Mídia da
   ficha").
6. Calcula o IDF sobre o catálogo aceito. Os vetores TF-IDF não são gravados: a API os
   refaz a partir do IDF de `Feature` (B-31; `docs/vetorizacao-tfidf.md`).
7. Detecta os alertas de revisão, entre eles os das coleções (seção "Coleções").
8. Grava tudo numa única transação, com as coleções publicadas de `config/collections.json`,
   e fecha a execução com contagens, escala da popularidade e resumo de erros.
9. No workflow "Ingestão", chama `POST /api/internal/reload-index` para a API recarregar o
   índice de conteúdo sem reiniciar, e escreve o resumo, com a situação de lançamento.

Jogo rejeitado na primeira avaliação não é gravado. Jogo gravado que passa a ser
rejeitado fica com `inCatalog = false`, com o veredito e a versão do critério, porque
avaliações e listas de usuários apontam para ele.

## Falhas

| Situação | Resultado |
| --- | --- |
| Erro da IGDB depois das novas tentativas do cliente | `FAILED`, nada gravado |
| Jogos fora do schema acima de `maxInvalidRatio` (1%) | `FAILED`, nada gravado |
| Jogos fora do schema abaixo do teto | Pulados e contados em `gamesInvalid` |
| "Want to Play" fora da grade de múltiplos inteiros da unidade | `FAILED`, nada gravado |
| Erro na gravação | `FAILED`: a transação desfaz tudo, e a próxima execução refaz |
| Busca com menos de 95% dos jogos da última execução bem-sucedida | `SUCCEEDED`, mas nenhum jogo é desativado; o motivo fica no resumo |
| Loja da Steam fora do ar antes da primeira coleta bem-sucedida (nenhum jogo do catálogo com etiquetas da Steam gravadas) | `FAILED`, nada gravado |
| Loja da Steam fora do ar depois da primeira coleta | `SUCCEEDED`, com as etiquetas da Steam já gravadas e a reserva da IGDB para os outros jogos; o motivo fica no resumo. **Acrescentado em 03/12/2026 (B-108):** as análises da Steam gravadas também ficam, sem mudança |
| Consulta de mídia da IGDB falhando | `SUCCEEDED`, com a mídia já gravada mantida; o motivo fica no resumo |

Rodar duas vezes seguidas não duplica nada: a chave é sempre o id da IGDB. Cada execução
reavalia tudo, mas só regrava a linha que mudou (`ON CONFLICT ... DO UPDATE ... WHERE ...
IS DISTINCT FROM`), e as ligações de cada jogo (empresas, atributos e idiomas) são
atualizadas por diferença: entra o que falta, sai o que saiu e muda só o que mudou. No
PostgreSQL, toda atualização deixa uma linha morta, e regravar o catálogo inteiro deixava
cerca de 48 MB por execução. O `syncedAt` do jogo é a data da última mudança da linha; a
data da avaliação fica em `IngestionRun.evaluatedAt`.

**Abertura da transação da gravação (28/11/2026).** A execução agendada 46161251850 falhou no
início da gravação, com "Transaction API error: Unable to start a transaction in the given time":
nada foi gravado, a recarga do índice e a revalidação das páginas foram puladas, e a issue de
alerta (#111) foi aberta. Causa provável, não confirmada no log do Neon: antes da gravação, o banco
fica cerca de 8 minutos parado durante a busca das etiquetas da Steam, o Neon suspende depois de 5
minutos, e acordar e reconectar passou dos 2 s que o Prisma espera, por padrão, para abrir a
transação. As execuções de 26/11 e 27/11 tiveram a mesma pausa e passaram, então a falha é
intermitente. A gravação passou a esperar até 30 s para abrir a transação (`WRITE_MAX_WAIT_MS`),
com o tempo-limite de 5 minutos mantido.

## Restrições de execução

- **Nunca rodar a ingestão dentro do processo da API.** O pico de memória medido fica entre
  540 e 615 MB, acima dos 512 MB do Render; com a mídia (B-134), por outro método, cerca de
  170 MB a mais (seção "Mídia da ficha"). A ingestão roda pela linha de comando ou no
  GitHub Actions.
- **A transação cobre só a gravação.** A busca e o cálculo terminam antes de ela abrir. A
  gravação do catálogo inteiro levou de 8 a 16 s no banco local, e o limite é de 5 min.
- **No Neon (B-14), usar a conexão direta, não a do pooler.** A transação longa de
  gravação não combina com o pooler em modo de transação.

## Execução agendada (B-54)

Decisões do autor em 24/11/2026:

- **Horário:** todo dia às 03:23 de Brasília (`23 6 * * *` em UTC; o Brasil não tem horário
  de verão), de madrugada e fora da virada da hora, quando o GitHub mais atrasa as execuções
  agendadas. A execução agendada pode começar com atraso e roda sempre a versão da `main`. O
  disparo manual continua, nos modos `ingestao` e `sonda-steam`.
- **Mesmo grupo de concorrência** do job de migrations (`production-database`), sem cancelar
  a que está rodando. A última execução manual levou 13 min, dentro do limite de 30 min.
- **No fim**, a recarga do índice de conteúdo da API, como na execução manual. A recarga acorda
  a instância gratuita do Render. **Alterado em 28/11/2026 (decisão do autor):** a revalidação do
  cache das páginas públicas na Vercel saiu do workflow; o cache vence por tempo, e o dado da
  ingestão aparece em até 1 dia na ficha (`docs/cache.md`, "Sem revalidação depois da ingestão").
- **Falha vira alerta.** Falha da ingestão, agendada ou manual, abre uma issue com o rótulo
  `ingestao` e o link da execução; se já houver uma aberta, a execução nova entra como
  comentário; a próxima execução bem-sucedida fecha as abertas. O cancelamento abre a issue só
  na execução agendada, que é cancelada pelo tempo limite ou pela fila do grupo de concorrência,
  e nos dois casos o catálogo não é atualizado; cancelar à mão não abre (desvio do plano
  aprovado pelo autor com esse ajuste). O e-mail do próprio GitHub
  sobre a execução agendada que falhou vai para quem mudou o `cron` por último, e o autor tem
  esse aviso ligado. O modo `teste-alerta` falha de propósito, de qualquer branch e sem tocar
  no banco, e abre uma issue "[teste]" pelo mesmo caminho.
- **Execução com ressalvas** (`SUCCEEDED` com `errorSummary`: Steam ou Wikidata fora do ar,
  desativação pulada) só gera um aviso `::warning::` no resumo, sem issue: o catálogo foi
  gravado e mantém o que já estava, pelas regras da tabela de falhas.
- **Situação de lançamento.** O resumo, também no log, lista os jogos que estavam no catálogo,
  continuam nele e mudaram de situação (`RELEASE_STATUS_CHANGED`), com a passagem entre as três
  situações (lançado, acesso antecipado e Em breve) e a contagem de cada passagem antes da lista,
  que mostra até 200 jogos. Até 11/12/2026, a lista só separava "Em breve → lançado" de "lançado
  → Em breve", e a entrada em acesso antecipado aparecia como esta última (B-110). Esses alertas
  ficam fora da seção "Alertas da execução",
  mas entram no `flagsRaised`. A comparação é com o que estava gravado, então é exata mesmo
  quando a IGDB corrige uma data.
- **Limpeza de sessões e tokens vencidos**, que roda no fim da ingestão, passa a ser diária. A
  política de privacidade fala em "limpeza periódica" e continua valendo.

**Ingestão local de 24/11/2026**, contra a IGDB real e com o banco local gravado em 23/11: 17 min
31 s e 23.641 jogos no catálogo. Saíram 73 alertas, dos quais 53 `RELEASE_STATUS_CHANGED`, todos
de "Em breve" a lançado e nenhum no sentido contrário. Uma consulta por janela de datas (jogo
lançado com data depois da execução anterior) acharia 44: deixaria de fora, por exemplo, um jogo
cuja data a IGDB antecipou para 13/11.

**Primeira execução agendada, 26/11/2026** (execução 45865005061, `main` em `ab9cdcc`, antes do
B-102, então ainda sem a revalidação das páginas): bem-sucedida, sem aviso de ressalvas e sem issue.
- **Atraso:** marcada para 06:23 UTC, começou às 17:07 UTC (14:07 de Brasília), 10 h 44 min depois,
  e foi a única execução agendada do dia. O GitHub avisa que execuções agendadas podem atrasar em
  horários de carga e até ser descartadas; o horário de madrugada não evitou o atraso desta vez.
- **Duração:** 14 min 17 s no job, dos quais 12 min 57 s na ingestão; 2.541 jogos entraram pelo
  "Want to Play", os ids da Steam levaram 30 s, as etiquetas da loja 458 s (22.448 jogos pela Steam,
  490 pela reserva da IGDB, 886 sem nenhuma) e a gravação 25 s.
- **Resultado:** 23.824 jogos no catálogo e 125 alertas, dos quais 87 `RELEASE_STATUS_CHANGED`,
  todos de "Em breve" a lançado e nenhum no sentido contrário; 8 sessões vencidas removidas, nenhum
  token e nenhum evento de uso com mais de 12 meses.
- **Recarga do índice:** 23.824 jogos e 399 características em 10,6 s, com 186 MB de memória.

Limitação registrada: o GitHub desliga o agendamento de um repositório público depois de 60
dias sem atividade nele, e reativar é manual, na aba Actions.

## Etiquetas da comunidade Steam (B-78)

A regra, o vocabulário e as decisões estão em `docs/etiquetas.md` (seções 2 e 10). Na ingestão:

- **Ids:** o `external_games` da IGDB (fonte Steam), só para os jogos aceitos, 200 jogos por
  consulta. Com mais de um id, vale o primeiro que tem etiquetas, em ordem numérica
  (`Game.steamAppId`).
- **Etiquetas:** a rota `IStoreBrowseService/GetItems` da loja, em lotes de 50 ids, uma
  requisição por segundo, com novas tentativas em 429 e 5xx. Ficam as aceitas pelo vocabulário
  (`config/tags.json`) no peso mínimo relativo 0,3, com a posição em `GameFeature.rank`.
- **Reserva:** o jogo sem etiqueta aceita da Steam recebe as etiquetas pelas palavras-chave e
  pelo resumo. A origem fica em `Game.tagSource`.
- **Falhas:** na tabela de falhas acima. A etapa da Steam só usa o que já está gravado depois da
  primeira coleta bem-sucedida.
- **Carga local de 07/11/2026:** 17 min 36 s no total, dos quais 63 s para os ids e 7 min 31 s
  para a loja; gravação de 25 s. 21.637 jogos com etiquetas da Steam, 493 pela reserva e 871 sem
  nenhuma; o banco local foi de 110 para 133 MB, com 276.217 vínculos de etiqueta. O workflow tem
  limite de 30 min; as execuções em produção levavam de 4 a 7 min.
- **Primeira carga em produção (08/11/2026):** o workflow levou 12 min 26 s, e a ingestão 11 min
  43 s. Os ids saíram em 29 s (22.058 jogos), a loja em 452 s (21.912 ids) e a gravação em 23 s.
  Do catálogo de 23.085 jogos, 21.721 ficaram com etiquetas da Steam, 493 com a reserva e 871 sem
  etiqueta. Nenhuma nova tentativa na Steam. Antes do merge, a sonda (`modo: sonda-steam`)
  confirmou que a loja responde ao GitHub Actions: 4 requisições, todas com status 200.

## Carência pós-lançamento

O jogo que estava no catálogo na execução anterior bem-sucedida e foi lançado há menos de
180 dias segue a regra de "por lançar" para o sinal de interesse. A carência protege a
passagem de "por lançar" a lançado e não admite jogo que nunca esteve no catálogo.
**Na primeira carga, com o banco vazio, ninguém tem carência**: é consequência da regra,
não defeito. O prazo é um valor inicial sem evidência (`postLaunchGraceDays`).

A primeira versão da carência valia para qualquer jogo lançado há menos de 180 dias e
admitia 4.943 jogos que nunca tinham entrado. Balanço do catálogo em 24/10/2026, sobre os
mesmos 130.519 candidatos:

| | Critério do B-60 | Carência corrigida (primeira carga) | Carência sem estado (descartada) |
| --- | --- | --- | --- |
| Lançados há 180 dias ou mais | 13.092 | 13.092 | 13.092 |
| Lançados há menos de 180 dias | 965 | 965 | 5.908 |
| Por lançar, com data | 3.151 | 3.151 | 3.151 |
| Por lançar, sem data | 2.842 | 2.842 | 2.842 |
| **Total** | **20.050** | **20.050** | **24.993** |

Fora a carência, o critério do B-13 decide igual ao do B-60: a lista `reviewedCompanies`
só controla alertas. A diferença para os 20.014 jogos do B-60 (23/10) vem da IGDB, que
ganhou jogos em um dia. Os 965 recentes já tinham sinal de interesse e já estavam no
catálogo antes da carência.

## País do estúdio (B-56)

O país vem da desenvolvedora na IGDB. Quando falta, vem do Wikidata, cruzando pelo
identificador da IGDB (P5794, que é o slug do jogo), e a origem fica em
`Game.studioCountrySource` (`IGDB` ou `WIKIDATA`). No Wikidata, vale o país da
desenvolvedora (P178 → P17) e, só quando ele não existe, o país de origem do jogo (P495).
Mais de um país distinto é ambíguo e fica sem país. Uma consulta SPARQL traz o catálogo
inteiro em cerca de 6 segundos.

**A IGDB vem primeiro.** Nos 3.224 jogos em que as duas fontes informam, o Wikidata diverge
em 148 (4,6%), e os erros aparecem dos dois lados: *Cuphead* e *Rogue Legacy* são de
estúdios canadenses, e a IGDB diz Estados Unidos e Holanda; *Ridiculous Fishing* é da
Vlambeer, holandesa, e o Wikidata diz Estados Unidos.

**Se o Wikidata falhar**, a ingestão segue, mantém os países que já tinham vindo dele e
registra o motivo no resumo da execução: é um enriquecimento, não pode derrubar a ingestão
nem apagar dados.

Cobertura na carga local de 24/10/2026, sobre 20.054 jogos:

| Origem | Jogos | Cobertura |
| --- | --- | --- |
| IGDB | 7.862 | 39,2% |
| Wikidata | 1.731 | 8,6% |
| **Com país** | **9.593** | **47,8%** |
| Não informado | 10.461 | 52,2% |

Outros 14 jogos ficaram sem país por ambiguidade. Os estúdios brasileiros passam de 205 para
250 jogos (45 pelo Wikidata), e 48 países chegam ao mínimo de 20 jogos que a regra de portão
do filtro exige (B-21). O M0 estimava cerca de 50% de cobertura, a partir de uma amostra de
2.000 jogos.

## Alertas de revisão (`IngestionReviewFlag`)

| Tipo | Quando |
| --- | --- |
| `NO_EFFECT_STUDIO` | Jogo do catálogo de estúdio "sem efeito atual" é do ano da compra em diante (ou não tem data e a execução é) |
| `PARENT_OUTSIDE_MAJORS` | Desenvolvedora com empresa-mãe na IGDB fora da lista de grandes e não revisada |
| `PARENT_MAJOR_NOT_CONTROLLED` | Desenvolvedora sob uma grande, fora dos estúdios controlados e não revisada |
| `RELEASE_DATE_ASSIGNED` | Jogo gravado sem data ganhou data de lançamento |
| `VERDICT_CHANGED` | A reavaliação mudou o jogo de lado; o detalhe diz se a versão do critério mudou, se a saída foi pelo fim da carência pós-lançamento (`postLaunchGraceEnded`) e se foi pela queda do "Want to Play" abaixo do mínimo, com a contagem gravada no mínimo ou acima (`wantToPlayDropped`) |
| `LEFT_CANDIDATE_SET` | Jogo do catálogo não voltou na busca; o detalhe separa `LOST_INDIE_GENRE`, `OUT_OF_SCOPE` e `NOT_FOUND` |
| `COLLECTION_GAME_OUT_OF_CATALOG` | Jogo aprovado numa coleção publicada não está no catálogo da execução; o detalhe traz a coleção, quantos jogos dela estão no catálogo e o mínimo (seção "Coleções") |
| `NO_DEVELOPER_VISIBLE` | Jogo do catálogo sem desenvolvedora creditada, com pelo menos `noDeveloperReview.minRatings` avaliações (20) ou publisher da lista de grandes, fora dos jogos já revisados (decisão do M0, seção 8.10) |
| `RELEASE_STATUS_CHANGED` | Jogo que estava no catálogo e continua nele mudou de situação: de "Em breve" a lançado, quando a data chega, ou de lançado a "Em breve", quando a IGDB corrige a data; o detalhe traz `from`, `to` e a data (B-54). Não pede revisão: alimenta o resumo da execução |

Os alertas de empresa não dependem de histórico: disparam enquanto a empresa não estiver
em `reviewedCompanies` (`config/ingestion-review.json`). Revisar o caso é registrar a
decisão lá. Os de transição comparam o jogo com o que estava gravado.

**Versão do critério.** O `criteriaVersion` é o hash de `config/indie-criteria.json`, que
só tem o que decide o veredito (`evaluateIndieCriteria`). As listas que só alimentam os
alertas (`reviewedCompaniesPolicy`, `reviewedCompanies` e `noDeveloperReview`) ficam em
`config/ingestion-review.json`, lido junto com o critério e validado com ele (empresa
revisada não pode ser grande nem controlada). Até essa separação, a versão era o hash de um
arquivo único: revisar uma empresa mudava a versão, marcava `criteriaChanged` sem a regra
ter mudado e, como a versão entra na comparação da gravação, fazia a ingestão regravar o
catálogo inteiro. **O `criteriaChanged` é confiável a partir da versão `84dead01…`**, a
primeira depois da separação; os alertas anteriores ficam como estão.

## Coleções (B-57)

As coleções culturais ficam em `config/collections.json` (curadoria em `docs/colecoes.md`).
Cada execução sincroniza as publicadas, na mesma transação do catálogo e depois dos jogos:
insere ou atualiza cada coleção pelo slug, com a ordem do arquivo, apaga as que saíram e
refaz os vínculos pelo `igdbId`. Só o que mudou é regravado. O vínculo do jogo que saiu do
catálogo continua gravado, para ele não perder a coleção se voltar, e a API filtra o
catálogo. Jogo aprovado que nunca foi gravado fica sem vínculo.

Para cada jogo aprovado fora do catálogo da execução sai um
`COLLECTION_GAME_OUT_OF_CATALOG`. O alerta se repete a cada execução até o jogo voltar ou
sair do arquivo, e o detalhe mostra se a coleção ficou abaixo do mínimo na interface. Uma
mudança no arquivo só chega à produção com uma ingestão, como as do critério indie.

## Popularidade

O "Want to Play" da IGDB é a fração da base de usuários que marcou o jogo, não uma
contagem. A execução usa como unidade `u` a menor fração positiva entre os aceitos e os
rejeitados só por falta de sinal (o conjunto em que a contagem decide a entrada), confere
que todo valor é múltiplo inteiro dela e calcula
`pop_j = log(1 + p_j/u) / log(1 + p_max/u)`, com `p_max` do catálogo aceito. O jogo guarda a
contagem (`popularityCount`), e a execução guarda a unidade. A unidade, o
máximo e a mediana da contagem ficam no `IngestionRun`. A premissa de que a menor fração
corresponde a uma pessoa vale porque milhares de jogos têm contagem 1; se a quantização
mudar, a execução falha em vez de normalizar errado. O catálogo final precisa chegar à
mesma unidade, ou a contagem gravada não seria a que decidiu a entrada: se divergir, a
execução também falha.

## "Want to Play" como sinal de interesse (B-69)

A primeira passada guarda o id de cada jogo rejeitado só por falta de sinal (cerca de
90 mil números), não o jogo mapeado, para não somar centenas de MB ao pico de memória.
Depois da busca do "Want to Play", quem tem a contagem mínima (`wantToPlayMinCount`, 5) é
reavaliado pelo mesmo `evaluateIndieCriteria`, com a contagem no contexto: em memória, se o
jogo já estava gravado, ou depois de buscado de novo pelo id (cerca de 6 consultas).

Duas cargas no banco local em 30/10/2026, sobre o catálogo de 27/10:

| | Primeira | Segunda |
| --- | --- | --- |
| Duração | 16 min 34 s (HTTP 504 da IGDB em seis consultas, todas refeitas) | 8 min 42 s |
| Gravação | 14 s | 9 s |
| Pico de memória | 609 MB | 614 MB |
| Catálogo | 22.767 jogos (eram 20.111) | 22.767 jogos |
| Decididos pelo "Want to Play" | 2.582 | 2.346 (236 já entram pela carência) |
| Popularidade | unidade 1/885.310, máximo 764 pessoas, mediana 6 | igual |
| Vetores com até 2 etiquetas | 17,4% | igual |
| Alertas | 33: 22 `RELEASE_DATE_ASSIGNED`, 2 `VERDICT_CHANGED`, 8 `PARENT_OUTSIDE_MAJORS` e 1 `PARENT_MAJOR_NOT_CONTROLLED` | 9: os mesmos 9 de empresa |

Os dois `VERDICT_CHANGED` são saídas por falta de sinal sem fim de carência nem queda do
"Want to Play" (*MarsCity3026* e *Starcult Night Twisted Age*). Os nove alertas de empresa
vêm das desenvolvedoras dos jogos que entraram e foram revisados no mesmo item: a
*Palindrome Interactive*, subsidiária integral da Embracer desde 2020, entrou nos estúdios
controlados, e *Shadowveil: Legend of The Five Rings* saiu do catálogo na carga seguinte;
as oito empresas-mãe fora da lista de grandes foram recusadas pelo teste de entrada
(`docs/criterio-indie-casos.md`).

Uma terceira carga, em 01/11/2026, mediu a oscilação entre dias:

| | Terceira carga (01/11/2026) |
| --- | --- |
| Duração | 9 min 4 s |
| Gravação | 13 s |
| Pico de memória | 612 MB |
| Catálogo | 22.802 jogos (131.304 candidatos, eram 131.189) |
| Decididos pelo "Want to Play" | 2.358 |
| Popularidade | unidade 1/888.436, máximo 766 pessoas, mediana 6 |
| Vetores com até 2 etiquetas | 17,3% |
| Alertas | 10: 7 `VERDICT_CHANGED` e 3 `RELEASE_DATE_ASSIGNED`; nenhum de empresa |

Nenhum dos `VERDICT_CHANGED` tem `wantToPlayDropped`: nenhum jogo saiu por ficar abaixo do
mínimo depois de estar acima. Um é *Shadowveil*, que saiu como `CONTROLLED_DEVELOPER` pela
mudança do critério. Os outros seis são jogos por lançar que perderam a data na IGDB e não
têm `hypes` nem a contagem mínima (o maior tem 4 pessoas), então saíram por falta de sinal.
É a saída prevista na regra dos jogos por lançar, não uma oscilação do "Want to Play".

## Cargas reais (banco local, 24/10/2026)

Duas execuções seguidas com a regra corrigida, a partir do banco vazio:

| | Primeira | Segunda |
| --- | --- | --- |
| Duração | 6 min 57 s | 6 min 31 s |
| Gravação | 16 s | 8 s |
| Pico de memória | 541 MB | 559 MB |
| Conjunto candidato | 130.519 jogos, nenhum fora do schema | igual |
| Catálogo | 20.050 jogos | 20.050 jogos, nenhum regravado |
| Popularidade | unidade 1/882.912, máximo 764 pessoas, mediana 5 | igual |
| Banco | 68 MB, dos quais 26 MB em `GameFeature` (189 mil linhas) | 68 MB, nenhuma linha morta |
| Alertas | 1 `PARENT_OUTSIDE_MAJORS`: IoStudios sob indie.io (*Biosphere Simulator*) | o mesmo |

As cinco empresas que apareceram com a carência sem estado (Polyp's Pond, AGE Zero, ProGen
Games, Inspector Studios e Cathedral Studios) não geram mais alerta: só tinham jogos que
aquela carência admitia.

**O crescimento entre dias não foi medido.** A IGDB recalcula o "Want to Play" todo dia, e a
unidade muda com a base de usuários (1/881.744 em 23/10, 1/882.912 em 24/10). Por isso o
jogo guarda a **contagem reconstruída** (`popularityCount`), que não muda quando a base
cresce: um jogo com 5 pessoas continua com 5. A fração da IGDB se recupera multiplicando a
contagem pela unidade da execução (`IngestionRun.popularityUnit`). O `popularityNorm` só
muda quando muda a contagem do jogo ou o máximo do catálogo.

Os pesos de `GameFeature` continuam sendo regravados quando o catálogo muda: um jogo a mais
ou a menos muda o N, todos os IDF e todos os pesos (a tabela tem 189 mil linhas e 26 MB). A
medição entre dias está na seção "Execução em outro dia". Pergunta para o B-31: se o índice de
recomendação é montado em memória na API, é preciso persistir `tfidfWeight`? O IDF em
`Feature` (cerca de 4 mil linhas) basta para reconstruir os pesos na inicialização.
**Resolvido no B-31 (02/11/2026):** a coluna saiu e a API refaz os pesos; ver "Carga local
sem os pesos gravados (B-31)".

## Carga em produção (Neon, 24/10/2026, B-14)

Duas execuções do workflow "Ingestão" no mesmo dia:

| | Primeira (carga inicial) | Segunda |
| --- | --- | --- |
| Duração do workflow | 4 min 4 s | — |
| Duração da execução (`IngestionRun`) | — | 2 min 51 s |
| Gravação | 8 s | — |
| Conjunto candidato | 130.520 jogos, nenhum fora do schema | 130.520 |
| Catálogo | 20.051 jogos | 20.051 jogos: 14.057 lançados, 3.152 por lançar com data e 2.842 sem data |
| Popularidade | — | máximo 764 pessoas, mediana 5 |
| Alertas | 0 | 0 |
| Banco | — | 69 MB; `GameFeature` 26 MB (188.779 linhas), `GameLanguage` 15 MB, `Game` 14 MB |

Painel de uso do Neon no mesmo dia (período desde 30/09/2026, plano gratuito): 2,94 CU-h de
computação, de 100 por mês; 32,44 MB de armazenamento e 1,4 MB de histórico (retenção de
6 horas); 648 kB de tráfego de saída. O armazenamento é calculado pelo Neon e o painel não é
atualizado em tempo real, por isso difere dos 69 MB de `pg_database_size`; os dois ficam
registrados, cada um com a sua origem.

Na segunda execução, só 3 linhas de `Game` foram regravadas, as dos jogos que mudaram na
IGDB entre as duas, e nenhuma tabela de ligação ganhou linha morta. As 28 linhas mortas de
`Language` vêm do seed do job de migrations, que regrava os idiomas a cada merge na `main`.
No primeiro resumo, o `psql` falhou ao validar o certificado do Neon (`sslmode=verify-full`),
o que foi corrigido no #29; a ingestão não foi afetada.

## Execução em outro dia (Neon, 25/10/2026)

Primeira execução em dia diferente da anterior (24 → 25/10), já com o país pelo Wikidata:

| | |
| --- | --- |
| Duração da execução | 7 min 18 s |
| Catálogo | 20.056 jogos (+5): 14.058 lançados, 3.154 por lançar com data e 2.844 sem data |
| País do estúdio | 39,2% pela IGDB, 8,6% pelo Wikidata, 52,2% não informado, igual à carga local |
| Alertas | 0 |
| Banco | 84 MB (eram 69 MB) |

Linhas regravadas:

- **`Game`: 2.130.** Cerca de 1.731 são os jogos que ganharam país pelo Wikidata, efeito de
  uma vez só; o resto são jogos que mudaram de fato. A unidade da popularidade mudou entre
  os dias, e a contagem gravada no jogo evitou regravar as 20 mil linhas.
- **`GameFeature`: 135.364 de 188.807 (72%).** O catálogo ganhou 5 jogos, o N mudou, e com
  ele todos os IDF e os pesos. Só ficaram iguais os pesos que não dependem do IDF: os de
  blocos com um único atributo, que valem a fatia inteira do bloco.
- **`Feature`: 2.593**, os IDF recalculados.

Quase toda execução muda o catálogo em alguns jogos, então cada uma regrava cerca de 135 mil
linhas de `GameFeature`. O autovacuum reaproveita o espaço, e o tamanho deve estabilizar perto
do dobro da tabela viva, longe do limite de 1 GB do Neon. O dado responde à pergunta do B-31:
os pesos persistidos são regravados quase inteiros a cada execução, enquanto o IDF de
`Feature` (cerca de 4 mil linhas) basta para reconstruí-los na inicialização da API.

## Carga em produção do B-69 (Neon, 01/11/2026)

Primeira execução do workflow "Ingestão" com o "Want to Play" como sinal de interesse:

| | |
| --- | --- |
| Duração da execução | 4 min 4 s |
| Conjunto candidato | 131.316 jogos, nenhum fora do schema |
| Catálogo | 22.805 jogos: 16.999 lançados, 2.861 por lançar com data e 2.945 sem data; a carga local do mesmo dia teve 22.802 |
| Popularidade | máximo 766 pessoas, mediana 6 |
| País do estúdio | 38,6% pela IGDB, 8,4% pelo Wikidata, 52,9% não informado |
| Alertas | 29: 21 `RELEASE_DATE_ASSIGNED` e 8 `VERDICT_CHANGED`; nenhum de empresa |
| Banco | 106 MB; `GameFeature` 44 MB, `Game` 29 MB, `GameLanguage` 18 MB |

Os 8 `VERDICT_CHANGED` são saídas por falta de sinal, sem fim de carência nem
`wantToPlayDropped`: os seis jogos por lançar que perderam a data na IGDB, vistos na carga
local de 01/11, e *MarsCity3026* e *Starcult Night Twisted Age*, vistos na de 30/10. Os
alertas de empresa da carga local não voltaram, porque as empresas já estavam revisadas na
configuração. *Shadowveil: Legend of The Five Rings* não aparece: ele só entraria pelo "Want
to Play", e a regra que o exclui chegou à produção junto com o sinal.

A mudança da versão do critério regravou as linhas de `Game` (19.730 linhas mortas, perto do
catálogo anterior), e `GameFeature` ficou com 132.802 linhas mortas, como nas execuções
anteriores; o autovacuum reaproveita o espaço.

## Carga local sem os pesos gravados (B-31, 02/11/2026)

Primeira carga depois de tirar `GameFeature.tfidfWeight`, sobre a carga local de 01/11:

| | |
| --- | --- |
| Duração | 11 min 56 s, gravação em 10 s; pico de 599 MB |
| Catálogo | 22.825 jogos (+18) |
| Alertas | 16: 12 `VERDICT_CHANGED` e 4 `RELEASE_DATE_ASSIGNED` |
| `GameFeature` | 309 vínculos inseridos, nenhum atualizado ou removido, nenhuma linha morta |
| `Feature` | 2.690 IDF regravados, os dos atributos dentro dos limites |

Com os pesos gravados, uma carga em outro dia regravava cerca de 72% de `GameFeature`
(seção "Execução em outro dia"); agora a tabela só muda quando muda um vínculo.

Observação, sem mudança neste item: a mesma carga atualizou 19.519 linhas de `Game`, porque
a popularidade máxima do catálogo passou de 766 para 768 pessoas e o `popularityNorm` de
todos os jogos é dividido por ela.

**Primeira ingestão em produção sem os pesos (02/11/2026).** No resumo da execução,
`GameFeature` ficou com 2 linhas mortas em 211.877. `Game` ficou com 18.609 linhas mortas
em 22.856, pela regravação do `popularityNorm` descrita acima. `Feature` ficou com 2.637
mortas, porque o IDF depende do número de jogos e muda a cada carga; a tabela tem 1 MB. O
banco tem 108 MB.

## Medições do B-61 (24/10/2026)

**Quanto da carência se resolve sozinha.** O destino dos 3.151 jogos "por lançar" com data
só aparece nas execuções depois da carga. Aproximação pelos jogos já lançados, com ficha
completa e conteúdo aceito, sem sinal de interesse hoje: 83,6% dos lançados há até 180
dias, **86,1% dos lançados há 180 a 365 dias e 88,9% dos lançados há 1 a 2 anos**. Se o
padrão se repetir, a maioria dos jogos da carência sai do catálogo ao fim dela. É esse
dado que embasa manter ou tirar a carência.

**"Want to Play" como sinal de interesse** (não implementado). Entre os 89.793 candidatos
rejeitados só por falta de sinal:

| | Rejeitados | "Want to Play" > 0 | Contagem ≥ 2 | Contagem ≥ 5 |
| --- | --- | --- | --- | --- |
| Lançados antes de 2015 | 2.487 | 643 | 336 | 76 |
| Lançados desde 2015 | 69.360 | 17.266 | 8.114 | 2.394 |
| Por lançar, sem data | 17.946 | 2.477 | 761 | 94 |
| **Total** | **89.793** | **20.386** | **9.211** | **2.564** |

Aceitar qualquer valor positivo dobraria o catálogo; com contagem mínima de 5, ele
cresceria cerca de 13%.

**Decidido no B-61 (30/10/2026):** o "Want to Play" com contagem de 5 pessoas ou mais
passa a ser sinal de interesse, e a carência continua. A medição refeita, com a cobertura
de etiquetas por limite e o motivo de manter a carência, está em
`docs/criterio-indie-casos.md` (seção "Sinal de interesse"). A implementação é o B-69.

## Plataformas e lojas (B-84)

A ficha mostra "Onde jogar" (F-34): as plataformas em que o jogo roda e um botão por loja que
leva direto à página do jogo nela. Os dados vêm só da IGDB e do id da Steam já gravado, sem API
externa nova.

### Na ingestão

- **Plataformas:** `platforms.name`, `platforms.abbreviation` e `platforms.slug` na mesma consulta
  de jogos, sem requisição a mais. Gravadas em `Platform` e `GamePlatform`. O nome curto de
  exibição (PC, PS5, Switch…) vem de `config/platforms.json`, na leitura; fora do arquivo, vale a
  abreviação da IGDB e, sem ela, o nome.
- **Links de loja:** os `websites` da IGDB são classificados por uma função pura
  (`store-links.ts`):
  - pelo tipo, quando a IGDB tem tipo próprio para a loja: 10 e 11 App Store, 12 Google Play, 13
    Steam, 15 itch.io, 16 Epic, 17 GOG, 22 Xbox (Microsoft Store), 23 PlayStation e 24 Nintendo,
    conferidos em `website_types` em 23/11/2026;
  - pelo endereço nos outros casos, inclusive no site oficial que aponta para uma loja.
- **Um link por loja:** o de menor id na IGDB. O da Steam é montado pelo `steamAppId`
  (`https://store.steampowered.com/app/<id>`) e, sem ele, vem do link da IGDB. O link fica como a
  IGDB o registra, inclusive o regional, sem afiliado. Gravado em `GameStoreLink`.
- **Lojas fora das nove:** Meta (tipo 25) e GameJolt (tipo 26) ficam de fora, por decisão do autor.
- **Sem mudança:** critério indie, vetor e popularidade. A plataforma não entra no vetor, na
  pontuação nem nas prateleiras (congelamento do modelo).

### Medição antes de implementar (23/11/2026)

**Regras fixadas pelo autor antes de medir** (registradas às 16:09 UTC, antes da primeira
execução):
- a loja com menos de 9 de 10 links certos na amostra não ganha botão; o link continua gravado, e
  a plataforma continua aparecendo;
- link certo: depois dos redirecionamentos, abre a página daquele jogo naquela loja; verificação
  de idade ou escolha de região antes conta como certo, se a página seguinte for a do jogo;
- link errado: página inicial da loja, busca, outro jogo ou produto, outra loja, erro ou 404, ou
  aviso de jogo indisponível ou retirado;
- amostra: semente 84, 10 links por loja entre os jogos do catálogo com link daquela loja, depois
  da regra de um link por loja; a Steam pelos links montados com o `steamAppId`;
- loja com menos de 10 links: todos conferidos, com pelo menos 90% certos;
- coberturas e demais contagens só registradas, sem regra.

**Reprodução:** `pnpm stores:measure --cache <pasta fora do repositório>` (em `apps/api`), só
leitura no banco; grava também a amostra sorteada.

**Plataforma** em 22.701 dos 23.001 jogos do catálogo local (98,7%): todos os lançados e 94,9%
dos "Em breve". São 89 plataformas; as maiores são PC (22.159 jogos), Mac (6.494), Switch
(4.716), Linux (4.648), PS4 (3.481), Xbox One (3.310), PS5 (2.555), Xbox Series X|S (2.303), iOS
(1.946) e Android (1.824).

**Link por loja**, entre os jogos que têm a plataforma dela:

| Loja | Plataformas que contam | Jogos com a plataforma | Com link |
|---|---|---|---|
| Steam | PC, Mac, Linux | 22.170 | 21.590 (97,4%) |
| Nintendo eShop | Switch, Switch 2, Wii U, 3DS, New 3DS | 4.974 | 4.345 (87,4%) |
| PlayStation Store | PS3, PS4, PS5, PS Vita | 4.718 | 4.024 (85,3%) |
| App Store | iOS | 1.946 | 1.504 (77,3%) |
| Microsoft Store | Xbox 360, Xbox One, Xbox Series X\|S | 4.355 | 3.297 (75,7%) |
| Google Play | Android | 1.824 | 1.291 (70,8%) |
| itch.io | PC, Mac, Linux | 22.170 | 3.047 (13,7%) |
| GOG | PC, Mac, Linux | 22.170 | 2.916 (13,2%) |
| Epic Games Store | PC, Mac | 22.170 | 2.270 (10,2%) |

**Outras contagens:**
- mais de um link da mesma loja: App Store em 1.230 jogos (links de iPhone e de iPad), itch.io em
  45, Steam em 44, PlayStation e Google Play em 1 cada;
- 6.946 jogos (30,2%) tinham uma loja no `storeUrl`, e o botão "Página oficial" levava a ela; a
  ficha passa a mostrar a loja só em "Onde jogar" (`officialUrl` nulo nesse caso);
- Steam: 91 jogos com o link da IGDB e sem `steamAppId`, e 98 com o `steamAppId` e sem o link;
- nenhum domínio de loja ficou sem classificação.

**Amostra**, 90 links conferidos no Chrome sem interface (URL final, status, título e captura);
preparada com apoio de IA e aprovada pelo autor linha por linha. A Epic bloqueou o robô (403), e
o autor conferiu os 10 links dela à mão:

| Loja | Certos | Erros | Botão |
|---|---|---|---|
| App Store | 9 | 1 app retirado (404) | sim |
| Epic Games Store | 10 | — | sim |
| GOG | 9 | 1 redireciona para a listagem de jogos | sim |
| Microsoft Store | 10 | — | sim |
| PlayStation Store | 10 | — | sim |
| Steam | 10 | — | sim |
| Google Play | 7 | 3 apps retirados (404) | não |
| itch.io | 8 | 1 página removida (404); 1 abre outro produto (o protótipo da Ludum Dare de Dorfromantik) | não |
| Nintendo eShop | 8 | 1 página removida; 1 link do eShop do 3DS, que fechou, cai no seletor de região do suporte | não |

Dois apps renomeados (Sniper 3D e Kingdom of Arcadia) e três páginas da Nintendo com verificação
de idade antes da página do jogo contaram como certos, pelas definições.

**Limitação conhecida:** Nintendo eShop e Google Play ficaram sem botão pelos links quebrados,
quase todos de apps retirados das lojas e do fechamento do eShop do 3DS, e não de links montados
errado; o itch.io, por um link removido e um que abre outro produto. As plataformas desses jogos
continuam aparecendo em "Onde jogar" (Switch, Android e as demais), e os links continuam
gravados: a regra pode ser refeita com uma amostra nova, sem nova ingestão, mudando só
`config/stores.json`.

### Ingestão local e conferência (23/11/2026)

Uma ingestão completa no banco local, com o código do B-84, gravou o catálogo em 22 s (23.598
jogos no catálogo). As consultas da seção nova do resumo do workflow "Ingestão" ("Plataformas e
lojas", também escrita no log da execução) deram:
- plataforma em todos os 17.616 lançados e em 5.674 dos 5.982 "Em breve" (94,9%);
- jogos do catálogo com link de cada loja: Steam 22.640 (95,9%), Nintendo 4.392 (18,6%),
  PlayStation 4.265 (18,1%), Microsoft 3.391 (14,4%), itch.io 3.179 (13,5%), GOG 2.930 (12,4%),
  Epic 2.293 (9,7%), App Store 1.701 (7,2%) e Google Play 1.443 (6,1%);
- `GameStoreLink` com 7,0 MB e `GamePlatform` com 7,6 MB.

No navegador local (build de produção, 390 e 1280 px), 18 de 18 conferências passaram:
plataformas e botões na ordem e com os links da API, abrindo em nova aba; nenhuma loja sem botão;
seção logo depois da "Página oficial" e antes do resumo; "Não informado" para jogo sem
plataforma; jogo com a Steam no `storeUrl` sem "Página oficial"; sem rolagem horizontal.

### Cobertura em produção (23/11/2026)

Na ingestão de produção depois do merge (workflow "Ingestão", execução 45247001196, seção
"Plataformas e lojas" do log), com 23.673 jogos no catálogo:
- plataforma em todos os 17.691 lançados e em 5.674 dos 5.982 "Em breve" (94,9%), 98,7% do
  catálogo;
- jogos do catálogo com link de cada loja: Steam 22.715 (96,0%), Nintendo 4.392 (18,6%),
  PlayStation 4.265 (18,0%), Microsoft 3.391 (14,3%), itch.io 3.184 (13,4%), GOG 2.930 (12,4%),
  Epic 2.294 (9,7%), App Store 1.701 (7,2%) e Google Play 1.443 (6,1%).

No navegador em produção (https://penumbraindie.com.br, 390 e 1280 px, em 24/11/2026), 18 de 18
conferências passaram, as mesmas da conferência local.

## Mídia da ficha (B-134)

A ficha mostra até 8 capturas, 1 arte e 2 vídeos de cada jogo, da IGDB. O banco guarda só os ids
(`GameMedia`: jogo, tipo, posição, id externo e, nos vídeos, o nome); as imagens vêm da CDN da
IGDB e os vídeos do YouTube, montados na web.

**Consulta separada.** A mídia não entra na consulta de candidatos: vem de uma consulta pelo id, só
dos jogos aceitos, de 500 em 500 (cerca de 48 requisições, 50 s na carga local). Desvio do "sem
requisições novas" do backlog, aprovado no plano: cerca de 82% dos candidatos são rejeitados, e
um campo de mídia malformado contaria o jogo como inválido, perto do teto de `maxInvalidRatio`.
O schema da mídia é tolerante: o item sem id é descartado, e o registro inválido fica sem mídia.
Se a consulta falhar, a execução segue, a mídia gravada fica como estava e o motivo vai para o
resumo, como a Steam e o Wikidata.

**Limites e ordem** (`config/ingestion.json`, `media`): capturas pela ordem do id na IGDB, que não
muda entre execuções; vídeos só com id no formato do YouTube, os de nome com "trailer" primeiro;
a arte é a primeira, pelo id, do tipo preferido, e só de cena: key art sem logo (2), artwork
(1), key art com logo (3), arte conceitual (4) e arte histórica (15). Logos, ícones, capas e
infográficos ficam de fora: 5.010 das artes do catálogo eram logos coloridos, ruins como fundo.

### Sonda de cobertura (28/11/2026)

Critérios fixados pelo autor antes de medir, às 15:48 UTC. O catálogo foi lido de um branch do
Neon criado a partir do `production` por volta das 15:45 UTC (`b134-sonda`, apagado depois), numa
transação só de leitura; a leitura foi pelo driver HTTP do Neon, porque a porta 5432 estava
bloqueada na máquina da sonda. Script: `pnpm media:measure` (`src/measure-media.ts`).

| Grupo | Jogos | 1+ captura | 3+ capturas | 1+ arte | 1+ vídeo |
| --- | --- | --- | --- | --- | --- |
| Catálogo | 23.838 | 99,3% | 96,5% | 89,7% | 68,7% |
| Q1 (menor popularidade) | 5.960 | 98,3% | 93,8% | 81,2% | 43,5% |
| Q2 | 5.959 | 99,1% | 95,8% | 88,2% | 61,7% |
| Q3 | 5.960 | 99,7% | 97,6% | 92,4% | 75,6% |
| Q4 | 5.959 | 100,0% | 98,9% | 97,3% | 94,1% |
| Lançados | 17.829 | 99,7% | 97,3% | 88,0% | 72,2% |
| "Em breve" | 6.009 | 98,0% | 94,3% | 94,9% | 58,5% |

**Regras:**
- galeria como bloco: 1+ captura em pelo menos 60% do catálogo e 40% do Q1, **cumprida**;
- arte como fundo: 1+ arte em pelo menos 30% do catálogo, **cumprida** (87,3% só com a arte de
  cena);
- trailer: 1+ vídeo em pelo menos 15% do catálogo, **cumprida**.

**Só registrado:** mediana de 6 capturas por jogo (p90 de 12); nenhum id de vídeo fora do formato
do YouTube; 64,3% dos jogos com um vídeo de nome "trailer"; pôr os campos de mídia na consulta de
candidatos deixaria o JSON 20% maior.

**Conferência à mão:** 20 jogos, semente 134, 5 por quartil, sorteados entre os que têm mídia;
preparada com apoio de IA e aprovada pelo autor em 29/11/2026, comparando com as páginas da
Steam e da IGDB. Nenhum jogo com imagem ou vídeo de outro jogo (a regra reprovava com mais de 1):
**fonte aprovada**. Os 23 vídeos da amostra estavam disponíveis pelo oEmbed do YouTube.

### Ingestão local (30/11/2026)

Uma ingestão completa no banco local, com o código do B-134, gravou 23.949 jogos no catálogo. A
consulta de mídia levou 50 s e a gravação, 29 s.

- **Cobertura** (consultas da seção "Mídia da ficha" do log do workflow): capturas em 99,7% dos
  lançados e 98,0% dos "Em breve"; arte de cena em 85,8% e 91,8%; vídeo em 72,2% e 58,2%.
- **`GameMedia`:** 189.864 linhas (145.386 capturas, 20.911 artes, 23.567 vídeos), 22 MB, nenhuma
  linha morta; o banco local foi a 175 MB. A segunda execução sem mudança não regrava nenhuma
  linha (e2e da ingestão, pelo `xmin`).
- **Pico de memória**, pelo pico do conjunto de trabalho do processo no Windows, uma execução de
  cada: 1.069 MB com a mídia e 899 MB com o código da `main`, logo depois e pelo mesmo método,
  cerca de 170 MB a mais. Esse método não se compara às medições antigas desta página (540 a
  615 MB). A ingestão roda no GitHub Actions, longe do limite de memória do Render.

### Produção (30/11/2026)

Primeira ingestão com a mídia, disparada à mão pelo autor depois do merge do PR #114 (workflow
"Ingestão", execução 46349276260, 03:47 a 04:01 UTC, sem ressalvas): 24.032 jogos no catálogo. A
consulta de mídia levou 15 s e a gravação, 42 s.

| Grupo | Jogos | 1+ captura | 1+ arte | 1+ vídeo |
| --- | --- | --- | --- | --- |
| Lançados | 17.969 | 99,7% | 85,8% | 72,0% |
| "Em breve" | 6.063 | 97,9% | 91,8% | 58,2% |

`GameMedia` ficou com 190.502 linhas e 22 MB. A conferência no navegador contra produção
(`check-b134.mjs`, a 390 e 1280 px, com "10 Dead Doves" com mídia e "99 Nights in the Apocalypse"
sem) passou 20 de 20, e a política no ar mostra "Em vigor desde 30 de novembro de 2026".

## Análises da Steam (B-108)

A ficha, a Linha e o Destaque mostram a proporção de análises positivas da Steam (F-50), que é
também a base do piso de qualidade do B-109. Os dados vêm do PopScore da IGDB
(`popularity_primitives`), sem fonte nova: tipos 6 ("Postitive Reviews", com o erro de grafia
da IGDB), 7 ("Negative Reviews") e 8 ("Total Reviews"), todos da fonte Steam (conferido em
`popularity_types` em 03/12/2026).

**Alterado em 03/12/2026 (decisão do autor):** a IGDB reprovou na cobertura (R2, abaixo), e a fonte
passou a ser a `GetItems` da loja da Steam, no mesmo lote das etiquetas (seção "Medição da rota da
loja" e "Implementação", abaixo). Os parágrafos seguintes registram o plano original e a medição
que o reprovou.

**Os valores não são contagens.** Como o "Want to Play", cada tipo vem como fração do total
daquele tipo, e cada tipo tem o próprio denominador. No Hollow Knight, positivas 0,00548 e
negativas 0,00120 dariam 82% positivas, quando a Steam mostra cerca de 97%. A proporção só sai
das contagens reconstruídas, tipo a tipo, como em `popularity.ts`.

### Medição antes de implementar

**Regras fixadas pelo autor antes de medir** (registradas às 00:32 UTC de 03/12/2026, antes da
primeira execução):
- **R1, escala:** todos os valores dos tipos 6 e 7 no catálogo são múltiplos inteiros da menor
  fração positiva de cada tipo; e a soma das positivas e negativas reconstruídas bate com o total
  reconstruído (tipo 8), com diferença de no máximo 1, em pelo menos 95% dos jogos com análises;
- **R2, cobertura:** pelo menos 60% dos lançados do catálogo com análises, e pelo menos 40% dos
  lançados do quartil menos popular; cobertura por situação e por quartil registrada. Se reprovar,
  a fonte não muda: a cobertura medida fica registrada e a nota aparece só onde houver dado;
- **R3, conferência:** 20 jogos, semente 108, 5 por quartil de popularidade, sorteados entre os
  que têm análises e id da Steam, comparados com a Steam no dia (`appreviews`, todas as línguas e
  todos os tipos de compra). Certo: a porcentagem de positivas difere no máximo 2 pontos e o total
  fica dentro de ±10% (folga pela atualização semanal da IGDB). Aprovada com 18 de 20 certos;
- o plano B, a rota `appreviews` com uma requisição por jogo, vale só se R1 ou R3 reprovar;
- quartis pela contagem de "Want to Play", no catálogo inteiro, como no B-134; "com análises":
  positivas + negativas reconstruídas acima de zero; as demais contagens (data do cálculo na IGDB,
  jogos com um tipo e sem o outro) só registradas, sem regra.

**Primeira medição (03/12/2026, 00:34 UTC):** catálogo do banco local (ingestão de 30/11, 23.952
jogos, transação READ ONLY) e IGDB lida às 00:35 UTC. Script: `pnpm reviews:measure`
(`src/measure-reviews.ts`, só leitura; cache fora do repositório).

- **R1, resultado original: reprovada na grade.** Com a tolerância de 1e-6 (a de `popularity.ts`),
  611 dos 759 valores positivos do tipo 6 e 594 dos 736 do tipo 7 ficaram fora da grade. A soma
  positivas + negativas bateu com o total em 759 de 759 jogos (100%).
- **Correção do instrumento, feita depois da medição (decisão do autor, 03/12/2026):** a menor
  fração vem da IGDB com 8 algarismos (1,1085508e-8 no tipo 6), então a contagem reconstruída de um
  jogo com milhares de análises erra alguns milésimos sem sair da grade. O maior desvio de um
  inteiro foi 0,0024 no tipo 6, 0,0008 no tipo 7 e 0,051 no tipo 8; nenhum passou de 0,1, e cada
  tipo tem jogos com contagem 1 (8 no tipo 6, 10 no tipo 7). A tolerância passou a 0,01.
  **R1: aprovada** pelo autor, com os dados acima.
- **R2: reprovada.** A IGDB calcula as análises da Steam para só **1.820 jogos no mundo inteiro**
  (contra 105.168 com "Want to Play", contagem de `popularity_primitives` em 03/12/2026); 766 deles
  estão no catálogo, todos com as três linhas:

  | Grupo | Jogos | Com análises | Com id da Steam |
  | --- | --- | --- | --- |
  | Catálogo | 23.952 | 3,2% | 95,6% |
  | Lançados | 17.889 | 4,2% | 96,3% |
  | "Em breve" | 6.063 | 0,0% | 93,6% |
  | Lançados Q1 (menor popularidade) | 3.626 | 1,8% | 89,7% |
  | Lançados Q2 | 3.618 | 1,7% | 95,6% |
  | Lançados Q3 | 5.089 | 1,2% | 98,4% |
  | Lançados Q4 | 5.556 | 10,3% | 99,1% |

  Só registrado: mediana de 18.340 análises por jogo coberto (p10 de 127, p90 de 103.192); todas
  as linhas dos tipos 6 e 7 calculadas em 25/11/2026.
- **R3: não executada nesta máquina.** A rota `appreviews` da Steam respondeu com 302 para a página
  inicial da loja em todos os jogos, inclusive em jogos da Valve (570, 440); a página da loja
  respondeu 200. A sonda passou para o GitHub Actions (workflow "Sonda das análises da Steam").
- **Decisão do autor (03/12/2026):** com 3% de cobertura, a IGDB não serve como fonte do B-108,
  apesar da regra escrita para a R2. Antes de decidir a fonte, conferir se a `appreviews` responde
  ao Actions e, se responder, rodar ali a R3 com a Steam do dia.
- **Sonda no GitHub Actions (03/12/2026, 00:46 UTC, execução 47005970774):** a `appreviews`
  respondeu com 302 para `https://store.steampowered.com/` nos 20 jogos da amostra, como nesta
  máquina. Com duas redes e jogos da própria Valve no mesmo resultado, a rota parece desativada, e
  não bloqueada por IP. O plano B não tem rota.
- **Achado depois da sonda:** a rota que a ingestão já usa para as etiquetas
  (`IStoreBrowseService/GetItems`, B-78) devolve o resumo das análises com
  `data_request.include_reviews`: `summary_filtered` com o total de análises em todas as línguas e
  a porcentagem de positivas em número inteiro. Numa requisição só de leitura com os 20 jogos da
  amostra (03/12/2026, 00:47 UTC), comparada com as contagens da IGDB pelos critérios da
  R3, 19 de 20 ficaram dentro de 2 pontos e de ±10% do total; a exceção, Waifu Curator, tinha 150
  análises na IGDB e 196 na Steam. Indicativo, e não a R3: a regra foi escrita para a
  `appreviews`.
- **Decisão do autor (03/12/2026):** a fonte passa a ser a `GetItems`, no mesmo lote das
  etiquetas; a opção de adiar o B-108 e o B-109 fica descartada. A comparação de 19 de 20 contra
  a IGDB fica como indício, e não como R3'.

### Medição da rota da loja (GetItems)

**Regras fixadas pelo autor antes de medir** (registradas às 00:52 UTC de 03/12/2026, antes da
primeira execução):
- **R2', cobertura:** no catálogo inteiro, pelo menos 60% dos lançados e 40% dos lançados do
  quartil menos popular com análises (`summary_filtered.review_count` acima de zero); cobertura por
  quartil e a dos "Em breve" registradas;
- **R3', conferência:** 20 jogos lançados com análises, semente 1108, 5 por quartil de
  popularidade, sem repetir os 20 da comparação anterior; conferidos à mão pelo autor na página da
  loja. Certo: a porcentagem igual e o total dentro de ±2% (a loja e a rota são a mesma fonte, com
  minutos ou horas de diferença). Aprovada com 18 de 20;
- requisições como as da ingestão: lotes de 50 ids, uma por segundo, contexto `brazilian` e `BR`,
  só leitura; quartis pela contagem de "Want to Play" no catálogo inteiro, como na medição
  anterior; se alguma regra reprovar, a implementação não começa.

**Medição (03/12/2026, 00:54 a 01:02 UTC):** catálogo do banco local (ingestão de 30/11, 23.952
jogos, transação READ ONLY); 458 requisições à `GetItems` em 7 min 39 s, nenhuma nova tentativa,
22.894 itens devolvidos. Script: `pnpm store-reviews:measure` (`src/measure-store-reviews.ts`, só
leitura; cache fora do repositório).

| Grupo | Jogos | Com análises | Com id da Steam | Com análises, entre os com id |
| --- | --- | --- | --- | --- |
| Catálogo | 23.952 | 69,7% | 95,6% | 72,9% |
| Lançados | 17.889 | 92,6% | 96,3% | 96,1% |
| "Em breve" | 6.063 | 2,1% | 93,6% | 2,3% |
| Lançados Q1 (menor popularidade) | 3.626 | 78,1% | 89,7% | 87,1% |
| Lançados Q2 | 3.618 | 91,3% | 95,6% | 95,6% |
| Lançados Q3 | 5.089 | 97,1% | 98,4% | 98,7% |
| Lançados Q4 | 5.556 | 98,6% | 99,1% | 99,5% |
| "Em breve" Q1 | 2.362 | 2,8% | 91,3% | 3,1% |
| "Em breve" Q2 | 2.370 | 1,8% | 93,0% | 1,9% |
| "Em breve" Q3 | 899 | 1,4% | 99,0% | 1,5% |
| "Em breve" Q4 | 432 | 1,6% | 97,9% | 1,7% |

- **R2': aprovada** (lançados 92,6%; lançados do Q1 78,1%).
- Só registrado: 248 ids sem resumo devolvido e 5.961 com resumo e zero análises (quase todos
  "Em breve"); mediana de 247 análises por jogo com análises (p10 de 16, p90 de 4.149); 6,4% abaixo
  de 10 análises.
- **R3':** conferência abaixo.
- **Complemento da R3' (decisão do autor, registrada às 01:22 UTC de 03/12/2026, antes da
  conferência):** nos jogos da amostra com menos de 10 análises (1, 2, 4 e 5 da lista), a
  conferência é só pelo total, que precisa ser igual; a porcentagem não entra, porque abaixo de 10
  análises nem a Steam nem a Penumbra a mostram ("Poucas análises"). A conferência é feita na
  página da loja com o filtro "Todos os idiomas", porque a visão padrão mostra só o idioma de quem
  visita.
- **Segundo complemento da R3' (decisão do autor, registrada às 01:32 UTC de 03/12/2026, depois
  da leitura do jogo 1 e antes dos outros 19):** a leitura é pelo selo "Overall Reviews", com "All
  Languages" marcado e visível na captura; a porcentagem vem do tooltip do selo, e abaixo de 10
  análises só o total. A nota da Steam exclui as análises de quem ativou o jogo fora dela (o
  "Other" do "Purchase Type"), e é essa nota que a rota devolve e que a Penumbra mostra; a lista
  "Showing N reviews", que com "Purchase Type: All" inclui essas análises (8 contra 7 no jogo 1),
  não entra na conferência.
- **Layout dividido da loja (decisão do autor, 03/12/2026):** nos jogos com análises suficientes
  num idioma, a loja troca o selo "Overall Reviews" pelo selo "English Reviews" e mostra ao lado a
  linha "Total reviews in all languages", com o tooltip "N% of the X user reviews for this game are
  positive". Nos jogos 12, 16 e 18 a leitura é por essa linha e pelo tooltip dela: é a aplicação
  do primeiro complemento (todos os idiomas) a um layout que a regra não previa, e não um critério
  novo; o selo "English Reviews" fica de fora por ser de um idioma só.

**Conferência da R3' (03/12/2026, 01:33 a 01:48 UTC):** feita no Chromium do Playwright, com o
autor acompanhando a tela; ele confirmou a idade na página do jogo 6, sem cookie passado pelo
script. Rota lida de 00:54 a 01:02 UTC. Capturas guardadas fora do repositório, uma por jogo com o
selo e "All Languages" marcado e, nos jogos com porcentagem, outra com o tooltip.

| # | Q | Jogo | Lido às (UTC) | Loja | Rota | Certo |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 1 | End of Legends | 01:33:30 | 7 análises | 7 | sim (só o total) |
| 2 | 1 | FarmingCat | 01:33:40 | 7 análises | 7 | sim (só o total) |
| 3 | 1 | Cluckles' Adventure | 01:37:40 | 93% de 29 | 93% de 29 | sim |
| 4 | 1 | Pucked Up | 01:34:02 | 7 análises | 7 | sim (só o total) |
| 5 | 1 | Paul Pixel - The Awakening | 01:34:13 | 6 análises | 6 | sim (só o total) |
| 6 | 2 | Death Skid Marks | 01:37:47 | 90% de 820 | 90% de 820 | sim |
| 7 | 2 | Ablahshikar | 01:37:55 | 85% de 28 | 85% de 28 | sim |
| 8 | 2 | The Cursed Tape | 01:38:03 | 80% de 328 | 80% de 328 | sim |
| 9 | 2 | Dino Ramen Express | 01:38:10 | 73% de 171 | 73% de 171 | sim |
| 10 | 2 | The Narrator is a Dick | 01:38:17 | 76% de 108 | 76% de 108 | sim |
| 11 | 3 | Anthem#9 | 01:38:25 | 87% de 132 | 87% de 132 | sim |
| 12 | 3 | Ages of Conflict: World War Simulator | 01:47:47 | 96% de 9.702 (todos os idiomas) | 96% de 9.695 | sim |
| 13 | 3 | Creature Lab | 01:38:40 | 50% de 351 | 50% de 351 | sim |
| 14 | 3 | High Above | 01:38:48 | 88% de 50 | 88% de 50 | sim |
| 15 | 3 | Vanguard Galaxy | 01:38:56 | 90% de 626 | 90% de 625 | sim |
| 16 | 4 | Nomad Drive | 01:47:54 | 82% de 2.262 (todos os idiomas) | 82% de 2.257 | sim |
| 17 | 4 | Zoeti | 01:39:11 | 76% de 82 | 76% de 82 | sim |
| 18 | 4 | Five Nights at Freddy's 4 | 01:48:01 | 93% de 15.699 (todos os idiomas) | 93% de 15.695 | sim |
| 19 | 4 | CastleStorm | 01:39:26 | 89% de 1.262 | 89% de 1.261 | sim |
| 20 | 4 | Folklore Hunter | 01:39:33 | 75% de 1.232 | 75% de 1.232 | sim |

**R3': aprovada**, 20 de 20. **Fonte aprovada:** a `GetItems`, no mesmo lote das etiquetas.
Limitação: a rota devolve a porcentagem em número inteiro, e as positivas gravadas são calculadas
a partir dela e do total, com erro de até meio ponto percentual.

### Implementação

- **Coleta:** a mesma chamada da `GetItems` que traz as etiquetas pede `include_reviews` e lê
  `reviews.summary_filtered` (`review_count` e `percent_positive`), sem requisição nova. Só
  entra o item com `success` igual a 1 e pelo menos uma análise; formato inesperado vira "sem
  análises", sem derrubar as etiquetas do lote.
- **Qual id da Steam:** o mesmo que as etiquetas escolheram para o jogo, para que etiquetas e
  análises venham sempre da mesma página da loja.
- **Gravação:** `steamReviewTotal` e `steamReviewPercent` como a loja devolve, e
  `steamReviewPositive` calculado dos dois (`positiveReviews`, em
  `recommendation/scoring/quality.ts`). O jogo que deixa de ter análises volta a ter os três
  campos nulos.
- **Loja fora do ar:** a ingestão mantém as análises gravadas, como as etiquetas, e o resumo diz
  "etiquetas e análises da Steam mantidas da execução anterior".
- **Exibição:** a API devolve `steamReviews` (total e porcentagem) nos resumos e na ficha; a
  ficha, a Linha e o Destaque mostram "87% positivas em 230 análises da Steam". Abaixo de 10
  análises, como a própria Steam, nada de porcentagem: "Poucas análises". A Capa fica sem o número
  até a medição do B-106 (motivo no backlog).
- **Nota ajustada `q_j`:** função pura com testes (`adjustedQuality`, no mesmo arquivo); entra no
  ranking só no B-109, com μ, m e os limites fixados antes da rodada 4 (D6).

**Desvio do plano:** o plano previa as análises no mesmo pedido da IGDB que traz o "Want to
Play". Com a troca de fonte, elas vêm no lote das etiquetas da loja, e o desvio deixou de existir
do lado da IGDB: a consulta de `popularity_primitives` ficou como estava.

**Limitações:**

- A porcentagem chega arredondada para inteiro; as positivas calculadas erram até meio ponto
  percentual do total.
- O `summary_filtered` é o mesmo resumo do selo "Overall Reviews" da página do jogo: conta só
  compras pela Steam, como a loja.
- A rota não tem documentação pública (risco R-15): se a Valve a mudar, ficam as análises da
  última coleta bem-sucedida.

## Situação e precisão da data (B-110)

Hoje a situação vem só da data (`igdb.mapper.ts`): jogo com `first_release_date` passado é
lançado, e qualquer outro é "Em breve", inclusive os que estão em acesso antecipado. A data é
gravada como dia exato, mesmo quando a IGDB só sabe o ano ou o trimestre.

### Medição antes de implementar

**Regras fixadas pelo autor antes de medir** (plano aprovado em 03/12/2026; regras registradas às
16:42 UTC de 03/12/2026, antes de escrever o script e da primeira execução):

- **M0, sonda (sem regra, só confirma):** os códigos de `game_statuses`, `date_formats` e
  `release_date_statuses` lidos da própria IGDB, sem número escrito à mão no script; os campos de
  acesso antecipado e de data que a `GetItems` da Steam devolve com `include_release`; se o
  `first_release_date` de um jogo que passou pelo acesso antecipado é a data de entrada nele ou a
  do lançamento completo; e que dia a IGDB põe no timestamp de uma data só de mês, de trimestre ou
  de ano (pergunta deixada pelo B-95).
- **R1, regra da situação** (decisão 1 do autor), na ordem:
  1. cancelado continua cancelado (`game_status`, como hoje; fica fora do catálogo pelo critério);
  2. jogo com id da Steam gravado e item devolvido pela loja (`success` igual a 1): a Steam
     decide. É acesso antecipado se a loja marca acesso antecipado e o jogo não está "em breve" na
     loja (`is_coming_soon`): acesso antecipado anunciado e ainda não aberto não é jogável. Se a
     Steam diz que não, a situação vem da data, sem olhar a IGDB;
  3. sem a Steam: acesso antecipado se o `game_status` da IGDB for "Early Access";
  4. nos outros casos, a data decide, como hoje.

  O id da Steam é o gravado no jogo, o mesmo das etiquetas e das análises (B-108).
- **R2, conferência à mão** (decisões 2 e 3 do autor):
  - **amostra:** 20 jogos do catálogo, semente 110, 5 por grupo:
    - G1: a Steam diz acesso antecipado (jogável) e o `game_status` da IGDB não;
    - G2: o `game_status` da IGDB diz acesso antecipado e a Steam não diz, ou o jogo não tem
      resposta da Steam;
    - G3: as duas dizem;
    - G4: "Em breve" pela R1 e sem nenhum sinal de acesso antecipado (nem na Steam, nem no
      `game_status`, nem no `status` das datas de lançamento da IGDB). É o grupo que procura os
      casos que a regra deixa passar. Pela R1, um "Em breve" tem data futura ou não tem data.

    Grupo com menos de 5 jogos entra inteiro, e as vagas que faltam vão para o G4, com a mesma
    semente. Friday Night Funkin' e Voices of the Void ficam fora do sorteio.
  - **gabarito:** a página do jogo no dia da conferência, conferida à mão pelo autor: a da Steam,
    quando há id dela; sem ele, a loja ou o site do jogo que a IGDB registra. O script prepara a
    lista só com o nome e o link, numa ordem embaralhada e sem o grupo; o que cada fonte e a regra
    disseram fica num arquivo à parte, aberto depois da leitura.
  - **certo:** a regra e a página concordam em "acesso antecipado ou não". Entre os que não estão
    em acesso antecipado, lançado ou "Em breve" é só registrado: vem da data da IGDB, que a R1 não
    muda.
  - **aprovada com 18 de 20 certos, e** com Friday Night Funkin' e Voices of the Void
    classificados como acesso antecipado pela R1. Os dois são obrigatórios, fora dos 20.
  - **se reprovar:** fica registrada como reprovada, com os tipos de erro; a implementação não
    começa. Outra regra (por exemplo, a IGDB antes da Steam) só entra como exceção explícita,
    decidida pelo autor e avaliada na mesma amostra.
- **R3, precisão da data** (decisão 7 do autor): a precisão é o `date_format` da data de
  lançamento (`release_dates`) cuja `date` é igual ao `first_release_date`; havendo mais de uma,
  vale a mais precisa (dia, mês, trimestre, ano, "a definir"). **Aprovada se** essa
  correspondência existir em pelo menos 95% dos jogos do catálogo com `first_release_date`. Na
  implementação, data "a definir" (TBD) aparece como "Sem data prevista", com a data mantida para
  o critério, e jogo sem correspondência fica sem precisão e é mostrado com o dia, como hoje.
- **Só registrado, sem regra:**
  - jogos com cada sinal (Steam, `game_status`, `status` das datas), cruzados entre si e com a
    situação gravada hoje, e a situação que a R1 daria a cada um (estimativa da primeira leva de
    alertas `RELEASE_STATUS_CHANGED`, decisão 11; o tamanho real vem da primeira ingestão);
  - acesso antecipado pela IGDB sem data ou com data futura; Steam lançado (nem acesso antecipado,
    nem "em breve") com data da IGDB futura ou sem data;
  - jogos por precisão, por situação; e o dia e o mês que o timestamp traz em cada precisão;
  - concordância entre a precisão da IGDB e a que a Steam mostra (`coming_soon_display`), nos
    "Em breve" com id da Steam;
  - **frase do "Como funciona" (decisão 13 do autor):** entre os jogos com data de acesso
    antecipado anterior à do lançamento completo na IGDB, em quantos o `first_release_date` é a
    data do acesso antecipado. Se for em mais da metade, a frase "É a data do primeiro lançamento
    completo, sem o acesso antecipado" é corrigida neste item.
- **Execução:** catálogo do banco local numa transação READ ONLY; IGDB lida no dia, em lotes de
  500 jogos; `GetItems` com `include_release`, nos lotes de 50 e no ritmo da ingestão (uma
  requisição por segundo); tudo vai para um cache fora do repositório, e o relatório lê só o
  cache. Nada é gravado no banco. Script: `pnpm release-status:measure`
  (`src/measure-release-status.ts`).

**Primeira medição (03/12/2026, 17:13 a 17:22 UTC):** catálogo do banco local (ingestão de 30/11,
23.952 jogos, transação READ ONLY), todos devolvidos pela IGDB lida às 17:13 UTC; 458 requisições
à `GetItems` em 7 min 38 s, nenhuma nova tentativa, 22.894 itens devolvidos (22.646 com
`success` igual a 1). Cache fora do repositório.

- **M0:**
  - códigos da IGDB: `game_status` 4 "Early Access", 2 "Alpha", 3 "Beta", 6 "Cancelled";
    `status` das datas 3 "Early Access", 1 "Alpha", 2 "Beta", 6 "Full Release"; `date_format`
    0 `YYYYMMDD`, 1 `YYYYMM`, 2 `YYYY`, 3 a 6 `YYYYQ1` a `YYYYQ4`, 7 `TBD`;
  - a Steam devolve `is_early_access` no item e em `release`, iguais nos 22.646 itens (1.808
    marcados); `release.is_coming_soon` em 5.649;
  - o dia que a IGDB grava numa data imprecisa: 31/12 na data só de ano; o último dia do
    trimestre na de trimestre; o dia 1º na de mês;
  - a IGDB não preenche o `first_release_date` quando o jogo só teve versões alfa ou beta: é o
    caso de Friday Night Funkin' e de Voices of the Void, gravados como "Em breve" sem data.
- **Frase do "Como funciona": mantida.** Entre os 1.242 jogos com data de acesso antecipado
  anterior à do lançamento completo, o `first_release_date` é a do lançamento completo em 95,2%,
  a do acesso antecipado em 2,2% e outra em 2,7%.
- **R3, primeira leitura: reprovada**, 2.468 de 20.961 (11,8%). **Correção do instrumento, feita
  depois da medição (decisão do autor, 03/12/2026):** o script esperava os nomes de formato
  com o mês em quatro letras (`YYYYMMMMDD` e `YYYYMMMM`), e a IGDB devolve `YYYYMMDD` e
  `YYYYMM`; nenhuma data de dia ou de mês foi reconhecida. A regra mandava ler os códigos da
  própria IGDB, e o erro foi só no nome esperado. **Segunda leitura, sobre o mesmo cache:**
  20.961 de 20.961 (100%), confirmada pelo script corrigido (17:27 UTC). **R3: aprovada.** Por precisão:
  dia 18.270, mês 223, trimestre 805, ano 1.663, "a definir" nenhum.
- **R2, regra original: reprovada** num caso obrigatório, antes da conferência: Voices of the Void
  não tem id da Steam, e a IGDB o marca como "Alpha" (`game_status` 2), com uma versão alfa
  pública em 04/08/2022; nenhum sinal de acesso antecipado, então a R1 o mantém "Em breve".
  Friday Night Funkin' sai como acesso antecipado (`game_status` 4).
- **Exceção decidida pelo autor (03/12/2026; registrada às 17:25 UTC, antes do sorteio):** regra
  ampliada, R1': no passo 3 (sem a Steam), o jogo também conta como acesso antecipado se o
  `game_status` da IGDB for "Alpha" ou "Beta" **e** ele tiver uma data de lançamento com `status`
  "Alpha" ou "Beta" já passada (versão pública). São 62 jogos no catálogo medido (224 com "Alpha"
  ou "Beta" sem a Steam). **Critério, aprovado antes da conferência:** 10 dos 62, sorteados com a
  semente 110, conferidos à mão como os outros; a exceção é aceita com pelo menos 9 de 10 certos,
  além da regra original nos 20 (18 de 20) e dos dois obrigatórios pela R1'.
- **Conferência:** os 20, os 2 obrigatórios e os 10 da exceção numa lista só, embaralhada e sem o
  grupo; o autor lê cada página no Chromium do Playwright, aberta por quem prepara a conferência,
  e diz o que vê.
- **Sorteio da exceção (17:27 UTC, depois do registro acima):** dos 62, Voices of the Void é
  obrigatório e fica fora; os 10 saem dos 61 restantes, com a semente 110. O novo sorteio repete os
  mesmos 20 da regra original. A lista de 32 jogos (20, 2 obrigatórios e 10 da exceção) vai
  embaralhada para a conferência.
- **Mudança de método da conferência (decisão do autor, registrada às 17:37 UTC de 03/12/2026,
  depois de 3 das 32 leituras e antes das outras 29):** o autor leu Lumenvale, Seen e Devins Play
  à mão. As outras 29 são uma leitura preparada com apoio de IA, com captura de cada página,
  revisada e aprovada pelo autor: cada página é aberta no Playwright, o trecho que decide é
  anotado e a captura guardada fora do repositório; os casos ambíguos ficam para o autor, sem
  decisão prévia; no fim, o autor aprova ou corrige cada linha.
- **Devins Play (decisão do autor, mesma hora):** a IGDB não registra loja nem site do jogo, e a
  página da IGDB não serve de gabarito. Vale como gabarito uma página do próprio jogo ou do
  desenvolvedor achada na web (itch.io do autor ou site oficial; nada de agregadores ou páginas de
  terceiros), com o endereço e a captura registrados. Sem ela, o caso conta como não confirmado,
  ou seja, errado.
- **Definição de acesso antecipado para a conferência (decisão do autor, registrada às 17:49 UTC de
  03/12/2026, antes da revisão das 32 leituras):** acesso antecipado é uma versão do jogo
  inacabado, jogável e aberta ao público. Conta "In development" com o jogo para baixar ou jogar,
  e alfa ou beta aberta mesmo com cadastro gratuito. Não contam demo, acesso fechado (convite ou
  apoiadores pagos) e acesso antecipado só anunciado. "Não confirmado" conta como errado.
- **Conferência da R2 (03/12/2026, 17:33 a 17:44 UTC):** Lumenvale, Seen e Devins Play lidos pelo
  autor; os outros 29 com leitura preparada com apoio de IA, com captura de cada página, revisada
  e aprovada pelo autor pela definição acima. Capturas e o registro de cada leitura guardados fora
  do repositório.
  - **Regra original, 20 de 20 certos (critério: 18).** Os 20 têm página na Steam: 10 com o aviso
    "Early Access Game" (G1 e G3), 5 "not yet available" com data planejada ou "Coming soon"
    (G4 e Sheep Tag 2) e 4 lançados sem aviso. Nos 5 do G2, em que a IGDB dizia acesso antecipado
    e a Steam não, a Steam estava certa (Sheep Tag 2: "Coming Soon To Early Access", ainda
    fechado), o que confirma a Steam antes da IGDB e a exclusão do acesso antecipado só anunciado.
  - **Obrigatórios:** Friday Night Funkin', sim (itch.io "In development", jogável): certo pela
    R1. Voices of the Void, sim (itch.io "\"Voices Of The Void\" Alpha", versão 0.9.0 para
    baixar): errado pela R1, que o mantém "Em breve".
  - **Exceção R1': reprovada**, 4 de 10 certos (critério: 9). Certos: Lumenvale (beta aberta),
    AstraX ("In development", versão 0.7 para baixar), Train Depart (alfa para baixar), Turkey Man
    ("In development", beta 0.5.0 para baixar). Errados: Devins Play (não confirmado: sem página do
    jogo nem do desenvolvedor), Veloren (não confirmado: o site oferece o download, mas não diz que
    o jogo está inacabado), Pax Historia (não confirmado: "Alpha… Get Started", sem verificar se é
    aberta), Rough Night at Home (só demo), Five Nights at Freddy's Gameboy (demos; beta sem
    indicação de que é aberta) e Guardian Realms RPG (só demo). A reprovação não depende dos três
    não confirmados: com as três demos e Devins Play errados, o máximo seria 6 de 10.
  - **R2: reprovada só no caso de Voices of the Void.** Por decisão do autor, a exceção não é
    refinada: a implementação segue a regra original (a Steam, depois o `game_status` da IGDB,
    depois a data).
- **Limitação conhecida:** jogo fora da Steam em alfa ou beta pública, que a IGDB marca como
  "Alpha" ou "Beta" e não como "Early Access", continua "Em breve". É o caso de Voices of the Void.
  Pela medição, 62 jogos do catálogo têm esse perfil, e a conferência de 10 deles mostrou que o
  `game_status` sozinho não separa a alfa aberta da demo e do acesso não confirmado.

### Implementação

- **Situação (R1):** `releaseStatusOf` (`ingestion/release-status/release-status.ts`). Onde o jogo
  tem id da Steam e a loja devolveu o item, vale a Steam: acesso antecipado quando o item é
  marcado `is_early_access` e não é `is_coming_soon` (acesso antecipado só anunciado não conta).
  Sem a Steam, vale o `game_status` 4 da IGDB. Nos outros casos, a situação pela data, como antes.
- **Coleta:** a mesma chamada da `GetItems` das etiquetas e das análises pede `include_release`,
  sem requisição nova. A leitura fica gravada em `steamEarlyAccess` (nula quando o jogo não tem id
  da Steam ou a loja não devolveu o item). Com a loja fora do ar, a ingestão usa a leitura gravada
  (decisão 12), e o resumo diz "etiquetas, análises e acesso antecipado da Steam mantidos da
  execução anterior".
- **Precisão da data (R3):** a ingestão pede `release_dates.date` e `release_dates.date_format` e
  grava em `releaseDatePrecision` a precisão da data igual ao `first_release_date`; havendo mais
  de uma, a mais precisa. Sem data igual, a precisão fica nula, e a interface mostra o dia.
- **Critério sem mudança (decisão 4):** o critério de indie e a carência pós-lançamento continuam
  usando a situação pela data (`MappedGame.releaseStatus`); a situação gravada é outra coluna do
  mesmo valor. Os alertas de mudança de situação comparam a situação gravada antes com a nova.
- **API:** `status=early-access` no catálogo, exclusivo com `released` e `upcoming`; os resumos e
  a ficha trazem `releaseDatePrecision`. A data "a definir" (TBD) sai sem data e sem precisão, e a
  interface mostra "Sem data prevista".
- **Interface:** selo "Acesso antecipado" neutro, com `SunDim`; a data na precisão gravada
  (`release-label.ts`); `datePublished` do SEO só para o jogo lançado com o dia exato (decisão 10).
- **Partida a frio (confirmado pelo autor, 03/12/2026):** continua com os jogos que a pessoa pode
  ter jogado, agora "lançados e em acesso antecipado", na consulta e no espelho dela na avaliação
  (`evaluation/profiles.ts`). Isso preserva o conjunto de antes: até o B-110, esses jogos contavam
  como lançados.
- **Acesso antecipado com data futura (decisão do autor, 03/12/2026):** a data do jogo em acesso
  antecipado cujo período ainda não começou (o dia, o 1º do mês, do trimestre ou do ano) é a do
  lançamento completo planejado, e não a do início. A API a devolve sem data, e a interface mostra
  "Em acesso antecipado". Uma data de 31/12/2026 com precisão de ano continua "desde 2026".

### Ingestão local (03/12/2026)

Duas execuções completas no mesmo banco local: a base com o código da `main` (17:59 a 18:26 UTC)
e a nova com o código do B-110 (18:45 a 19:05 UTC).

- **Critério sem mudança (decisão 4):** nenhum veredicto e nenhum `inCatalog` diferente entre a
  base e a nova (24.235 jogos em comum). Para comparação, entre duas execuções do código antigo
  no mesmo dia, 11 veredictos mudaram (saída do conjunto de candidatos e falta de sinal de
  interesse), o ruído normal da IGDB.
- **Situação no catálogo (24.152 jogos):** lançados de 18.091 para 16.599; acesso antecipado
  1.562 (1.492 que eram "lançados" e 70 que eram "Em breve"); "Em breve" de 6.060 para 5.991.
  Pela origem: 1.452 pela Steam e 110 pela IGDB, sem a Steam. Friday Night Funkin' passou a acesso
  antecipado; Voices of the Void continua "Em breve" (limitação acima).
- **Leitura da Steam:** dos 23.083 jogos com id da Steam, 21.383 lidos como fora do acesso
  antecipado, 1.452 em acesso antecipado e 248 sem item devolvido pela loja (vale a IGDB).
- **Precisão gravada:** "Em breve" com 529 de dia, 119 de mês, 805 de trimestre, 1.589 de ano e
  2.949 sem precisão (sem data ou sem data igual); lançados com 16.404 de dia, 101 de mês, 12 de
  trimestre e 82 de ano.
- **Primeira leva de alertas (decisão 11):** 1.577 na execução nova, sendo 1.562 de mudança de
  situação, um para cada jogo que entrou em acesso antecipado, e 15 de empresas, como nas outras
  execuções. Na execução seguinte, só as mudanças reais.
- **Datas do acesso antecipado:** 1.492 com data passada, 60 sem data e 10 com data depois de
  03/12/2026; destes, 7 com 31/12/2026 de precisão de ano ou trimestre, em que o período já
  começou, e 3 com data de 2027, que saem sem data pela regra acima: Sale a Devolver (01/04/2027,
  dia), VR Sandbox (01/01/2027, dia) e Fox Stamps (1º tri. de 2027).
- **Recomendações (decisão 6):** foto das respostas (`recommendations:snapshot`, 400 perfis da
  semente 71, três modos, todas as páginas). A comparação direta com a foto da base acusa todas as
  respostas, porque todo jogo ganhou `releaseDatePrecision`, e os perfis mudam com o jogo que
  entrou no catálogo entre as duas execuções. Para separar o efeito do B-110, duas fotos a mais
  sobre os dados novos, com os mesmos perfis da base (o jogo novo fora do sorteio) e as respostas
  levadas à forma de antes (sem a precisão, com a situação pela data e a data gravada): uma com o
  comportamento novo e outra com a situação do índice de conteúdo voltada à da data.
  - **Efeito do B-110, nos mesmos dados:** a lista principal e as prateleiras por jogo, gênero,
    tema e etiqueta ficam iguais em todas as páginas. Mudam só "Em breve no seu gosto", em 8.596
    de 11.961 páginas (1.118 dos 1.200 perfis e modos), porque o jogo em acesso antecipado sai
    dela, e a visão geral que a mostra, em 121 de 1.200; 6 páginas finais deixaram de existir.
  - **Variação dos dados entre as execuções, com o comportamento antigo:** de 475 de 6.000
    páginas da lista principal a 1.340 de 12.000 das prateleiras por jogo, do "Want to Play", das
    análises e do jogo novo; não vem do B-110.

### Produção (04 a 11/12/2026)

- **Primeira ingestão com o B-110:** execução manual de 04/12/2026, das 13:24 às 13:39 UTC, sem
  aviso de loja indisponível. 24.282 jogos no catálogo: 16.733 lançados, 1.566 em acesso
  antecipado e 5.983 "Em breve".
- **Primeira leva de alertas (decisão 11):** 1.607, contra 1.577 na ingestão local.
  - 1.589 de mudança de situação. 28 são de jogos "Em breve" que saíram naquele dia, a mudança
    normal de toda noite. Os outros 1.561 têm outro destino, e o resumo da época não separava a
    entrada em acesso antecipado de "lançado → Em breve"; a medição local previa 1.562 entradas em
    acesso antecipado.
  - 15 de empresas, como na ingestão local: 14 com a controladora fora das grandes e 1 de uma
    grande sem controle.
  - 3 das mudanças normais de toda noite: 1 data de lançamento nova, 1 saída do conjunto de
    candidatos e 1 jogo sem desenvolvedor visível.
- **Noites seguintes:** de 05 a 11/12/2026, sete ingestões agendadas, todas bem-sucedidas, com 16 a
  88 alertas cada. Em 11/12/2026, 24.502 jogos no catálogo: 16.947 lançados, 1.580 em acesso
  antecipado e 5.975 "Em breve".
- **Fichas no cache:** a ficha guarda a resposta da API por até 1 dia (`docs/cache.md`) e, vencido
  o prazo, entrega a cópia guardada uma última vez enquanto busca a nova. Em 04/12/2026, Celeste e
  Star Citizen ainda saíam como antes do B-110. Em 11/12/2026, 52 fichas foram comparadas com a
  API: as 8 de acesso antecipado e de "Em breve" mais populares de cada situação, lançados e os
  casos acima. Três ainda vieram com a cópia antiga na primeira visita (Manor Lords sem o selo,
  Journey e Meccha Chameleon sem o `datePublished`), e todas vieram certas na segunda. Celeste com
  o `datePublished` de 25/01/2018; Star Citizen com o selo e sem o `datePublished`.

## Anúncios parados (B-111)

Um "Em breve" sem data fica "Em breve" para sempre: The Last Night continua no catálogo assim,
sem data (observado em produção em 24/11/2026). Em 11/12/2026, eram 2.985 dos 5.962 "Em breve" de
produção, contando a data "a definir", que a API devolve sem data desde o B-110. O jogo parado sai
das recomendações e ganha o selo "Sem previsão", sem perder a ficha, por uma regra fixada depois de
ver a distribuição dos sinais e antes de aplicá-la.

### Medição antes de implementar

**Regras fixadas pelo autor antes de medir** (plano aprovado em 11/12/2026; regras registradas às
17:04 UTC de 11/12/2026, antes de escrever o script e da primeira execução):

- **Universo:** os jogos do catálogo "Em breve" sem data, isto é, sem `firstReleaseDate` ou com a
  precisão "a definir" (decisão 1 do autor), lidos do banco local depois de uma ingestão nova.
- **Grupo de controle:** os "Em breve" do catálogo com data de precisão de dia ou de mês entre a
  data da ingestão e 6 meses depois. São jogos vivos por definição, e servem para ver se um sinal
  separa o vivo do parado.
- **Sinais medidos** (decisão 2 do autor), todos com a data em que foram lidos:
  - **S1:** o `updated_at` do jogo na IGDB (última edição do registro);
  - **S2:** o `updated_at` mais recente das datas de lançamento do jogo na IGDB;
  - **S3:** a data da última notícia do estúdio na Steam (`ISteamNews/GetNewsForApp`, só o canal
    de anúncios da comunidade, `steam_community_announcements`), pelo id da Steam gravado; jogo
    sem id ou sem notícia não tem S3;
  - **S4:** o `created_at` do jogo na IGDB (idade do registro).
- **Regras candidatas:** para cada sinal de atividade S (S1, S2, S3 e o "último sinal", o mais
  recente dos três que o jogo tiver) e cada limite L de 12, 18, 24 e 36 meses, o jogo do universo
  é parado quando o registro tem pelo menos L meses (S4) e S tem mais de L meses. Sem o sinal S, o
  jogo não é parado por aquela regra (decisão 9 do autor).
- **Critério do controle:** uma regra candidata só serve se marcar como parado no máximo 5% do
  grupo de controle, aplicada a ele como se não tivesse data.
- **Proposta ao autor:** entre as regras que passam no controle, a de menor L; no empate, a que
  marca menos jogos do controle. O autor fixa o limite depois de ver a distribuição e a lista dos
  afetados.
- **Conferência à mão** (decisão 3 do autor):
  - **amostra:** 20 jogos do universo pela regra proposta, semente 111: 10 marcados como parados
    com o sinal entre L e L + 6 meses, e 10 não marcados com o sinal entre L − 6 meses e L. Faixa
    com menos de 10 jogos entra inteira, e a amostra fica menor, sem completar com outra faixa.
  - **gabarito** (definido pelo autor às 17:04 UTC de 11/12/2026, independente dos sinais
    medidos):
    - **vivo:** algum sinal público de desenvolvimento nos últimos 12 meses fora da IGDB (post do
      estúdio, atualização na página da loja, devlog, vídeo novo, ou página da Steam com data
      prevista ou campanha ativa);
    - **parado:** nenhum sinal desses em 12 meses, ou pausa ou cancelamento anunciado pelo
      estúdio;
    - **não confirmado:** sem lugar onde o estúdio publique; conta como erro.

    O gabarito não usa o `updated_at` da IGDB nem as notícias da Steam, que são os sinais da
    regra. O script prepara a lista só com o nome e os links, numa ordem embaralhada e sem dizer o
    que a regra decidiu; o que a regra decidiu fica num arquivo à parte, aberto depois da leitura.
  - **certo:** parado pela regra e "parado" no gabarito, ou não parado pela regra e "vivo" no
    gabarito.
  - **aprovada com 18 de 20 certos.** The Last Night fica fora do sorteio e é conferido à parte,
    só como registro.
- **Regra de parada:** se nenhuma regra candidata passar no controle, ou se a conferência ficar
  abaixo de 18 certos, a medição para e os números vão ao autor, sem testar outra regra neste item
  sem decisão dele.

**Resultado da primeira execução (11/12/2026).** Ingestão local nova, das 17:06 às 17:23 UTC,
num banco vazio: 23.366 jogos no catálogo, contra 24.520 em produção no mesmo dia, porque o banco
local não tem o histórico das execuções anteriores. O universo ficou com 2.986 jogos (2.985 em
produção) e o controle com 514. IGDB lida às 17:23 UTC; Steam das 17:23 às 17:50 UTC, 3.164 ids,
9 sem resposta. Relatório, cache e scripts em `~/indie-discovery-b111-dados`, fora do repositório.

- **S1 (edição do registro na IGDB) não separa nada:** 99,9% do universo e 100% do controle foram
  editados nos últimos 6 meses (mediana de 8,6 dias, 99% em até 67 dias). A IGDB edita os
  registros o tempo todo, por motivos que não dizem nada do desenvolvimento do jogo.
- **S2 (edição das datas na IGDB) e S3 (última notícia na Steam) separam:** no controle, 96,9% têm
  S2 em até 6 meses e nenhum passa de 18 meses; no universo, 21,4% têm S2 com mais de 24 meses.
  S3 existe para 60,4% do universo e 66,3% do controle.
- **Regras candidatas:** todas as 16 passaram no critério do controle (no máximo 5% do controle
  marcado). As de S1 e do "último sinal", que inclui S1, passam porque não marcam quase ninguém:
  2 jogos do universo com L = 12 meses e nenhum com 24.
- **Proposta pelas regras fixadas:** a de menor L, com o empate pelo controle, é S1 com L = 12
  meses (empatada com o "último sinal"). Ela marca 2 jogos e não marca The Last Night, que tem S2
  com 32,7 meses e S3 com 104,3 meses. A amostra da conferência teria 1 jogo.
- **Leitura:** o critério do controle mede só o falso positivo e não exige que a regra marque
  alguém, então aceita uma regra que não faz nada. A medição parou aqui, sem testar outra regra,
  para decisão do autor.

**Exceção explícita do autor** (registrada às 18:03 UTC de 11/12/2026, depois da primeira execução
e antes da amostra):

- **S1 e o "último sinal" ficam excluídos**, por não separarem o vivo do parado: a IGDB edita quase
  todo registro o tempo todo.
- **Falha do critério do controle:** ele media só o falso positivo, a parte do controle marcada
  como parada, e não exigia que a regra marcasse alguém; por isso aprovava até uma regra que não
  marca ninguém. Pela mesma razão, a proposta automática (a de menor L) deixou de valer, e a
  escolha entre as regras já medidas passou a ser do autor. Os critérios registrados às 17:04 UTC
  ficam como estavam.
- **Regra escolhida pelo autor:** S2 com L = 24 meses. O jogo é parado quando o registro na IGDB
  tem pelo menos 24 meses e a edição mais recente das datas de lançamento na IGDB tem mais de 24
  meses. Jogo sem S2 conta como "não parado". Na primeira execução, ela marcou 638 dos 2.986 jogos
  do universo (21,4%) e nenhum dos 514 do controle.
- **Conferência:** a amostra de 20, o gabarito e a aprovação com 18 certos seguem como fixados às
  17:04 UTC, agora para a S2 com L = 24 meses. A leitura das páginas é preparada com apoio de IA,
  com captura de cada página, e os casos ambíguos ficam para o autor. Se reprovar, a medição para
  e os erros vão ao autor por tipo, sem testar outra regra.

**Conferência da S2 com L = 24 meses (11/12/2026).** Amostra da semente 111: 10 jogos marcados
como parados, com S2 entre 24 e 30 meses (de 139), e 10 não marcados, com S2 entre 18 e 24 meses
(de 250). Leitura preparada com apoio de IA, com captura de cada página, registrada às 18:12 UTC,
antes de abrir o que a regra decidiu, e revisada pelo autor. Fontes: as páginas que a IGDB
registra para cada jogo e a da Steam, a API pública do Bluesky e buscas na web sem a IGDB e sem as
notícias da Steam. X, Instagram, Facebook e Discord pedem login e não foram lidos.

- **Certos (4):** Kriegsfront Tactics, Leenie's Tale, The Fading of Nicole Wilson (renomeado Curse
  of the Crimson Stag em maio de 2026) e Vampire's Veil, todos vivos e não marcados.
- **Erros (3), reprovada, abaixo dos 18 certos:**
  - **falso parado, de estúdios que publicam fora da IGDB e da Steam:** Korobo (devlog no YouTube
    5 meses antes) e Scouter (diários mensais no YouTube e trailer publicado na véspera). A edição
    das datas na IGDB não acompanha a atividade deles;
  - **falso "não parado", de jogo sem sinal do estúdio no último ano:** Getting Goopy (jogo de game
    jam de 2024; no itch.io, só comentários de jogadores; Steam "Coming soon" sem data; nenhum
    sinal datado do estúdio desde 11/12/2025 e nenhum canal não lido), conferido pelo autor. As
    datas dele foram editadas na IGDB 18,5 meses antes;
  - **não confirmados:** nenhum decidido. É o tipo esperado nos jogos só com a página da Steam ou
    com canais que pedem login, como NightFall Hollow, Supermarket e 100 Tokyo Cats (página da
    Steam retirada).
- **Não decididos pelo autor (13):** dos 14 lidos como ambíguos (o relatório ao autor disse 13,
  por erro de contagem), só Getting Goopy foi decidido. Ficam Starbuster, Shred and Tear,
  Kubberz, After The End, NightFall Hollow, City of Voices, 100 Tokyo Cats, Maui The Shapeshifter,
  Supermarket, We Harvest Shadows, Hero.EXE, Yellow House e Interlopers. Nenhuma decisão deles
  muda o resultado: com 3 erros, o máximo é 17 certos. Quase todos ficaram ambíguos porque o canal
  do estúdio é o X ou o Discord, que pedem login.
- **The Last Night,** fora da amostra: parado pela regra, e a leitura também aponta parado (última
  notícia no site do estúdio em 09/02/2024).

**Medição parada às 18:23 UTC de 11/12/2026,** pela regra de parada, sem testar outra regra. A
decisão sobre o B-111 fica com o autor.

**Decisão do autor (11/12/2026).** Nenhum sinal automático disponível (edições na IGDB, notícias
da Steam) decide se um anúncio está parado, porque os estúdios pequenos publicam no YouTube, no X
e no Discord. Em vez de tirar jogos das recomendações, "Em breve no seu gosto" passa a mostrar
primeiro os jogos com data prevista e depois os sem data, cada grupo pela afinidade. Nenhum jogo
sai da prateleira nem de outras listas, e não há selo "Sem previsão": a ficha e o catálogo
continuam como estão. Ficam como possibilidades futuras, sem item: uma lista manual de anúncios
parados em `config/`, mantida pelo autor com motivo e fonte, e uma nova medição com outro sinal.

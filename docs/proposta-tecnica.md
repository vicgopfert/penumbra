# Proposta técnica de desenvolvimento: plataforma de descoberta de jogos independentes

Oct 19, 2026 · @Victor Gopfert

## 1. Identificação e objetivo

| Campo | Valor |
| --- | --- |
| Projeto | Plataforma Web de Descoberta de Jogos Independentes |
| Nome da plataforma | **Penumbra**, decidido em 11/11/2026 (decisão do autor). É o nome do produto; o título do TCC continua o mesmo. O nome provisório "Indie Discovery" e o repositório `indie-discovery` mudam no B-83. **Alterado em 16/11/2026 (B-83):** o nome foi mantido depois da consulta ao INPI, como exceção consciente à regra de conflito (B-83 na seção 13 e R-17, decisão do autor); domínio `penumbraindie.com.br` |
| Natureza | Trabalho de Conclusão de Curso, modalidade projeto técnico |
| Curso | Tecnologia em Análise e Desenvolvimento de Sistemas, UERJ |
| Autor | Victor Gopfert Ferreira Figueiredo |
| Orientador | Leonardo da Silva Boia |
| Documento de origem | *Plataforma Web de Descoberta de Jogos Independentes: proposta* (versão conceitual, outubro de 2026) |

**Objetivo deste documento:** transformar a proposta conceitual em um plano técnico e de execução que um único desenvolvedor consiga cumprir em menos de seis meses, entregando na defesa um MVP funcional, testado, documentado e demonstrável. Ele é a referência oficial durante a implementação: quando uma decisão aqui conflitar com uma ideia nova, a ideia nova entra no backlog pós-defesa, a menos que substitua algo de mesmo custo.

**Objetivo do sistema:** recomendar jogos independentes a jogadores pela afinidade entre as características de cada jogo e as preferências de cada pessoa, mostrando o motivo de cada indicação, deixando o usuário calibrar o peso da popularidade e incluindo jogos ainda não lançados.

Neste documento, três marcações distinguem a força de cada decisão:

- **Obrigatório:** faz parte do MVP ou da stack base e não muda sem revisão formal deste documento.
- **Recomendado:** escolha padrão, que pode ser trocada por alternativa equivalente sem afetar o restante.
- **Futuro:** fora da defesa, planejado para a Fase B.

## 2. Resumo executivo

**O sistema é um monólito modular em NestJS, com frontend Next.js e PostgreSQL via Prisma, organizado em monorrepositório e implantado em serviços sem custo, com um domínio próprio como única despesa.** O catálogo é montado por uma rotina de ingestão em lote a partir da API pública da IGDB; o usuário nunca consulta a IGDB diretamente, e a aplicação continua funcionando se ela estiver fora do ar.

As decisões centrais:

- **Recomendação por conteúdo, sem IA generativa no MVP.** Cada jogo vira um vetor TF-IDF de gêneros, temas e palavras-chave; o perfil do usuário é a média ponderada dos jogos que ele avaliou; a pontuação é a similaridade do cosseno menos um termo de popularidade cujo peso o usuário escolhe em três modos. A abordagem é determinística, explicável, testável e funciona com jogos sem nenhuma avaliação, o que inclui os não lançados.
- **Autenticação por sessão em cookie HttpOnly, com senha em Argon2id.** O frontend fala com a API pela mesma origem, por meio de um *rewrite* do Next.js, o que evita os problemas de cookies entre domínios.
- **Padrões com justificativa, não por padrão.** Controllers, services e repositories em todos os módulos; casos de uso dedicados só onde há orquestração real (recomendação e ingestão); regras de negócio críticas como funções puras, testáveis sem banco nem framework.
- **Contratos únicos em Zod**, compartilhados entre frontend e backend num pacote do monorrepositório e validados no NestJS pelo mecanismo nativo de *Standard Schema*.

O MVP tem 29 funcionalidades P0, que demonstram a proposta central de ponta a ponta: cadastro com redefinição de senha por e-mail, catálogo independente com filtros, coleções culturais curadas, página do estúdio, ficha do jogo com os jogos semelhantes, onde jogar, o preço e a demo na Steam, avaliações e listas com o convite para a lista de desejos da Steam, partida a frio, recomendações com motivo, com filtros e com o sorteio entre elas, seleção do grau de novidade e uma avaliação offline mensurável do recomendador. **Alterado em 24/11/2026 (decisão do autor):** pelo plano de evolução do produto, o preço, a demo, o convite para a lista de desejos, a página do estúdio, o sorteio e os filtros de promoção, demo e período saíram do P0; entraram o "experimentar" sem conta, o motivo ancorado em jogos, as ações no cartão, as análises da Steam, a instrumentação de uso, a política de privacidade, o SEO das fichas, a exclusão de conta e a ingestão agendada. O P0 continua com 29 funcionalidades (seção 4). **Alterado em 24/11/2026 (B-134, decisão do autor):** 30, com a mídia na ficha do jogo (F-61).

O cronograma tem 24 semanas, com a premissa de 15 horas semanais dedicadas ao TCC. Prevê implantação já na semana 4, recomendação funcionando pela API na semana 16, congelamento de funcionalidades ao fim da semana 20 e duas semanas finais de margem antes da banca. Um ambiente local completo, com PostgreSQL embutido no projeto, serve de contingência para a demonstração. **Alterado em 24/11/2026 (decisão do autor):** o congelamento do modelo de recomendação foi revogado; o congelamento para a escrita dos resultados fica na semana 23 (28/03/2027), e a banca, em data a confirmar com o orientador, até 24/04/2027 (seção 14).

## 3. Escopo e premissas

### Dentro do escopo da defesa

- Aplicação web pública para jogadores, com cadastro e área autenticada.
- Catálogo de jogos independentes, lançados e por lançar, montado por ingestão em lote da IGDB.
- Recomendação personalizada por conteúdo, com motivo visível e três modos de popularidade.
- Avaliação offline do recomendador e teste de usabilidade com jogadores.
- API documentada, testes automatizados dos fluxos críticos e ambiente implantado.

### Fora do escopo da defesa

- Qualquer funcionalidade operada por estúdios (cadastro de jogos, área do desenvolvedor). A página do estúdio (F-44, acrescentada em 11/11/2026) é montada com os dados da IGDB, sem ação do estúdio.
- Recursos sociais, comentários e notificações. O e-mail transacional fica restrito à conta: redefinição de senha e aviso de senha alterada (F-26). **Alterado em 11/11/2026 (decisão do autor):** o e-mail transacional inteiro estava fora do escopo.
- IA generativa, embeddings e filtragem colaborativa.
- Aplicativo móvel nativo e internacionalização: a interface é em português.
- Venda, intermediação ou qualquer modelo comercial.

### Premissas

| # | Premissa | Se for falsa |
| --- | --- | --- |
| PR-01 | Um único desenvolvedor, sem equipe, em nível de graduação | O plano já é dimensionado para isso |
| PR-02 | Cerca de 15 horas semanais dedicadas ao TCC: 12 de desenvolvimento e 3 de escrita e atividades acadêmicas | Com menos horas, aplicar o plano de corte da seção 16 já no marco M1 |
| PR-03 | 24 semanas até a banca, ancoradas no fim do período letivo em 24/04/2027 **Alterado em 24/11/2026 (decisão do autor):** a data da banca está a confirmar com o orientador, até 24/04/2027; os marcos foram recalculados na seção 14. | Ao saber a data exata da defesa, recalcular os marcos a partir dela |
| PR-04 | A API da IGDB continua gratuita para uso não comercial, com atribuição visível | Confirmar os termos na tarefa B-07; se mudarem, o MVP roda com um recorte salvo do catálogo |
| PR-05 | Hospedagem e banco em camadas gratuitas, sem cartão de crédito. O domínio da Penumbra, com registro anual, é a única despesa (seção 6, acrescentado em 11/11/2026). **Alterado em 16/11/2026 (B-83):** `penumbraindie.com.br`, registrado no registro.br, por R$ 40 por ano | O ambiente local (PostgreSQL embutido, B-04) é a contingência oficial da demonstração |
| PR-06 | O catálogo recortado tem cerca de 20 mil jogos. **Revisada no M0 (19/10/2026):** a premissa original era "poucos milhares", mas a IGDB tem 130 mil jogos indie; o recorte aprovado (relatório do M0, `docs/m0-relatorio-igdb.md`, seção 8) mantém só jogos com ficha completa e algum sinal de interesse | Reduzir o recorte (por exemplo, por ano de lançamento) até caber no banco gratuito e na memória da API |
| PR-07 | As pesquisas de campo de outubro de 2026 já estão concluídas e entram no TCC como metodologia | Nenhuma nova pesquisa é necessária antes do teste de usabilidade |
| PR-08 | **Regra de prioridade (11/11/2026, decisão do autor):** a partir desta data, toda funcionalidade nova entra como P1 por padrão e só vai para P0 com aprovação explícita do autor. Motivo: os itens P0 acrescentados em 11/11/2026 (B-50, B-80 a B-92 e B-94) somam cerca de 90 h no ponto médio e aproximam o plano do limite da capacidade (seção 13) **Aplicada em 24/11/2026 (D1, decisão do autor):** os itens marcados P0 no plano de evolução do produto aprovado pelo autor nesta data foram aprovados como P0. | Se a regra não for seguida, o recálculo da capacidade da seção 13 mostra o efeito, e o plano de corte da seção 16 é aplicado |

### Decisões herdadas da proposta conceitual

Estas decisões vieram das pesquisas com desenvolvedores e jogadores e não são reabertas aqui: popularidade calibrada pelo usuário, com o equilíbrio como padrão; jogos não lançados no catálogo; país do estúdio como filtro secundário, sem seção própria; idioma e temas como recortes de navegação; critério de indie público, que não exclui um jogo só por ele ter publisher; partida a frio que pede no máximo quatro avaliações; e neutralidade comercial.

**Revisão no M0 (19/10/2026), por decisão do autor:** país do estúdio e cultura retratada passam a ser tratados como diferenciais da plataforma. O país continua como filtro, agora com a IGDB complementada pelo Wikidata, e a cultura retratada ganha navegação própria por coleções curadas (F-24), que deixa de ser P2. As medições que sustentam a decisão estão no relatório do M0, `docs/m0-relatorio-igdb.md`, seção 8.8.

## 4. Requisitos e MVP

**O MVP é o conjunto P0: 29 funcionalidades que permitem a um jogador se cadastrar, informar o próprio gosto, receber recomendações explicadas e escolher o grau de novidade, sobre um catálogo real de jogos independentes.** P1 entra se sobrar capacidade depois do marco M2, sem nunca ser dependência de um P0. P2 é pós-defesa. **Alterado em 24/11/2026 (decisão do autor):** com o plano de evolução do produto, o P0 continua com 29 funcionalidades: saem nove (F-36, F-38, F-39, F-40, F-41, F-42, F-44, F-45 e F-46) e entram nove (F-18, F-19 e F-21, promovidas de P1, e F-47 a F-50, F-57 e F-58, novas). **Alterado em 24/11/2026 (B-134, decisão do autor):** entra a F-61, nova, e o P0 passa a 30 funcionalidades. P3 é o futuro, com a condição que traria cada item de volta.

Complexidade: **B** baixa (até um dia de trabalho), **M** média (alguns dias), **A** alta (uma semana ou mais, com incerteza técnica).

### P0: essenciais para a defesa

| ID | Funcionalidade | Justificativa | Critérios de aceitação | Depende de | Compl. |
| --- | --- | --- | --- | --- | --- |
| F-01 | **Cadastro, login e logout** por e-mail e senha | Recomendação personalizada exige identidade persistente | E-mail único; senha com pelo menos 8 caracteres; senha armazenada só como hash Argon2id; login cria sessão em cookie HttpOnly; logout invalida a sessão no servidor; erros de login com mensagem genérica | — | M |
| F-02 | **Ingestão do catálogo** a partir da IGDB, por linha de comando | O catálogo precisa ser amplo e automático, sem cadastro manual | Importa jogos lançados e por lançar do recorte definido em M0; execução repetida não duplica registros; respeita o limite de requisições; cada execução fica registrada com contagens e erros | F-03, F-04 | A |
| F-03 | **Critério de jogo independente** configurável e documentado | O termo não tem definição única; o critério precisa ser público e testável | Regras em arquivo versionado; publicar um jogo não exclui, nem para grande publisher; jogo desenvolvido, na data de lançamento, por grande empresa ou por estúdio que ela controla (integral ou majoritariamente) é excluído; resultado verificado contra um conjunto de casos reais, com acertos e erros documentados | — | M |
| F-04 | **Vetorização de conteúdo** (TF-IDF) dos jogos | Base da recomendação e da explicação | Cada jogo tem pesos por gênero, tema e palavra-chave, com norma 1; atributos raros ou comuns demais são descartados por limites configuráveis; recálculo idempotente | — | M |
| F-05 | **Busca e navegação do catálogo** por título, gênero, tema e situação (lançado, acesso antecipado ou em breve) | Descoberta não personalizada e porta de entrada sem login | Filtros combináveis; paginação; estado dos filtros na URL; acessível sem login. **Alterado em 03/12/2026 (B-110):** a situação ganhou o valor "acesso antecipado" (`status=early-access`), exclusivo com os outros dois, e a data aparece na precisão gravada (dia, mês, trimestre ou ano; a data "a definir" aparece como "Sem data prevista"). A regra e a medição estão em `docs/ingestao.md`. | F-02 | M |
| F-06 | **Filtros de idioma (português) e país do estúdio** | Idioma pesou cinco vezes mais que país na pesquisa; país fica como recorte secundário | Combináveis com os de F-05; jogos sem o dado não aparecem como "não tem", e sim como "não informado". **Regra de portão (revisada no M0):** idioma segue P0 com 95,5% de cobertura. O país do estúdio vem da IGDB e, na falta dela, do Wikidata (cerca de 50% de cobertura somada); no filtro, cada país só aparece como opção se tiver pelo menos 20 jogos no catálogo | F-05, M0 | M |
| F-07 | **Ficha do jogo** com capa, resumo, gêneros, temas, estúdio, país, situação e link para a página oficial | É onde a recomendação se converte em interesse pelo jogo | Selo "Em breve" para não lançados; link externo abre a página oficial; atribuição à IGDB visível; metadados de página gerados no servidor | F-02 | M |
| F-08 | **Avaliação de 1 a 5 e listas** (favorito, concluído, quero jogar) | Fonte do perfil de preferências | Criar, alterar e remover; só o próprio usuário altera seus dados; alteração reflete na próxima recomendação | F-01, F-07 | M |
| F-09 | **Página de perfil** com avaliações e listas | O usuário precisa ver e corrigir o que alimenta as recomendações | Lista avaliações e listas com acesso à ficha de cada jogo; estados vazios orientam o próximo passo; avatar com as iniciais do nome, sem foto enviada pelo usuário | F-08 | B |
| F-10 | **Partida a frio**: escolha de pelo menos 3 gêneros ou temas e avaliação opcional de até 4 jogos | Sem perfil não há recomendação; 16,7% dos jogadores não avaliariam nenhum jogo | Pode pular a etapa de avaliação; preferências geram recomendações mesmo sem avaliações; aparece no primeiro acesso e pode ser refeita. **Alterado em 11/11/2026 (B-34):** a escolha inclui as etiquetas da comunidade Steam que podem virar prateleira, sem as que dizem o mesmo que um gênero ou tema oferecido, e o mínimo de 3 soma os três grupos (decisão do autor) | F-08, F-11 | M |
| F-11 | **Recomendações personalizadas com motivo** | Núcleo da proposta | Visão geral com a lista principal "Para você", que intercala os interesses do perfil (os gêneros e temas que, juntos, cobrem os jogos de que o jogador gostou) na proporção da cobertura de cada um, e prateleiras "Porque você curte `<atributo>`" para os maiores interesses e "Em breve no seu gosto"; na visão geral, cada jogo aparece uma vez; "ver mais" pagina cada lista até um teto; nenhum jogo já avaliado ou em lista; cada item traz de 1 a 3 atributos que mais contribuíram; mesmo estado gera as mesmas listas; usuário sem perfil é levado à partida a frio. **Corrigido em 03/11/2026 (B-71 e B-72, desvio registrado na seção 12):** era uma lista única com os N mais bem pontuados, em que o gosto dominante do perfil esconde os secundários. **Alterado em 03/11/2026 (B-71):** os interesses eram os de maior peso positivo, na proporção do peso; passaram a ser escolhidos pela cobertura da biblioteca (seção 12, item 4) **Planejado em 24/11/2026 (B-106, B-107, B-109, B-112):** a lista principal passa a ter só jogáveis, com "Em breve no seu gosto" em segundo lugar (D4); o motivo aparece também na visão geral e passa a citar os jogos da biblioteca; "não me interessa" tira o jogo dos candidatos, sem peso no perfil (D3); jogos abaixo do piso de qualidade saem das listas (seção 12). Até cada item ser feito, vale o critério acima. **Feito em 17/12/2026 (B-112):** a lista principal só com jogáveis (lançados e em acesso antecipado), com "Em breve no seu gosto" logo abaixo dela. **Feito em 18/12/2026 (B-109):** jogos abaixo do piso de qualidade saem das listas, e o selo do Fora do óbvio passou a ser "Pérola escondida" (seção 12, regra 1). **Feito em 21/12/2026 (B-106):** o motivo aparece também nas prateleiras da visão geral e cita até 2 jogos curtidos da biblioteca (`reason.anchors`). | F-04, F-08 | A |
| F-12 | **Modo de descoberta**: Populares, Equilibrado e Descobertas | 75% dos jogadores querem equilíbrio ou escolha; nenhum dos lados quer penalização fixa | Padrão Equilibrado; escolha persistida no usuário; trocar o modo muda a lista de forma observável **Planejado em 24/11/2026 (B-113; D5, decisão do autor):** os modos passam a se chamar "Mais conhecidos", "Só pelo seu gosto" e "Fora do óbvio", com uma frase sob o seletor e o efeito na lista; os valores da API (`popular`, `balanced`, `discovery`) não mudam. **Implementado em 28/11/2026 (B-113):** as frases e a linha do efeito estão em `docs/recomendacao.md`. | F-11 | B |
| F-13 | **Página "Como funciona"**: critério de indie, lógica da recomendação e origem dos dados | Transparência é princípio da proposta | Explica o critério em linguagem simples, lista as grandes empresas, os estúdios controlados e as exceções manuais com o motivo e a fonte de cada uma, e descreve como as coleções culturais são curadas; acessível sem login **Planejado em 24/11/2026 (B-25):** a página passa a trazer a regra de neutralidade escrita (nada que um estúdio faça muda pontuação ou ordem), o que cada modo faz, o piso de qualidade e a joia e a origem da situação, das datas e das análises. | F-03 | B |
| F-14 | **Avaliação offline do recomendador** | Resultado mensurável do TCC | Script gera, para perfis simulados, cobertura de catálogo e popularidade média das recomendações em cada modo; resultado exportável em tabela e reproduzível | F-11, F-12 | M |
| F-15 | **Documentação da API e verificação de saúde** | Contrato verificável e monitoramento mínimo | Swagger lista todos os endpoints P0 com exemplos e erros; rota de saúde informa API e banco | — | B |
| F-17 | **Jogos semelhantes** na ficha do jogo | Reaproveita os vetores; é a recomendação de quem chega sem login; mostra a partida a frio do item, alcançando jogos "Em breve" sem histórico. Promovida de P1 a P0 em 11/11/2026 (decisão do autor) | Até 6 jogos, em ordem de cosseno com o jogo da ficha; a lista é a mesma para qualquer visitante, com ou sem login, sem termo de popularidade; nunca inclui o próprio jogo; inclui jogos "Em breve", com o selo; cada item mostra até 3 atributos em comum, pela contribuição de cada um ao cosseno, com os nomes do vocabulário; tamanho da lista e semelhança mínima em `config/recommendation.json`, com justificativa; abaixo do mínimo de itens, a seção não aparece; com o índice indisponível, a ficha abre normalmente, sem a seção; acessível sem login. **Alterado em 11/11/2026 (decisão do autor):** era "com o mesmo modo de popularidade". A lista passa a ser só pelo cosseno (λ = 0), porque é uma propriedade do jogo, cabe em cache, é a mesma que os buscadores indexam e é simples de explicar em "Como funciona". Os jogos da biblioteca de quem está logado não são excluídos: a exclusão é regra só das recomendações pessoais **Planejado em 24/11/2026 (B-118, B-119):** reordenação por diversidade (MMR) e penalidade de tom divergente (seção 12), cada uma só se ganhar no painel julgado por pessoas (B-117). | F-04, F-07 | M |
| F-24 | **Coleções culturais curadas** ("Explore por cultura") | Cultura retratada pesou 33,3% na pesquisa; nenhuma fonte de dados registra a cultura de forma ampla (medido no M0), então a navegação é feita por curadoria transparente. Promovida de P2 a P0 no M0 | Coleções definidas em arquivo versionado, com nome, descrição e jogos aprovados; candidatos sugeridos automaticamente (palavras-chave, resumo e Wikidata) e revisados pelo autor; cada coleção com pelo menos 10 jogos, com destaque para a cultura brasileira; vitrine na página inicial e no catálogo, página da coleção e indicação na ficha do jogo; acessível sem login | F-02, F-07 | M |
| F-26 | **Redefinição de senha por e-mail** | Sem ela, quem esquece a senha perde a conta. Promovida de P2 a P0 em 11/11/2026 (decisão do autor): a plataforma fica pública, e o teste de usabilidade e a banca usam o ambiente de produção. Não toca no congelamento do modelo de recomendação | O pedido responde sempre a mesma mensagem, exista a conta ou não, sem saída rápida para conta inexistente (o envio acontece depois da resposta); limite de pedidos por IP e por e-mail; token aleatório de 32 bytes, com só o SHA-256 dele no banco, como nas sessões; validade de 60 minutos e uso único, e um pedido novo invalida o anterior; link montado a partir do `WEB_ORIGIN`, nunca do cabeçalho `Host`, com o token depois do `#`, para não chegar aos logs do servidor; a página de redefinição usa `Referrer-Policy: no-referrer`; a senha nova segue a regra do cadastro e é gravada com Argon2id; a redefinição encerra todas as sessões, não entra na conta automaticamente (leva ao login) e envia um e-mail avisando que a senha foi alterada; e-mails em português, sem rastreamento de abertura ou clique. Envio pela API HTTP do Resend, com domínio próprio (seção 6). **Acrescentado em 21/11/2026 (B-98):** o link de redefinição e o aviso de senha alterada só vão para endereços confirmados (seção 8, item 7) | F-01 | M |
| F-34 | **"Onde jogar"** na ficha do jogo | O jogador sabe onde o jogo está disponível sem sair da plataforma, e o botão leva direto à página do jogo na loja (princípio 7 da proposta conceitual). Para jogos "Em breve", é o caminho até a lista de desejos. Acrescentada em 11/11/2026 (decisão do autor) | Plataformas com nome curto de exibição (PC, PS5, Switch…), a partir de um mapeamento versionado; um botão por loja com link direto para a página do jogo nela, com o nome da loja sempre visível e ícone só onde as regras de uso da marca permitirem; lojas em ordem fixa e alfabética; plataforma sem link de loja aparece sem link; jogo sem plataforma informada mostra "não informado"; acessível sem login. **Decidido em 11/11/2026 (decisão do autor):** os dados vêm só da IGDB e do id da Steam já gravado, sem API externa nova (a da Steam só conhece a própria loja e Windows, Mac e Linux). Plataforma é onde o jogo roda e loja é onde ele é vendido; o "Site oficial" continua separado. Pela neutralidade, os links são os da IGDB ou o da Steam montado pelo id, sem afiliado, e o link regional fica como a IGDB o registra | F-02, F-07 | M |
| F-35 | **Filtro por plataforma** no catálogo | No questionário, 83,3% jogam no PC, 41,7% no celular, 28,3% no PlayStation, 11,7% no Switch e 8,3% no Xbox: quem não joga no PC precisa filtrar. Acrescentada em 11/11/2026 (decisão do autor): o custo é baixo depois que o dado existe. Pelo mesmo raciocínio do B-75, é navegação e fica fora do núcleo da tese, por isso entra no plano de corte (seção 16) | Combinável com os filtros de F-05 e F-06; parâmetro repetível na URL; só lista plataformas com 20 jogos ou mais, como o filtro de país | F-34 | B |
| F-18 | **Sitemap e robots** para indexação | Ajuda a plataforma a ser encontrada, risco de adesão apontado na pesquisa **Alterado em 24/11/2026 (D1, decisão do autor):** P1 → P0, ampliada pelo B-114 com o SEO das fichas: o buscador é o canal de aquisição mais provável. | Sitemap lista as fichas públicas; atualizado após ingestão **Ampliado em 24/11/2026 (B-114):** título e descrição com o que a ficha responde; dados estruturados schema.org `VideoGame` validados numa amostra de 10 fichas; sitemap também das coleções, sem páginas `noindex`; `robots.txt`; *canonical*; Google Search Console com a primeira medição registrada. | F-07 | B |
| F-19 | **Exclusão da própria conta** e dos dados associados | Minimização de dados (LGPD) **Alterado em 24/11/2026 (D1, decisão do autor):** P1 → P0: com eventos (F-57) e e-mail de produto (F-55), apagar os próprios dados deixa de ser opcional. | Remove usuário, sessões, avaliações, listas e preferências após confirmação **Acrescentado em 24/11/2026 (B-52):** apaga também os eventos (F-57) e, quando o F-55 existir, a inscrição no Radar. **Acrescentado em 25/11/2026 (B-52, decisões do autor):** confirmação pela senha atual, exclusão imediata, aviso por e-mail ao endereço confirmado e contagem das exclusões só pela data. | F-01 | B |
| F-21 | **Ingestão agendada** | Mantém o catálogo atualizado sem ação manual **Alterado em 24/11/2026 (D1, decisão do autor):** P1 → P0: sem ela, a situação dos jogos, as análises e o Radar envelhecem. | Execução periódica no CI com segredos protegidos; falha gera alerta no próprio CI **Acrescentado em 24/11/2026 (B-54):** execução diária à noite; no fim, recarga do índice e, depois do B-102, revalidação das páginas públicas; resumo com os jogos que passaram de "Em breve" a lançados. | F-02 | B |
| F-47 | **Experimentar sem conta** | Todo o valor exige cadastro, confirmação e partida a frio; 55% raramente ou nunca procuram jogos novos e 16,7% não avaliariam nenhum jogo (proposta conceitual). A tese fica visível em menos de um minuto, e o cadastro passa a ser para guardar, e não para ver. Acrescentada em 24/11/2026, P0 com aprovação do autor (D1; B-105) | Rota pública recebe de 3 a 10 escolhas entre jogos do catálogo e gostos (gêneros, temas e etiquetas) e o modo, monta o perfil em memória com o mesmo núcleo e devolve a lista principal (20) com motivo e as duas primeiras prateleiras, sem gravar nada; a lista bate com a de uma conta com o mesmo estado, salvo a ordem dos empatados; "Salvar e ver tudo" leva ao cadastro e grava as escolhas na conta nova; limite por IP, 429 acima dele e 503 com o índice indisponível | B-104; B-103 recomendado; F-57 para medir | M |
| F-48 | **Motivo visível na visão geral e ancorado em jogos** | O recurso mais valorizado na pesquisa (85%) está só no "ver mais": a visão geral são fileiras de capas sem motivo (B-72). O motivo passa a falar a língua do jogador (jogos), e não só a do sistema (etiquetas). Acrescentada em 24/11/2026, P0 com aprovação do autor (D1; B-106) | Cada capa da visão geral com uma linha curta de motivo, com até dois termos, e os selos; para perfil por avaliações, os até dois jogos da biblioteca com maior contribuição `w_i · cos(v_i, v_j)` ("Parecido com Celeste e Hollow Knight"), só de peso positivo e nunca o próprio jogo; perfil só de preferências fica com o motivo por atributos; no "ver mais", o cartão mostra os dois; tempo da visão geral com acréscimo de no máximo 10%. **Feito em 21/12/2026 (B-106):** âncora só de jogo curtido (nota 4 ou mais, ou favorito) com cosseno de 0,5 ou mais; nas prateleiras "Porque você gostou de", a capa mostra os atributos; o palco de "Para você" também mostra o motivo; tempo da visão geral +2,9% a +3,1% (`docs/recomendacao.md`, seção "Motivo ancorado em jogos (B-106)") | F-57 para medir | M |
| F-49 | **Ações no cartão: não me interessa, já joguei, quero jogar** | Para corrigir a lista é preciso abrir a ficha de cada jogo, e o único "não" é nota 1 ou 2, que também afasta o perfil dos atributos do jogo. A lista aprende na hora. Acrescentada em 24/11/2026, P0 com aprovação do autor (D1; B-107) | Ações no cartão da visão geral e do "ver mais"; "não me interessa" só tira o jogo dos candidatos, sem peso no perfil (D3, decisão do autor em 24/11/2026); o jogo dispensado some de todas as listas pessoais na carga seguinte e volta ao desfazer; "já joguei" grava a nota rápida como a da ficha; os jogos semelhantes da ficha não mudam; perfil com a seção "Ocultados"; só o próprio usuário altera os dados | F-09, F-57 | M |
| F-50 | **Análises da Steam na ficha e nos cartões** | Não há sinal de qualidade: um jogo medíocre com as mesmas etiquetas pontua igual a uma joia. O jogador vê a evidência e julga, e o dado é a base do piso de qualidade (seção 12). Acrescentada em 24/11/2026, P0 com aprovação do autor (D1; B-108) | Análises positivas e negativas da Steam pelo PopScore da IGDB, no mesmo endpoint e nos mesmos lotes do "Want to Play", sem fonte nova; escala, cobertura e 20 jogos conferidos à mão antes do código, com a regra escrita antes; "87% positivas em 230 análises da Steam", com atribuição, e "Poucas análises" abaixo de um mínimo; nenhuma requisição de usuário chama IGDB ou Steam (RNF-02). **Alterado em 03/12/2026 (B-108, decisão do autor):** a IGDB reprovou na cobertura (3,2% do catálogo com análises; medição em `docs/ingestao.md`), e as análises vêm da rota da loja da Steam que já traz as etiquetas (`GetItems`), no mesmo lote, sem requisição nova; a ficha, a Linha e o Destaque mostram o número, e a Capa fica sem ele até a medição do B-106 | F-21 | M |
| F-57 | **Instrumentação de produto sem dado pessoal** | Não dá para saber se alguém volta, onde abandona ou se clica nas recomendações; sem isso, o valor para o estúdio continua hipótese e o TCC não tem dado de uso. Absorve o F-16. Acrescentada em 24/11/2026, P0 com aprovação do autor (D1; B-100) | Eventos de uma lista fechada no contrato (página vista, início do "experimentar", primeira recomendação, cadastro, exibição de lista, clique em recomendação, "quero jogar", "não me interessa" e clique de saída por tipo); visitante só com um identificador de visita, hash com sal que troca todo dia; conta pelo id; nenhuma coluna de IP, e-mail ou *user agent*; tipo desconhecido responde 400; a exclusão de conta apaga os eventos dela; relatório com o funil e a taxa de clique por mil exibições, por modo e por lista **Alterado em 25/11/2026 (B-100, decisões do autor):** o visitante fica sem identificador de visita (a visita é a primeira página da aba), e a conta só entra com o consentimento dela; sem ele, nada é gravado enquanto a pessoa está na conta | F-58 | M |
| F-58 | **Política de privacidade e termos de uso** | O site grava e-mail, nome, gostos e biblioteca e vai gravar eventos e mandar e-mails de produto; a LGPD pede dizer o quê, para quê, por quanto tempo e como apagar. Condição para abrir a plataforma a desconhecidos. Acrescentada em 24/11/2026, P0 com aprovação do autor (D1; B-101) | Páginas públicas `/privacidade` e `/termos`, com data de vigência, em linguagem simples: dados coletados, finalidade, base legal de cada uso, provedores, retenção, direitos e como exercê-los; links no rodapé e no cadastro; todo campo com dado pessoal do esquema aparece na política; revisada a cada item que grave dado novo; não substitui orientação jurídica. **Implementado em 24/11/2026 (B-101):** fontes, inventário, bases legais, transferência internacional e riscos em `docs/privacidade.md` | — | B |
| F-61 | **Mídia na ficha do jogo**: capturas, arte de destaque e trailer | A ficha só com a capa não ajuda o jogador a se interessar pelo jogo; ver o jogo é o passo antes de pô-lo em "quero jogar". Acrescentada em 24/11/2026, P0 com aprovação do autor (B-134). **Desvio registrado em 24/11/2026:** não estava nos requisitos nem no plano de evolução do produto; entra porque a ficha precisa estar completa antes do teste de usabilidade (B-44) | Galeria de capturas com ampliação acessível pelo teclado; arte como fundo de destaque; trailer com miniatura e player carregado só no clique (`youtube-nocookie.com`); o banco guarda só os ids, e as imagens vêm direto da CDN da IGDB, sem o otimizador da Vercel; sem mídia, a ficha fica como hoje; cobertura medida antes, com as regras aprovadas pelo autor; política de privacidade atualizada antes do deploy | F-07 | M |

### P1: importantes, mas negociáveis

| ID | Funcionalidade | Justificativa | Critérios de aceitação | Depende de | Compl. |
| --- | --- | --- | --- | --- | --- |
| F-16 | **Registro de cliques de saída** para a página oficial | Único indicador do benefício ao estúdio **Absorvido em 24/11/2026 pelo F-57 (P0, decisão do autor):** os cliques de saída passam a ser um tipo de evento da instrumentação de produto. | Cada clique gera um evento com jogo e data; usuário opcional; relatório por jogo | F-07 | B |
| F-20 | **Edição de perfil**: nome de exibição e troca de senha | Manutenção básica da conta | Troca de senha exige a senha atual e encerra as outras sessões | F-01 | B |
| F-39 | **Convite para a lista de desejos da Steam** | O jogador não precisa manter duas listas à mão, e cada "quero jogar" de um jogo "Em breve" pode virar uma lista de desejos real para o estúdio, no momento de maior necessidade dele (proposta conceitual, seção 7). Acrescentada em 11/11/2026 (decisão do autor): é a ligação mais direta da plataforma com o benefício para os estúdios; nas entrevistas da BGS, 4 dos 6 jogos estavam em pré-lançamento, e 78,3% dos jogadores usam lista de desejos para jogos não lançados. Substitui a adição direta à lista da Steam, descartada (abaixo, junto do F-30 e do F-31) **Alterado em 24/11/2026 (decisão do autor):** P0 → P1: baixo custo e valor direto para o estúdio; o clique passa a ser medido como saída do tipo "lista de desejos" (F-57). | Depois de marcar "quero jogar" num jogo com id da Steam, a ficha mostra "Adicionar também à lista de desejos na Steam", com link para a página do jogo na loja; funciona com ou sem conta Steam vinculada; não aparece para jogos sem id da Steam, nem quando o jogo já tem nota ou está em "concluídos"; o link é a página web da loja, não o protocolo `steam://`, que não faz nada sem o aplicativo da Steam instalado | F-08, F-34 | B |
| F-40 | **Demo na Steam** | Para estúdios em pré-lançamento, a demo é a principal ferramenta para juntar listas de desejos: o Steam Next Fest, citado pela E6 nas entrevistas da BGS, é feito de demos. Para o jogador, é experimentar sem pagar, o que também conversa com a barreira do preço (16,7% no questionário). Acrescentada em 11/11/2026 (decisão do autor) **Alterado em 24/11/2026 (decisão do autor):** P0 → P1, sem depender do preço (F-36): a atualização passa a ser pela ingestão agendada (F-21); a demo deixa um jogo "Em breve" jogável hoje e entra na lista principal e no Radar (F-55). | Selo "Demo" na ficha e nos cartões do catálogo e do "ver mais", ao lado dos selos "Em breve" e "Pouco conhecido"; botão "Jogar a demo na Steam" no "Onde jogar" (F-34), com link para a página do jogo na loja; atualizado na rodada diária, e a demo removida na Steam some na rodada seguinte; nenhuma requisição de usuário consulta a Steam. **Decidido em 11/11/2026 (decisão do autor):** a fonte é só a Steam, porque a IGDB não registra demos; o link é a página da loja, e não o protocolo `steam://install/`, que exige o aplicativo e começaria o download sem a pessoa ver a página (`docs/precos.md`, seção 6) | F-34, F-36 | M |
| F-44 | **Página do estúdio** | É o recurso mais voltado aos estúdios: um lugar que mostra o conjunto do trabalho de cada um, com os jogos "Em breve" em destaque (pedido de E1 e E4 de comunicar do que o trabalho do estúdio trata). Também ajuda a chegada por buscadores. É o ponto de partida da "Área do estúdio" (F-23, P2). Acrescentada em 11/11/2026 (decisão do autor) **Alterado em 24/11/2026 (decisão do autor):** P0 → P1: liga ao canal do estúdio (F-59) e entra no sitemap (F-18). | Página pública em `/estudios/<slug>` com nome, logotipo, país (com link para o filtro do catálogo), ano de fundação, site e descrição da IGDB, cada um só quando informado; jogos do catálogo com "Em breve" primeiro, depois os lançados do mais recente ao mais antigo, separados em "Desenvolvidos" e "Publicados" quando houver os dois; cartões com os mesmos selos e informações do catálogo; links na ficha; bloco "Estúdios" na busca do catálogo; acessível sem login, com metadados gerados no servidor. **Decidido em 11/11/2026 (decisão do autor):** os dados que faltam vêm da IGDB pela mesma consulta de jogos, sem requisição nova; publicadoras também ganham página; a descrição da IGDB aparece em inglês, com atribuição, como os resumos; o país é o da IGDB no `Company` e, na falta dele, o dos jogos que o estúdio desenvolveu quando todos concordam, senão "não informado", sempre com a fonte; só jogos do catálogo; a busca global no cabeçalho fica para a designer | F-02, F-05, F-07 | M |
| F-51 | **Preferências de descoberta: português e plataformas** | Português pesa bastante para 33,3% dos jogadores, e quem joga só no Switch ou só em português recebe recomendações que não pode usar. Acrescentada em 24/11/2026, P1 (B-115) | Preferências na conta ("só jogos com português", "minhas plataformas" e "incluir 'Em breve' na lista principal"); o filtro age nos candidatos, antes das listas e dos tetos; com "só português", nenhum item de nenhuma lista sem português; regra para idioma "não informado" decidida e registrada; as mesmas preferências viram filtro padrão do catálogo, que dá para desligar; sem preferências, as listas não mudam. Com o F-54, substitui o F-45 | F-34, F-35; B-112 | M |
| F-52 | **Perfil de gosto visível e editável** | O perfil calculado é invisível; quem discorda de uma prateleira só corrige dando nota a jogos. É a transparência aplicada ao perfil, e não só ao item. Acrescentada em 24/11/2026, P1 (B-116) | No perfil, os interesses que viraram prateleira e os 10 atributos de maior peso, cada um com "mais", "menos" e "ocultar"; fatores fixados antes de medir; "ocultar" tira dos candidatos os jogos com o atributo; o ajuste vale na carga seguinte e pode ser desfeito; sem ajustes, as listas não mudam | F-49 | M |
| F-53 | **Referências fora do catálogo para dizer o gosto** | O gosto só pode ser dito com indies do catálogo, e quem não jogou indie no período deu as notas mais altas à proposta (77,3% entre 4 e 5). Acrescentada em 24/11/2026, P1 (B-120) | Conjunto de referência com os N jogos mais populares fora do recorte, com papel próprio, fora do catálogo e do índice de candidatos; só nas buscas da partida a frio, do "experimentar" e do perfil, com o rótulo "fora do recorte indie", e aceitam nota; nenhum aparece em lista, semelhantes ou catálogo; medido com 2 mil e 5 mil jogos antes de decidir N (D7, decisão do autor em 24/11/2026); critério indie e coleções intactos | F-47 | A |
| F-54 | **"Combina comigo" no catálogo e na ficha** | Filtro e recomendação vivem separados: não dá para pedir "os jogos de Switch com português que mais combinam comigo". Acrescentada em 24/11/2026, P1 (B-121) | Ordenação "Combina comigo" no catálogo para quem tem perfil: os ids que passam nos filtros, pontuados pelo índice com o modo do usuário; na ficha, "Combina com você porque…", com os atributos e a âncora; sem perfil, a opção não aparece; teto de ids por consulta. Com o F-51, substitui o F-45 | F-48, F-51 | M |
| F-55 | **Radar semanal por e-mail** | 55% raramente ou nunca procuram jogos novos, e o risco de esquecer o site apareceu espontaneamente na pesquisa. Um ritmo fixo cria hábito sem depender de memória, e o pré-lançamento ganha um aviso entre lojas. Absorve o aviso de lançamento por e-mail do F-29. Acrescentada em 24/11/2026, P1 (B-123) | E-mail semanal em dia fixo, com opt-in explícito, desligado por padrão, e descadastro em um clique, sem login; só para endereço confirmado; jogos de "quero jogar" que lançaram, entraram em acesso antecipado ou ganharam demo, até 5 "Em breve" novos no gosto, com motivo, e até 3 joias jogáveis; sem rastreamento de abertura ou clique; sem novidade, não envia; envio escalonado dentro do limite diário do provedor | F-21, F-57, F-58; B-110 | A |
| F-56 | **Calendário pessoal de lançamentos** | "Em breve no seu gosto" não diz quando. Dá um motivo de volta perto das datas e uma vitrine de pré-lançamento por afinidade, e não por repercussão. Acrescentada em 24/11/2026, P1 (B-124) | Próximos 90 dias, com os jogos de "quero jogar" e "Em breve no seu gosto" por mês, só com data de precisão de dia ou mês; "sem data" numa seção à parte; datas na precisão gravada; jogo lançado sai na ingestão seguinte | B-110 | M |
| F-59 | **Canal do estúdio: inclusão e correção** | O jogo sem sinal de interesse fica de fora por construção (o POPAPOM foi excluído assim no M0, `docs/m0-relatorio-igdb.md`), e o estúdio não tem como pedir inclusão nem corrigir dado. Absorve a sugestão de jogo ausente (F-22). Acrescentada em 24/11/2026, P1 (B-125) | Página "Para estúdios" com o critério público e como corrigir os dados na IGDB; formulário com o link da IGDB e um contato, para uma fila com aviso ao autor; a inclusão aprovada vira exceção manual pública do critério, com motivo e fonte, e só inclui, nunca dá peso; "Reportar erro" na ficha; limite contra envio em massa | F-58; F-44 ajuda | M |

**Descartado, com motivo: adicionar à lista de desejos da Steam pela plataforma (11/11/2026, decisão do autor).**

- O vínculo da conta Steam (F-31, B-66) usa o OpenID 2.0 da Steam, que só entrega o SteamID. Ele prova a identidade, mas não dá à plataforma nenhuma permissão para agir na conta da Steam.
- O OAuth da Steam é documentado no Steamworks, para publicadoras, com permissões de outros recursos (Steam Cloud, Workshop). Não há permissão de lista de desejos para um site de terceiros.
- O único caminho técnico seria usar os cookies de sessão da Steam do usuário, o que exigiria que ele entregasse a sessão à plataforma. Está fora de questão por segurança (seção 8) e contraria a orientação da própria Steam de nunca entregar credenciais a sites de terceiros.
- A sincronização entre as listas fica num sentido só: da Steam para a plataforma, pela importação (F-30, B-67). No sentido contrário, o substituto é o convite para a lista de desejos da Steam (F-39, B-89).

### P2: pós-defesa

| ID | Funcionalidade | Justificativa |
| --- | --- | --- |
| F-22 | Sugestão de jogo ausente pela URL da loja, com moderação | Pedido de desenvolvedores; jogos pequenos e por lançar podem faltar nas bases **Absorvida em 24/11/2026 pelo F-59 (P1, decisão do autor).** |
| F-27 | Recomendação híbrida com embeddings semânticos | Evolução opcional, condicionada à avaliação da seção 12 **Alterado em 24/11/2026 (decisão do autor):** continua P2, como o experimento do B-130, que só entra se ganhar do TF-IDF no painel julgado por pessoas (B-117). |
| F-29 | Avisos de lançamento de jogos acompanhados, inclusive "Seguir estúdio" (acrescentado em 11/11/2026) | Depende de e-mail ou notificação; o canal de e-mail passa a existir com o B-81 **Alterado em 24/11/2026 (decisão do autor):** o aviso de lançamento por e-mail passa para o Radar (F-55, P1); o F-29 fica com o "Seguir estúdio" (B-132). |

**Movidas para P2 ou acrescentadas em 24/11/2026 (decisão do autor), com os critérios definidos antes.** A condição de entrada de cada uma está na seção 15.

| ID | Funcionalidade | Justificativa | Critérios de aceitação | Depende de | Compl. |
| --- | --- | --- | --- | --- | --- |
| F-31 | **Vínculo da conta Steam** à conta da plataforma | Abre a importação de dados da Steam sem criar outra conta **Alterado em 24/11/2026 (decisão do autor):** P1 → P2, com o F-30. | O usuário logado vincula pelo login da própria Steam (OpenID 2.0), sem que a plataforma veja a senha; só o Steam ID e a URL do avatar público são guardados; um Steam ID vincula a uma única conta; o vínculo pode ser desfeito, e desfazê-lo apaga os dois | F-01 | M |
| F-30 | **Importação da wishlist da Steam** para alimentar a recomendação | Reduz a partida a frio: o jogador chega com os interesses que já declarou na Steam **Alterado em 24/11/2026 (decisão do autor):** P1 → P2; entra depois do F-53, porque a lista de desejos da Steam traz jogos fora do recorte. | Com a conta vinculada (F-31), importa a wishlist para a lista "quero jogar"; mostra quantos jogos foram importados e quantos ficaram de fora por não serem indie ou não estarem no catálogo; quando a Steam devolve a lista vazia, avisa que a wishlist pode estar privada e explica como deixar os detalhes de jogos públicos, porque a Steam não distingue lista privada de lista vazia; repetir a importação não duplica; a importação só acrescenta jogos ao "quero jogar" e nunca remove, e tirar um jogo da lista da Steam não apaga nada na plataforma (decisão do autor, 11/11/2026: a lista daqui é do jogador, e uma remoção silenciosa o confundiria; para trazer o que entrou depois na Steam, ele reimporta) | F-31, F-08 | M |
| F-36 | **Preço na Steam** na ficha do jogo | O preço foi citado como barreira por 16,7% dos jogadores. A plataforma não muda o preço, mas tira um passo de quem já tem interesse e mostra promoções. Acrescentada em 11/11/2026 (decisão do autor) **Alterado em 24/11/2026 (decisão do autor):** P0 → P2. Preço é terreno da loja, e a rodada diária exige operação diária numa instância gratuita; entra quando a ingestão agendada (F-21) estiver em produção e o teste de usabilidade apontar falta de preço. | Preço atual em reais, preço original e desconto da Steam Brasil, com "Preço na Steam Brasil em `<data da coleta>`"; "Gratuito" para jogos gratuitos; nada para jogos "Em breve" ou sem id da Steam; ao lado do botão da Steam no "Onde jogar" (F-34); só loja oficial, sem afiliado; nenhuma requisição de usuário consulta a Steam. **Decidido em 11/11/2026 (decisão do autor):** a fonte é a mesma rota da Steam das etiquetas, coletada em lote; nunca keyshops, que muitas vezes não pagam o estúdio; sem "média de preço"; o menor preço fica para a Fase B (F-37). Decisões e análise em `docs/precos.md` | F-34 | M |
| F-38 | **Filtro "Em promoção"** no catálogo | Mostra as promoções a quem navega. Acrescentada em 11/11/2026 (decisão do autor): é navegação, por isso entra no plano de corte com os outros filtros (seção 16) **Alterado em 24/11/2026 (decisão do autor):** P0 → P2, com o F-36, pelo mesmo motivo. | Mostra os jogos com desconto maior que zero na última coleta; combinável com os outros filtros; estado na URL | F-36 | B |
| F-41 | **Filtro "Com demo"** no catálogo | Leva quem quer experimentar antes de comprar aos jogos com demo. Acrescentada em 11/11/2026 (decisão do autor): é navegação, por isso entra no plano de corte com os outros filtros (seção 16) **Alterado em 24/11/2026 (decisão do autor):** P0 → P2; entra depois do F-40. | Combinável com os outros filtros; estado na URL | F-40 | B |
| F-46 | **Filtro por período de lançamento** | Encontrar lançamentos recentes ou de uma época. Acrescentada em 11/11/2026, P0 com aprovação explícita do autor (regra de prioridade, PR-08) **Alterado em 24/11/2026 (decisão do autor):** P0 → P2; entra depois do B-110 e usa a precisão de data gravada por ele. | Faixa de anos (De / Até) e atalhos de recentes ("últimos 30 dias", "últimos 6 meses", "últimos 12 meses") no catálogo e nas listas de recomendação; combinável com os outros filtros; estado na URL; jogos sem data ficam de fora com o filtro ativo; atalhos só para jogos lançados com data exata. **Decidido em 11/11/2026 (decisão do autor):** data específica e mês/ano foram descartados, porque na IGDB a data de muitos jogos "Em breve" só tem precisão de ano ou trimestre e a ingestão grava um dia exato sem guardar a precisão; o ano é confiável mesmo nessas datas. As opções de ano vão do primeiro ao último ano do catálogo (nas listas, da lista) | F-05 | B |
| F-60 | **Relatório público do estúdio** | O estúdio não sabe se a plataforma o ajuda; a afinidade explicável é o ativo exclusivo da plataforma. Acrescentada em 24/11/2026, P2 (B-127) | Por jogo, mensal: exibições em listas, "quero jogar", cliques de saída por loja e as etiquetas mais comuns no perfil de quem salvou; página ligada à do estúdio, e não à ficha do jogador; nenhum número abaixo de 10 e nenhum dado individual; os números conferem com o relatório do F-57; entra com 200 contas ativas no mês | F-57, F-44 | M |

### P3: futuro

**Acrescentado em 24/11/2026 (decisão do autor):** ideias válidas que não entram no ciclo atual. A condição que traria cada uma de volta está na seção 15 (Bloco 3).

| ID | Funcionalidade | Justificativa | Critérios de aceitação | Depende de | Compl. |
| --- | --- | --- | --- | --- | --- |
| F-32 | **Login com Google** | Cadastro sem criar outra senha **Alterado em 24/11/2026 (decisão do autor):** P1 → P3: não muda a descoberta; volta se o funil (F-57) mostrar abandono no cadastro. | Entrar e cadastrar pelo Google (OpenID Connect, com `state` e PKCE); e-mail verificado pelo Google igual ao de uma conta existente vincula as duas; conta criada pelo Google não tem senha, e os limites de tentativas de login não se aplicam a ela; a sessão depois do login é a mesma do login com senha; a URL da foto da conta Google é guardada como avatar | F-01 | M |
| F-42 | **Sortear jogo de uma lista de recomendações** | A barreira mais citada no questionário para experimentar jogos independentes foi "não fico sabendo deles ou não sei qual escolher" (45%); o sorteio ataca a segunda metade dela, escolher entre listas longas. 45% dos respondentes raramente procuram jogos novos ativamente. **Ressalva:** a ideia de um "Surpreenda-me" apareceu nas entrevistas da BGS, mas foi introduzida pelo entrevistador (E2) e reaparece na fala da E5; a análise das entrevistas a trata como indução, e ela não é citada como pedido espontâneo dos desenvolvedores. Acrescentada em 11/11/2026 (decisão do autor) **Alterado em 24/11/2026 (decisão do autor):** P0 → P3. Excesso de escolha se resolve melhor com menos itens, mais bem explicados (F-48 e a lista principal só com jogáveis); volta se o teste de usabilidade mostrar que as pessoas travam diante de listas longas mesmo com motivo. | Botão "Sortear" no cabeçalho de cada prateleira da visão geral, ao lado do "Ver mais", e no topo da página do "ver mais"; sorteio entre os N primeiros da lista, sem repetir, e, ao acabar, embaralha de novo e avisa; um jogo por vez, como uma carta: capa, nome, motivo da recomendação, selos ("Em breve", "Pouco conhecido", "Demo") e preço da Steam quando houver; ações "Sortear outro" (também pela tecla de espaço), "Anterior", "Quero jogar", "Ver ficha" (ao voltar, continua de onde parou), contador ("12 de 50") e "Voltar à lista"; sequência reproduzível pela semente na URL; uma requisição por sessão de sorteio, nenhuma por jogo sorteado; acessível: cada jogo novo anunciado ao leitor de tela (`aria-live`), tudo pelo teclado e sem animação com "reduzir movimento". **Decidido em 11/11/2026 (decisão do autor):** N em `config/recommendation.json`, com valor inicial 50, porque sortear a lista inteira traria jogos de páginas em que a afinidade já caiu muito; o "Quero jogar" usa a rota de listas que já existe, e "Não tenho interesse" fica de fora, porque seria um sinal novo no perfil; o embaralhamento acontece no navegador, porque a visão geral já está no limite da instância gratuita (RNF-03) | F-11, F-08 | M |
| F-43 | **Sortear no catálogo** com os filtros atuais | Funciona sem login e serve a quem chega pelo buscador e ainda não tem recomendações (risco de adesão da proposta conceitual, seção 13). Acrescentada em 11/11/2026 (decisão do autor) **Alterado em 24/11/2026 (decisão do autor):** P1 → P3, pelo mesmo motivo do F-42. | A API sorteia um jogo entre os que passam nos filtros da URL; botão "Sortear" na página do catálogo, que abre a ficha do sorteado; acessível sem login | F-05 | B |

| ID | Funcionalidade | Justificativa |
| --- | --- | --- |
| F-23 | Área do estúdio para descrever os próprios jogos | Pedido de desenvolvedores; exige verificação de identidade **Alterado em 24/11/2026 (decisão do autor):** P2 → P3: o F-59 cobre o essencial sem verificação de identidade; volta se estúdios pedirem para editar a própria página. |
| F-25 | Recursos de comunidade: perfis públicos e listas compartilhadas | Pedido de desenvolvedores; só faz sentido com base de usuários **Alterado em 24/11/2026 (decisão do autor):** P2 → P3; volta com base ativa que justifique moderação. |
| F-28 | Filtragem colaborativa | Exige volume de interações que o MVP não terá **Alterado em 24/11/2026 (decisão do autor):** P2 → P3 (B-133); volta com 300 usuários com 5 ou mais jogos de peso positivo, como sinal secundário e sempre com motivo. |
| F-33 | Foto de perfil enviada pelo usuário | Personalização; exige armazenamento de objetos e não contribui para a descoberta **Alterado em 24/11/2026 (decisão do autor):** P2 → P3: não contribui para a descoberta. |
| F-37 | Preços em outras lojas e menor preço histórico completo, e as prateleiras "Em promoção no seu gosto" e "Com demo no seu gosto" | Completa o F-36 e o F-40; exige fonte externa cujos termos permitam um site público (`docs/precos.md`); as prateleiras são regras novas de prateleira, fora do congelamento do modelo. Acrescentada em 11/11/2026 (decisão do autor), com a prateleira de demos acrescentada no mesmo dia (B-90) **Alterado em 24/11/2026 (decisão do autor):** P2 → P3: não contribui para a descoberta. |

### Descartadas em 24/11/2026

| ID | Funcionalidade | Justificativa | Critérios de aceitação | Depende de | Compl. |
| --- | --- | --- | --- | --- | --- |
| F-45 | **Filtros nas listas de recomendação** | Ajudam a escolher dentro de uma lista longa sem mudar a recomendação. Acrescentada em 11/11/2026, P0 com aprovação explícita do autor (regra de prioridade, PR-08) **Descartada em 24/11/2026 (decisão do autor):** substituída pelo F-51 (filtros no índice, antes do teto) e pelo F-54 ("Combina comigo" com os filtros do catálogo), com menos código e sem o limite do teto. | Na página do "ver mais", os filtros de gênero, tema, etiqueta, situação, plataforma, em promoção, com demo, português, país do estúdio e período recortam os jogos da lista até o teto (100 na principal, 200 nas prateleiras), mantendo a ordem; opções e contagens só do que existe na lista, atualizadas na combinação, e grupo com menos de 2 opções escondido; "X de N jogos desta lista"; estado na URL; o sorteio respeita os filtros ativos. **Decidido em 11/11/2026 (decisão do autor):** só no "ver mais", e não na visão geral, que tem até 10 listas e já passa de 1 s em parte das medições em produção (RNF-03); os componentes são os do catálogo, e os dados fora do índice vêm de uma consulta ao banco por requisição, só para os ids da lista. Filtrar antes do teto fica para a Fase B (seção 15) | F-11, F-34, F-36, F-38, F-40, F-41, F-42, F-46 | M |

### Requisitos não funcionais

| ID | Requisito | Como verificar |
| --- | --- | --- |
| RNF-01 | **Segurança**: senhas em Argon2id, cookies HttpOnly + Secure + SameSite=Lax, verificação de origem em requisições que alteram estado, limite de tentativas no login, cabeçalhos de segurança, validação de toda entrada | Testes e2e de autenticação e revisão da lista da seção 8 antes do congelamento |
| RNF-02 | **Independência da fonte externa**: nenhuma requisição de usuário depende da IGDB nem da Steam, inclusive para preços. **Ampliado em 11/11/2026 (B-86):** os preços são coletados em lote e gravados no banco, e a API só lê do banco | Demonstração com credenciais da IGDB removidas |
| RNF-03 | **Desempenho perceptível**: catálogo e recomendações respondem sem espera perceptível na demonstração **Planejado em 24/11/2026 (B-102, B-103, B-126):** páginas públicas servidas de cache, sem esperar a API; a hospedagem sem hibernação está em decisão (D2, pendente de uma avaliação financeira do autor). **Implementado em 25/11/2026 (B-102):** as páginas públicas saem do cache de dados do Next sem esperar a API; a primeira resposta com a API fria, antes e depois, está em `docs/cache.md`. | Medir e registrar o tempo de resposta com o catálogo real em M2; investigar se a resposta não for imediata. Sem meta numérica arbitrária. **Registrado em 10/11/2026 (B-79):** o critério de p95 fim a fim abaixo de 1 s, adotado desde o B-76, é atendido no "ver mais" e não na visão geral, que passa de 1 s em 3 de 6 linhas, com 6% a 8% das chamadas acima de 900 ms. Por decisão do autor, fica como limitação da instância gratuita (causa provável: a cota de 0,1 de CPU, hipótese sem o log do Render), com a visão geral pronta por usuário como trabalho futuro (Fase B) e, para a defesa, instância paga ou demonstração local (seção 12). **Registrado em 30/11/2026 (B-105, decisão do autor):** a prévia do "experimentar" também passa de 1 s no p95 em produção (1,0 a 1,5 s fora do cache, pela Vercel; 33 ms de mediana no processo local) e fica como limitação da instância gratuita, mantida no B-103 por limitação financeira do autor. Calcular só o que a prévia mostra ganhou cerca de 3% no local, e o perfil de CPU pôs o tempo nas passadas lineares sobre o catálogo inteiro; reescrever essas passadas fica como possibilidade futura, sem item (`docs/recomendacao.md`) |
| RNF-04 | **Manutenibilidade**: TypeScript estrito, lint e formatação automáticos, CI verde para integrar | Hook de pre-commit e pipeline bloqueiam violações |
| RNF-05 | **Acessibilidade básica**: HTML semântico, rótulos em formulários, contraste e navegação por teclado nos fluxos P0 | Checagem manual e com a auditoria de acessibilidade do navegador nos fluxos P0 |
| RNF-06 | **Dados e termos de uso**: atribuição à IGDB, uso não comercial, coleta apenas de e-mail e nome de exibição. **Acrescentado em 11/11/2026 (F-26):** o e-mail do usuário passa a ser processado também pelo provedor de envio, só para os e-mails da conta **Planejado em 24/11/2026 (B-100, B-101, B-123):** eventos de uso sem IP, e-mail nem *user agent* e o Radar por e-mail, com opt-in; a política de privacidade (F-58) descreve cada uso antes de qualquer coleta nova. **Alterado em 24/11/2026 (B-101):** a política em `/privacidade` lista todo dado guardado, e um teste da API falha quando o schema ganha um campo pessoal fora do inventário (`docs/privacidade.md`). **Alterado em 25/11/2026 (B-100):** os eventos de uso não guardam IP, e-mail, navegador nem identificador de visita; os de quem está sem conta são anônimos, e os da conta dependem do consentimento dela. | Revisão antes da implantação pública |
| RNF-07 | **Observabilidade mínima**: logs estruturados com identificador de requisição; histórico de ingestões | Log de uma requisição rastreável ponta a ponta; tabela de execuções de ingestão |

## 5. Arquitetura

**Monólito modular: uma única API NestJS dividida em módulos por domínio, um frontend Next.js e um banco PostgreSQL, com a ingestão rodando como processo separado que reaproveita o mesmo código.** Os diagramas de contexto, arquitetura e fluxo de dados estão na seção 11.

### Por que monólito modular

Um único desenvolvedor, um único banco e um domínio pequeno não justificam microsserviços: eles multiplicariam implantação, observabilidade e contratos sem ganho real. O monólito modular dá as fronteiras que importam — cada módulo tem seus controllers, serviços e repositórios, e só expõe o que outros módulos precisam — e permite extrair um módulo no futuro, se um dia for necessário.

### Monorrepositório (obrigatório)

Um único repositório com *workspaces* do pnpm:

```
/
├─ apps/
│  ├─ api/          NestJS: API REST e aplicação de ingestão
│  └─ web/          Next.js: interface
├─ packages/
│  └─ contracts/    schemas Zod e tipos compartilhados
├─ scripts/db.mjs       PostgreSQL local (pnpm db:start / db:stop)
├─ tsconfig.base.json
└─ pnpm-workspace.yaml
```

| Critério | Monorrepositório | Repositórios separados |
| --- | --- | --- |
| Contratos entre frontend e backend | Um único pacote de schemas, importado pelos dois lados | Duplicação ou publicação de pacote |
| Lint, formatação e hooks | Uma configuração | Uma por repositório |
| CI | Um pipeline que testa tudo junto | Pipelines separados, mudanças cruzadas em dois PRs |
| Implantação | Cada app aponta para sua pasta | Natural |
| Custo | Configurar o pacote compartilhado para os dois builds | Nenhum custo de configuração |

Para um desenvolvedor só, o contrato único e o pipeline único pesam mais que o custo inicial de configuração, que fica isolado na tarefa B-01. Ferramentas de orquestração de monorrepositório, como Turborepo, são **opcionais**: os scripts do pnpm bastam no tamanho deste projeto.

### Módulos da API

| Módulo | Responsabilidade | Expõe para outros módulos |
| --- | --- | --- |
| `AuthModule` | Cadastro, login, logout, sessões, guard de autenticação | `SessionAuthGuard`, decorators `@Public()` e `@CurrentUser()` |
| `UsersModule` | Dados do usuário e modo de descoberta | `UsersService` |
| `CatalogModule` | Busca, filtros, ficha do jogo, listas de gêneros e temas, coleções culturais | `CatalogRepository` (leitura) |
| `LibraryModule` | Avaliações, listas e preferências de partida a frio | `LibraryRepository` (leitura) |
| `RecommendationModule` | Índice de conteúdo em memória, pontuação, explicação e `GET /recommendations`; usa o `CatalogModule` para o resumo dos jogos e os nomes em português | `ContentIndexService` (estado do índice, para a rota de saúde) |
| `IngestionModule` | Cliente IGDB, mapeamento, critério indie, TF-IDF, execução | — (só carregado pela aplicação de ingestão) |
| `HealthModule` | Saúde da API e do banco | — |
| `PrismaModule` | Cliente Prisma único e configurado | `PrismaService` |

### Duas entradas, o mesmo código

A API sobe com `NestFactory.create` e carrega todos os módulos, menos o de ingestão. A ingestão é uma **aplicação standalone** do Nest (contexto de aplicação sem servidor HTTP), executada por linha de comando, que carrega `IngestionModule` e `PrismaModule`. Assim, a rotina pesada de ingestão nunca disputa recursos com as requisições dos usuários, e a API não precisa conhecer credenciais da IGDB. Ao fim de uma ingestão, a API recarrega o índice de conteúdo na próxima inicialização ou por um endpoint interno protegido por segredo de ambiente.

### Frontend e mesma origem

O Next.js usa o App Router. Páginas públicas (catálogo, ficha, "Como funciona") são Server Components, que buscam dados no servidor e geram metadados para buscadores. Interações (avaliar, listas, modo, formulários) são Client Components. O navegador chama sempre `/api/*` no próprio domínio do frontend, e um *rewrite* do Next.js repassa a chamada para a API. Isso mantém o cookie de sessão como cookie primeiro (*first-party*), sem depender de cookies entre domínios, que navegadores restringem cada vez mais.

O estado da sessão vem de `GET /api/auth/me` e fica no cache do TanStack Query, compartilhado por todos os componentes que precisam dele (cabeçalho, páginas de conta). Não há um contexto de autenticação à parte: ele seria uma segunda cópia do mesmo estado. Entrar e cadastrar gravam o usuário devolvido pela API direto no cache; sair limpa o cache. Os formulários usam react-hook-form com os schemas de `packages/contracts`, e os erros da API voltam ao campo a que se referem. Depois de entrar, o visitante segue para o `?next=` da URL, aceito só se for um caminho deste site.

O catálogo (`/catalogo`, B-23) é um Server Component cuja URL é o único estado. Os parâmetros têm os mesmos nomes da API (`q`, `genre`, `theme`, `status`, `portuguese`, `country`, `sort`, `page`) e são validados com o `GameSearchQuerySchema` antes da chamada; uma URL inválida mostra o problema em vez de erro. No servidor, o cliente HTTP chama a API direto pelo `API_URL`, sem passar pelo *rewrite*, e as quatro leituras (jogos, gêneros, temas e países) saem em paralelo. Os filtros são um formulário GET com o `<Form>` do Next: sem JavaScript, é um formulário comum; com JavaScript, navega sem recarregar. Enviar o formulário volta para a página 1. As capas vêm da CDN da IGDB em `t_cover_small_2x`, com `next/image` em modo `unoptimized` (carregamento sob demanda, sem o otimizador da Vercel). O rodapé de todas as páginas traz a atribuição à IGDB (RNF-06).

A ficha do jogo (`/jogos/[slug]`, B-24) também é um Server Component. O título, a descrição (o resumo cortado em cerca de 160 caracteres) e as tags Open Graph com a capa grande saem no HTML inicial; a página e os metadados dividem a mesma chamada à API, envolvida em `cache()` do React. Gêneros, temas e país levam ao catálogo já filtrado, o português aparece em destaque com a distinção entre "sem português" e "idiomas não informados" (F-06), e a página oficial e a página do jogo na IGDB abrem em nova aba. Jogo inexistente ou fora do catálogo responde com o status HTTP 404 e `noindex`; por isso o segmento não tem `loading.tsx`, que faria a resposta começar em streaming e o 404 sair com status 200. O resumo vem da IGDB em inglês: traduzi-lo exigiria um serviço externo ou IA generativa, fora do MVP. **Alterado em 27/11/2026 (B-114):** o título responde o que a ficha mostra ("<Nome>: tem português? Onde jogar e jogos parecidos"), a descrição deixa o resumo em inglês e é montada em português com o suporte ao português e as plataformas, e a ficha leva o *canonical* e os dados estruturados `VideoGame` (`docs/seo.md`).

Na ficha, a nota e as listas (B-28) são um Client Component à parte, para a página continuar igual para buscadores e visitantes. Quem não entrou vê um convite com link para `/entrar?next=/jogos/<slug>` e volta para a ficha depois de entrar; a ação clicada não é guardada. Quem entrou vê a nota em cinco botões de alternar (`aria-pressed`), e não em botões de opção, que gravariam uma nota a cada seta do teclado, e as três listas também como botões de alternar. Cada alteração espera a resposta da API, sem atualização otimista: os controles ficam desabilitados com "Salvando…" anunciado por `aria-live`, e um erro aparece num alerta. "Concluídos" e "quero jogar" se excluem pelo que a API devolve. Depois de gravar, o cache da biblioteca é invalidado e o das recomendações é descartado, para a próxima lista já sair com a mudança (F-08). **Corrigido no B-35 (03/11/2026):** o cache das recomendações também era só invalidado, e a página mostrava a lista guardada, ainda com o jogo recém-avaliado, até a nova chegar, de 200 ms a 1 s em produção. Uma sessão vencida volta ao convite. Jogos "Em breve" têm os mesmos controles, porque a API aceita e há demos e testes abertos de jogos não lançados.

A página de recomendações (`/recomendacoes`, B-35) é um Client Component, porque depende da sessão. Quem não entrou vê um convite com link para `/entrar?next=/recomendacoes`, como na ficha, e não um redirecionamento automático, que faria a tela piscar e exigiria outro tratamento para a sessão que vence com a página aberta. O modo da lista é o salvo no usuário, e a página pede a lista sempre com o modo explícito (`?mode=`), com uma entrada de cache por modo: voltar a um modo já visto é instantâneo. Trocar o modo grava primeiro (`PATCH /api/me`) e só então pede a lista do modo novo, para que a lista na tela seja sempre a do modo gravado; custa cerca de 200 ms a mais que as duas chamadas em paralelo, e a lista anterior fica na tela, com "Atualizando…" anunciado, até a nova chegar. O modo não vai na URL, porque o salvo no usuário é a única referência. O seletor são três botões de alternar com uma descrição curta cada, pelo mesmo motivo da nota na ficha. O cartão é o do catálogo com o motivo em texto ("Recomendado por: Roguelike, Fantasia"): os gêneros e temas não viram links porque o motivo não diz qual é gênero e qual é tema, e o filtro do catálogo precisa saber. "Porque você gostou de <jogo>" tem link para a ficha só se o jogo continua no catálogo. No modo Descobertas, o selo "Pouco conhecido" marca os jogos que entraram pela popularidade baixa, e uma frase acima da lista explica a marca, que nas medições do B-32 aparece em 62% dos itens. Com a lista vazia (`empty`) ou de populares (`popular`), o seletor some, porque o modo não muda essas listas e trocá-lo pareceria quebrado; a vazia orienta a avaliar jogos, com link para o catálogo até existir a partida a frio (B-34), e a de populares explica que as notas ainda não mostram o gosto do jogador. A lista tem 20 itens, sem "ver mais", o mesmo corte das métricas do B-37; esse formato muda com o B-72 (parágrafo abaixo). **Alterado no B-71 (03/11/2026):** a página lê a lista principal da visão geral (`main`), já intercalada, e ignora as prateleiras até o B-72, para não quebrar entre os dois itens. Com o índice indisponível (503), a página mostra a mensagem da API e "Tentar de novo"; uma sessão vencida volta ao convite. O visual é provisório, como o do resto da interface. **Alterado em 05/11/2026 (B-72):** a página mostra a visão geral inteira, com as prateleiras (parágrafo abaixo); o convite, o 503 com "Tentar de novo", a sessão vencida, o seletor e as frases das bases `empty` e `popular` são os mesmos na visão geral e no "ver mais". **Alterado em 11/11/2026 (B-34):** a lista vazia leva à partida a frio ("Escolher meus gostos"), e não mais ao catálogo; com as bases `profile` e `popular`, a visão geral tem o link "Mudar meus gostos", que refaz a partida a frio até a página de perfil existir (B-29). **Alterado em 16/11/2026 (B-29):** o link passa a se chamar "Ver e mudar meus gostos" e leva à página de perfil, onde a pessoa vê os gostos e as notas antes de refazer a partida a frio (decisão do autor); o "Escolher meus gostos" da lista vazia continua indo direto à partida a frio.

A partida a frio (`/boas-vindas`, B-34) é um Client Component com duas etapas, no grupo `(account)`, com o mesmo convite para entrar das recomendações. O cadastro leva a ela, com o destino de onde a pessoa veio em `?next=` (a ficha de um jogo, por exemplo); sem destino, ela termina em `/recomendacoes`. O login não leva, para não prender quem já tem conta; quem entra sem preferências encontra o convite na lista vazia. Decisões do autor, em 11/11/2026:
- **Etapa 1, "Do que você gosta?":** os grupos Gêneros, Temas e "Etiquetas da comunidade Steam", com o contador "N escolhidos (mínimo 3)". O grupo de etiquetas mostra de início as 24 mais frequentes no catálogo, mais as já escolhidas; a busca procura em todas, também pelos nomes de antes (`aliases`), e o botão "Ver todas (N)" mostra o resto. "Continuar" grava as preferências, e a partir daí a pessoa já tem recomendações, mesmo saindo da página; "Agora não" sai sem gravar. Ao refazer, a etapa vem com a escolha gravada.
- **Etapa 2, "Avalie até 4 jogos que você já jogou":** opcional. Os jogos de `GET /api/me/onboarding/games`, 12 de cada vez ("Mostrar mais jogos"), só com a nota de 1 a 5, com os mesmos botões da ficha; as listas ficam na ficha, para a etapa ser curta. O limite de 4 vem do questionário (48,3% avaliariam de 1 a 4 jogos): com 4 notas, os outros jogos não aceitam nota até uma ser removida. "Pular", sem nota, ou "Concluir" levam ao destino.
- **Os 60 jogos chegam de uma vez**, e a tela mostra 12 por vez. **Desvio registrado em 11/11/2026:** o plano previa `?page=`, mas a rota tira da lista os jogos avaliados, e as notas dadas na primeira página deslocariam o corte da segunda, escondendo jogos; com a lista inteira guardada na tela, nenhum some.
- **Acessibilidade:** na troca de etapa, o foco vai para o título novo; cada grupo de notas tem o nome do jogo ("Sua nota para Celeste").

A página de perfil (`/perfil`, B-29) é um Client Component no grupo `(account)`, com o mesmo convite para entrar das recomendações (`/entrar?next=/perfil`). Ela lê `GET /api/me/library` e `GET /api/me/preferences`, sem rota nova na API. Decisões do autor, em 16/11/2026:
- **Avatar com as iniciais:** a primeira letra da primeira e da última palavra do nome, em maiúsculas ("Maria da Silva" → "MS", "Ana" → "A"). As partículas "da", "das", "de", "do", "dos" e "e" só contam quando o nome é feito só delas, e a letra é o primeiro grafema, para não partir um emoji. O círculo é neutro, sem cor sorteada pelo nome, porque o visual será refeito com a designer. O avatar é decorativo (`aria-hidden`): o nome está sempre ao lado dele ou no texto do link.
- **Cabeçalho:** o avatar e o nome formam um link para o perfil; abaixo de 640 px fica só o avatar, e o nome continua no link para o leitor de tela. A navegação principal não ganha item novo, porque o cabeçalho já estava no limite a 390 px.
- **Seções empilhadas,** sem abas nem paginação: Gostos, Avaliações, Favoritos, Concluídos e Quero jogar, com a contagem no título e os jogos do mais recente para o mais antigo, na ordem da API. A paginação fica para quando a importação da lista de desejos da Steam (B-67) fizer a biblioteca crescer. A seção Gostos vai além da letra do F-09 e segue a justificativa dele: ver e corrigir o que alimenta as recomendações.
- **Ações na página:** mudar e remover a nota, com os mesmos botões de alternar da ficha, e tirar o jogo de cada lista; pôr numa lista continua só na ficha. Não há confirmação antes de remover, como na ficha: a ação se desfaz avaliando de novo. Sem atualização otimista, os controles ficam desabilitados até a biblioteca recarregar, porque a ação seguinte partiria de um estado antigo. O aviso ("Nota de Celeste removida.", "Celeste saiu de Favoritos.") é anunciado por `aria-live`, e, quando o jogo sai da seção, o foco vai para o título dela. O estado atual do jogo sai da biblioteca carregada, e não do cache da ficha, que pode não existir: sem isso, tirar o jogo de uma lista gravaria no cache da ficha um jogo sem nenhuma lista. Depois de gravar, os caches seguem a regra da ficha (B-28).
- **Jogo fora do catálogo:** aparece sem link para a ficha, com a marca "Fora do catálogo", e só pode ser removido, porque a API exige o jogo no catálogo para avaliar ou pôr numa lista. A ficha continua respondendo 404 para ele: abri-la para quem tem o jogo na biblioteca trocaria um Server Component público, com 404 real, por uma página dependente da sessão. Fecha a pergunta em aberto levantada no B-27.
- **Estados vazios:** com gostos, notas e listas todos vazios, a página diz "Seu perfil ainda está vazio. Conte do que você gosta para receber recomendações." e leva à partida a frio ("Escolher meus gostos"). Fora isso, cada seção vazia orienta o próximo passo: Gostos leva à partida a frio, Avaliações ao catálogo ("Explorar o catálogo"), Favoritos e Concluídos à ficha de um jogo, e Quero jogar às recomendações ("Ver recomendações"). A partida a frio aberta pelo perfil volta para ele (`/boas-vindas?next=/perfil`).

**Visão geral das recomendações (B-72; correção do F-11 registrada em 03/11/2026).** A página `/recomendacoes` passa a ser a visão geral: a lista principal "Para você" no topo e, abaixo dela, as prateleiras "Em breve no seu gosto" e uma "Porque você curte `<atributo>`" para cada interesse do perfil, na ordem do peso. Os títulos são montados na interface a partir do tipo da prateleira e do nome do atributo, que a API já manda em português. Na visão geral, um jogo aparece em um lugar só: cada prateleira mostra só os jogos dela que não apareceram acima, e a prateleira que fica com menos jogos que o mínimo da configuração não aparece. Cada lista tem "ver mais", que abre `/recomendacoes/<lista>` (`para-voce`, `em-breve`, `genero-<slug>` ou `tema-<slug>`) com a lista completa, de 20 em 20 jogos até o teto da configuração; ali a repetição é permitida, porque a lista é lida sozinha. O seletor de modo vale para todas as listas, e as listas de base `empty` e `popular` continuam como estão, sem prateleiras. A regra das listas está na seção 12, item 4. **Concluído em 05/11/2026 (B-72), com as decisões do autor:**
- **Layout:** os cartões ficam numa grade de duas colunas a partir das telas médias e numa coluna no celular. A visão geral chega a 70 cartões, e numa coluna só a página fica longa demais; a grade não pede componente novo, e o visual será refeito com a designer. **Alterado em 05/11/2026 (B-72, ajuste de design):** na visão geral, "Para você" e cada prateleira viraram uma fileira horizontal só com as capas de 5 jogos (`overviewMainSize` de 20 para 5 e `overviewShelfSize` de 10 para 5), para que várias listas caibam na primeira tela; de 640 px para cima são 5 colunas, e abaixo disso a fileira rola na horizontal, para a capa não encolher. O nome do jogo é o nome acessível do link e aparece no `title` ao passar o mouse; sem capa, o quadro mostra o nome. A página do "ver mais" continua com os cartões completos, o motivo e os selos, e a frase que explica o "Pouco conhecido" fica só nela, porque a visão geral não mostra mais o selo. A ordem das prateleiras continua a da API até o B-79. **Alterado em 09/11/2026 (B-79):** a API devolve as seções na ordem principal, "Porque você gostou de `<jogo>`" (endereço `/recomendacoes/jogo-<slug>`), "Porque você curte `<título>`", com o título do vocabulário, e "Em breve no seu gosto", e a página segue essa ordem. O motivo "Porque você gostou de" saiu do cartão, e o nome do jogo de origem fora do catálogo aparece sem link.
- **Títulos:** "Para você", "Em breve no seu gosto" e "Porque você curte `<nome>`", o mesmo formato para gênero, tema e estilo. Na visão geral, cada lista é uma seção com título de nível 2, e o nome do jogo no cartão desce para o nível 3; no "ver mais", o título da página é o da lista. **Alterado em 05/11/2026 (B-72, ajuste de design):** na visão geral não há mais cartões; nas fileiras de capas, o nome do jogo fica no link, sem título, e o nível 3 deixou de ser usado.
- **"Ver mais":** só aparece quando a lista completa tem mais jogos que os mostrados (`hasMore`); sem isso, ela já está toda na tela. A rota de estilo é `estilo-<slug>`.
- **Paginação:** "Anterior" e "Próxima", com `?page=N` na URL e "Página N" sem o total, porque a API manda só `hasMore`. Cada página tem endereço fixo, o voltar do navegador funciona e o determinismo de cada página (B-36) pode ser testado; é o mesmo formato do catálogo.
- **Modo no "ver mais":** o mesmo seletor e o mesmo fluxo da visão geral, que grava o modo e só então pede a lista. Gravado o modo, a lista volta à página 1, porque a página N de outro modo é outra lista.
- **Lista que deixou de existir:** a API responde 404 quando o interesse saiu do perfil, e a página volta à visão geral em silêncio, sem entrada no histórico (`replace`).
- **URLs inválidas:** um segmento fora do formato é link quebrado, e não mudança de perfil: responde a página 404 do site. Uma página inválida vira a primeira, e uma além do teto avisa que a lista não tem mais jogos, com link para a primeira página.
- **Base no "ver mais":** a resposta da rota passou a trazer `basis`, para a página tratar a lista de populares e a vazia como a visão geral (tabela da seção 5).

### Contratos da API

Prefixo global `/api`. Respostas em JSON; erros sempre no mesmo formato.

| Método e rota | Acesso | Propósito |
| --- | --- | --- |
| `POST /api/auth/register` | Público | Cadastro |
| `POST /api/auth/login` | Público | Login; define o cookie de sessão |
| `POST /api/auth/logout` | Autenticado | Encerra a sessão |
| `GET /api/auth/me` | Autenticado | Usuário atual |
| `GET /api/games?q=&genre=&theme=&status=&portuguese=&country=&platform=&sort=&page=&pageSize=` | Público | Busca com filtros e paginação: `q` é parte do nome (até 100 caracteres); `genre` e `theme` são slugs, repetíveis até 5 vezes, e o jogo precisa ter todos; `status` é `released`, `early-access` ou `upcoming`; `portuguese` é `yes` (tem pt-BR ou pt-PT), `no` (tem idiomas informados, nenhum português) ou `unknown` (nenhum idioma informado); `country` é a sigla do país do estúdio ou `unknown` (sem país), repetível até 5 vezes, e basta o jogo ter um deles (B-21); `platform` é o slug da plataforma na IGDB (`win`, `ps5`, `switch`…), repetível até 5 vezes, e basta o jogo rodar numa delas; slug desconhecido não acha jogo, e os outros continuam valendo (B-85); `sort` é `popular` (padrão), `newest` (sem data no fim) ou `name`, sempre com desempate por nome e id; `pageSize` vai de 1 a 48 (padrão 24) e `page` de 1 a 1000. Responde `{ items, page, pageSize, total, totalPages }`, com nome, capa, situação, data e gêneros de cada jogo |
| `GET /api/games/:slug` | Público | Ficha do jogo: os campos do resumo do catálogo mais resumo, temas, desenvolvedoras e publicadoras (só nomes; empresas com outro papel ficam de fora), país do estúdio com a origem do dado (`IGDB` ou `WIKIDATA`), idiomas com o tipo de suporte (interface, legendas, áudio) e `officialUrl`, lido de `Game.storeUrl`, que guarda o site oficial antes da loja. Só passa link `http` ou `https`, porque ele vira `href` na ficha. Palavras-chave ficam de fora. Slug inexistente ou jogo fora do catálogo respondem 404 com "Jogo não encontrado." (B-22) **Acrescentado em 23/11/2026 (B-84):** `platforms` (`{ slug, name }`, com o nome curto de exibição) e `stores` (`{ store, name, url }`, só das lojas com botão), as duas em ordem alfabética do nome; `officialUrl` passa a ser nulo quando o `storeUrl` é um link de loja, que já aparece em "Onde jogar" (6.946 jogos do catálogo local, 30,2%, no dia da medição) |
| `GET /api/games/:slug/similar` | Público | Jogos semelhantes ao da ficha (F-17): `{ items }`, cada um com o resumo do jogo como no catálogo e `reason`, o que os dois jogos têm em comum (`features`, de 1 a 3 etiquetas, gêneros ou temas em português, pela contribuição ao cosseno, como o motivo das recomendações), ou nulo. Até 6 jogos em ordem de cosseno, sem termo de popularidade, a mesma lista com e sem sessão; nunca o próprio jogo; inclui os "Em breve"; semelhança mínima e mínimo de jogos em `config/recommendation.json`, e abaixo do mínimo `items` vem vazio. Slug fora do índice responde 404 com "Jogo não encontrado."; índice carregando ou com falha, 503 com mensagem clara. **Acrescentado em 23/11/2026 (B-50)** |
| `GET /api/collections` | Público | Coleções culturais publicadas com jogos no catálogo, na ordem do arquivo de curadoria: slug, nome, descrição, quantos jogos do catálogo cada uma tem e até 4 capas dos mais populares (B-57) |
| `GET /api/collections/:slug?page=&pageSize=` | Público | A coleção e os jogos dela no catálogo, na ordem `popular` e com a paginação de `GET /api/games`; slug inexistente ou coleção sem jogo no catálogo respondem 404 com "Coleção não encontrada." (B-57) |
| `GET /api/countries` | Público | Opções do filtro de país: sigla, nome em português e quantos jogos do catálogo são de estúdios do país, só para países com pelo menos 20 jogos, em ordem alfabética. **Acrescentado no B-21 (29/10/2026):** país não é atributo, então não cabe em `/api/features` |
| `GET /api/platforms` | Público | Opções do filtro de plataforma: slug, nome curto de exibição (o mesmo da ficha, de `config/platforms.json`) e quantos jogos do catálogo rodam nela, só para plataformas com pelo menos 20 jogos, o mesmo mínimo do país, em ordem alfabética. **Acrescentado em 24/11/2026 (B-85)** |
| `GET /api/features?type=genre\|theme` | Público | Opções de filtro e de partida a frio: slug, nome em português e quantos jogos do catálogo têm o atributo, em ordem alfabética. **Alterado no B-20 (27/10/2026):** o tipo é em minúsculas, como os demais parâmetros de URL |
| `PUT /api/me/ratings/:slug` / `DELETE` | Autenticado | Cria ou altera a avaliação, com `{ score }` de 1 a 5, por *upsert*, ou a remove. O `PUT` exige o jogo no catálogo (404 com "Jogo não encontrado."); o `DELETE` vale também para o jogo que saiu dele e responde 204 mesmo sem avaliação. **Alterado no B-27 (02/11/2026):** o jogo vai pelo slug, não pelo UUID interno, que a API pública não expõe |
| `PUT /api/me/lists/:list/:slug` / `DELETE` | Autenticado | Põe ou tira o jogo da lista `favorite`, `completed` ou `want-to-play`; o `PUT` devolve as listas em que o jogo ficou. "Concluídos" e "quero jogar" se excluem na mesma transação, e "favoritos" combina com as duas. Mesmas regras de catálogo e de repetição das avaliações (B-27) |
| `GET /api/me/library` | Autenticado | Avaliações e as três listas do usuário, da mais recente para a mais antiga, com o resumo de cada jogo. O jogo que saiu do catálogo continua, com `inCatalog: false`, para não sumir sem explicação; a interface mostra o jogo sem link para a ficha (B-27) |
| `GET /api/me/library/:slug` | Autenticado | Nota e listas do usuário para um jogo só, `{ rating, lists }`, com `rating` nulo quando não há nota; vale também para o jogo fora do catálogo, e slug inexistente responde 404. **Acrescentado no B-28 (03/11/2026):** a ficha mostra o estado de um jogo sem pedir a biblioteca inteira, que cresce com o uso e com a importação da wishlist da Steam (B-67) |
| `GET /api/me/preferences/options` | Autenticado | Opções da partida a frio, `{ genres, themes, tags }`, no formato de `GET /api/features`: os gêneros e temas do filtro e as etiquetas que podem virar prateleira (`shelf` no vocabulário), menos as que têm `sameIdeaAs` com um gênero ou tema oferecido, porque a mesma ideia não aparece em dois grupos e fica o da IGDB. **Acrescentado no B-34 (11/11/2026)** |
| `PUT /api/me/preferences` | Autenticado | Troca as preferências da partida a frio pelo conjunto `{ genres, themes }` enviado, com pelo menos 3 itens e só as opções de `GET /api/features`; a primeira vez preenche `onboardingCompletedAt` (B-27). **Alterado no B-34 (11/11/2026):** o conjunto é `{ genres, themes, tags }`, o mínimo de 3 soma os três grupos e só valem as opções de `GET /api/me/preferences/options` |
| `GET /api/me/preferences` | Autenticado | Gêneros e temas escolhidos, com o nome em português. **Acrescentado no B-27 (02/11/2026):** a partida a frio pode ser refeita (F-10) e precisa mostrar a escolha anterior. **Alterado no B-34 (11/11/2026):** traz também as etiquetas |
| `GET /api/me/onboarding/games` | Autenticado | Até 60 jogos para avaliar na partida a frio: só os lançados, no catálogo e fora da biblioteca do usuário, em rodadas pelas preferências (o mais popular de cada uma, depois o segundo de cada uma, e assim por diante, sem repetir jogo). Sem preferências gravadas, responde 409. **Acrescentado no B-34 (11/11/2026)** |
| `PATCH /api/me` | Autenticado | Modo de descoberta (`{ discoveryMode }`); devolve o usuário como `GET /api/auth/me` |
| `GET /api/recommendations?mode=` | Autenticado | Visão geral das recomendações, com motivo. `mode` é `popular`, `balanced` ou `discovery`, em minúsculas como os demais parâmetros; sem ele, vale o modo salvo no usuário, e a consulta não grava a escolha (quem grava é o `PATCH /api/me`). Responde `{ mode, basis, main, shelves }`: `mode` com os valores do banco; `basis` `profile` (pelo perfil), `popular` (perfil sem nenhum atributo a favor: os mais populares) ou `empty` (sem avaliações, listas nem preferências gravadas: a interface leva à partida a frio). `main` é `{ items, hasMore }`, o começo da lista principal "Para você". `shelves` são as prateleiras, na ordem da página, cada uma `{ key, kind, feature, items, hasMore }`: `kind` `upcoming` (`key` `upcoming`, `feature` nulo) ou `interest` (`key` `genre:<slug>` ou `theme:<slug>`, `feature` `{ type, slug, name }` com o nome em português); `items` já sem os jogos que apareceram antes na visão geral, e `hasMore` diz se a lista completa da prateleira tem mais jogos que os mostrados. Prateleira abaixo do mínimo não vem; com `basis` `popular` ou `empty`, `shelves` é vazio. Cada item traz o resumo do jogo como no catálogo, o motivo (`features`, de 1 a 3 gêneros ou temas em português na ordem da contribuição, ou `liked-game`, o jogo da biblioteca que mais pesou, com `inCatalog`, porque pode ter saído do catálogo) e `lowKnown`, só verdadeiro no modo Descobertas. A pontuação não sai na resposta. Com o índice de conteúdo carregando ou com falha, responde 503 com mensagem clara, nunca lista vazia (B-33). **Alterado em 03/11/2026 (correção do F-11, B-71):** respondia `{ mode, basis, items }`, uma lista única, e aceitava `limit` de 1 a 50; os tamanhos agora vêm da configuração |
| `GET /api/recommendations/lists/:key?mode=&page=` | Autenticado | Lista completa de uma das listas da visão geral, para o "ver mais": `key` é `main`, `upcoming`, `genre:<slug>` ou `theme:<slug>`; `page` começa em 1. Páginas de 20 jogos, até o teto da configuração (valores iniciais: 100 na principal e 200 nas prateleiras, porque nas páginas fundas a afinidade cai muito). Responde `{ mode, key, feature, items, page, hasMore }`, com os itens no mesmo formato da visão geral; a repetição com as outras listas é permitida. Uma chave de interesse que não está entre os interesses atuais do perfil responde 404 com "Lista não encontrada." (o perfil pode ter mudado entre as chamadas); uma página além do teto responde com `items` vazio e `hasMore` falso. Com `basis` `popular` ou `empty`, só `main` existe. **Acrescentado em 03/11/2026 (correção do F-11, B-71)**. **Alterado em 05/11/2026 (B-72):** responde `{ mode, basis, key, feature, items, page, hasMore }`, com `basis` como na visão geral. Sem ela, a página do "ver mais" não distingue a lista de populares, que não deve mostrar o seletor, nem a vazia, que orienta a avaliar jogos. É a exceção ao "contrato sem mudança" do B-76, que deixava a mudança para o B-72 se houvesse motivo forte. A mudança é aditiva: as respostas de antes, sem o campo, continuam idênticas (`docs/recomendacao.md`) |
| `GET /api/health` | Público | API no ar, sem consultar o banco: é a rota do health check do Render, chamada a cada poucos segundos, e uma consulta a cada chamada impedia o Neon de suspender (B-149) |
| `GET /api/health/details` | Público | Saúde do banco e do índice de conteúdo (`ready` com quantos jogos e quando carregou, `loading` ou `failed`), para conferência; acorda o Neon se ele estiver suspenso. Responde 200 mesmo em `degraded`, porque a API ainda serve catálogo e contas (B-31, B-149) |
| `POST /api/internal/reload-index` | Segredo de ambiente | Recarrega o índice de conteúdo após uma ingestão, com `Authorization: Bearer <INTERNAL_RELOAD_SECRET>`, comparado em tempo constante; isenta do `OriginGuard`, porque é chamada de servidor para servidor e sem cookie. O índice novo só substitui o anterior depois de pronto; se a carga falha, o anterior continua e a rota responde 503. Chamada pelo workflow "Ingestão"; fora da documentação pública (B-31) |

Formato de erro padronizado, produzido pelo filtro global de exceções:

```json
{ "statusCode": 409, "error": "Conflict", "message": "E-mail já cadastrado", "requestId": "b1f3…" }
```

### Configuração por ambiente

Todas as variáveis (`DATABASE_URL`, `PORT`, `SESSION_TTL_DAYS`, `WEB_ORIGIN`, `IGDB_CLIENT_ID`, `IGDB_CLIENT_SECRET`, `INTERNAL_RELOAD_SECRET`, `NODE_ENV`; no frontend, `API_URL` para o *rewrite*, acrescentadas no B-02; `MAIL_TRANSPORT`, `RESEND_API_KEY` e `MAIL_FROM`, acrescentadas no B-80) são lidas pelo `@nestjs/config` e validadas por um schema Zod na inicialização: se faltar algo, a aplicação não sobe e diz o que falta. Um `.env.example` versionado documenta cada uma; nenhum `.env` real entra no repositório.

## 6. Stack e justificativas

**Obrigatória** = faz parte do MVP e está no escopo da defesa. **Recomendada** = escolha padrão, trocável por alternativa equivalente sem afetar o plano. **Opcional** = só se sobrar tempo ou se resolver um problema concreto.

### Base

| Tecnologia | Classe | Papel | Justificativa |
| --- | --- | --- | --- |
| Node.js 24 LTS (≥ 24.9) | Obrigatória | Runtime da API e do build do frontend | Versão com suporte longo, compatível com NestJS 12 e Prisma 7. **Alterado no B-02 (19/10/2026):** era Node 22, mas o Jest só carrega os pacotes ESM do NestJS 12 numa API CommonJS a partir do Node 24.9 (R-06); o Node 22 também sai de suporte em abril de 2027 |
| pnpm (workspaces) | Obrigatória | Gerenciador de pacotes e monorrepositório | Workspaces nativos, instalação rápida, um lockfile só |
| TypeScript (modo `strict`) | Obrigatória | Linguagem dos três pacotes | Tipos compartilhados entre frontend e backend; erros pegos na compilação |
| Zod | Obrigatória | Schemas de validação em `packages/contracts` | Uma definição gera validação em tempo de execução e tipo estático, usada nos dois lados |

### Backend

| Tecnologia | Classe | Papel | Justificativa |
| --- | --- | --- | --- |
| NestJS 12 | Obrigatória | Framework da API | Módulos, injeção de dependência, guards e pipes prontos; a versão 12 aceita schemas *Standard Schema* (como Zod) diretamente nos decorators `@Body`, `@Query` e `@Param` |
| Formato de módulo CommonJS | Recomendada | Formato do projeto da API | O NestJS 12 publica seus pacotes como ESM e a CLI pergunta o formato ao criar o projeto. CommonJS reduz atrito com Jest. Verificado no B-02: build, execução e cliente do Prisma 7 (`moduleFormat = "cjs"`) funcionam; o Jest exige Node 24.9+ com `--experimental-vm-modules`. Decisão: CommonJS com Node 24, registrada no README (risco R-06) |
| `@nestjs/config` | Obrigatória | Variáveis de ambiente | Leitura centralizada, validada por schema Zod |
| `@nestjs/swagger` | Obrigatória | Documentação OpenAPI em `/api/docs` | Geração a partir dos controllers. A geração automática a partir dos schemas Zod só será adotada se o suporte estiver estável no setup; caso contrário, decorators de documentação escritos à mão nos endpoints P0 |
| `@nestjs/throttler` | Obrigatória | Limite de taxa nas rotas de autenticação | Dificulta tentativa de senha em massa |
| helmet | Obrigatória | Cabeçalhos de segurança HTTP | Proteções básicas com uma linha de configuração |
| cookie-parser | Obrigatória | Leitura do cookie de sessão | Necessário para a autenticação por sessão |
| argon2 | Obrigatória | Hash de senha (Argon2id) | Algoritmo recomendado pela OWASP para armazenamento de senhas |
| Prisma 7 + `@prisma/adapter-pg` | Obrigatória | ORM, migrations e seed | Schema declarativo, migrations versionadas e cliente tipado. No Prisma 7 o gerador é `prisma-client` com `output` obrigatório, o cliente exige *driver adapter* e a URL do banco fica em `prisma.config.ts`; o seed roda explicitamente com `prisma db seed` |
| PostgreSQL 18 | Obrigatória | Banco relacional | Mesma versão principal no ambiente local e no provedor; o Neon oferece a 18 |
| Logger nativo do Nest em modo JSON | Recomendada | Logs estruturados (RNF-07) | O `ConsoleLogger` do Nest aceita saída em JSON; um middleware acrescenta o `requestId`. Sem dependência extra |
| pino (via `nestjs-pino`) | Opcional | Logs estruturados alternativos | Só se o logger nativo não atender na hospedagem |

### Frontend

| Tecnologia | Classe | Papel | Justificativa |
| --- | --- | --- | --- |
| Next.js (App Router) | Obrigatória | Interface web | Server Components para páginas públicas indexáveis e metadados por página; Client Components para interações; *rewrites* para a mesma origem |
| Tailwind CSS | Recomendada | Estilização | Produtividade sem criar biblioteca de componentes própria |
| shadcn/ui (Radix) | Recomendada | Componentes de interface (botão, campo, alerta, cartão) | Componentes acessíveis copiados para `src/components/ui`, sem dependência de biblioteca fechada; as cores e raios são variáveis CSS em `globals.css`, e a identidade visual entra trocando essas variáveis. **Acrescentado no B-64 (27/10/2026)**  **Alterado em 30/11/2026 (B-135):** a identidade Penumbra entra pelos tokens em `globals.css` e pelos componentes refeitos sobre o shadcn, com fontes locais (`next/font/local`) e ícones do Lucide (`docs/identidade-visual.md`) |
| react-hook-form + resolver Zod | Recomendada | Formulários | Reaproveita os schemas de `packages/contracts` no cliente |
| TanStack Query | Recomendada | Cache de dados no cliente | A sessão (`/me`) fica num só lugar do cache, compartilhada entre o cabeçalho e as páginas, e as mutações trazem os estados de envio e erro. Os Server Components continuam resolvendo as leituras públicas. **Alterado no B-64 (27/10/2026):** era Opcional, para entrar só nas avaliações; entrou com a sessão, que já é estado compartilhado do cliente |

### Qualidade, testes e entrega

| Tecnologia | Classe | Papel | Justificativa |
| --- | --- | --- | --- |
| ESLint + Prettier | Obrigatória | Padrões de código e formatação | Configuração única na raiz do monorrepositório |
| Husky + lint-staged | Obrigatória | Hook de pre-commit | Lint e formatação só nos arquivos alterados, rápido o bastante para não ser desligado |
| Jest + Supertest | Obrigatória | Testes unitários e e2e da API | Padrão do ecossistema Nest, com utilitários de teste prontos |
| Vitest + Testing Library | Recomendada | Testes do frontend | Componentes com lógica (formulários de conta, menu da sessão, avaliação, seletor de modo) e o cliente HTTP; rodam no `pnpm test` do CI. **Alterado no B-64 (27/10/2026):** era Opcional |
| Playwright | Opcional (P1) | Testes ponta a ponta no navegador | Útil para o fluxo da demonstração, mas não é condição para a defesa |
| GitHub Actions | Obrigatória | CI | Gratuito para repositório público; aceita PostgreSQL como serviço no job de testes |
| PostgreSQL embutido (`embedded-postgres`) | Obrigatória | Banco local | Binários oficiais do PostgreSQL 18 instalados pelo `pnpm install`, sem Docker nem permissão de administrador; banco local idêntico entre máquinas e base da contingência da demonstração. **Substitui o Docker Compose**, indisponível na máquina do autor (B-04, 19/10/2026). O pacote é marcado como beta no npm, por isso a versão fica fixada |

### Hospedagem sem custo

| Componente | Escolha | Limitações conhecidas | Consequência para o plano |
| --- | --- | --- | --- |
| Frontend | Vercel, plano gratuito | Uso pessoal e não comercial | Adequado a um TCC |
| API | Render, *web service* gratuito | 512 MB de memória; hiberna após 15 minutos sem tráfego e leva cerca de um minuto para acordar; sistema de arquivos efêmero; 750 horas de instância por mês na conta | Acordar a API antes de demonstrar; o índice em memória precisa caber em 512 MB (dimensionado no M0); um único serviço no ar o mês todo usa no máximo 744 horas |
| Banco | Neon, plano gratuito | 1 GB por projeto (eram 0,5 GB até 02/10/2026: https://neon.com/docs/changelog/2026-10-02); o computador do banco suspende após 5 minutos ociosos e volta na primeira consulta; 100 CU-horas de computação e 5 GB de tráfego de saída por projeto por mês, e ao estourar o banco fica suspenso até o mês seguinte, sem perder dados (conferido no B-38, 20/10/2026) | O catálogo recortado, de cerca de 20 mil jogos, cabe com folga; o banco não expira; a computação fica no tamanho mínimo, e o consumo é conferido no painel do Neon antes de cada marco e da demonstração |
| Banco (descartado) | Render Postgres gratuito | Expira 30 dias após a criação | Não serve para um projeto de 24 semanas |
| E-mail | Resend, plano gratuito, pela API HTTP | 3.000 e-mails por mês e 100 por dia; o domínio de teste só entrega para o e-mail da própria conta, então o envio exige domínio próprio verificado | Basta para os e-mails da conta (F-26). **Configurado em 19/11/2026 (B-81):** domínio `mail.penumbraindie.com.br` verificado, na região São Paulo, com chave só de envio (parágrafo "Envio de e-mail", abaixo). **Decidido em 11/11/2026 (decisão do autor):** o plano gratuito do Render bloqueia as portas SMTP 25, 465 e 587 desde setembro de 2025, por isso o envio é pela API HTTP; a Brevo sem domínio autenticado troca o remetente por `@brevosend.com` e põe a marca dela |
| Domínio | Domínio próprio da Penumbra, registro anual (B-83) | É a única despesa nova do projeto; a renovação é anual (R-13) | Serve ao site e ao envio de e-mail (B-81). **Acrescentado em 11/11/2026 (decisão do autor).** **Alterado em 16/11/2026 (B-83):** `penumbraindie.com.br`, registrado no registro.br em 16/11/2026, por R$ 40 por ano, com o DNS no próprio registro.br |

Os limites dos planos gratuitos mudam com frequência. Eles devem ser conferidos de novo na semana 3 (B-38) e na semana 21. Se qualquer serviço deixar de atender, a contingência é o ambiente local, com o PostgreSQL embutido e um dump do banco (B-41), ensaiado antes da defesa.

**Consumo de computação do Neon (B-149, 28/12/2026).** A cota de 100 CU-h do mês acabou em 25/12, e o banco ficou fora do ar até 01/01/2027. Medido nos logs do Render, no Firewall da Vercel e no Search Console:
- **A rota de saúde consultava o banco:** o Render chama `/api/health` a cada 5 s e a cada 30 s, e cada chamada fazia `SELECT 1`. Enquanto a instância estava de pé, o banco nunca ficava 5 minutos parado. A rota passou a responder sem o banco; o estado do banco e do índice está em `/api/health/details`.
- **Robôs de IA mantinham a instância de pé:** em 24/12, 2.118 pedidos de fora, com 1.054 fichas, todas diferentes. Simulado com esses horários, o banco ficaria ligado 23,6 h por dia antes da correção e 21,3 h depois dela: a correção sozinha não basta. O Reflectionbot e o ShapBot foram bloqueados no `robots.txt` (`docs/seo.md`).
- **Computação limitada a 0,25 CU** (era de 0,25 a 2 CU), pelo autor, no painel do Neon. CU-h é o tamanho vezes as horas: a 0,25 CU, a cota cabe em cerca de 12,9 h por dia de banco ligado.
- **Carga do índice antes do limite** (34 cargas de 21 a 25/12): na subida da API, transação de 4,4 a 9,6 s e montagem de 4,5 a 5,7 s, total de 9,4 a 14,6 s (mediana de cerca de 12,9 s); na recarga depois da ingestão, de 6,5 a 7,5 s. Estimativa a 0,25 CU: de cerca de 13 s a 20 a 30 s na subida.
- **Critérios gravados em 28/12/2026, 18:11 UTC, antes de medir** (decisão do autor), medidos de 01/01/2027 em diante:
  - banco ligado até 12 h por dia, contadas nas operações do Neon (até 3 CU-h por dia a 0,25 CU);
  - 48 h depois da publicação do `robots.txt`, os pedidos do Reflectionbot às fichas abaixo de 5% dos 631 de 27 a 28/12, no Firewall da Vercel;
  - carga do índice na subida com mediana até 20 s, nenhuma acima de 45 s e nenhuma falha;
  - **critério de parada:** se o consumo do primeiro dia inteiro passar de 3,2 CU-h, parar e levar os números ao autor antes de qualquer outra mudança.
- **Ordem em 01/01/2027 (decisão do autor):** o autor limita a computação a 0,25 CU; só depois o job das migrations da CI é reexecutado, o que aplica as migrations do B-107 e libera o deploy da API no Render.
- **Conferência do consumo:** o painel do Neon mostra o consumo do mês em Project → Usage. O alerta diário pela API do Neon (`active_time_seconds` × 0,25 ÷ 3600, contra a cota proporcional ao dia) fica para depois de 01/01, com a chave cadastrada pelo autor como secret.

**Domínio e troca de nome (B-83, 16/11/2026, decisões do autor).** O site responde em `penumbraindie.com.br`, sem `www`; o `www` redireciona para ele, e o DNS fica no registro.br, onde o B-81 acrescenta os registros de e-mail (SPF, DKIM e DMARC). O endereço antigo, `indie-discovery.vercel.app`, redireciona com 308 para o domínio novo, preservando o caminho e a consulta, por uma regra presa ao host em `apps/web/vercel.json`: fica versionada, e o status é garantido. Os dois endereços não servem o site em paralelo, porque o `OriginGuard` aceita uma origem só (`WEB_ORIGIN`). O cookie de sessão não tem `domain`, então pertence só ao domínio em que foi criado: quem estava logado no endereço antigo entra de novo no novo, e as sessões gravadas no banco não mudam. A troca segue esta ordem: o domínio é ligado à Vercel antes do merge; o `WEB_ORIGIN` muda no Render logo antes do merge; e o deploy da Vercel ativa o 308. Entre a troca do `WEB_ORIGIN` e esse deploy, por alguns minutos, as escritas pelo endereço antigo são recusadas, o que foi aceito porque só as contas de teste usam o site; tornar o `OriginGuard` capaz de aceitar duas origens seria código só para a troca. O serviço do Render passa a se chamar `penumbra-api`. Como o Blueprint (`render.yaml`) reconhece o serviço pelo nome, a troca é feita com a sincronização automática do Blueprint desligada: o serviço é renomeado no painel, o `render.yaml` novo entra pelo merge, e uma sincronização manual confere, antes de aplicar, que nenhum serviço novo será criado.

**Envio de e-mail (B-81, 19/11/2026, decisões do autor).** Os e-mails saem de `Penumbra <nao-responda@mail.penumbraindie.com.br>`, sem endereço de resposta: o subdomínio `mail` isola a reputação de envio do domínio principal, e o link dos e-mails continua em `penumbraindie.com.br`, o mesmo domínio do remetente. O domínio está no Resend na região São Paulo (`sa-east-1`), e a latência não pesa, porque o envio roda depois da resposta. **Acrescentado em 24/11/2026 (B-101):** a região escolhe só por onde o e-mail sai; o Resend guarda o conteúdo e os registros dos e-mails nos EUA, por 30 dias no plano gratuito (`docs/privacidade.md`). No DNS do registro.br: DKIM num TXT em `resend._domainkey.mail`; envio (SPF e retorno das falhas de entrega) em dois CNAME, `send.mail` e `rsend.mail`, para o Resend, que mantém os valores do lado dele; DMARC em `_dmarc`, no domínio principal, começando em `p=none` e indo a `p=quarantine` depois do teste real de entrega; e `v=spf1 -all` no domínio principal, que não envia e-mail, contra remetentes falsificados. A chave do Resend só permite enviar e só pelo domínio `mail`, e fica apenas no painel do Render. O rastreamento de abertura está desligado; o de clique não desliga no painel, mas age só sobre links em HTML, e os e-mails vão só em texto, o que o teste real confere. **Conferido em produção em 21/11/2026:** no Gmail, o e-mail chegou na caixa de entrada 1 segundo depois do envio, com SPF, DKIM e DMARC aprovados e o link intacto; o DMARC passou a `p=quarantine` no mesmo dia. O Outlook não foi testado, porque o autor não tem conta lá (desvio aprovado pelo autor): a autenticação não depende do provedor de quem recebe, mas a posição na caixa do Outlook, que tem filtros próprios, fica para conferir quando houver uma conta de lá. **Acrescentado em 21/11/2026 (B-98, decisão do autor):** o envio pelo Resend ignora os endereços de domínios reservados a testes (`example.com`, `.net` e `.org` e os nomes em `.example`, `.test`, `.invalid` e `.localhost`), registrando no log só o assunto: as conferências em produção criam contas `@example.com`, e cada e-mail de confirmação voltaria, prejudicando a reputação do domínio de envio. **Conferido em produção em 23/11/2026:** o cadastro de uma conta `@example.com` não gerou envio no painel do Resend, e o log do Render registrou só o assunto.

## 7. Organização do código e padrões

### Estrutura de pastas

```
apps/api/
├─ prisma/
│  ├─ schema.prisma
│  ├─ migrations/
│  └─ seed.ts                 países, idiomas e um conjunto pequeno de jogos de teste
├─ prisma.config.ts
├─ config/indie-criteria.json  critério indie versionado
├─ config/styles.json        estilos curados: palavras-chave e termos do resumo (B-74)
├─ src/
│  ├─ main.ts                  entrada da API
│  ├─ ingest.ts                entrada da ingestão (aplicação standalone)
│  ├─ snapshot-recommendations.ts  foto das respostas de recomendação, para conferir mudanças (B-76)
│  ├─ app.module.ts
│  ├─ config/                  schema Zod das variáveis de ambiente
│  ├─ common/
│  │  ├─ filters/              filtro global de exceções
│  │  ├─ guards/               SessionAuthGuard, OriginGuard
│  │  ├─ decorators/           @Public(), @CurrentUser()
│  │  ├─ middleware/           request-id
│  │  └─ errors/               erros de domínio
│  ├─ prisma/                  PrismaModule e PrismaService
│  └─ modules/
│     ├─ auth/                 controller, service, sessions.repository
│     ├─ users/
│     ├─ catalog/              controller, service, catalog.repository
│     ├─ library/
│     ├─ recommendation/
│     │  ├─ content-index.ts   índice em memória e vetor de um jogo fora dele
│     │  ├─ scoring/           funções puras: interações e perfil, pontuação, top-k, desempate, interesses, listas, motivo e lista de populares
│     │  ├─ tfidf.ts           funções puras, usadas pela ingestão e pelo índice
│     │  └─ generate-recommendations.use-case.ts
│     ├─ styles/               estilos curados: leitura do arquivo e atribuição a um jogo (funções puras)
│     ├─ ingestion/
│     │  ├─ run-ingestion.use-case.ts   orquestração
│     │  ├─ igdb/              cliente, limitador, token, schema, mapeador e fonte do catálogo
│     │  ├─ criteria/          critério indie: leitura do arquivo e avaliação (função pura)
│     │  ├─ popularity/        contagem reconstruída e normalização (funções puras)
│     │  ├─ review-flags/      alertas e diferença entre execuções (funções puras)
│     │  └─ persistence/       gravação do catálogo em lote
│     └─ health/
└─ test/                       e2e, fixtures da IGDB e builders de dados

apps/web/src/
├─ app/                        só roteamento: layout, providers e páginas
│  ├─ (public)/                catálogo, jogos/[slug], como-funciona
│  ├─ (auth)/                  entrar, cadastrar
│  └─ (account)/               recomendacoes, perfil, boas-vindas (onboarding)
├─ features/                   código de cada funcionalidade: chamadas à API, hooks do TanStack Query e componentes
│  ├─ auth/                    sessão, convite para entrar das páginas de conta, formulários de entrar e cadastrar, menu da conta
│  ├─ catalog/                 filtros na URL, paginação e estados da página de catálogo
│  ├─ games/                   ficha do jogo e peças comuns: card do jogo, capa, data de lançamento, selo "Em breve"
│  ├─ library/                 nota e listas na ficha do jogo e a biblioteca inteira
│  ├─ profile/                 página de perfil e avatar com as iniciais
│  └─ recommendations/         página de recomendações: lista com motivo e seletor de modo
├─ components/
│  ├─ ui/                      componentes do shadcn/ui, gerados pela CLI
│  └─ form/                    campo de texto e alerta ligados ao react-hook-form
├─ lib/                        cliente HTTP, cliente do TanStack Query, destino seguro, erros de formulário, URLs da CDN da IGDB
└─ config/site.ts              nome e descrição da plataforma, num só lugar (o nome ainda é provisório)

packages/contracts/src/
├─ auth.ts  catalog.ts  library.ts  recommendation.ts  errors.ts
```

Cada módulo tem testes unitários ao lado do arquivo (`*.spec.ts`); os e2e ficam em `apps/api/test`.

### Padrões adotados

| Padrão | Onde | Por quê | Onde **não** usar |
| --- | --- | --- | --- |
| Controller | Todo módulo com rotas HTTP | Concentra o contrato HTTP: rota, status, validação de entrada e documentação Swagger. Não tem regra de negócio | — |
| Service | Auth, Users, Catalog, Library | Regras simples de negócio e orquestração de repositórios | Não criar service só para repassar chamada ao repositório sem lógica |
| Caso de uso (*use case*) | `GenerateRecommendationsUseCase` e `RunIngestionUseCase` | São os dois fluxos com várias etapas, várias fontes de dados e regras próprias; isolá-los facilita testar e explicar na banca | CRUD de avaliações, listas e usuários: um service basta |
| Repository | Um por agregado (sessões, catálogo, biblioteca, usuários) | Isola as consultas Prisma, permite substituí-las por *fakes* nos testes de service e deixa as consultas complexas de filtro em um só lugar | Sem repositório genérico base nem interface duplicando cada classe: em TypeScript, o *fake* de teste pode implementar o mesmo tipo |
| Funções puras | Pontuação, TF-IDF, critério indie, mapeamento IGDB | São o núcleo verificável do TCC: entrada conhecida, saída conhecida, sem banco | — |
| Schema de validação (Zod) | `packages/contracts`, aplicado com a opção `schema` dos decorators e pipe de validação | Uma definição valida no cliente e no servidor e gera o tipo | Não duplicar com DTOs baseados em class-validator |
| Middleware | `helmet`, `cookie-parser`, request-id | Preocupações transversais que valem para toda requisição, antes do roteamento | Não colocar autenticação em middleware: o guard tem acesso aos metadados da rota |
| Guard | `SessionAuthGuard` global com exceção por `@Public()`; `OriginGuard` em métodos que alteram dados | Protegido por padrão: uma rota nova esquecida fica fechada, não aberta | Sem `RolesGuard` no P0: não há rota de administração na interface (o papel `ADMIN` existe só no modelo, para o P2) |
| Filtro de exceções | Global | Formato único de erro, sem vazar *stack trace* ou detalhes do Prisma | — |
| Factory (provider com `useFactory`) | `PrismaClient` com o *adapter*, `IgdbClient` com credenciais | Objetos que dependem de configuração lida na inicialização | Não criar classes *factory* próprias: o mecanismo do Nest basta |
| *Test data builder* | `test/builders` | Cria usuários, jogos e avaliações de teste com valores padrão legíveis | — |

### O que foi descartado

| Abordagem | Motivo |
| --- | --- |
| Clean Architecture completa (entidades de domínio separadas do Prisma, portas e adaptadores para tudo) | Duplicaria cada modelo e cada consulta sem regra de domínio que justifique; o isolamento necessário já vem dos repositórios e das funções puras |
| CQRS, filas, Redis, eventos | Não há carga nem fluxos assíncronos que exijam; a ingestão já é um processo separado |
| Microsserviços | Ver seção 5 |
| GraphQL | REST com OpenAPI atende os contratos e é mais simples de documentar e testar |

### Convenções

- **Commits**: Conventional Commits (`feat:`, `fix:`, `test:`, `docs:`, `chore:`), o que facilita relatar a evolução no TCC.
- **Branches**: `main` sempre implantável; uma branch curta por item do backlog, com o ID no nome (ex.: `B-17-login`), integrada por *pull request* com CI verde.
- **Migrations**: `prisma migrate dev` só na máquina local; `prisma migrate deploy` no CI e na produção. Migrations aplicadas nunca são editadas.
- **Nomes**: código e banco em inglês; textos da interface em português.

## 8. Segurança e autenticação

### Decisão: sessão no banco com cookie, não JWT

| Critério | Sessão opaca no banco | JWT de acesso + *refresh token* |
| --- | --- | --- |
| Logout e revogação | Apagar a linha da sessão encerra o acesso na hora | Exige lista de revogação ou tokens curtos com renovação |
| Peças a implementar | Tabela de sessões, guard, cookie | Assinatura, rotação de refresh, armazenamento seguro no cliente, detecção de reuso |
| Custo por requisição | Uma consulta por índice único | Nenhuma consulta (vantagem que só pesa em escala) |
| Risco de erro de implementação | Baixo | Médio a alto |

Com um único frontend na mesma origem e sem clientes móveis, a vantagem do JWT (não consultar o banco) não compensa a complexidade. A sessão no banco é mais simples de explicar, testar e revogar.

### Como funciona

1. **Cadastro**: e-mail normalizado (minúsculas, sem espaços), senha com no mínimo 8 caracteres validada pelo schema; hash Argon2id com parâmetros no mínimo iguais à configuração recomendada pela OWASP (19 MiB de memória, 2 iterações, paralelismo 1).
2. **Login**: em caso de falha, mensagem genérica ("e-mail ou senha incorretos"), sem revelar qual campo errou. Em caso de sucesso, gera um token aleatório de 32 bytes, guarda no banco **apenas o hash SHA-256** do token e envia o token no cookie `sid` com `HttpOnly`, `Secure` (em produção), `SameSite=Lax`, `Path=/` e expiração de 7 dias.
3. **Rota protegida**: o `SessionAuthGuard` lê o cookie, calcula o hash, busca a sessão não expirada e anexa o usuário à requisição. Sem sessão válida, responde 401.
4. **Logout**: apaga a sessão no banco e limpa o cookie.
5. **Expiração**: prazo fixo de 7 dias, sem renovação deslizante no P0. Sessões expiradas são removidas ao final de cada execução de ingestão.
6. **Contas externas (P1)**: o login com Google (F-32) e o vínculo da Steam (F-31) terminam na mesma sessão no banco; muda só como a identidade é conferida. O Google usa OpenID Connect, com `state` e PKCE contra CSRF e interceptação do código. A Steam usa OpenID 2.0, que não entrega e-mail, por isso ela serve só para vincular a uma conta existente, e o retorno é confirmado com a própria Steam antes de gravar o Steam ID.
7. **Redefinição de senha (F-26, B-80; acrescentado em 11/11/2026)**: o pedido responde sempre a mesma mensagem, com limite por IP e por e-mail. O token tem 32 bytes aleatórios, e o banco guarda só o hash SHA-256 dele, como nas sessões. Vale 60 minutos, tem uso único, e um pedido novo invalida o anterior. Redefinir a senha encerra todas as sessões e leva ao login. **Implementado em 17/11/2026 (B-80):** o pedido responde 202 sem corpo antes de buscar a conta; a busca, o token e o envio rodam depois da resposta, e uma falha fica no log só com o tipo e o código do erro, nunca com a mensagem, que poderia repetir o endereço. Os tokens ficam na tabela `AccountToken`, genérica pela finalidade, para a confirmação do e-mail (B-98) reaproveitá-la; o token é apagado ao ser usado, sem data de uso, e a restrição única por usuário e finalidade deixa um só token ativo: o pedido novo substitui o anterior, mesmo com dois pedidos simultâneos. A troca da senha, o fim das sessões e o fim dos links pendentes rodam numa transação, que também impede que dois envios simultâneos do mesmo link troquem a senha duas vezes. O envio é escolhido por `MAIL_TRANSPORT`: `console` no desenvolvimento (o e-mail inteiro no terminal), `off` (nada enviado) e `resend`; `console` é recusado em produção, que fica com `off` até o B-81. Os e-mails vão só em texto, sem HTML que rastreie abertura ou clique. **Regra (17/11/2026, decisão do autor): nenhum texto digitado pelo usuário entra em e-mail de conta.** A saudação é "Olá.", sem o nome de exibição: como o cadastro não confirma o e-mail (até o B-98), quem cadastrasse o endereço de outra pessoa com um nome como "Conta suspensa, acesse golpe.example" faria a Penumbra entregar esse texto à vítima, com a reputação do domínio de envio. A troca de senha com a conta aberta (B-53) reaproveita a mesma função. **Casos de uso revisados em 19/11/2026 (decisão do autor):** como cada pedido invalida o link anterior, o e-mail e a mensagem de link inválido avisam: "Se você pediu mais de uma vez, só o link do e-mail mais recente funciona."; sem o aviso, quem abrisse o e-mail antigo pediria outro link e, a cada pedido, invalidaria o que ainda não abriu, até o limite de 3 por hora. A página aberta sem token, como ao recarregá-la depois de o token sair da barra de endereço, pede para abrir de novo o link do e-mail, que ainda pode valer, em vez de dizer que ele é inválido; o link colado na mesma aba, que só muda o `#` sem recarregar a página, também é lido. **Limitação conhecida (decisão do autor, 17/11/2026):** o cadastro responde que o e-mail já existe (409), então a resposta genérica do pedido de redefinição não impede descobrir quais e-mails têm conta. A escolha fica mantida pela clareza do cadastro. **Confirmação do e-mail (B-98, 21/11/2026, decisões do autor):** o cadastro envia, depois da resposta, um link de confirmação que vale 7 dias, porque confirmar só prova que o endereço é de quem se cadastrou e não dá acesso a nada; ele usa a tabela `AccountToken`, com só o SHA-256 do token e um só link ativo por conta, e o token vai depois do `#`, como na redefinição. A conta funciona antes da confirmação, e uma faixa abaixo do cabeçalho mostra o endereço cadastrado, com um botão de reenviar limitado a 3 por hora por conta e 5 por IP. A página confirma ao abrir, sem botão, e sem exigir sessão, para o link funcionar aberto no celular. As consequências: o link de redefinição e o aviso de senha alterada só vão para endereços confirmados. A conta não confirmada que pede a redefinição recebe o e-mail de confirmação no lugar do link, com a mesma resposta 202: ninguém fica trancado fora da conta, e o link que dá acesso a ela só vai para um endereço confirmado. As contas que já existiam ficam como não confirmadas. **Risco residual aceito pelo autor:** se alguém cadastrar por engano o e-mail de outra pessoa, essa pessoa pode confirmar a conta e depois tomá-la pela redefinição; para isso ela teria de confirmar de propósito uma conta que não é dela, e exigir a sessão para confirmar fecharia o caso ao custo de obrigar a entrar na conta antes, o que atrapalharia o teste de usabilidade. **Fora do escopo (decisão do autor):** os avisos de retorno e de reclamação do Resend (webhooks), que exigiriam uma rota pública com verificação de assinatura, já que o Resend bloqueia sozinho os endereços que voltaram (o PR #96 os citava como parte do B-98); e a troca do e-mail da conta, que pode entrar no B-53, com nova confirmação.

**Desligamento da API (19/11/2026, decisão do autor).** Vale para a API toda, não só para a redefinição: a cada deploy, o Render manda SIGTERM, e `app.enableShutdownHooks()` faz a API desligar em ordem. Os envios em andamento terminam primeiro (`BackgroundTasks`, no `beforeApplicationShutdown`), o servidor HTTP fecha, e a conexão com o banco fecha por último (`PrismaService`, no `onApplicationShutdown`). Antes, sem os ganchos, um envio em andamento no momento do deploy se perdia; e, como o Nest roda primeiro os ganchos do módulo global do Prisma, a conexão com o banco era fechada antes de esperar os envios. Um e2e confere a ordem.

**Revisão de segurança da redefinição de senha (17/11/2026, B-80).** Feita antes do commit, pela leitura do código e pelos testes, sem teste de invasão. O fluxo foi conferido contra: descoberta de contas pelo pedido (mesma resposta 202, dada antes de consultar o banco, e limite por e-mail que conta o texto digitado, exista a conta ou não); vazamento do banco (só o SHA-256 do token de 32 bytes); link apontando para outro site (montado só com o `WEB_ORIGIN`, nunca com o `Host`); token nos logs (vai depois do `#`, o log da API registra só o caminho, e `console` é recusado em produção); token vazando pela página (`Referrer-Policy: no-referrer`, token tirado da barra de endereço, nenhum script de terceiros no site); reuso, link vencido e dois usos simultâneos (uso único numa transação, com a mesma resposta 400); sessão roubada que continua aberta (a troca encerra todas as sessões e os links pendentes, não abre sessão nova e avisa por e-mail); envio forjado por outro site (`OriginGuard` nas duas rotas); adivinhação de tokens (32 bytes e limite por IP). Cada item tem e2e ou teste unitário. **Correções aplicadas na revisão (decisão do autor):** (1) nenhum texto digitado pelo usuário entra em e-mail de conta (regra acima); (2) restrição única por usuário e finalidade na tabela de tokens, porque dois pedidos simultâneos podiam deixar dois links válidos; (3) a falha do envio vai para o log só com o tipo e o código do erro, porque a mensagem de um erro do banco ou do provedor podia repetir o endereço. **Riscos residuais aceitos pelo autor:** a descoberta de contas pelo 409 do cadastro (limitação acima); o consumo da cota diária do provedor de e-mail (100 por dia, seção 6) por quem usar muitos IPs, que é indisponibilidade e não vazamento, já que cada endereço recebe no máximo 3 pedidos por hora, e os contadores ficam na memória e zeram quando a API reinicia, como no login (R-16); o histórico do navegador, que pode guardar o endereço completo antes de o token sair da barra, com o efeito limitado pela validade de 60 minutos, pelo uso único e pelo fim do link na troca da senha; e, até o B-98, o cadastro com o e-mail de outra pessoa, que não dá acesso a contas alheias, porque o link só chega à caixa de entrada do dono do endereço.

### Autorização

- Toda rota `/api/me/*` e `/api/recommendations` usa o `userId` **da sessão**, nunca de parâmetro ou corpo. Assim, um usuário não tem como alterar dados de outro: não existe rota que receba o ID de outro usuário. **Provado no B-30 (10/11/2026):** o e2e `apps/api/test/ownership.e2e-spec.ts` passa como uma pessoa por todas as rotas com sessão, sobre os mesmos jogos de outra, e confere que os dados da outra ficam iguais no banco (usuário, sessões, notas, listas e preferências) e na API; um `userId` no corpo ou na consulta, ou um e-mail e um papel no `PATCH /me`, são ignorados. O inventário lê as rotas registradas no servidor e confere que são as do Swagger mais as exceções declaradas no teste (hoje só `POST /api/internal/reload-index`, fora da documentação pública e protegida pelo segredo interno), que nenhuma tem parâmetro de caminho fora de `slug`, `list` e `key` e que as rotas com sessão são exatamente as da prova: uma rota nova com sessão faz o teste falhar até entrar nela. Para conferir que o teste pega a falha, o filtro de `userId` foi tirado, um ponto por vez, local e sem commit, da remoção da nota, da remoção da lista, da limpeza das listas exclusivas, da troca das preferências, da leitura das listas na biblioteca e da leitura das listas na recomendação: as seis mutações foram pegas, todas só pelo e2e de posse.
- O papel `ADMIN` existe no modelo, mas nenhuma rota P0 depende dele. A ingestão é executada por linha de comando e o recarregamento do índice é protegido por segredo de ambiente.

### Proteções da API

| Ameaça | Medida |
| --- | --- |
| CSRF | `SameSite=Lax` impede o envio do cookie em requisições POST, PUT, PATCH e DELETE vindas de outros sites; como defesa adicional, o `OriginGuard` rejeita métodos que alteram dados quando o cabeçalho `Origin` não é a origem do frontend. Nenhuma rota GET altera dados |
| Força bruta no login | `@nestjs/throttler` com dois limites no login: por IP (5 por minuto) e por conta (10 a cada 15 minutos). O IP repassado pela hospedagem pode ser forjado em parte das requisições, então o limite por conta é o que protege cada conta sem depender da infraestrutura. O cadastro tem limite por IP (5 por hora), e contorná-lo forjando o IP fica como risco aceito. **Acrescentado em 17/11/2026 (B-80):** o pedido de redefinição de senha tem limite por IP (5 por hora) e por e-mail (3 por hora), contra o envio de e-mails em massa para o mesmo endereço; a confirmação tem limite por IP (5 por minuto), como o login |
| XSS e roubo de sessão | Cookie `HttpOnly` (inacessível ao JavaScript); React escapa conteúdo por padrão; `dangerouslySetInnerHTML` proibido por regra de lint; resumos vindos da IGDB tratados como texto puro |
| Cabeçalhos inseguros | helmet |
| Entrada malformada | Schemas Zod em corpo, consulta e parâmetros, com limites (paginação máxima, tamanho de texto, valores de enum) |
| SQL injection | Consultas pelo Prisma, sem SQL montado por concatenação |
| Vazamento de detalhes internos | Filtro global de exceções devolve mensagem genérica para erro 500 e registra o detalhe só no log |
| CORS | Desnecessário no fluxo normal (mesma origem via *rewrite*); quando habilitado, restrito a `WEB_ORIGIN` |
| Links externos | Abertos com `rel="noopener noreferrer"` |

### Segredos e dados pessoais

- Segredos (`DATABASE_URL`, credenciais da IGDB, segredo de recarga e, a partir do B-81, a chave do provedor de e-mail) só em variáveis de ambiente do provedor e do CI; nunca no repositório, no frontend ou nos logs.
- Logs registram método, rota, status, duração e `requestId`; nunca senha, cookie, token ou corpo de login. **Alterado em 24/11/2026 (B-101, decisão do autor):** o IP, que o log de pedidos também guardava, deixou de ser registrado, porque o log fica nos EUA e o legítimo interesse não tem mecanismo claro de transferência internacional; o tamanho do `X-Forwarded-For` continua e basta para conferir o `TRUST_PROXY_HOPS`. O token de redefinição vai no link depois do `#`, que o navegador não envia ao servidor (F-26).
- O e-mail do usuário passa também pelo provedor de envio, só para os e-mails da conta (RNF-06, acrescentado em 11/11/2026).
- Coleta mínima, de acordo com o princípio da necessidade da LGPD: e-mail, nome de exibição, avaliações, listas e preferências; no P1, o Steam ID e a URL do avatar público de uma conta Steam ou Google vinculada. A página "Como funciona" informa que dados são guardados e para quê. A exclusão de conta pelo próprio usuário é P1 (F-19); até lá, exclusão mediante pedido por e-mail. **Corrigido em 24/11/2026 (B-101):** quem informa os dados guardados, para quê, por quanto tempo e com quem é a política de privacidade (`/privacidade`, F-58); a exclusão pelo próprio usuário virou P0 (B-52), e até ela existir o pedido vai ao e-mail de contato da política. As bases legais, a transferência internacional e o teste de balanceamento do legítimo interesse estão em `docs/privacidade.md`.
- Dependências: `pnpm audit` no CI como aviso, sem bloquear o build por vulnerabilidades sem correção disponível.

## 9. Testes e qualidade

**O critério é cobrir o que pode quebrar a demonstração ou a tese central, e não atingir um percentual de cobertura.** Nenhuma meta numérica de cobertura é definida; o relatório de cobertura é gerado apenas para orientar onde faltam testes.

### Níveis de teste

| Nível | Ferramenta | O que cobre | Classe |
| --- | --- | --- | --- |
| Unitário, funções puras | Jest | Pontuação (perfil ponderado, cosseno, penalidade por modo, desempate, exclusão de já avaliados, explicação), TF-IDF, critério indie, normalização de popularidade | Obrigatório |
| Unitário, mapeamento | Jest + fixtures JSON | Conversão de respostas reais da IGDB, salvas como fixtures no B-07, para o modelo interno, incluindo campos ausentes | Obrigatório |
| Unitário, services | Jest + *fakes* de repositório | Regras de cadastro (e-mail duplicado), avaliação fora de 1 a 5, modo inválido | Obrigatório |
| Integração e e2e da API | Jest + Supertest + PostgreSQL de teste | Cadastro, login, logout, rota protegida sem sessão; uma pessoa não altera dados de outra; avaliação e listas persistem; recomendações mudam conforme o modo; formato de erro | Obrigatório |
| Frontend | Vitest + Testing Library | Cliente HTTP (validação das respostas e formato dos erros), destino seguro do `?next=`, formulários de entrar e cadastrar (validação e erros da API no campo certo), menu da sessão; depois, componente de avaliação e seletor de modo | Recomendado |
| Ponta a ponta no navegador | Playwright | O roteiro da demonstração completo | P1 (B-55) |
| Avaliação offline da recomendação | Script de linha de comando | Métricas da seção 12 sobre perfis sintéticos | Obrigatório |
| Teste de usabilidade | Sessões moderadas com jogadores | Tarefas do fluxo principal e percepção das recomendações | Obrigatório (parte da avaliação do TCC) |

### Dados de teste

- Os e2e usam um banco próprio, com o nome do banco de desenvolvimento seguido de `_e2e`: antes da suíte, ele é criado se faltar e recebe as migrations com `prisma migrate deploy`; cada arquivo de teste limpa as tabelas que usa. A suíte se recusa a rodar num banco sem o sufixo ou fora de `localhost`, para nunca truncar o banco de desenvolvimento nem o de produção.
- Um catálogo sintético pequeno (dezenas de jogos com atributos escolhidos a dedo) permite afirmar resultados exatos: "um perfil que gosta de *roguelike* e *pixel art* recebe primeiro o jogo X".
- Nenhum teste automatizado chama a IGDB real. O cliente IGDB é testado contra fixtures.

### Teste de usabilidade

Realizado na semana 21 (B-44), com 8 a 12 jogadores recrutados entre os respondentes da pesquisa que aceitaram contato e outros voluntários. Tarefas: criar conta, escolher preferências, encontrar um jogo por gênero, avaliar três jogos, trocar o modo de descoberta e dizer se entende por que um jogo foi recomendado. Registro: conclusão de cada tarefa, dificuldades observadas, um questionário SUS e uma pergunta aberta sobre a relevância das recomendações. O resultado é descrito no TCC como evidência qualitativa de amostra pequena, sem generalização.

### Pipeline de qualidade

| Momento | Verificações | Bloqueia? |
| --- | --- | --- |
| Pre-commit (Husky + lint-staged) | ESLint com correção automática e Prettier nos arquivos alterados | Sim |
| Pull request e push na `main` (GitHub Actions) | Instalação → `prisma generate` → lint → checagem de tipos → testes unitários → migrations no PostgreSQL de serviço → e2e → build da API e do frontend | Sim |
| Auditoria de dependências | `pnpm audit` | Não (só aviso) |
| Antes de cada marco | Execução manual do roteiro de demonstração no ambiente implantado | Sim, para fechar o marco |

A checagem de tipos roda no CI e não no pre-commit, para que o commit continue rápido.

### Definição de pronto de um item

Um item do backlog está concluído quando: o critério de conclusão do item foi atingido; há teste para a regra principal (quando houver regra); o CI está verde; o endpoint novo está no Swagger; e a mudança está implantada no ambiente de demonstração.

## 10. Modelagem de dados

O diagrama entidade-relacionamento completo está na seção 11 (diagrama 3).

### Entidades principais

| Entidade | Responsabilidade | Origem dos dados | Requisitos |
| --- | --- | --- | --- |
| `User` | Conta, papel e modo de descoberta escolhido; a data da confirmação do e-mail (`emailConfirmedAt`, acrescentada em 21/11/2026 pelo B-98) | Cadastro | F-01, F-12, F-26 |
| `Session` | Sessão ativa (hash do token e expiração) | Login | F-01 |
| `AccountToken` | Token de uso único enviado por e-mail (hash, finalidade e expiração), um só ativo por usuário e finalidade; a redefinição de senha e, desde 21/11/2026, a confirmação do e-mail (B-98). **Acrescentado em 17/11/2026 (B-80)** | Pedido de redefinição | F-26 |
| `Game` | Jogo do catálogo: nome, resumo, capa, lançamento, status, popularidade bruta e normalizada, se é indie, link oficial, país do estúdio e a origem desse dado | Ingestão (IGDB e Wikidata) | F-02, F-05, F-06, F-07 |
| `Company` | Desenvolvedora ou publicadora, com país | Ingestão | F-03, F-06 |
| `GameCompany` | Papel de cada empresa em cada jogo (desenvolvedora, publicadora) | Ingestão | F-03 |
| `Country` | Tabela de países (código ISO 3166-1 numérico, sigla, nome em português) | Seed | F-06 |
| `Feature` | Atributo de conteúdo: gênero, tema ou palavra-chave, com seu peso IDF | Ingestão | F-04, F-05, F-10 |
| `GameFeature` | Associação jogo-atributo; o peso TF-IDF não é gravado, a API o refaz a partir do IDF de `Feature` (B-31) | Ingestão | F-04, F-11 |
| `Language` e `GameLanguage` | Idiomas e tipo de suporte (interface, legendas, áudio) | Seed + ingestão | F-06 |
| `Platform` e `GamePlatform` | Plataforma onde o jogo roda, com o id, o slug, o nome e a abreviação da IGDB; o nome curto de exibição vem de `config/platforms.json`, na leitura. **Acrescentado em 23/11/2026 (B-84)**. **Acrescentado em 24/11/2026 (B-85):** slug único, porque ele é o valor do filtro do catálogo | Ingestão | F-34, F-35 |
| `GameStoreLink` | Link do jogo em cada loja (enum `Store`, nove lojas), um por loja, como a IGDB o registra; o da Steam é montado pelo `steamAppId`. O botão de cada loja é decidido em `config/stores.json`. **Acrescentado em 23/11/2026 (B-84)** | Ingestão | F-34 |
| `Rating` | Nota de 1 a 5 de um usuário para um jogo | Usuário | F-08 |
| `ListEntry` | Jogo em uma lista do usuário (favoritos, concluídos, quero jogar) | Usuário | F-08 |
| `UserPreference` | Gêneros e temas escolhidos na partida a frio (e etiquetas, desde o B-34) | Usuário | F-10 |
| `IngestionRun` | Registro de cada execução da ingestão: início, fim, status, contagens, versão do critério, escala da popularidade e resumo de erros | Ingestão | F-02 |
| `IngestionReviewFlag` | Alerta de revisão gerado por uma execução (estúdio sem efeito atual, empresa-mãe não revisada, data nova, mudança de lado, saída do conjunto candidato, jogo de coleção fora do catálogo) | Ingestão | F-02 |
| `Collection` e `CollectionGame` | Coleção cultural curada (nome, descrição, ordem) e os jogos aprovados nela | Arquivo de curadoria versionado, sincronizado pela ingestão | F-24 |

### Decisões de modelagem

| Decisão | Justificativa |
| --- | --- |
| Chaves compostas em `Rating` (usuário, jogo), `ListEntry` (usuário, jogo, lista), `UserPreference` e tabelas associativas | O banco garante que não há duas avaliações do mesmo jogo pela mesma pessoa; o `PUT` vira um *upsert* simples |
| Nota de 1 a 5 numa restrição `CHECK` da migration, além do contrato (`RatingScoreSchema`); `Restrict` nas chaves estrangeiras de `Rating` e `ListEntry` para `Game` e de `UserPreference` para `Feature`, e cascata nas de `User` | O Prisma não declara `CHECK` no schema, então ela fica na migration e vale até para gravação por fora da API. A ingestão nunca apaga jogo nem atributo, e o `Restrict` impede que uma exclusão manual leve avaliações, listas e preferências sem aviso; apagar o usuário leva os dados dele junto (B-26) |
| `igdbId` único em `Game`, `Company`, `Language`; único composto `(type, igdbId)` em `Feature` | Ingestão idempotente: rodar duas vezes atualiza em vez de duplicar. Gêneros, temas e palavras-chave têm numerações independentes na IGDB |
| `slug` único em `Game` | URLs legíveis e estáveis para a ficha do jogo e para buscadores |
| Jogo rejeitado na primeira avaliação não é gravado; jogo gravado que passa a ser rejeitado fica com `inCatalog = false`, com o veredito (`criteriaVerdict`) e a versão do critério (`criteriaVersion`, hash do arquivo) | Avaliações e listas apontam para o jogo, então ele não é apagado. O campo se chama `inCatalog`, não `isIndie`, porque o jogo sai também por motivos que não dizem nada sobre ser indie (cancelado, ficha incompleta, sem sinal de interesse); as consultas da interface sempre filtram `inCatalog = true` (renomeado no B-13), exceto a biblioteca do usuário, que mostra o jogo marcado com `inCatalog: false`, porque a maioria dos recém-lançados sem sinal de interesse sai do catálogo no fim da carência (B-27) |
| Índices em `Game(inCatalog, releaseStatus)`, `Game(studioCountryCode)`, `GameFeature(featureId)`, `Company(countryCode)` e `Session(expiresAt)` | Correspondem aos filtros do catálogo, à busca por atributo e à limpeza de sessões |
| Busca textual por nome com `ILIKE` no P0 | Suficiente para cerca de 20 mil jogos; busca *full-text* do PostgreSQL fica como P2. O Prisma repassa o texto sem escapar, então `%`, `_` e `\` digitados são escapados pela API (B-20). A busca diferencia acentos ("pokemon" não acha "Pokémon"); resolver isso exige a extensão `unaccent` ou a busca *full-text* |
| Nomes de gênero e tema traduzidos na leitura, por um arquivo versionado (`config/feature-labels.json`) indexado pelo slug | A IGDB entrega os nomes em inglês e a interface é em português. O banco continua igual à IGDB; um slug sem tradução aparece com o nome original, e a mesma tradução serve à explicação das recomendações. O gênero Indie, presente em todos os jogos do catálogo, fica fora das opções de filtro e dos cards, porque não distingue um jogo de outro (B-20) |
| Recomendações não são persistidas | São calculadas na hora a partir do índice em memória; persistir criaria problema de invalidação sem benefício no MVP |
| Pesos TF-IDF refeitos na API, a partir do IDF gravado em `Feature`; `GameFeature` guarda só o vínculo | Qualquer mudança no catálogo muda o N, todos os IDF e quase todos os pesos: gravados, eles eram regravados em cerca de 72% das linhas de `GameFeature` a cada execução. Refeitos com a mesma função da ingestão, saem iguais aos gravados (comparação de 02/11/2026: 166.282 pesos, diferença máxima de 1,1 × 10⁻¹⁶), e mudar as fatias ou a normalização em `config/recommendation.json` passa a valer com a recarga do índice, sem nova ingestão (B-31; `docs/vetorizacao-tfidf.md`) |
| Imagens de capa e mídia da ficha não são armazenadas | Guarda-se só o identificador da imagem; a URL é montada para a CDN de imagens da IGDB, com atribuição visível. Cada tela pede o tamanho que a própria CDN já serve (`t_cover_small`, `t_cover_big`…), carregado sob demanda, sem passar pelo otimizador de imagens da Vercel: a cota mensal do plano gratuito pode não comportar um catálogo de cerca de 20 mil jogos. Jogo sem capa mostra uma imagem substituta. Se a CDN da IGDB cair, somem só as capas. **Ampliado em 24/11/2026 (B-134):** vale para toda a mídia da ficha: capturas e artes pelo `image_id`, nos tamanhos que a CDN já serve (`t_screenshot_med`, `t_screenshot_big`, `t_screenshot_huge`, `t_720p`, `t_1080p`), e vídeos pelo id do YouTube, com o player de `youtube-nocookie.com` carregado só no clique. Nada vai para armazenamento na nuvem. Se a CDN da IGDB cair, somem a capa e as imagens da galeria, e a ficha continua funcionando; o trailer depende só do YouTube |
| Fotos de perfil não são enviadas pelo usuário | O avatar é feito com as iniciais do nome, no frontend (feito no B-29, em 16/11/2026: a primeira letra da primeira e da última palavra, sem as partículas, num círculo neutro). No P1, uma conta com Steam (F-31) ou Google (F-32) vinculado usa o avatar de lá, guardando só a URL em `User.avatarUrl`, com a origem em `User.avatarSource`. Upload próprio é P2 (F-33): o disco do Render é apagado a cada deploy e o banco não é lugar de arquivo, então ele exige um serviço de armazenamento de objetos, além de validação, redimensionamento e exclusão junto com a conta |
| Critério indie em arquivo JSON versionado (`config/indie-criteria.json`) | Fica rastreável no Git, revisável na banca e alterável sem migration |
| `popularityCount` (a contagem reconstruída, inteira) e `popularityNorm` gravados no jogo; a unidade da IGDB, o máximo e a mediana gravados em `IngestionRun` | A unidade muda todo dia com a base de usuários da IGDB, mas a contagem de um jogo não: guardar a contagem evita regravar todo o catálogo a cada execução, e a fração da IGDB se recupera multiplicando a contagem pela unidade da execução (B-13) |
| País do estúdio resolvido na ingestão e gravado em `Game.studioCountryCode`, com `studioCountrySource` (IGDB ou WIKIDATA) | A IGDB tem o país em 39% do catálogo e o Wikidata completa até cerca de 50% (M0); resolver uma vez na ingestão mantém a consulta do filtro simples e deixa a origem do dado rastreável |
| Filtro de português aceita pt-BR e pt-PT, com qualquer tipo de suporte, e separa "não tem" (idiomas informados, nenhum português) de "não informado" (nenhum idioma) | Quem lê pt-BR entende pt-PT, que acrescenta 788 jogos aos 6.468 com pt-BR; só 25 jogos têm português apenas no áudio, e a ficha mostra a variante e o tipo de suporte. A separação segue o F-06 (B-21). Um índice em `GameLanguage(languageId)` foi medido e ganhou de 10 a 15 ms, então ficou de fora |
| Coleções em arquivo versionado (`config/collections.json`), sincronizadas pela ingestão | A curadoria fica revisável no Git e na banca, como o critério indie; o banco guarda só o resultado para as consultas. Cada coleção guarda também os recusados com o motivo e as regras do script de sugestão, e começa como rascunho (`published: false`), fora do banco e do mínimo de 10 jogos. O vínculo do jogo que sai do catálogo continua gravado e as consultas filtram o catálogo (B-57; `docs/colecoes.md`) |
| Datas em UTC; IDs internos UUID | Padrão sem ambiguidade; os IDs internos não expõem a contagem de usuários |

### Volume esperado

O tamanho do catálogo foi definido no M0 (B-07): cerca de 20 mil jogos, depois do recorte aprovado (relatório do M0, `docs/m0-relatorio-igdb.md`, seção 8). Nessa ordem de grandeza, tanto o banco gratuito de 1 GB quanto o índice em memória dentro dos 512 MB da API têm folga (índice estimado em poucos MB); os valores reais são medidos na carga inicial (B-14) e no B-31, e não presumidos. Se o catálogo ficar grande demais, o corte é feito por data de lançamento ou por um mínimo de popularidade, registrado no critério de ingestão.

## 11. Diagramas

Todos os diagramas estão em Mermaid e foram validados com o renderizador oficial (`@mermaid-js/mermaid-cli`). Ao exportar este documento para Markdown, eles renderizam diretamente no GitHub e podem ser versionados em `docs/` no repositório.

### 11.1 Diagrama de contexto

Quem usa o sistema e com quais sistemas externos ele conversa. A IGDB só é acessada pela rotina de ingestão.

```mermaid
flowchart LR
    jogador(["Jogador"])
    autor(["Autor e mantenedor"])
    subgraph plataforma["Plataforma de descoberta de jogos independentes"]
        web["Aplicação web<br/>Next.js"]
        api["API REST<br/>NestJS"]
        db[("PostgreSQL")]
        ingest["Rotina de ingestão<br/>CLI"]
    end
    igdb[["IGDB API<br/>dados de jogos e empresas"]]
    wikidata[["Wikidata<br/>país de origem dos jogos"]]
    loja[["Página oficial do jogo<br/>ex.: Steam"]]
    jogador -->|"navega, avalia e recebe recomendações"| web
    web -->|"HTTPS + JSON"| api
    api -->|"Prisma"| db
    autor -->|"executa ou agenda"| ingest
    ingest -->|"consultas em lote"| igdb
    ingest -->|"consulta SPARQL"| wikidata
    ingest -->|"grava catálogo e vetores"| db
    web -->|"link de saída"| loja
```

### 11.2 Arquitetura do sistema

Monólito modular com camada transversal comum; a ingestão é uma segunda entrada que reutiliza o `PrismaModule`.

```mermaid
flowchart TB
    subgraph cliente["Navegador"]
        ui["Páginas e componentes"]
    end
    subgraph front["Frontend: Next.js"]
        rsc["Server Components<br/>catálogo, ficha do jogo, SEO"]
        rcc["Client Components<br/>avaliação, listas, modo, formulários"]
        proxy["Rewrite /api/*<br/>mesma origem para o cookie"]
    end
    subgraph back["Backend: NestJS (monólito modular)"]
        glob["Camada transversal<br/>helmet · throttler · guards · pipes Zod · filtro de exceções · logs"]
        auth["AuthModule"]
        users["UsersModule"]
        catalog["CatalogModule"]
        library["LibraryModule"]
        reco["RecommendationModule<br/>índice de conteúdo em memória"]
        health["HealthModule"]
        prisma["PrismaModule"]
    end
    subgraph jobs["Ingestão: aplicação Nest standalone"]
        ing["IngestionModule<br/>cliente IGDB · Wikidata · mapeamento · critério indie · coleções · TF-IDF"]
    end
    db[("PostgreSQL gerenciado")]
    igdb[["IGDB API"]]
    wd[["Wikidata"]]
    ui --> rsc
    ui --> rcc
    rcc --> proxy
    rsc -->|"fetch no servidor"| glob
    proxy --> glob
    glob --> auth & users & catalog & library & reco & health
    auth & users & catalog & library & reco --> prisma
    prisma --> db
    ing -->|"OAuth Twitch + consultas"| igdb
    ing -->|"SPARQL"| wd
    ing --> prisma
```

### 11.3 Entidade-relacionamento

Atributos essenciais, chaves e cardinalidades. Tabelas associativas usam chave primária composta.

```mermaid
erDiagram
    USER ||--o{ SESSION : "possui"
    USER ||--o{ ACCOUNT_TOKEN : "recebe"
    USER ||--o{ RATING : "faz"
    USER ||--o{ LIST_ENTRY : "mantém"
    USER ||--o{ USER_PREFERENCE : "declara"
    GAME ||--o{ RATING : "recebe"
    GAME ||--o{ LIST_ENTRY : "aparece em"
    GAME ||--o{ GAME_FEATURE : "é descrito por"
    FEATURE ||--o{ GAME_FEATURE : "descreve"
    FEATURE ||--o{ USER_PREFERENCE : "é escolhida em"
    GAME ||--o{ GAME_COMPANY : "envolve"
    COMPANY ||--o{ GAME_COMPANY : "participa de"
    COUNTRY |o--o{ COMPANY : "registra"
    COUNTRY |o--o{ GAME : "país do estúdio"
    COLLECTION ||--o{ COLLECTION_GAME : "reúne"
    GAME ||--o{ COLLECTION_GAME : "faz parte de"
    GAME ||--o{ GAME_LANGUAGE : "suporta"
    LANGUAGE ||--o{ GAME_LANGUAGE : "é suportado em"
    USER {
        uuid id PK
        string email UK
        string passwordHash
        string displayName
        enum role "USER ou ADMIN"
        enum discoveryMode "POPULAR, BALANCED ou DISCOVERY"
        datetime onboardingCompletedAt
        datetime createdAt
    }
    SESSION {
        uuid id PK
        uuid userId FK
        string tokenHash UK
        datetime expiresAt
        datetime createdAt
    }
    ACCOUNT_TOKEN {
        uuid id PK
        uuid userId FK
        enum purpose "PASSWORD_RESET"
        string tokenHash UK
        datetime expiresAt
        datetime createdAt
    }
    GAME {
        uuid id PK
        int igdbId UK
        string slug UK
        string name
        text summary
        string coverImageId
        date firstReleaseDate
        enum releaseStatus "RELEASED, EARLY_ACCESS ou UPCOMING"
        enum releaseDatePrecision "DAY, MONTH, QUARTER, YEAR ou TBD"
        boolean steamEarlyAccess
        int popularityCount
        float popularityNorm
        boolean inCatalog
        json criteriaVerdict
        string criteriaVersion
        string storeUrl
        int studioCountryCode FK
        enum studioCountrySource "IGDB ou WIKIDATA"
        datetime syncedAt
    }
    COLLECTION {
        uuid id PK
        string slug UK
        string name
        text description
        int sortOrder
    }
    COLLECTION_GAME {
        uuid collectionId PK, FK
        uuid gameId PK, FK
    }
    COMPANY {
        uuid id PK
        int igdbId UK
        string name
        int countryCode FK
    }
    COUNTRY {
        int code PK "ISO 3166-1 numérico"
        string alpha2 UK
        string namePt
    }
    GAME_COMPANY {
        uuid gameId PK, FK
        uuid companyId PK, FK
        boolean isDeveloper
        boolean isPublisher
    }
    FEATURE {
        uuid id PK
        enum type "GENRE, THEME ou KEYWORD"
        int igdbId
        string name
        string slug
        float idf
    }
    GAME_FEATURE {
        uuid gameId PK, FK
        uuid featureId PK, FK
    }
    LANGUAGE {
        uuid id PK
        int igdbId UK
        string locale
        string namePt
    }
    GAME_LANGUAGE {
        uuid gameId PK, FK
        uuid languageId PK, FK
        boolean interface
        boolean subtitles
        boolean audio
    }
    RATING {
        uuid userId PK, FK
        uuid gameId PK, FK
        int score "1 a 5"
        datetime updatedAt
    }
    LIST_ENTRY {
        uuid userId PK, FK
        uuid gameId PK, FK
        enum listType PK "FAVORITE, COMPLETED ou WANT_TO_PLAY"
        datetime createdAt
    }
    USER_PREFERENCE {
        uuid userId PK, FK
        uuid featureId PK, FK
        datetime createdAt
    }
    INGESTION_RUN {
        uuid id PK
        datetime startedAt
        datetime finishedAt
        enum status "RUNNING, SUCCEEDED ou FAILED"
        int gamesFetched
        int gamesUpserted
        int gamesRejected
        text errorSummary
    }
```

`INGESTION_RUN` não tem relacionamentos: é um registro de auditoria das execuções.

### 11.4 Sequência de autenticação e acesso a rota protegida

```mermaid
sequenceDiagram
    autonumber
    actor J as Jogador
    participant W as Next.js
    participant A as API (AuthController)
    participant S as AuthService
    participant DB as PostgreSQL
    J->>W: Envia e-mail e senha
    W->>A: POST /api/auth/login (via rewrite)
    A->>A: Valida o corpo com schema Zod
    A->>S: login(email, senha)
    S->>DB: Busca usuário por e-mail
    DB-->>S: Usuário e hash da senha
    S->>S: Verifica a senha com Argon2id
    alt credenciais inválidas
        S-->>A: Erro de autenticação
        A-->>W: 401 com mensagem genérica
    else credenciais válidas
        S->>DB: Cria sessão (hash do token, expiração)
        S-->>A: Token de sessão
        A-->>W: 204 + Set-Cookie (HttpOnly, Secure, SameSite=Lax)
    end
    Note over J,DB: Acesso a uma rota protegida
    J->>W: Abre "Minhas recomendações"
    W->>A: GET /api/recommendations (com cookie)
    A->>A: SessionAuthGuard calcula o hash do token
    A->>DB: Busca sessão válida e usuário
    alt sessão ausente ou expirada
        A-->>W: 401
        W-->>J: Redireciona para o login
    else sessão válida
        A->>A: Anexa o usuário à requisição
        A-->>W: 200 + recomendações
        W-->>J: Exibe as recomendações
    end
```

### 11.5 Sequência de recomendação

```mermaid
sequenceDiagram
    autonumber
    actor J as Jogador
    participant W as Next.js
    participant C as RecommendationController
    participant U as GenerateRecommendationsUseCase
    participant L as RecommendationRepository
    participant I as ContentIndex (memória)
    J->>W: Abre a visão geral no modo Equilibrado
    W->>C: GET /api/recommendations?mode=balanced
    C->>U: execute(userId, mode)
    U->>L: Avaliações, listas e preferências do usuário
    L-->>U: Interações e, dos jogos fora do índice, os atributos
    alt sem avaliações, listas nem preferências
        U-->>C: Listas vazias + indicação de onboarding
    else perfil disponível
        U->>I: Vetores TF-IDF dos jogos com interação (fora do índice, com o IDF dele)
        U->>U: Monta o vetor de perfil ponderado
        U->>I: Similaridade do cosseno com os candidatos, uma vez por requisição
        U->>U: score = cos - lambda(modo) x popularidade, sem os já avaliados
        U->>U: Interesses: gêneros e temas que cobrem a biblioteca
        U->>U: Prateleiras: recortes dos candidatos por interesse e "em breve"
        U->>U: Lista principal: intercala as prateleiras pelas cotas dos interesses
        U->>U: Visão geral sem repetição e atributos de maior contribuição
        U->>L: Dados de exibição dos jogos escolhidos
        L-->>U: Nome, capa, situação, data e gêneros
        U-->>C: Lista principal e prateleiras com justificativa
    end
    C-->>W: 200 + JSON
    W-->>J: Lista principal e prateleiras, com "Recomendado por: ..."
```

O "ver mais" (`GET /api/recommendations/lists/:key`) segue os mesmos passos até as listas e devolve uma página de uma lista só, sem tirar as repetições. **Alterado em 03/11/2026 (correção do F-11, B-71):** antes, a sequência terminava numa lista única, ordenada e cortada.

### 11.6 Fluxo de dados entre as camadas

Caminho de uma requisição que altera dados, com os pontos de saída por erro (linhas tracejadas).

```mermaid
flowchart LR
    subgraph F["Frontend: Next.js"]
        f1["Página ou formulário"]
        f2["Validação no cliente<br/>schema compartilhado"]
    end
    subgraph A["API: NestJS"]
        a1["Middleware<br/>helmet · request-id · log"]
        a2["Guard<br/>sessão e origem"]
        a3["Pipe<br/>validação Zod"]
        a4["Controller<br/>contrato HTTP"]
        a5["Service ou caso de uso<br/>regras de negócio"]
        a6["Repository<br/>consultas Prisma"]
        a7["Filtro de exceções<br/>erro padronizado"]
    end
    db[("PostgreSQL")]
    f1 --> f2 -->|"JSON"| a1 --> a2 --> a3 --> a4 --> a5 --> a6 -->|"SQL"| db
    db -->|"linhas"| a6
    a6 -->|"objetos tipados"| a5
    a5 -->|"DTO de resposta"| a4
    a4 -->|"JSON"| f1
    a2 -.->|"401 ou 403"| a7
    a3 -.->|"400"| a7
    a5 -.->|"erro de domínio"| a7
    a7 -.->|"JSON de erro"| f1
```

## 12. Recomendação e análise de IA

**Decisão: recomendação por conteúdo com TF-IDF, similaridade do cosseno e um termo de popularidade ajustável pelo usuário (alternativa 2). Nenhuma IA generativa nem serviço externo no MVP.** Uma evolução com embeddings semânticos fica como P2 (F-27), condicionada a critérios de avaliação definidos abaixo.

### Comparação das alternativas

| Critério | (1) Regras e filtros | (2) Pontuação e ranqueamento por conteúdo | (3) IA: embeddings, modelos ou serviços externos |
| --- | --- | --- | --- |
| Como funciona | Mostra jogos que têm os gêneros ou temas escolhidos, ordenados por popularidade | Vetor de atributos por jogo, perfil ponderado pelas avaliações, ranqueamento por similaridade com ajuste de popularidade | Vetores semânticos dos resumos, gerados por modelo; ou ranqueamento e explicação por modelo de linguagem via API |
| Personalização | Baixa: duas pessoas com os mesmos filtros recebem a mesma lista | Real: cada avaliação muda o perfil, inclusive avaliações negativas | Potencialmente maior, ao capturar semelhanças que os atributos não descrevem |
| Dados necessários | Atributos dos jogos | Atributos dos jogos e as avaliações do próprio usuário; nenhum dado de outros usuários | Resumos de boa qualidade em todos os jogos; os da IGDB são curtos ou ausentes em parte dos jogos pequenos (a medir no B-07) |
| Complexidade | Baixa | Média: álgebra de vetores esparsos, sem bibliotecas especiais | Alta: pipeline de modelo, armazenamento de vetores densos, calibração do híbrido |
| Custo | Nenhum | Nenhum | Modelo local: tempo de processamento na ingestão e memória. Serviço externo: custo por chamada, chave de API e dependência em tempo de requisição |
| Testabilidade | Alta | Alta: determinística, com resultado exato verificável em catálogo sintético | Baixa a média: resultados difíceis de prever; com modelo de linguagem, não determinísticos |
| Explicação ao usuário | Trivial ("você escolheu Roguelike") | Exata: os atributos que mais contribuíram para a pontuação | Embeddings não explicam por si só; explicação gerada por modelo de linguagem pode afirmar algo falso sobre o jogo |
| Jogos sem avaliações e não lançados | Funciona | Funciona: depende só dos atributos do jogo | Funciona com embeddings, se o resumo existir |
| Controle de popularidade | Por ordenação | Termo explícito na fórmula, com peso por modo | Precisa ser combinado com um termo explícito do mesmo jeito |
| Impacto no cronograma | Mínimo, mas não sustenta a proposta central nem o resultado do TCC | Cerca de três semanas (B-31 a B-33, B-36, B-37), já previstas | Mais algumas semanas e um risco técnico novo, sem ganho comprovado sobre a alternativa 2 |

A alternativa 1 não é recomendação personalizada: é o catálogo filtrado, que já existe em F-05 e será usado como *baseline* na avaliação. A alternativa 3 não é justificável no MVP: a proposta central (descoberta explicada, com controle de popularidade e jogos não lançados) é inteiramente atendida pela alternativa 2, e a IA adicionaria custo, incerteza e perda de explicabilidade sem uma melhora que possa ser demonstrada antes da defesa.

### Como a alternativa 2 funciona

**1. Vetores dos jogos (na ingestão, B-12).** Cada jogo é descrito por seus gêneros, temas e palavras-chave. O peso de cada atributo é o IDF (atributos raros pesam mais), multiplicado por um peso por tipo (palavras-chave valem menos que gêneros e temas, por serem mais ruidosas). Atributos presentes em pouquíssimos jogos ou em quase todos são descartados por limites configuráveis. Cada vetor é normalizado para norma 1.

**2. Perfil do usuário (na requisição).**

```
peso do jogo i:      w_i = (nota_i − 3) + b_i
  b_i = bônus de lista: favorito 2 · concluído 1 · quero jogar 0,5 (0 se não estiver em lista)
  jogo só em lista, sem nota: w_i = b_i

perfil:              u = Σ w_i · v_i  +  β · Σ e_f
  v_i = vetor do jogo i
  e_f = vetor unitário de cada gênero, tema ou etiqueta escolhido na partida a frio
  β   = peso das preferências declaradas (inicial 1)
```

Notas 1 e 2 entram com peso negativo e afastam o perfil daqueles atributos; nota 3 é neutra. **Decidido no B-32:** um jogo em duas listas (favorito com concluído ou com quero jogar) soma os dois bônus.

**3. Pontuação de cada candidato j.**

```
score(j) = cos(u, v_j) − λ_modo · pop_j

pop_j = log(1 + p_j/u) / log(1 + p_max/u)      popularidade normalizada entre 0 e 1
λ_modo (valores iniciais):  Populares −0,2 · Equilibrado 0 · Descobertas +0,3
λ_modo (calibrados no B-37, 16/11/2026):  Populares −0,3 · Equilibrado 0 · Descobertas +0,2
```

`p_j` é a fração da base de usuários da IGDB que marcou o jogo como "quero jogar" (primitivo "Want to Play" do PopScore), o mesmo indicador para jogos lançados e não lançados; zero quando não houver valor. **Revisto no B-13:** o valor não é uma contagem. Todos os 16.730 valores do catálogo aceito são múltiplos inteiros de 1/881.744, então o sistema reconstrói a contagem dividindo pela unidade `u`, a menor fração positiva da execução; se algum valor sair da grade, a execução falha em vez de normalizar errado. `p_max` é o máximo do **catálogo aceito** (763 pessoas em 23/10/2026), não o da IGDB inteira (1.708). Com o valor bruto na fórmula, `log(1 + p) ≈ p` e a normalização vira linear: a mediana de `pop_j` sairia 0,0066; com a contagem, sai 0,27, e o p90, 0,57. Limitação: a IGDB recalcula o valor todo dia, mas o sistema só o atualiza a cada ingestão. **Decidido no M0** (relatório do M0, `docs/m0-relatorio-igdb.md`, seção 8): substitui a proposta original (contagem de avaliações e, para não lançados, `hypes`), porque existe para 91% dos jogos lançados e 43% dos não lançados, enquanto as avaliações existem em 47% do catálogo (praticamente só lançados) e os `hypes` em 27% dos não lançados. A escala logarítmica evita que poucos sucessos dominem a normalização.

**4. Seleção.** Candidatos são todos os jogos indie que o usuário não avaliou e que não estão em nenhuma de suas listas, com cosseno acima de zero, para que todo jogo recomendado tenha ao menos um atributo a favor; jogo com vetor vazio fica de fora. Ordenação por pontuação. **Desempate, decidido no B-32:** sorteio fixo por usuário (hash de `userId + gameId`, com o id do jogo como último critério), para que o mesmo estado produza sempre a mesma lista e usuários com gosto parecido vejam empatados diferentes. A popularidade não entra no desempate (decisão do B-12): ela já está no termo λ do modo e, no desempate, contaria duas vezes, uma delas invisível. Os empates são frequentes: no modo Equilibrado, o sorteio decide boa parte do top-20 (medições em `docs/recomendacao.md`). A rota não recebe filtros (decidido no B-33): nenhuma tela do P0 os usa. **Alterado em 11/11/2026 (B-96, decisão do autor):** o "ver mais" passa a aceitar filtros, que recortam a lista já montada até o teto, sem mudar a pontuação nem a ordem; a visão geral continua sem filtros.

**Desvio registrado em 03/11/2026: listas por interesse (correção do F-11, B-71).** A proposta previa uma lista única com os N mais bem pontuados. Em produção, um perfil com vários jogos de RPG e aventura bem avaliados e alguns de terror recebeu só RPG e aventura no top-20: com um vetor de perfil único, o cosseno favorece o gosto dominante, e o secundário fica diluído. Os jogos que atendem o gosto secundário, justamente os menos expostos, quase nunca aparecem, o que contraria a proposta da plataforma; o corte fixo de 20 itens também prendia o jogador. A seleção passa a montar várias listas a partir do mesmo conjunto de candidatos, com o cosseno de cada candidato calculado uma vez por requisição:

- **Interesses do perfil:** escolhidos pela cobertura da biblioteca. Os itens a cobrir são os jogos da biblioteca com peso `w > 0` e as preferências da partida a frio, cada preferência como um item de peso β que só tem o próprio atributo. Concorrem os gêneros e temas com componente positiva em `u`, menos os escondidos dos filtros (como Indie); a condição `u_k > 0` fica para que notas negativas possam anular um atributo. A escolha é gulosa: a cada passo entra o atributo cuja soma dos pesos dos itens ainda não cobertos que o contêm é a maior (no empate, o de maior `u_k` e depois o de menor posição), até o máximo da configuração (entre 3 e 5) ou até nenhum atributo cobrir peso novo. **Desvio registrado em 03/11/2026 (B-71, por decisão do autor no plano):** o registro original escolhia os de maior `u_k`. O gosto dominante aparece como um grupo de atributos que andam juntos nos mesmos jogos (RPG, Aventura, Fantasia e Ação), e por `u_k` esse grupo pode ocupar todas as vagas, deixando o gosto secundário (o terror do caso de produção) sem prateleira; as cotas por `u_k` também dividiam o gosto dominante entre vários atributos e encolhiam o secundário. Isso manteria o problema que a correção existe para resolver. **Parte do mesmo desvio, decidida pelo autor na implementação:** também não concorre o gênero ou tema presente em mais de 40% do catálogo (`interestMaxDocumentRatio`). Na conferência no navegador, Aventura (54% do catálogo) estava nos jogos dos dois gostos, cobriu a biblioteca inteira no primeiro passo e deixou o perfil com um interesse só, sem prateleira de terror. Um atributo assim impede a escolha dos outros interesses, e uma prateleira com ele não ajuda a descobrir nada. Hoje o limite tira só Aventura e o tema Ação (53%), e 30% daria o mesmo resultado; os dois continuam na pontuação, no perfil e no motivo. Nos 200 perfis de teste, os perfis com um interesse só caíram de 55 para 22 (`docs/recomendacao.md`).
- **Estilos entre os interesses (B-74, acrescentado em 03/11/2026):**
  - Os estilos curados (`config/styles.json`, `docs/estilos.md`) concorrem ao lado dos gêneros e temas, com o mesmo limite de 40% do catálogo.
  - Um estilo é atribuído a um jogo por uma das palavras-chave dele ou por um termo exato do resumo. A atribuição é feita na carga do índice, sem consulta nova por requisição e sem nova ingestão.
  - Cada jogo da biblioteca contém, além dos atributos do vetor, os estilos dele.
  - O estilo só concorre se a soma dos pesos dos jogos da biblioteca que o têm, inclusive os de nota baixa, for positiva: é o equivalente ao `u_k > 0` dos gêneros e temas, já que o estilo não tem componente própria em `u`.
  - A prateleira do estilo é "Porque você curte `<estilo>`", com a chave `style:<slug>`.
- **Desempate da cobertura (B-74, alterado em 03/11/2026):**
  - **Regra nova**, para gêneros, temas e estilos: pelo peso na biblioteca, isto é, a soma dos pesos dos itens de peso positivo que têm o atributo, inclusive os já cobertos; depois, pelo atributo menos frequente no catálogo.
  - **Antes:** pelo maior `u_k`. Favorecia os gêneros, pela fatia de 40% do vetor contra 30% dos temas. No caso Amnesia, Quebra-cabeça (17,8% do catálogo) venceu Terror (13,5%), que estava em três dos oito jogos.
  - **Por que não só o menos frequente:** ele escolheria Furtividade (2,0%), um detalhe do único jogo descoberto.
  - **Peso da decisão:** de 55% a 67% das escolhas empatam na cobertura, então o desempate decide a maior parte dos interesses (`docs/estilos.md`, seção 5).
- **Prateleira de um interesse** ("Porque você curte `<atributo>`"): os candidatos que têm aquele atributo, ordenados pela pontuação do perfil inteiro, `cos(u, v_j) − λ_modo · pop_j`, com o mesmo desempate. Assim sobem primeiro os que também batem com os outros gostos. As prateleiras são recortes do mesmo conjunto, não novas varreduras do catálogo.
- **Prateleira "Em breve no seu gosto":** os candidatos não lançados (`UPCOMING`), na mesma ordem. Existe porque 78,3% dos jogadores usam a lista de desejos para jogos não lançados e os desenvolvedores apontaram o pré-lançamento como o momento crítico (proposta conceitual).
- **Lista principal "Para você":** intercala as prateleiras de interesse na proporção da cobertura de cada interesse, `p_k = c(k) / Σ c(i)`, sendo `c(k)` o peso que o interesse cobriu ao entrar (no registro original, `p_k = u_k / Σ u_i`, trocado pelo mesmo desvio do item anterior). Posição a posição, entra o próximo jogo ainda não usado da prateleira com o maior déficit em relação à cota, `p_k · n − c_k` (`n` é a posição e `c_k` quantos jogos já entraram por aquela prateleira); o empate fica com o interesse de maior peso, e o jogo com dois interesses conta para a prateleira que o pôs. Quando as prateleiras se esgotam, a lista segue com os candidatos restantes, na ordem da pontuação. É determinística, com o desempate por hash de `userId:gameId` dentro de cada prateleira. Com menos de 2 interesses, a lista principal é a ordenação de antes.
- **Visão geral sem repetição:** um jogo aparece em um lugar só. Primeiro a lista principal; depois, na ordem da página, cada prateleira mostra os jogos dela que ainda não apareceram. No "ver mais", a lista completa de uma prateleira permite a repetição.
- **Paginação:** "ver mais" pagina cada lista, em vez do corte fixo de 20, até um teto por tipo de lista: menor na principal (valor inicial 100 itens) e maior nas prateleiras (200), porque nas páginas fundas a afinidade cai muito.
- **O que não muda:** a pontuação, o modo de popularidade, o motivo de cada item e o selo "Pouco conhecido" valem em todas as listas. As listas de base `popular` e `empty` continuam como estão, sem prateleiras.

A lista principal é uma aproximação heurística das recomendações calibradas (Steck, 2018), em que a lista deve refletir as proporções dos interesses do usuário. Lá, a calibração é uma otimização que troca relevância pela divergência entre as duas distribuições; aqui, as proporções viram cotas fixas, preenchidas na ordem da pontuação, o que mantém a lista determinística e explicável e não acrescenta parâmetro além dos tamanhos. As cotas vêm da cobertura, isto é, de quanto do peso dos jogos de que o jogador gostou cada interesse representa, o que fica mais perto da distribuição de gêneros do histórico usada por Steck do que as componentes de `u` (B-71). A quantidade máxima de interesses, o mínimo de jogos para uma prateleira aparecer, os tamanhos da visão geral e os tetos da paginação ficam em `config/recommendation.json`, com justificativa, como os demais valores.

**5. Explicação.** A contribuição de cada atributo k para a similaridade é `u_k · v_jk / (‖u‖ · ‖v_j‖)`. Os 1 a 3 gêneros ou temas com maior contribuição positiva viram o texto "Recomendado por: Roguelike, Fantasia". **Decidido no B-32:** palavras-chave nunca viram motivo, porque não têm tradução e, raras, produzem motivos como "anxiety" (B-12). Sem gênero ou tema a favor, o motivo é "Porque você gostou de `<jogo>`": o jogo da biblioteca de maior `w_i · cos(v_i, v_j)`. A mesma reserva cobre os blocos do B-62 e do B-63, que não viram motivo. No modo Descobertas, o cartão acrescenta "pouco conhecido" quando o termo de popularidade foi decisivo: o jogo ficaria fora da lista se a ordem fosse só pelo cosseno.

**Alterado em 07/11/2026 (B-78), por decisão do autor:** com as etiquetas da comunidade Steam no vetor, o motivo segue esta ordem de grupos, e entra o primeiro grupo com alguma contribuição positiva, com os 1 a 3 atributos de maior contribuição dele:
1. as etiquetas que podem virar prateleira;
2. as demais etiquetas (visuais e vagas);
3. os gêneros e temas da IGDB;
4. "Porque você gostou de `<jogo>`".

O motivo continua mostrando só o que contribuiu para a pontuação (regra do B-74), e a ordem evita repetir a mesma ideia pelas duas fontes ("Aventura, Aventura"). Como todo atributo do vetor passou a estar num dos três primeiros grupos, o "Porque você gostou de" fica só como reserva: ele aparecia nos jogos que só dividiam palavras-chave com a biblioteca, e as palavras-chave saíram do vetor.

**Alterado em 09/11/2026 (B-79), por decisão do autor:** a reserva "Porque você gostou de `<jogo>`" saiu do motivo, do contrato e da interface. Todo candidato tem cosseno positivo, e todo atributo do vetor está num dos três grupos, então o caminho não era alcançado; a frase passou a ser o título das prateleiras por jogo. Um jogo sem atributo que vire motivo fica sem motivo.

**Nas listas por interesse (B-71):** o motivo de cada item continua o mesmo em todas as listas: o título da prateleira já diz o interesse, e o motivo mostra os atributos que mais contribuíram para o perfil inteiro. "Pouco conhecido" passa a valer para qualquer lista: no modo Descobertas, o jogo está entre os N primeiros da lista, sendo N a posição do último jogo mostrado dela, e não estaria se a mesma lista fosse montada com λ = 0. Na lista principal, a versão com λ = 0 é intercalada com as mesmas cotas, que só dependem do perfil. Na visão geral, a posição é a da lista completa, com repetição, porque a remoção dos repetidos depende das outras listas.

**Estilos no motivo (B-74, acrescentado em 03/11/2026), para manter a explicação exata.** **Substituído em 07/11/2026 pelo B-78:** os estilos saíram do código, e as etiquetas entram no motivo pela contribuição delas, como atributos do vetor.
- Um estilo só aparece no motivo se as palavras-chave dele contribuíram positivamente para a pontuação do jogo.
- A contribuição do estilo é a soma das contribuições `u_k · v_jk / (‖u‖ · ‖v_j‖)` das palavras-chave dele presentes no vetor do jogo, e ela concorre com a dos gêneros e temas pelos 1 a 3 lugares do motivo.
- O estilo atribuído só pelo resumo serve para interesses e prateleiras, mas não entra no motivo, porque não contribuiu para a pontuação. O mesmo vale para a palavra-chave descartada pelo TF-IDF, que não está no vetor.
- As palavras-chave continuam fora do motivo uma a uma (B-32); só entram agrupadas e traduzidas pelo estilo.

**6. Execução.** O `ContentIndex` carrega os vetores de todos os jogos indie na memória da API ao iniciar (B-31). Cada recomendação é uma varredura sobre vetores esparsos de cerca de 20 mil jogos, sem consulta pesada ao banco. O tempo de resposta e a memória ocupada são medidos com o catálogo real no M2 (RNF-03).

Todos os pesos (bônus de lista, β, peso por tipo de atributo, limites de descarte e λ por modo) e os tamanhos das listas (interesses, mínimo por prateleira, visão geral e tetos da paginação, B-71) ficam em um arquivo de configuração versionado e são ajustados no B-37 com o protocolo abaixo, não por intuição. **Alterado em 11/11/2026 (B-37, decisão do autor):** ficam fora da calibração, só registrados, o bônus das listas (os perfis sintéticos não usam favoritos, concluídos nem "quero jogar", então não há sinal para ele), o número de interesses e os tamanhos e tetos das listas (medidos no B-77 e no B-79, e escolhas de interface) e os limites de frequência do TF-IDF (exigem nova ingestão).

**Vetorização (B-12, 22–23/10/2026).** Configuração em `apps/api/config/recommendation.json` e medições em `docs/vetorizacao-tfidf.md`. Atributo mantido se aparece em pelo menos 3 jogos e em no máximo 80% deles, e 245 palavras-chave de metadados (loja, plataforma, eventos, prêmios, financiamento, opções técnicas) ficam de fora. A normalização padrão é **por bloco**: gênero, tema e palavra-chave normalizados separadamente, com fatias de 40/30/30, e a fatia de um bloco ausente redistribuída entre os presentes. Foi adotada pelo argumento estrutural (com a normalização global, palavras-chave raras, com IDF até 14 vezes o de um gênero comum, dominam o vetor e o motivo exibido) e porque a plataforma é de descoberta; a medição preliminar com 14 pares não a confirmou no ranqueamento, e o modo global segue configurável para o B-37. A cobertura de etiquetas (21,1% do catálogo com vetor idêntico ao de 10 ou mais jogos) foi escalada como decisão do M0. **Alterado em 07/11/2026 (B-78):** o bloco de palavras-chave saiu do vetor, e as etiquetas da comunidade Steam ocupam a fatia dele: gênero, tema e etiqueta, com 40/30/30, termo binário e IDF no catálogo. Com as palavras-chave, saiu também a lista das 245 de metadados, que só valia para o vetor; elas continuam gravadas, como evidência da reserva das etiquetas.

### Etiquetas da comunidade Steam (B-77; desvio registrado em 07/11/2026)

**Desvio.** Os gêneros, temas e palavras-chave da IGDB descrevem mal o tipo de jogo: 29,5% do catálogo não tem palavra-chave, e as prateleiras saíam largas ("Porque você curte RPG"). Por decisão do autor, as etiquetas da comunidade Steam passam a ser o vocabulário da ficha, do filtro, das prateleiras e do motivo. A IGDB continua sendo a fonte do catálogo e do critério de indie. A medição completa, com o método, está em `docs/etiquetas.md`.

**Resultado das regras fixadas no plano:**
- **R1, cobertura:** 94,1% do catálogo tem etiqueta aceita, e 87,3% no quartil menos popular.
- **R2, peso mínimo relativo:** 0,3.
- **R3, precisão:** 91,6% na amostra julgada pelo autor. Simulação e Simulador de Caminhada saíram do vocabulário.
- **R4, vetor:** as etiquetas entram no lugar das palavras-chave. O empate em bloco no topo dos vizinhos caiu de 9 para 2 das 15 referências, e os jogos-curinga de 109 para 8. A memória foi aceita por estimativa, com a condição de o B-78 medir o RSS em produção e rever a decisão acima de 450 MB.
- **R5, regra de interesses do plano:** reprovada.

**Vocabulário** (`apps/api/config/tags.json`, que se chamava `tags.draft.json` até o B-78): 356 etiquetas aceitas, das quais 271 podem virar prateleira e 90 têm título próprio para "Porque você curte `<título>`". Os grupos, as prateleiras e os títulos foram revisados pelo autor. Os 49 estilos do B-74 viram evidência de reserva da IGDB para os jogos sem etiqueta da Steam, sem a evidência que a Steam confirma em menos de 50% dos jogos com as duas fontes.

**Regra de prateleiras adotada: duas fases, até 6 prateleiras.**
- **Fase 1:** escolhe os gostos pelas etiquetas de gênero e subgênero (em até 10% do catálogo, que podem virar prateleira, com suporte de 2 jogos), pela cobertura do peso da biblioteca ainda sem prateleira. O atributo largo da IGDB entra só para jogos que nenhuma delas cobre.
- **Preferências da partida a frio:** entram em seguida, isentas.
- **Fase 2:** completa as vagas com etiquetas de qualquer grupo, na ordem do peso da biblioteca que sustentam. Uma etiqueta não entra se o Jaccard dos jogos do catálogo com ela e com uma prateleira já escolhida passar de 0,5.
- **Regras em comum:** nenhuma ideia se repete (gênero "Visual Novel" e etiqueta "Romance Visual" contam como a mesma), e o gosto de um jogo só fica com a prateleira "Porque você gostou de `<jogo>`".
- **Implementada em 09/11/2026 (B-79)**, com os valores em `config/recommendation.json` e a equivalência entre a IGDB e a Steam no campo `sameIdeaAs` do vocabulário (tabela preparada com apoio de IA e aprovada pelo autor, com o par Music ↔ Ritmo acrescentado por ele). Por decisão do autor, a condição `u_k > 0` do B-71 continua, as preferências entram pela frequência no catálogo e depois pela posição, e a cota de cada prateleira na lista principal é o peso dos jogos que a sustentam. A implementação deu os mesmos interesses que o protótipo em 606 de 606 perfis, e C2 a C5 passam (`docs/etiquetas.md`, seção 11). O cálculo da visão geral, com as prateleiras por jogo, ficou em 1,58 a 1,60 vez o da `main` no local, acima do critério de 1,5 mesmo com a otimização sem mudança na saída; por decisão do autor, a exceção fica registrada, e o p95 fim a fim em produção decide, com o cálculo dos vizinhos na carga do índice como alternativa se ele falhar (`docs/recomendacao.md`, seção "Recomendações específicas").
- **Tempo em produção (B-79), registrado em 10/11/2026.** Duas medições pela metodologia do B-33, com 100 amostras por linha, direto no Render e pela Vercel, e as regras 1 a 3 do B-76. A primeira, logo depois do PR #78, reprovou pela regra 3. Por decisão do autor, os vizinhos na carga do índice não foram aplicados, pelo custo estimado de cada carga, e o PR #79 reduziu o custo sem mudar a saída: o "ver mais" passou a montar só a lista pedida, e a semelhança das prateleiras por jogo ficou guardada entre requisições. A segunda medição veio depois dele. Mediana (p95):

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
- **Prateleiras "Porque você gostou de `<jogo>`" (B-79):** até 2, de jogos com nota 4 ou mais ou em favoritos, com peso positivo no perfil (um favorito com nota 1 ou 2 fica de fora, por decisão do autor). Primeiro os jogos que nenhuma prateleira de interesse cobre; depois o de maior peso e, no empate, o de data mais recente entre a nota e a entrada em favoritos; por fim, o id. Os jogos da prateleira são os candidatos do perfil com algum atributo do jogo de origem, por `cos(v_origem, v_j) − λ_modo · pop_j`, com o mesmo desempate e o mesmo "pouco conhecido". Elas não entram nas cotas da lista principal.
- **Ordem da página (B-79):** principal, por jogo, por interesse e "Em breve no seu gosto", até 10 seções. A remoção dos repetidos segue essa ordem.
- **Nomes das etiquetas (B-79, decisão do autor):** 44 nomes da Steam foram trocados pelo termo que a comunidade usa (Puzzle, Deckbuilding, Bullet Hell), em português quando é natural (Difícil, Simulador de Fazenda). O nome antigo fica como `aliases`, que a busca do filtro também encontra (`docs/etiquetas.md`, seção 12).

| Critério (gravado antes de medir) | A (4) | B (4) | Duas fases (4) | Duas fases (5) | Duas fases (6) |
| --- | --- | --- | --- | --- | --- |
| C1 revisado, RPG com terror | passa | não passa | não passa | não passa | não passa |
| C2, Amnesia | passa | passa | passa | passa | passa |
| C3, perfis realistas | não passa | não passa | passa | passa | passa |
| C4, preferências | 200 de 200 | 200 de 200 | 200 de 200 | 200 de 200 | 200 de 200 |
| C5 (a), (b), (c), perfis coerentes | 96,5%; 70,0%; 0% | 98,5%; 77,5%; 0% | 99,0%; 70,5%; 0% | 100%; 76,5%; 0% | 100%; 85,5%; 0% |
| C6, tempo (razão) | 1,11 | 1,09 | 1,11 | 1,10 | 1,10 |

**Exceção à regra de parada (decisão do autor, 07/11/2026).** A regra de parada, fixada antes de medir, adotava a variante B se a regra de duas fases não passasse. A regra de duas fases com 6 prateleiras foi adotada assim mesmo, como exceção explícita:
- a variante B tinha sido fixada como reserva por ser a melhor regra medida até então;
- a regra de duas fases com 6 vagas é melhor que B em todos os critérios em que diferem (C3, C5 a e C5 b) e empata nos demais, e as duas reprovam no C1 revisado;
- nenhum critério foi alterado e nenhuma regra nova foi testada: a escolha foi entre opções já medidas.

Com o vocabulário revisado, a regra adotada continua passando em C2 a C6, com C5 (b) de 87,0%.

**Limitações dos dados:**
- **RPG com terror:** os dois jogos de terror do caso de teste só dividem a etiqueta "Terror", que está em 16,3% do catálogo, acima do limite de 10%. O B-37 calibra esse limite.
- **Perfil aconchegante:** "Aconchegante" não está entre as etiquetas da Steam de três dos quatro jogos, e "Relaxante" passa de 10% do catálogo. Simulador Rural é a prateleira aceita para esse perfil.

### Casos-limite e contingências

| Situação | Comportamento |
| --- | --- |
| Usuário sem avaliações, listas nem preferências | A API devolve lista vazia com `basis: empty`; a interface leva à partida a frio. A decisão é pelo que está gravado: quem tem preferências que saíram do índice recebe os populares, e não volta para a partida a frio (B-33). **Feito no B-34 (11/11/2026):** o link "Escolher meus gostos" leva a `/boas-vindas` |
| Jogo da biblioteca que saiu do catálogo | Continua no perfil: o vetor é montado com os atributos dele no banco e o IDF do índice. Pode ser citado no motivo "Porque você gostou de", marcado como fora do catálogo (B-33). **Alterado em 09/11/2026 (B-79):** o motivo saiu; o jogo pode gerar a prateleira "Porque você gostou de `<jogo>`", com o nome sem link para a ficha |
| Biblioteca sem jogo com nota 4 ou mais nem favorito | Nenhuma prateleira por jogo; as outras seções continuam (B-79) |
| "Ver mais" de uma prateleira por jogo que deixou de existir (o jogo saiu da biblioteca ou perdeu a nota) | 404 com "Lista não encontrada.", como nas de interesse (B-79) |
| Perfil só com notas negativas ou neutras (vetor sem componente positiva) | Recomenda os jogos mais populares dos gêneros preferidos, se houver, ou do catálogo; o cartão informa que a lista vai melhorar com mais avaliações |
| Poucos candidatos depois dos filtros | Devolve os que houver, sem completar com jogos fora do filtro |
| Perfil com menos de 2 interesses positivos | A lista principal é a ordenação por pontuação, sem intercalar; as prateleiras que alcançam o mínimo continuam aparecendo (B-71) |
| Prateleira com menos jogos que o mínimo na visão geral, já sem os repetidos | Não aparece; o interesse continua contando nas cotas da lista principal (B-71) |
| "Ver mais" de um interesse que deixou de ser interesse (o perfil mudou entre as chamadas) | 404 com "Lista não encontrada."; a interface volta para a visão geral (B-71) |
| Página além do teto da paginação | Lista vazia, sem mais páginas (B-71) |
| IGDB indisponível | Nenhum efeito sobre o usuário: a recomendação usa apenas dados já ingeridos (RNF-02) |
| Índice carregando na inicialização ou com falha | Rota de recomendações responde 503 com mensagem clara; a rota de saúde informa o estado |

### Avaliação da qualidade (F-14, B-37)

Não haverá usuários reais suficientes para métricas de uso. A avaliação combina um protocolo offline reproduzível com o teste de usabilidade. **Alterado em 24/11/2026 (decisão do autor):** a instrumentação de uso (B-100) e o painel julgado por pessoas (B-117) entram como camadas novas da avaliação (seção "Evolução planejada", abaixo).

**Perfis sintéticos.** Para cada gênero e tema relevante do catálogo, o script sorteia, com semente fixa, um perfil que avalia bem alguns jogos que têm aquele atributo e mal alguns que não têm.

**Alterado em 11/11/2026 (B-37, plano aprovado pelo autor, com dois acréscimos dele).** O protocolo completo, com os resultados, está em `docs/avaliacao-offline.md`:
- **Quatro famílias de perfis:** A, por atributo (a descrita acima, com as etiquetas de gênero ou subgênero ao lado dos gêneros e temas e o mesmo número de perfis por tipo); B, os perfis coerentes do B-77, com dois gostos; C, a partida a frio do B-34, com etiquetas; D, os 400 perfis da semente 71, só para continuidade.
- **Estratificação (acréscimo do autor):** o acerto é dado por tipo de atributo, além do agregado, porque um perfil montado por um tipo favorece a fatia desse tipo no vetor.
- **Duas amostragens:** os jogos do perfil saem de um sorteio uniforme e de um sorteio proporcional à popularidade, e uma conclusão só vale se aparecer nas duas.
- **Cortes:** acerto@10 e @20. O @20 é o da tabela abaixo; o @10, o critério das variantes do vetor, fixado no M0.
- **Cobertura dos interesses:** passa a ser medida pelas prateleiras escolhidas para o perfil, que desde o B-79 são quase sempre etiquetas. A definição pelos gêneros e temas positivos continua na tabela, como registro.
- **Intervalo de confiança (acréscimo do autor):** cada diferença de acerto vem com o intervalo de 95% de um *bootstrap* pareado sobre os perfis, e um limiar da calibração só conta como atingido se o intervalo inteiro estiver do lado da melhora.
- **Calibração (13 e 16/11/2026):** com os limiares fixados pelo autor antes de medir, ficam o limite de 10% das prateleiras, as fatias 40/30/30 e β = 1, e o λ passa a −0,3 no Populares e 0,2 no Descobertas, pela regra c aplicada aos pares dos dois modos. Com o novo λ, o "pouco conhecido" do Descobertas fica abaixo de 50% do top-20, e a cobertura do catálogo do Descobertas passa a ser maior que a do Populares em todas as famílias de perfis.

| Métrica | Definição | O que se espera |
| --- | --- | --- |
| Acerto por omissão (*leave-one-out hit rate*@20) | Esconde um dos jogos bem avaliados do perfil e verifica se ele volta entre os 20 primeiros | Superar os dois *baselines*: aleatório e "mais populares dos gêneros preferidos" (alternativa 1) |
| Cobertura de catálogo@20 | Fração do catálogo que aparece em algum top-20 entre todos os perfis | Maior em Descobertas do que em Populares |
| Popularidade média das recomendações (ARP@20) | Média de `pop_j` dos 20 primeiros | Ordem Populares > Equilibrado > Descobertas, com diferença observável |
| Fração de jogos não lançados@20 | Proporção de "em breve" no top-20 | Presente nos três modos, sem dominar nenhum deles; se dominar, revisar o `p_j` dos não lançados |
| Cobertura dos interesses do perfil@20 | Fração dos gêneros e temas com componente positiva no perfil presentes em algum jogo do top-20 | Maior na lista principal intercalada do que na lista única (B-71) |
| Determinismo | Mesmo estado, mesmas listas: a principal, cada prateleira e cada página | Verificado por teste automatizado |

Os critérios são comparativos (contra *baselines* e entre modos), não metas numéricas arbitrárias. **Acrescentado em 03/11/2026 (B-71):** o B-37 compara também a lista única de antes com a lista principal intercalada, em todas as métricas, para mostrar quanto a cobertura dos interesses sobe e quanto o acerto por omissão muda. Os resultados, com a semente e a configuração usadas, entram no TCC como tabela. No teste de usabilidade, os jogadores dizem se entendem o motivo das recomendações e se reconhecem os jogos sugeridos como compatíveis com o próprio gosto, o que complementa o protocolo offline com percepção humana, sem pretensão estatística.

### Evolução opcional com IA (P2, F-27)

**O que seria:** um modelo de embeddings de texto de código aberto, executado localmente durante a ingestão, gera um vetor semântico para o resumo de cada jogo. A pontuação passa a ser híbrida: `α · cos_TF-IDF + (1 − α) · cos_semântico − λ_modo · pop`. Os vetores são calculados uma vez e guardados; nenhuma requisição de usuário chama modelo ou serviço externo.

**Quando adotar:** só se, no mesmo protocolo offline, o híbrido tiver acerto por omissão maior que o TF-IDF sem reduzir a cobertura nem aumentar a popularidade média no modo Descobertas, e se um pequeno conjunto de julgamentos humanos (pares "este jogo é parecido com aquele?") concordar mais com o híbrido. Sem isso, a evolução não é adotada. **Alterado em 24/11/2026 (decisão do autor):** o experimento é o B-130 (P2), e os julgamentos humanos vêm do painel do B-117 (seção "Evolução planejada", acima).

**Pré-requisitos a medir antes:** fração dos jogos com resumo útil (medida no B-07) e memória adicional na API (vetores densos de poucas centenas de dimensões para alguns milhares de jogos ocupam alguns megabytes, mas o valor real deve ser medido).

**Contingência:** jogo sem resumo ou sem vetor semântico usa só a parte TF-IDF (`α = 1`). A explicação continua vindo dos atributos TF-IDF.

### Evolução planejada (desvio registrado em 24/11/2026)

**Decisão do autor (24/11/2026):** o congelamento do modelo de recomendação, em vigor desde 10/11/2026 (seção 14), está revogado. O plano de evolução do produto aprovado pelo autor nesta data mantém a recomendação por conteúdo como núcleo e muda o que acontece antes e depois da pontuação: filtros de candidatos, reordenação, explicação e sinais novos do jogador. **Nada desta subseção está implementado:** são regras planejadas, cada uma medida antes de entrar, pelo protocolo do B-37 e, onde couber, pelo painel julgado por pessoas (B-117).

**Por que o núcleo continua por conteúdo.**

- **Partida a frio do item:** de 21% a 28% do top-20 do Equilibrado é "Em breve" (rodada 3, `docs/avaliacao-offline.md`), jogos sem nenhuma interação, que a filtragem colaborativa não alcança.
- **Sem base de usuários:** filtragem colaborativa e aprendizado de ranking precisam de milhares de interações.
- **Explicação exata:** o motivo é a contribuição real de cada atributo ao cosseno, e não uma justificativa montada depois.
- **O que já está alinhado à literatura:** a lista principal intercalada por cotas é uma forma de recomendação calibrada, que reflete os vários interesses do usuário na proporção certa (Steck, 2018), e o λ por modo é a correção de popularidade ajustada à tolerância de cada pessoa (Abdollahpouri et al., 2021).

**O pipeline planejado.** A pontuação (`score(j) = cos(u, v_j) − λ_modo · pop_j`) e os λ calibrados no B-37 não mudam. Muda o que vem antes e depois dela:

1. **Filtros de candidatos, antes da pontuação:** biblioteca, dispensados ("não me interessa", B-107), piso de qualidade (B-109), preferências de português e plataforma (B-115) e atributos ocultos (B-116).
2. **Reordenação, entre a pontuação e a montagem das listas:** diversidade (MMR) e limite por franquia (B-118).
3. **Explicação:** o motivo ancorado em jogos da biblioteca (B-106), ao lado dos atributos.
4. **Sinais novos do jogador, com efeito na carga seguinte:** "não me interessa" e "já joguei" (B-107) e os ajustes "mais", "menos" e "ocultar" do perfil (B-116). "Não me interessa" só tira o jogo dos candidatos, sem peso no perfil (D3, decisão do autor).

Os modos passam a se chamar "Mais conhecidos", "Só pelo seu gosto" e "Fora do óbvio", sem mudar os valores da API (D5, B-113), e a lista principal fica só com jogáveis, com "Em breve no seu gosto" em segundo lugar (D4, B-112).

**Regra planejada 1: qualidade como piso (B-108, B-109).** Com `pos_j` e `neg_j`, as análises positivas e negativas da Steam vindas do PopScore da IGDB. **Alterado em 03/12/2026 (B-108, decisão do autor):** a IGDB reprovou na cobertura (3,2% do catálogo com análises; medição em `docs/ingestao.md`), e as análises vêm da rota da loja da Steam que já traz as etiquetas (`GetItems`), no mesmo lote, sem requisição nova; `pos_j` sai do total e da porcentagem inteira da loja, com erro de até meio ponto percentual, e `neg_j` é o resto do total (`quality.ts`):

```
q_j = (pos_j + m · μ) / (pos_j + neg_j + m)

μ = nota média do catálogo;  m = peso da média
piso:  q_j abaixo do limite do piso → o jogo sai dos candidatos, em todos os modos
joia:  "Pouco conhecido" e q_j acima do limite da joia → selo "Joia pouco conhecida"
sem análises suficientes ("Em breve", fora da Steam): não é cortado e não recebe o selo
```

- **Média ajustada, e não limite inferior de Wilson:** o limite inferior de Wilson pune quem tem poucas análises, justamente o jogo pouco conhecido; a média ajustada puxa esses jogos para a média do catálogo, como a nota do SteamDB.
- **Piso, e não bônus:** um termo de qualidade somado à pontuação puxaria os mais avaliados, que são os mais populares, e desfaria o controle de popularidade.
- **Limiares fixados antes de medir:** `m`, `μ` e os dois limites são gravados antes da rodada 4, como nas rodadas do B-37 (D6, decisão do autor em 24/11/2026).

**Feito em 18/12/2026 (B-109), com as decisões do autor:** os valores foram gravados em `config/recommendation.json` (`scoring.quality`) às 14:21 UTC de 18/12/2026, antes de medir. `μ` = 0,806, a média simples da porcentagem de positivas dos jogos jogáveis com 10 ou mais análises em produção; `m` = 10; mínimo de 10 análises; piso `q_j` < 0,40; pérola com `q_j` ≥ 0,80 e também 80% ou mais de positivas na porcentagem da própria Steam, para que um `μ` igual ou acima de 0,80 não leve ao selo jogos com poucas análises abaixo de 80%. O selo passou a se chamar "Pérola escondida", e não "Joia pouco conhecida" (decisão do autor). O piso vale para todos os candidatos de recomendação (lista principal e páginas, prateleiras, lista de populares, prévia e a referência com λ = 0), e não para os semelhantes da ficha, o catálogo e as coleções. A resposta mantém `lowKnown` e ganha `gem`; a medição está em `docs/recomendacao.md`, seção "Piso de qualidade e pérola escondida (B-109)", e na rodada 4 de `docs/avaliacao-offline.md`.

**Regra planejada 2: diversidade (MMR, B-118).** Depois da pontuação, cada lista é montada escolhendo a cada passo o candidato que maximiza:

```
(1 − α) · s_j  −  α · max_{k ∈ L} cos(v_j, v_k)

s_j = pontuação atual;  L = jogos que já entraram na lista
α = 0 reproduz a lista de hoje
```

Roda só sobre os 100 primeiros de cada lista, junto com o limite de 1 jogo por franquia a cada 5 posições. α é calibrado pela diversidade intralista, sem derrubar o acerto@20 abaixo do intervalo da rodada 3, e a precisão julgada no painel (B-117) não pode cair.

**Regra planejada 3: tom (B-119).** Nos jogos semelhantes e nas prateleiras "Porque você gostou de", com `T`, uma lista curada de etiquetas de tom em `config/` (terror, gore, aconchegante e sombrio, por exemplo), revisada pelo autor:

```
cos'(o, j) = cos(v_o, v_j) − τ · Σ_{t ∈ T} max(0, v_jt − v_ot)

o = jogo de origem;  τ = 0 reproduz a semelhança de hoje
```

O jogo que traz um tom que o de origem não tem perde semelhança, e a penalidade é explicável ("menos parecido: tem Terror, que Outer Wilds não tem"). Só entra com ganho de precisão no painel julgado (B-117).

**Como a avaliação acompanha.** A avaliação offline mede se o sistema recupera jogos do mesmo atributo, e não se alguém gostaria deles (`docs/avaliacao-offline.md`, limitações). Três camadas novas:

1. **Rodada 4 do protocolo do B-37,** com as métricas novas (diversidade intralista, fração abaixo do piso e fração de "Em breve" na lista principal) e a foto completa das respostas, antes do congelamento para a escrita. Uma opção dos scripts reproduz a configuração da rodada 3, para o texto poder comparar.
2. **Painel de referência julgado por pessoas (B-117):** 30 jogos, os 6 vizinhos de cada um julgados como bom, aceitável ou ruim por 3 pessoas.
3. **Métricas de uso real (B-100):** taxa de clique, de "quero jogar" e de "não me interessa" por mil exibições, por modo e por lista.

**O que não fazer agora.**

- **Filtragem colaborativa (F-28):** P3 (B-133), com condição objetiva de entrada (300 usuários com 5 ou mais jogos de peso positivo) e, quando entrar, como sinal secundário item a item, nunca como substituto.
- **Embeddings semânticos (F-27):** P2, como experimento (B-130); só entram se ganharem do TF-IDF no painel julgado, porque o acerto offline favorece o próprio TF-IDF.
- **Aprendizado de ranking, modelos neurais e perfil com decaimento no tempo:** sem dados que os justifiquem.
- **Controle contínuo de popularidade:** só se o teste de usabilidade mostrar que os três modos não bastam.

### Descartado, com motivo

| Abordagem | Motivo |
| --- | --- |
| API externa de embeddings ou de modelo de linguagem no MVP | Custo, chave de API, dependência em tempo de requisição e nenhum ganho demonstrável antes da defesa |
| Explicações geradas por modelo de linguagem | Podem afirmar algo falso sobre o jogo; não são determinísticas nem testáveis; a explicação por atributos já é exata |
| Filtragem colaborativa | Exige volume de interações entre muitos usuários, que o MVP não terá; favorece itens populares, o oposto da proposta. Fica como P2 (F-28) **Alterado em 24/11/2026 (decisão do autor):** P3 (B-133), com condição objetiva de entrada (seção "Evolução planejada"). |

## 13. Backlog

**Esforço relativo:** **P** = 2 a 4 horas · **M** = 5 a 10 horas · **G** = 12 a 20 horas de trabalho efetivo, já incluindo o tempo de aprender a biblioteca envolvida e escrever os testes do item. Nenhum item passa de G; se um item crescer além disso durante a execução, ele é dividido.

O critério de conclusão de cada item soma-se à definição de pronto da seção 9 (teste da regra principal, CI verde, Swagger atualizado, implantado).

### E0. Ambiente e fundação

| ID | Item | Prior. | Depende de | Critério de conclusão | Esf. |
| --- | --- | --- | --- | --- | --- |
| B-01 | Monorrepositório pnpm com `apps/api`, `apps/web`, `packages/contracts` e `tsconfig.base` estrito | P0 | — | Os três pacotes compilam; `contracts` é importado pela API e pelo frontend | M |
| B-02 | Projetos NestJS 12 e Next.js criados; Swagger em `/api/docs`; prefixo `/api`; *rewrite* `/api/*`; verificação de compatibilidade CommonJS × Prisma 7 | P0 | B-01 | Página do Next.js chama uma rota da API pela mesma origem; decisão CJS ou ESM registrada no README | P |
| B-03 | ESLint, Prettier, Husky e lint-staged na raiz | P0 | B-01 | Commit com erro de lint é bloqueado | P |
| B-04 | PostgreSQL local embutido no projeto (`pnpm db:start` / `db:stop`), em vez de Docker Compose, que ficou indisponível na máquina do autor (decisão de 19/10/2026) | P0 | B-01 | `pnpm db:start` sobe o banco com a mesma versão principal do provedor | P |
| B-05 | Pipeline de CI: instalação, lint, tipos, testes, build; PostgreSQL de serviço para e2e | P0 | B-03 | PR com teste falhando fica vermelho; e2e de exemplo roda contra o banco de serviço | P |
| B-06 | Schema Zod das variáveis de ambiente e `.env.example` | P0 | B-02 | API não sobe sem variável obrigatória e informa qual falta | P |

### E1. Catálogo e ingestão

| ID | Item | Prior. | Depende de | Critério de conclusão | Esf. |
| --- | --- | --- | --- | --- | --- |
| B-07 | **Spike da IGDB (marco M0):** credenciais, termos de uso, campos disponíveis, cobertura de país, idioma, resumo e indicador pré-lançamento; recorte e tamanho do catálogo; fixtures salvas | P0 | — | Relatório curto com cobertura medida de cada campo, tamanho estimado do catálogo, decisão de portão do F-06 e fixtures reais versionadas | M |
| B-08 | Schema Prisma do catálogo (Game, Company, Country, GameCompany, Feature, GameFeature, Language, GameLanguage, IngestionRun), primeira migration e seed de países e idiomas | P0 | B-02, B-04, B-07 | `migrate dev` e `db seed` rodam do zero; `migrate deploy` roda no CI | M |
| B-09 | Cliente IGDB: token OAuth da Twitch, paginação, limite de requisições por segundo, novas tentativas com espera | P0 | B-06, B-07 | Teste com servidor simulado comprova o limite de taxa e a renovação do token | M |
| B-10 | Mapeador IGDB → modelo interno | P0 | B-07 | Testes com as fixtures, incluindo campos ausentes, passam | M |
| B-11 | Critério indie configurável em JSON (F-03), incluindo o recorte do catálogo aprovado no M0 e a exclusão do tema Erotic (relatório do M0, `docs/m0-relatorio-igdb.md`, seção 8) | P0 | B-10 | Conjunto de casos reais documentado com acertos e erros; jogo com publisher pequena não é excluído | M |
| B-12 | Cálculo de IDF e vetores TF-IDF normalizados (F-04) | P0 | B-08, B-10 | Testes com catálogo sintético verificam pesos, norma 1 e descarte por limites | M |
| B-13 | `RunIngestionUseCase` em aplicação standalone: busca, mapeia, filtra, grava em lote, busca a popularidade "Want to Play" do PopScore, calcula vetores, registra `IngestionRun` (F-02) | P0 | B-09, B-11, B-12 | Duas execuções seguidas não duplicam registros; falha parcial fica registrada com resumo de erros; é sinalizado para verificação o jogo novo de estúdio da tabela "sem efeito atual" de `docs/criterio-indie-casos.md`, ou cuja desenvolvedora tem empresa-mãe na IGDB fora da lista de grandes, ou na lista mas fora dos estúdios controlados; o critério dos jogos já no catálogo é reavaliado a cada execução, e o jogo sem data que ganha data de lançamento é sinalizado para verificação. **Concluído em 24/10/2026:** carga real no banco local com 20.050 jogos em cerca de 7 min e até 559 MB de pico, com gravação de 16 s numa transação; a segunda execução seguida não regravou nenhuma linha. A popularidade passou a usar a contagem reconstruída (seção 12), o sinal de interesse ganhou a carência pós-lançamento de 180 dias para jogo que já estava no catálogo e `isIndie` virou `inCatalog` (`docs/ingestao.md`) | G |
| B-14 | Carga inicial do catálogo real no banco de produção | P0 | B-13, B-38, B-60 | Catálogo carregado; tamanho do banco e contagens registrados. **Concluído em 24/10/2026:** 20.051 jogos (14.057 lançados, 3.152 por lançar com data e 2.842 sem data) carregados pelo workflow manual "Ingestão" do GitHub Actions; banco de 69 MB pelo `pg_database_size` (32,44 MB no painel de uso do Neon), dentro do limite de 1 GB; 2,94 CU-h de computação no mês; 0 alertas; a segunda execução do mesmo dia regravou só 3 linhas (`docs/ingestao.md`) | P |
| B-60 | Medição da regra de controle do critério indie: duas amostras de cerca de 10 jogos, uma dos excluídos pela regra e outra dos aceitos, classificadas à mão | P0 | B-59 | Amostras classificadas e registradas em `docs/criterio-indie-casos.md`, com a taxa de erro em cada sentido; a amostra dos aceitos mede o erro mais provável da regra nova (aceitar jogo de estúdio controlado fora da lista). **Concluído em 23/10/2026:** 10 de 10 exclusões corretas e 6 de 10 aceitos corretos, com os outros 4 sem desenvolvedora creditada. Achados: lacuna na lista de grandes, corrigida por um teste de entrada escrito e aplicado às 134 empresas no topo das cadeias de empresa-mãe (5 acrescentadas, 106 avaliadas e recusadas); e aceitos sem desenvolvedora (1,54% das avaliações; 23,15% dos jogos), escalado ao M0 sem regra de reserva | P |
| B-59 | Medição dos falsos negativos do critério indie: sortear de 8 a 10 jogos excluídos pela regra e classificá-los à mão | P0 | B-11 | Amostra classificada e registrada em `docs/criterio-indie-casos.md`, com a taxa de indies legítimos excluídos; se a taxa for alta, a regra de publisher é revista antes do B-14. **Concluído em 22/10/2026:** taxa de 8 em 10; regra trocada pela de controle do estúdio na data de lançamento, com 56 estúdios verificados em fonte. Estimado como P, concluído como M: a revisão exigiu verificar a aquisição de cerca de 60 estúdios | M |
| B-61 | Decisão sobre o "Want to Play" como sinal de interesse do critério indie | P0 | B-13 | Decisão registrada em `docs/criterio-indie-casos.md` com duas medições lado a lado: quantos jogos a carência pós-lançamento corrigida mantém e quantos saem ao fim dela, e quantos o "Want to Play" admitiria por contagem mínima (hoje, entre os 89.793 rejeitados por falta de sinal: 20.386 com valor positivo, 9.211 com contagem de pelo menos 2 e 2.564 com pelo menos 5). **Concluído em 30/10/2026:** "Want to Play" com contagem de 5 pessoas ou mais como sinal a mais, com a carência mantida; N = 5 é o menor limite em que os jogos que entram (2.582, +12,8%) são mais bem descritos que o catálogo atual (15,4% contra 17,6% com vetor de até 2 etiquetas); trocar a carência pelo "Want to Play" foi descartado, porque ele mantém 0 dos 329 jogos em carência | P |
| B-69 | "Want to Play" com contagem de 5 pessoas ou mais como sinal de interesse do critério indie (decisão do B-61) | P0 | B-61 | A ingestão busca o "Want to Play" dos jogos sem outro sinal antes do veredito; o mínimo fica em `config/indie-criteria.json`; testes do critério cobrem o limite; carga em produção registrada; medido entre duas ingestões quantos jogos ficaram abaixo do limite depois de estarem acima. Precede o B-37 e as medições do B-62, porque o catálogo maior muda IDF, vetores, popularidade máxima e cobertura de etiquetas. **Concluído em 01/11/2026:** carga em produção com 22.805 jogos; na carga local do mesmo dia, 2.358 foram decididos pelo "Want to Play" e 17,3% dos vetores tinham até 2 etiquetas; entre as cargas locais de 30/10 e 01/11, nenhum jogo saiu por ficar abaixo do mínimo depois de estar acima | M |
| B-56 | Enriquecimento do país do estúdio pelo Wikidata na ingestão (F-06) | P0 | B-13 | Jogos sem país na IGDB recebem o do Wikidata quando existir, cruzando pelo identificador da IGDB; origem do dado gravada; cobertura final medida e registrada. **Concluído em 24/10/2026:** 47,8% do catálogo com país (39,2% pela IGDB e 8,6% pelo Wikidata), contra cerca de 50% estimados no M0; 250 jogos brasileiros (45 pelo Wikidata); 48 países com 20 jogos ou mais. A IGDB tem precedência, porque o Wikidata diverge dela em 4,6% dos jogos que as duas informam e os erros aparecem dos dois lados; se o Wikidata falhar, a ingestão segue e mantém os países que vieram dele (`docs/ingestao.md`) | P |

### E2. Contas e autenticação

| ID | Item | Prior. | Depende de | Critério de conclusão | Esf. |
| --- | --- | --- | --- | --- | --- |
| B-15 | Modelos User e Session com migration | P0 | B-08 | Migration aplicada local e no CI | P |
| B-16 | Cadastro com Argon2id e e-mail único (F-01) | P0 | B-15 | E-mail duplicado devolve 409; senha nunca aparece em resposta nem em log | P |
| B-17 | Login, logout, `GET /auth/me`, `SessionAuthGuard` global e `@Public()` (F-01) | P0 | B-16 | Rota sem `@Public()` responde 401 sem cookie; logout invalida a sessão no servidor | M |
| B-18 | Proteções: throttler no login, helmet, `OriginGuard`, filtro global de exceções, request-id e logs em JSON | P0 | B-17 | Excesso de tentativas devolve 429; requisição com `Origin` estranho é rejeitada; erro 500 não expõe detalhes | M |
| B-19 | Suíte e2e de autenticação | P0 | B-18, B-05 | Cobre cadastro, login, credencial errada, rota protegida, logout e sessão expirada, no CI | M |
| B-64 | Páginas de entrar e cadastrar e estado de sessão no cabeçalho (F-01) | P0 | B-17, B-40 | Cadastro, login e logout pela interface no ambiente implantado; foco funcional, sem trabalho de design: o visual vem depois, com apoio de design gráfico e um documento de telas | P |
| B-82 | Botão de mostrar e ocultar a senha (F-01, F-26) | P0 | B-64 | Componente `PasswordField` com o botão dentro do campo, o rótulo e o `aria-pressed` alternando, acessível pelo teclado e com o `autocomplete` mantido; usado no login, no cadastro e na redefinição; teste do componente. **Acrescentado em 11/11/2026 (decisão do autor).** **Concluído em 17/11/2026:** `PasswordField` sobre o `TextField`, que passou a aceitar o componente de entrada; botão de 36 × 36 px dentro do campo, com `aria-controls`; ícones do `lucide-react` (1.66.0) mostrando o estado da senha, olho fechado com ela oculta e olho aberto com ela visível (decisão do autor); o `autocomplete` fica igual nos dois estados; corretor ortográfico, maiúscula e correção automáticas desligados, porque o corretor avançado do navegador pode enviar o texto a um serviço externo; a senha volta a ficar oculta no envio do formulário; o botão nativo de revelar do Edge escondido; usado no login e no cadastro, e a redefinição usa o mesmo componente no B-80. **Desvio do critério (decisão do autor):** o rótulo fica fixo em "Mostrar senha", e só o `aria-pressed` alterna; rótulo alternando junto com o `aria-pressed` sinaliza a mudança duas vezes, e o leitor de tela diria "Ocultar senha, pressionado", sem deixar claro se a senha está oculta ou se o botão serve para ocultá-la | P |
| B-80 | Redefinição de senha na API e na interface, com envio por console e falso (F-26) | P0 | B-17, B-82 | `PasswordResetToken` com migration; rotas de pedido e confirmação seguindo os critérios do F-26, no Swagger; `Mailer` com envio por console, falso e Resend; páginas `/esqueci-senha` e `/redefinir-senha`; e2e com a mesma resposta para e-mail inexistente, token expirado e reutilizado, pedido novo invalidando o anterior, sessões encerradas e limites. **Acrescentado em 11/11/2026 (decisão do autor).** **Concluído em 17/11/2026:** rotas `POST /api/auth/password-reset/request` (202 sem corpo, trabalho depois da resposta) e `POST /api/auth/password-reset/confirm` (204, sessões encerradas, sem sessão nova, aviso de senha alterada por e-mail); envio por console, desligado (`off`) e Resend, com o falso nos testes; link "Esqueci minha senha" no login e as duas páginas, com o token tirado da barra de endereço, `Referrer-Policy: no-referrer` e `noindex`; e2e da redefinição e de proteções; conferido no navegador local a 390 e a 1280 px (50 de 50); conferido em produção em 19/11/2026, sem conta nova: migration aplicada no Neon pelo job da CI; pedido para uma conta de teste existente e para um e-mail sem conta, os dois com 202 sem corpo; 403 sem a origem; 400 com a mensagem de link inválido para um token inventado; `Referrer-Policy: no-referrer` e `noindex`; o log do Render registrou uma só linha, `Envio de e-mail desligado; "Redefinição de senha da Penumbra" não foi enviado`, sem o destinatário e sem o link, e nenhuma para o e-mail sem conta; sem e-mail real até o B-81. **Desvios aprovados pelo autor:** a tabela é a `AccountToken`, genérica pela finalidade, e não a `PasswordResetToken`, para a confirmação do e-mail (B-98) reaproveitá-la; o token não tem data de uso, porque é apagado ao ser usado; a produção fica com o envio desligado até o B-81. **Revisão de segurança antes do commit (seção 8):** três correções, aprovadas pelo autor: e-mails sem texto digitado pelo usuário, um só token ativo por usuário e finalidade e log de falha só com o tipo e o código do erro; com elas, 16 e2e da redefinição e 5 de proteções. **Casos de uso revisados em 19/11/2026 (seção 8, decisão do autor):** aviso de que só o link mais recente funciona, mensagem própria para a página aberta sem token e desligamento em ordem da API toda (`app.enableShutdownHooks()`, com os envios em andamento terminando antes de a conexão com o banco fechar), com 1 e2e | G |
| B-98 | Confirmação do e-mail no cadastro, em modo leve, com consequências (F-26) | P0 | B-80, B-81 | Link de confirmação enviado no cadastro, pela tabela `AccountToken` e pelo envio do B-80; a conta funciona antes da confirmação; aviso na interface para quem não confirmou, com o endereço cadastrado e um botão de reenviar com limite; data da confirmação gravada na conta, e as contas existentes ficam como não confirmadas; e-mails de conta, inclusive a redefinição de senha, só para endereços confirmados, com o pedido de redefinição mantendo a mesma resposta genérica; nenhum texto digitado pelo usuário no e-mail de confirmação (regra do B-80, seção 8). **Acrescentado em 17/11/2026, P0 por decisão do autor:** sem confirmação, a redefinição pode mandar o link para um e-mail digitado errado, de outra pessoa ou inexistente, e os retornos prejudicam a reputação do domínio de envio. **Implementado em 21/11/2026, com as decisões do autor (seção 8, item 7):** rotas `POST /api/auth/email-confirmation/request` (com sessão, 202) e `POST /api/auth/email-confirmation/confirm` (pública, 204); link de 7 dias, confirmado ao abrir a página `/confirmar-email`, sem exigir sessão; faixa de aviso com reenvio; redefinição e aviso de senha alterada só para endereços confirmados, e a conta não confirmada que pede a redefinição recebe a confirmação; nada enviado pelo Resend a domínios reservados a testes; rota de reenvio na prova de posse (B-30); e2e da confirmação, conferido no navegador local a 390 e a 1280 px (48 de 48), num roteiro que substitui o do B-80, cujas contas não são confirmadas e cuja redefinição agora recebe a confirmação. **Concluído em 23/11/2026, conferido em produção:** migration aplicada no Neon pelo job da CI e saúde da API `ok`; o autor reenviou a confirmação pela faixa na conta do Gmail dele e cadastrou uma conta nova com um alias `+b98`, e conferiu os dois fluxos, sem problemas; por script, uma conta `@example.com` teve cadastro 201, `emailConfirmedAt` nulo no cadastro e no `/auth/me`, 400 com a mensagem de link inválido para um token inventado, 401 no reenvio sem sessão e 403 na confirmação vinda de outro site, e a página `/confirmar-email` respondeu com `Referrer-Policy: no-referrer` e `noindex`; o painel do Resend não mostrou envio para ela, e o log do Render registrou só a linha `Endereço de domínio reservado a testes; "Confirme o seu e-mail na Penumbra" não foi enviado`, do contexto `Mail`, sem o destinatário | M |

### E3. Descoberta e interface pública

| ID | Item | Prior. | Depende de | Critério de conclusão | Esf. |
| --- | --- | --- | --- | --- | --- |
| B-20 | `GET /games` com busca por nome, filtros de gênero, tema e situação, paginação e ordenação; `GET /features` (F-05) | P0 | B-08, B-14 | Filtros combinados retornam o esperado em testes com dados conhecidos; limite máximo de página respeitado | M |
| B-21 | Filtros de idioma português e país do estúdio, com "não informado" (F-06) | P0 | B-20, B-56 | Filtros funcionam combinados; o filtro de país só lista países com pelo menos 20 jogos | P |
| B-22 | `GET /games/:slug` com empresas, país, atributos e link oficial | P0 | B-08 | 404 padronizado para slug inexistente | P |
| B-23 | Página de catálogo com filtros na URL (F-05, F-06) | P0 | B-20, B-40 | Link copiado reabre a mesma busca; funciona sem login; estados vazio e de erro tratados; capas no tamanho pequeno da CDN da IGDB, carregadas sob demanda | M |
| B-24 | Página do jogo com selo "Em breve", atribuição à IGDB e metadados gerados no servidor (F-07) | P0 | B-22, B-40 | Título e descrição aparecem no HTML inicial; link externo abre a página oficial; capa da CDN da IGDB sem o otimizador da Vercel, com imagem substituta quando não há capa | M |
| B-25 | Página "Como funciona" (F-13) | P0 | B-11, B-40 | Explica critério, recomendação, modos, curadoria das coleções e origem dos dados; lista as grandes empresas, os estúdios controlados e as exceções manuais, com motivo e fonte, a partir do arquivo de critério. **Acrescentado em 03/11/2026 (B-75):** se o B-75 (P1) entrar, lista também os estilos e as palavras-chave de cada um. **Acrescentado em 11/11/2026 (B-50):** explica como os jogos semelhantes da ficha são escolhidos (cosseno, sem popularidade, motivo em comum). **Acrescentado em 11/11/2026 (B-84):** explica de onde vêm as plataformas e os links de loja (IGDB e id da Steam) e a ordem alfabética das lojas. **Acrescentado em 11/11/2026 (B-86, B-90):** explica que o preço e a demo vêm da Steam, atualizados uma vez por dia. **Acrescentado em 11/11/2026 (B-92):** explica que o sorteio escolhe entre os N primeiros de cada lista, sem repetir. **Acrescentado em 11/11/2026 (B-94):** explica de onde vêm os dados do estúdio e como o país dele é definido **Alterado em 24/11/2026 (decisão do autor):** primeira versão na Fase 2; passa a incluir a regra de neutralidade escrita, o que cada modo faz, o piso de qualidade e a joia e a origem da situação, das datas e das análises; os subitens de preço, demo, sorteio e estúdio ficam condicionados aos itens deles. | P |
| B-134 | Mídia na ficha do jogo: capturas, arte de destaque e trailer (F-61) | P0 | B-13, B-24 | Sonda de cobertura só de leitura no catálogo de produção, por quartil de popularidade e por situação, com as regras aprovadas pelo autor antes de medir; mídia pedida na consulta de jogos que já existe, sem requisição nova, com limite por tipo em config e gravação por diferença; pico de memória e tamanho do banco medidos de novo; mídia em `GET /api/games/:slug`, com contrato e Swagger; ficha com a arte de fundo, a galeria acessível pelo teclado e o trailer carregado só no clique; sem mídia, a ficha fica como hoje; política de privacidade atualizada antes do deploy; conferido no navegador, local e em produção, a 390 e a 1280 px, com e sem mídia e com a CDN da IGDB bloqueada. **Acrescentado em 24/11/2026, P0 com aprovação do autor:** a ficha precisa estar completa antes do teste de usabilidade (B-44, no Portão); é só exibição, de uma fonte que já existe, e o vetor, as prateleiras e o motivo não mudam. **Sonda e implementação (28 a 30/11/2026), com as decisões do autor:** as três regras cumpridas (capturas em 99,3% do catálogo, arte em 89,7%, vídeo em 68,7%) e a fonte aprovada na conferência à mão; mídia por uma consulta separada, só dos jogos do catálogo, em vez da consulta de candidatos (desvio do "sem requisição nova"); tabela `GameMedia` com até 8 capturas, 1 arte de cena e 2 vídeos; pôster do trailer pela IGDB, sem miniatura do YouTube; JSON-LD sem mudança (`docs/ingestao.md`, `docs/privacidade.md`) | G |
| B-57 | Coleções culturais: modelo e migration, arquivo `config/collections.json`, script que sugere candidatos (palavras-chave, resumo e Wikidata), sincronização na ingestão, `GET /collections` e `GET /collections/:slug` (F-24) | P0 | B-13, B-20 | De 8 a 10 coleções iniciais revisadas pelo autor, com destaque para a cultura brasileira e pelo menos 10 jogos cada; endpoints no Swagger. **Concluído em 01/11/2026:** 10 coleções publicadas, de 22 a 131 jogos (Brasil com 29), e Povos indígenas em rascunho; regra de ambientação decidida pelo autor na revisão (lugar real conta sozinho; versão futurista, distópica ou inventada só com a cultura no centro), em `docs/colecoes.md` | M |
| B-75 | Filtro de estilo no catálogo (F-05, F-06) | P1 | B-74, B-23 | Parâmetro `style` em `GET /api/games`, repetível como gênero e tema; opções numa rota de estilos com a contagem de jogos; filtro na página de catálogo, na URL como os outros; a página "Como funciona" (B-25) lista os estilos e as palavras-chave de cada um. **P1 por decisão do autor (03/11/2026):** é filtro de navegação, fora do núcleo da tese. **Substituído em 05/11/2026 pelo B-78:** o filtro passa a ser por etiqueta da comunidade Steam, que absorve os estilos | M |
| B-58 | Interface das coleções: vitrine "Explore por cultura", página da coleção e indicação na ficha do jogo (F-24) | P0 | B-57, B-24 | Vitrine e página funcionam sem login; a ficha mostra as coleções do jogo. **Concluído em 10/11/2026:** vitrine em `/colecoes` e na página inicial, links no catálogo, página da coleção com paginação e o item "Coleções" na ficha, que a API passou a trazer; o link "Coleções" no cabeçalho, que deixou de transbordar a 390 px (os links principais descem para uma segunda linha nas telas estreitas); o destaque para a cultura brasileira é, por ora, a ordem do arquivo, e a navegação nas telas estreitas fica para o redesign (decisões do autor; `docs/colecoes.md`) | M |
| B-84 | "Onde jogar" na ficha (F-34): plataformas e links de loja na ingestão, no modelo, na ficha e na API | P0 | B-24, B-78 | Medição antes de implementar, com as regras escritas no plano antes de medir, como no B-77: a loja com menos de 9 de 10 links corretos na amostra não ganha botão (valor inicial); `platforms` na mesma consulta de jogos da IGDB, `websites` de loja gravados e classificados por função pura; `Platform`, `GamePlatform` e `GameStoreLink` com migration; ficha com plataformas e um botão por loja, em ordem alfabética; cobertura final registrada em `docs/ingestao.md` depois da ingestão em produção. **Acrescentado em 11/11/2026 (decisão do autor):** compatível com o congelamento do modelo, porque a plataforma não entra no vetor, na pontuação nem nas prateleiras. **Implementado em 23/11/2026:** medição no catálogo local antes de implementar, com as regras fixadas pelo autor (plataforma em 98,7% dos jogos; amostra de 10 links por loja, preparada com apoio de IA e aprovada pelo autor); pela regra, ganham botão App Store, Epic Games Store, GOG, Microsoft Store, PlayStation Store e Steam, e ficam sem botão Google Play, itch.io e Nintendo eShop, com as plataformas visíveis (`docs/ingestao.md`). **Concluído em 24/11/2026:** na ingestão de produção, plataforma em 98,7% dos 23.673 jogos do catálogo e Steam em 96,0% (`docs/ingestao.md`), e conferência no navegador em produção com 18 de 18 | M |
| B-85 | Filtro por plataforma no catálogo (F-35) | P0 | B-84, B-23 | Parâmetro `platform` repetível em `GET /api/games`, combinável com os outros filtros; opções com a contagem, só plataformas com 20 jogos ou mais; filtro na página do catálogo, com o estado na URL. **Acrescentado em 11/11/2026 (decisão do autor):** como o B-75, é navegação, fora do núcleo da tese, e entra no plano de corte. **Implementado em 24/11/2026:** basta o jogo rodar numa das plataformas pedidas, como no país; 32 plataformas com 20 jogos ou mais no catálogo local, sem a opção "Não informado" (1,3% do catálogo, todos "Em breve") e sem agrupar plataformas em famílias; filtro logo depois da busca pelo nome; sem as opções, a página mostra o catálogo sem esse filtro. O tempo em produção é medido depois do merge, com a regra fixada antes: p95 abaixo de 1 s. **Concluído em 24/11/2026:** em produção, maior p95 de 384 ms (`platform=ps5&platform=switch&genre=platform`, pela Vercel), todas as linhas abaixo de 1 s, e conferência no navegador com 20 de 20 | P |
| B-86 | Preço da Steam na ficha (F-36) | P2 | B-84, B-78 | Sonda só de leitura antes de implementar, com a regra escrita no plano antes de medir: preço divergente da página da loja em mais de 1 de 20 jogos reprova a fonte (valor inicial); preço pedido no mesmo lote das etiquetas; `GamePrice` com migration; `price` na ficha da API e ao lado do botão da Steam no "Onde jogar"; loja fora do ar mantém o último preço gravado, com a data da coleta. **Acrescentado em 11/11/2026 (decisão do autor):** só a Steam, sem fonte nem chave nova; compatível com o congelamento do modelo, porque o preço não entra no vetor, na pontuação nem nas prateleiras (`docs/precos.md`) **Alterado em 24/11/2026 (decisão do autor):** P0 → P2, na Fase B; entra quando o B-54 estiver em produção e o B-44 apontar falta de preço (seção 15). | M |
| B-88 | Filtro "Em promoção" no catálogo (F-38) | P2 | B-86, B-23 | Parâmetro `onSale` em `GET /api/games`, combinável com os outros filtros; filtro na página do catálogo, com o estado na URL. **Acrescentado em 11/11/2026 (decisão do autor):** é navegação e entra no plano de corte com os outros filtros **Alterado em 24/11/2026 (decisão do autor):** P0 → P2, com o B-86. | P |
| B-90 | Demo da Steam (F-40) | P1 | B-84, B-54 (alterado em 24/11/2026; eram B-84, B-86 e B-87) | Sonda só de leitura antes de implementar, com a regra escrita no plano antes de medir: mais de 1 erro em 20 jogos conferidos à mão reprova a rota A (`GetItems`, no mesmo lote dos preços); reprovada, a rota B (`appdetails`) é medida nos jogos "Em breve" e nos lançados nos últimos 12 meses antes de decidir; `steamDemoAppId` no `Game` com migration; `hasDemo` na ficha e nos cartões; selo "Demo" e botão "Jogar a demo na Steam" no "Onde jogar"; demo removida entre duas rodadas some. **Acrescentado em 11/11/2026 (decisão do autor):** só a Steam, porque a IGDB não registra demos; compatível com o congelamento do modelo, porque a demo não entra no vetor, na pontuação nem nas prateleiras (`docs/precos.md`, seção 6) **Alterado em 24/11/2026 (decisão do autor):** P0 → P1, na Fase 4, sem depender do preço: a sonda da rota A continua, e a atualização passa a ser pela ingestão agendada (B-54); a demo entra na lista principal (B-112) e no Radar (B-123). | M |
| B-91 | Filtro "Com demo" no catálogo (F-41) | P2 | B-90, B-23 | Parâmetro `hasDemo` em `GET /api/games`, combinável com os outros filtros; filtro na página do catálogo, com o estado na URL. **Acrescentado em 11/11/2026 (decisão do autor):** é navegação e entra no plano de corte com os outros filtros **Alterado em 24/11/2026 (decisão do autor):** P0 → P2; entra depois do B-90. | P |
| B-94 | Página do estúdio (F-44) | P1 | B-13, B-24, B-23 | Medição antes de implementar: cobertura de slug, logotipo, descrição, site e ano de fundação na IGDB entre os estúdios com jogos no catálogo, em `docs/ingestao.md`; campos na mesma consulta de jogos da ingestão, sem requisição nova; colunas no `Company` com migration; país pela IGDB ou pelos jogos que concordam, com a fonte; `GET /api/studios/:slug` (404 para estúdio inexistente ou sem jogos no catálogo) e `GET /api/studios?q=` (até 5); página `/estudios/<slug>`, links na ficha e bloco "Estúdios" na busca do catálogo. **Acrescentado em 11/11/2026 (decisão do autor):** compatível com o congelamento do modelo, porque nada muda na pontuação; uma prateleira "Do estúdio de `<jogo que você curtiu>`" fica para a Fase B (seção 15) **Alterado em 24/11/2026 (decisão do autor):** P0 → P1, na Fase 5; liga à página "Para estúdios" (B-125) e entra no sitemap (B-114). | M |
| B-95 | Filtro por período (F-46) | P2 | B-20, B-23 | Parâmetros `yearFrom`, `yearTo` e `released` (`30d`, `6m`, `12m`) em `GET /api/games`, com contrato e Swagger; opções de ano do primeiro ao último ano do catálogo; filtro no catálogo, com o estado na URL; atalhos só com datas exatas; testes da faixa, de cada atalho, de jogo sem data e de jogo "Em breve" com data imprecisa. **Acrescentado em 11/11/2026, P0 com aprovação explícita do autor (regra de prioridade, PR-08).** Pelo código, a ingestão só pede à IGDB o `first_release_date` (um timestamp) e grava o dia em `Game.firstReleaseDate` (`@db.Date`); ela não pede os `release_dates` com o `date_format`, onde a IGDB diz se a data é exata, de mês, de trimestre ou de ano. A precisão não está no dado gravado, e o código não mostra que dia a IGDB põe no timestamp de uma data imprecisa: isso é conferido no item, e a decisão para os atalhos fica registrada nele **Alterado em 24/11/2026 (decisão do autor):** P0 → P2; usa a precisão de data do B-110. | P |

### E4. Biblioteca do jogador

| ID | Item | Prior. | Depende de | Critério de conclusão | Esf. |
| --- | --- | --- | --- | --- | --- |
| B-26 | Modelos Rating, ListEntry e UserPreference com migration | P0 | B-15 | Restrições de unicidade e nota entre 1 e 5 garantidas pelo banco e pelo schema. **Concluído em 02/11/2026:** chaves compostas, `CHECK` da nota na migration e `Restrict` para jogo e atributo, cobertos por testes e2e contra o PostgreSQL | P |
| B-27 | Endpoints de avaliação, listas, biblioteca, preferências e modo (`/me/*`) (F-08, F-12) | P0 | B-26, B-17 | `userId` vem só da sessão; `PUT` repetido não duplica. **Concluído em 02/11/2026:** oito rotas com o jogo pelo slug, "concluídos" e "quero jogar" exclusivos e o jogo fora do catálogo mantido na biblioteca, marcado; e2e com sessão real | M |
| B-28 | Componentes de avaliação e listas na página do jogo (F-08) | P0 | B-27, B-24 | Usuário deslogado é levado ao login; logado vê o próprio estado e altera com retorno visual. **Concluído em 03/11/2026:** controles na ficha com a rota nova `GET /api/me/library/:slug`; quem não entrou vai ao login e volta para a ficha; os mesmos controles para jogos "Em breve" | M |
| B-29 | Página de perfil com avaliações e listas (F-09) | P0 | B-28 | Estados vazios orientam o próximo passo; remover avaliação pela página funciona; avatar com as iniciais do nome no perfil e no cabeçalho | P |
| B-30 | E2e de biblioteca e posse dos dados | P0 | B-27, B-05 | Prova que uma pessoa não altera nem lê a biblioteca de outra. **Concluído em 10/11/2026:** 10 testes e2e; comparação pelo banco e pela API, identidade fora do corpo e da consulta, gravações simultâneas e inventário das rotas pela tabela do servidor, com o Swagger e as exceções declaradas (decisões do autor; seção 8) | P |
| B-89 | Convite para a lista de desejos da Steam (F-39) | P1 | B-84, B-28 | Convite na ficha depois de marcar "quero jogar" num jogo com id da Steam, com link para a página web do jogo na loja, com ou sem conta Steam vinculada; sem o convite para jogo sem id da Steam, com nota ou em "concluídos"; teste do componente nos três casos. **Acrescentado em 11/11/2026 (decisão do autor):** substitui a adição direta à lista da Steam, descartada (seção 4); não afeta o congelamento do modelo, porque só usa o `steamAppId` que já existe **Alterado em 24/11/2026 (decisão do autor):** P0 → P1, na Fase 4; o clique é medido como saída do tipo "lista de desejos" pelo B-100. | P |

### E5. Recomendação

| ID | Item | Prior. | Depende de | Critério de conclusão | Esf. |
| --- | --- | --- | --- | --- | --- |
| B-31 | `ContentIndex`: carga dos vetores na inicialização e recarga protegida por segredo | P0 | B-12, B-14 | Memória ocupada medida com o catálogo real e registrada; recarga sem reiniciar a API; decidido se `GameFeature.tfidfWeight` continua persistido ou se os pesos são reconstruídos na inicialização a partir do IDF de `Feature` (qualquer mudança no catálogo regrava os pesos: a execução de 25/10/2026, com 5 jogos a mais, regravou 135 mil das 189 mil linhas de `GameFeature`; `docs/ingestao.md`). **Concluído em 02/11/2026:** pesos refeitos na API a partir do IDF e coluna removida, depois de conferidos contra os 166.282 pesos gravados (diferença máxima de 1,1 × 10⁻¹⁶); índice de 22.825 jogos em cerca de 1 s, com cerca de 19 MB de heap e RSS da API entre 274 e 338 MB no build local; recarga pelo workflow "Ingestão" (`docs/vetorizacao-tfidf.md`) | M |
| B-62 | Modo de jogo e perspectiva como quarto bloco do vetor de conteúdo (decisão do M0, seção 8.9) | P3 | B-12, B-13, B-69 | Ingestão grava os dois campos; bloco com fatia própria em `config/recommendation.json`, fora da explicação ao jogador (F-11); a fatia só fica acima de zero se melhorar o acerto@10 no protocolo do B-37 (a queda de vetores idênticos de 21% para 13,4% mede distinção, não qualidade). **Movido para a Fase B em 11/11/2026 (regra fixada pelo autor antes de medir):** com as etiquetas da comunidade Steam (B-78), o vetor idêntico ao de 10 ou mais caiu de 21% para 0,9%, e o bloco reduz essa porcentagem e a de até 2 atributos em menos de 2 pontos percentuais (de 0,9% para 0,3% e de 1,9% para 0,9%; `docs/recomendacao.md`, seção "Modo de jogo, perspectiva e palavras do resumo") **Alterado em 24/11/2026 (decisão do autor):** Fase B → P3; volta como variante do B-130, julgada no painel (B-117). | M |
| B-63 | Palavras do resumo como bloco do vetor de conteúdo, em TF-IDF e sem embeddings (decisão do M0, seção 8.9) | P3 | B-31 (o B-62 saiu em 11/11/2026) | Pesos das palavras calculados em memória pela API a partir do resumo, com a lista de palavras irrelevantes e os limites de frequência em `config/recommendation.json`; fora da explicação ao jogador por enquanto (entrar ou não decide-se no B-37, com exemplos reais); a fatia só fica acima de zero se melhorar o acerto@10 no B-37. Pontos a observar no B-37, sem tratar antes: resumos só em inglês, sem radicalização, nomes próprios e linguagem de divulgação. Primeiro item do plano de corte depois dos P1. **Movido em 11/11/2026 (decisão do autor):** da S7 para a S10, antes do B-37 (seção 14, "Por que esta ordem"). **Movido para a Fase B em 11/11/2026 (regra fixada pelo autor antes de medir):** com as etiquetas da comunidade Steam (B-78), o vetor idêntico ao de 10 ou mais caiu de 21% para 0,9%, e o bloco reduz essa porcentagem e a de até 2 atributos em menos de 2 pontos percentuais (de 0,9% e 1,9% para 0%; `docs/recomendacao.md`, seção "Modo de jogo, perspectiva e palavras do resumo") **Alterado em 24/11/2026 (decisão do autor):** Fase B → P3; volta como variante do B-130, julgada no painel (B-117). | M |
| B-32 | Núcleo de pontuação em funções puras: perfil ponderado, cosseno, termo de popularidade, seleção, desempate e explicação (F-11) | P0 | B-31 | Testes unitários com catálogo sintético comprovam ordem esperada, exclusão de já avaliados, efeito de nota negativa e atributos da explicação. **Concluído em 02/11/2026:** bônus de listas somados, motivos só por gênero e tema com a reserva "Porque você gostou de", desempate por sorteio fixo por usuário; de 4 a 15 ms por recomendação no catálogo local (`docs/recomendacao.md`) | G |
| B-33 | `GenerateRecommendationsUseCase` e `GET /recommendations` com os três modos e casos-limite (F-11, F-12) | P0 | B-32, B-27, B-17 | Resposta inclui motivo; sem perfil indica onboarding; com o índice de conteúdo indisponível (`loading` ou `failed`), responde 503 com mensagem clara, nunca lista vazia (decidido no B-31); tempo de resposta medido com o catálogo real (**marco M2**). **Concluído em 03/11/2026:** modo opcional na consulta, com o salvo como padrão; motivo com os nomes em português; o jogo da biblioteca fora do catálogo continua no perfil, com o vetor montado a partir do banco; 15 ms de mediana no servidor com o catálogo local e de 33 a 62 ms em produção, com cerca de 200 ms fim a fim (`docs/recomendacao.md`) | M |
| B-34 | Fluxo de partida a frio: escolha de gêneros e temas e avaliação opcional de até 4 jogos (F-10) | P0 | B-33, B-28 | Novo usuário sai do onboarding com recomendações, mesmo pulando as avaliações. **Acrescentado em 04/11/2026 (B-74):** avaliar oferecer estilos além de gêneros e temas na escolha; os estilos descrevem o gosto de forma mais específica e, já no índice, custam pouco; a decisão é deste item. **Decidido em 11/11/2026 (B-34):** os estilos viraram as etiquetas da Steam no B-78, e a escolha oferece as que podem virar prateleira, sem as que repetem a ideia de um gênero ou tema (decisão do autor; `docs/recomendacao.md`, seção "Partida a frio") | M |
| B-35 | Página de recomendações com cartões, motivo e seletor de modo (F-11, F-12) | P0 | B-33, B-40 | Trocar o modo atualiza a lista e persiste a escolha. **Concluído em 03/11/2026:** `/recomendacoes` com o motivo e o selo "Pouco conhecido"; o modo é gravado antes de a lista do modo novo ser pedida; sem lista pelo perfil, o seletor some | M |
| B-71 | Prateleiras por interesse, lista principal intercalada e paginação na API (correção do F-11, desvio registrado na seção 12) | P0 | B-33 | Interesses pelas maiores componentes positivas de gênero e tema, sem os escondidos; prateleiras como recortes do mesmo conjunto, ordenadas pela pontuação do perfil inteiro; "Em breve no seu gosto"; lista principal intercalada pela proporção dos pesos, com a ordenação de antes para menos de 2 interesses; visão geral sem repetição; rota paginada com tetos; "pouco conhecido" em todas as listas; quantidades, mínimo, tamanhos e tetos em `config/recommendation.json` com justificativa; testes unitários de cada regra; tempo de resposta medido de novo com o catálogo real. **Concluído em 03/11/2026:** interesses escolhidos pela cobertura da biblioteca, e não pelos maiores `u_k`, sem os atributos presentes em mais de 40% do catálogo (desvio registrado na seção 12), com as cotas pela cobertura; 4 interesses, mínimo de 4 jogos por prateleira, visão geral com 20 na principal e 10 por prateleira; a soma do perfil passou a seguir a ordem do id do jogo (subitem do B-36 trazido para cá); a página do B-35 lê a lista principal até o B-72; 26 ms de mediana no servidor com o catálogo local, contra 15 ms da lista única nos mesmos perfis (`docs/recomendacao.md`) | M |
| B-72 | Interface da visão geral de recomendações e "ver mais" (F-11, F-12) | P0 | B-71, B-35, B-76 | Lista principal no topo e prateleiras abaixo, sem repetição; "ver mais" abre a lista completa, paginada; o seletor de modo vale para todas as listas; as listas de base `empty` e `popular` como antes. **Concluído em 05/11/2026:** visão geral em seções, com grade de duas colunas; "ver mais" em `/recomendacoes/<lista>`, com "Anterior" e "Próxima" pela URL; a lista que saiu do perfil volta à visão geral; `basis` na resposta do "ver mais" (exceção ao B-76, registrada na seção 5) | M |
| B-74 | Estilos como camada de exibição (caminho a do B-73; F-11) | P0 | B-71, B-73 | Atribuição de estilos na carga do índice, a partir de `config/styles.json` (palavras-chave e termos do resumo), sem consulta nova por requisição e sem nova ingestão; estilos como candidatos a interesse ao lado de gêneros e temas, com o limite de 40%, e prateleiras "Porque você curte `<estilo>`"; desempate da cobertura pelo peso na biblioteca e depois pelo atributo menos frequente, para todos os atributos; estilo no motivo só pela contribuição das palavras-chave dele (seção 12, item 5); o caso de produção (RPG com terror) e o caso Amnesia como testes de regressão; interesses e cobertura medidos de novo nos 200 perfis da semente 71; tempo local medido. **Concluído em 04/11/2026:** os 49 estilos de `config/styles.json` atribuídos na carga do índice; nos 200 perfis, 143 dos 433 interesses são estilos, como o cenário F do B-73, e 105 perfis veem ao menos uma prateleira de estilo; visão geral em 33 ms de mediana no servidor, contra 27 ms do B-71; carga do índice cerca de 0,8 s mais longa, com 4,4 MB a mais retidos (`docs/recomendacao.md`) | M |
| B-76 | Revisão do módulo de recomendação: limpeza do código e tempo da visão geral em produção (RNF-03) | P0 | B-71, B-74 | Antes do B-72. Mapa do módulo e diagnóstico do código e do tempo por etapa, medido; limpeza das duplicações e dos caminhos que sobraram do B-71, do limite de 40% e do B-74, sem camadas novas além das da seção 7; otimizações que mantêm a resposta idêntica, conferida por um script versionado que compara o JSON da visão geral e do "ver mais", nos três modos, nos 400 perfis da semente 71, antes e depois; contrato da API e `config/recommendation.json` sem mudança, salvo motivo forte registrado antes do B-72; medido de novo em produção com a metodologia do B-33; p95 fim a fim abaixo de 1 s, registrado. **Ampliado em 05/11/2026:** era só o tempo em produção (P), antes do B-44. **Concluído em 05/11/2026:** respostas idênticas à `main` nos 400 perfis em todos os commits; visão geral local de 29 para 19 ms de mediana no servidor; em produção, mediana de cerca de 200 ms (eram cerca de 400) e p95 fim a fim abaixo de 1 s em todas as linhas, com 100 amostras; carga do índice com 7,1 s de transação, dentro dos 60 s do tempo-limite (`docs/recomendacao.md`) | G |
| B-77 | Medição das etiquetas da comunidade Steam (só medição; F-05, F-06, F-11) | P0 | B-72 | Regras de decisão escritas no plano antes de medir. Cobertura no catálogo inteiro, por quartil de popularidade, pelo `external_games` da IGDB e pela rota da loja da Steam; peso mínimo relativo à etiqueta mais votada do próprio jogo; rascunho do vocabulário de etiquetas aceitas, com nome em português e por grupo, para revisão do autor; os 49 estilos mapeados para as etiquetas, e as palavras-chave e os termos do resumo da IGDB como evidência de reserva para os jogos sem Steam, com os falsos positivos corrigidos; amostra de precisão; protótipo do vetor com as etiquetas e da regra nova de interesses, comparados com os atuais nos perfis de teste e nos quatro perfis realistas; decisão sobre as etiquetas no vetor pelas regras do plano; riscos e desvio registrados: a Steam como terceira fonte externa, a rota sem documentação pública, os termos de uso e a atribuição sem sugerir endosso da Valve. **Acrescentado em 05/11/2026 (decisão do autor):** gêneros, temas e palavras-chave da IGDB são largos ou irregulares (29,5% do catálogo sem palavras-chave); numa amostra de 500 jogos, 91,8% têm etiquetas na Steam. **Concluído em 07/11/2026:** R1 a R4 aprovadas (cobertura de 94,1% e de 87,3% no quartil menos popular; peso mínimo 0,3; precisão de 91,6% na amostra julgada pelo autor; etiquetas no vetor); R5 reprovada e a regra de prateleiras de duas fases adotada como exceção à regra de parada; vocabulário revisado pelo autor; Simulação e Simulador de Caminhada fora do vocabulário (`docs/etiquetas.md`, seção 12) | P |
| B-78 | Etiquetas da comunidade na plataforma: ingestão, ficha e filtro do catálogo (F-05, F-06, F-11) | P0 | B-77 | A ingestão grava o id da Steam e as etiquetas aceitas com o peso, sem chamar a Steam por requisição; se a rota da Steam falhar, a execução não falha e mantém as etiquetas gravadas; vocabulário único: as etiquetas aceitas, em português, são o vocabulário da ficha, do filtro, das prateleiras e do motivo, e os estilos deixam de ser lista paralela; ficha com as principais etiquetas e a atribuição à comunidade Steam; filtro repetível por etiqueta em `GET /api/games` e na página do catálogo; as etiquetas entram no vetor só se o B-77 aprovar. **Acrescentado em 05/11/2026:** absorve o B-65 e substitui o B-75. **Decidido no B-77 (07/11/2026):** as etiquetas entram no vetor, no lugar das palavras-chave, com peso mínimo relativo 0,3 e o vocabulário revisado; o RSS da API é medido depois da carga e de três recargas em produção, e a decisão do vetor é revista se passar de 450 MB. **Implementado em 07/11/2026, com as decisões do autor:** etiquetas como atributos `TAG`, com a posição da Steam e a origem do jogo; a ingestão falha sem gravar nada se a Steam falhar antes da primeira coleta bem-sucedida, e depois dela mantém as gravadas; sonda só de leitura no workflow antes do merge; motivo pela ordem etiquetas de prateleira, outras etiquetas, gêneros e temas, jogo curtido; filtro com busca por nome; os estilos saíram do código. Na carga local: 94,1% do catálogo com etiquetas da Steam e 2,1% pela reserva, ingestão de 17 min 36 s, banco de 110 para 133 MB; a conferência com o protótipo repetiu (a) 2 de 15 e (b) 8 curingas; visão geral em 1,02 vez o tempo anterior; RSS local abaixo do da `main`. **Concluído em 08/11/2026 (PR #76):** antes do merge, a sonda só de leitura confirmou que a Steam responde ao GitHub Actions. A primeira ingestão em produção levou 12 min 26 s e deixou 94,1% do catálogo com etiquetas da Steam e 2,1% com a reserva. O RSS da API chegou a no máximo 216,7 MB, contra 253,0 MB da `main` antes do merge, pelo mesmo método: a condição do B-77 foi atendida, e as etiquetas ficam no vetor (`docs/etiquetas.md`, seção 10) | G |
| B-79 | Recomendações específicas: interesses e prateleiras por jogo (F-11) | P0 | B-78 | Só atributos específicos viram interesse (até 10% do catálogo, valor final pelo B-77), cada um com suporte mínimo na biblioteca (pelo B-77), até 4 prateleiras sem sobreposição, com a medida de sobreposição definida no plano; testes de regressão do caso RPG com terror (o gosto secundário continua ganhando prateleira) e do caso Amnesia (atributo raro de um jogo só não vira prateleira); duas prateleiras "Porque você gostou de `<jogo>`", pelo peso e, no empate, pela avaliação mais recente, só se as etiquetas entrarem no vetor (se não entrarem, ficam de fora e isso é registrado); ordem na página: principal, por jogo, por interesse, em breve; o motivo só cita etiquetas se elas entrarem no vetor (regra do B-74); vizinhos por requisição, com os vetores tipados do B-76, e p95 fim a fim abaixo de 1 s em produção. **Acrescentado em 05/11/2026 (decisão do autor):** as prateleiras saíam largas ("Porque você curte RPG", 24% do catálogo) porque a escolha pela cobertura para no primeiro atributo que cobre a biblioteca. Depois dele, o modelo de recomendação fica congelado (seção 14). **Alterado em 07/11/2026 (B-77):** a regra de interesses passa a ser a de duas fases com até 6 prateleiras (seção 12), com os títulos do vocabulário; as prateleiras "Porque você gostou de `<jogo>`" saem só de jogos com nota 4 ou mais ou em favoritos, e um jogo só em "quero jogar" ou só em "concluídos" nunca gera essa prateleira; a visão geral passa a ter até 10 seções e, com as prateleiras por jogo, é medida de novo em produção pela metodologia do B-33, com p95 fim a fim abaixo de 1 s **Concluído em 10/11/2026:** regra de duas fases (606 de 606 perfis iguais ao protótipo; C2 a C5 passam), 2 prateleiras por jogo, até 10 seções, nomes da comunidade nas etiquetas; em produção, p95 abaixo de 1 s no "ver mais" e não na visão geral, registrada como limitação da instância gratuita por decisão do autor (RNF-03, `docs/recomendacao.md`) | M |
| B-73 | Medição de uma camada curada de estilos: palavras-chave da IGDB agrupadas por sinônimo e termos exatos do resumo, com nome em português (só medição, sem implementar) | P0 | B-71 | As 300 palavras-chave mais frequentes; rascunho de 30 a 50 estilos em três categorias (estrutura e jogabilidade, tom e atmosfera, ambientação), sem cultura e lugar; cobertura só por palavras-chave, só pelo resumo e pelas duas, no catálogo, nos recortes de vetor pobre e nos perfis de teste; amostra de precisão dos termos do resumo; estimativa dos caminhos só de exibição e no vetor, com o efeito do desempate na escolha dos interesses; critério: com mais de 50% de cobertura e precisão aceitável, propor um item de implementação antes do B-37; senão, registrar a especificidade como limitação dos dados. **Concluído em 03/11/2026:** 58,4% do catálogo com ao menos um estilo, 17 de 20 casos da amostra corretos; proposta de implementação para decisão do autor (`docs/estilos.md`) | P |
| B-36 | E2e de recomendação e teste de determinismo | P0 | B-33, B-71 | Avaliar um jogo muda a lista seguinte; mesmo estado gera as mesmas listas (a principal, cada prateleira e cada página); modos produzem listas diferentes; a visão geral não repete jogos; a paginação respeita os tetos. **Ampliado em 03/11/2026 (B-71)**. **Concluído em 10/11/2026:** 18 testes e2e novos num catálogo sintético que gera a página completa com a configuração real; o determinismo é conferido pela "foto" dos três modos (visão geral e cada página de cada lista) em leituras seguidas, depois da recarga do índice, com a biblioteca gravada em outra ordem e com a semelhança guardada por outra usuária; os tamanhos da visão geral vêm da configuração carregada; os tetos são testados com valores reduzidos (decisões do autor; `docs/recomendacao.md`) | P |
| B-37 | Script de avaliação offline e calibração dos pesos (F-14) | P0 | B-33, B-69 (o B-62 e o B-63 saíram em 11/11/2026, para a Fase B) | Tabela reproduzível com as métricas da seção 12 por modo e contra os *baselines*, inclusive a cobertura dos interesses do perfil, comparando a lista única com a lista principal intercalada (B-71); configuração final versionada. **Acrescentado em 03/11/2026 (B-74):** o caminho b do B-73 (estilos no vetor, no lugar das palavras-chave agrupadas, com o IDF recalculado) é testado como variante do protocolo, com o mesmo critério de acerto@10. **Acrescentado em 07/11/2026 (B-77):** calibrar o limite de frequência das prateleiras (10%, 15% e 20% do catálogo), medindo o C1 (RPG com terror), o C5 (perfis coerentes) e a especificidade das prateleiras; Terror Psicológico (10,3%) está logo acima do limite atual. **Alterado em 11/11/2026 (decisões do autor no plano do B-37):** a variante do caminho b foi encerrada, superada pelo B-78, que tirou as palavras-chave do vetor e os estilos do código; o item passou de M para G | G |
| B-50 | Jogos semelhantes na ficha do jogo (F-17): `GET /api/games/:slug/similar`, pública, seleção e motivo em funções puras, cache próprio, medição no catálogo local e seção na ficha | P0 | B-79, B-24 | Até 6 jogos semelhantes com o motivo, iguais com e sem login; ficha abre sem a seção quando o índice está indisponível; p95 medido em produção. **Promovido de P1 a P0 em 11/11/2026 (decisão do autor)**, antes do B-44, para o teste de usabilidade já observar a seção; o esforço passou de P para M, porque inclui o motivo, o cache próprio, a medição e o e2e. Compatível com o congelamento do modelo (seção 14): não traz fonte de dados nova nem muda regra de pontuação ou de prateleira da visão geral. Subitens no `BACKLOG.md`. **Implementado em 23/11/2026:** semelhança mínima de 0,5 e cache de 30.000 jogos, pelas regras fixadas pelo autor antes da medição no catálogo local (13 de 23.001 jogos sem a seção; cache cheio com 6,0 MB); desempate pelo sorteio fixo com o jogo da ficha como semente; seção em streaming na ficha, com tempo-limite de 3 s; conferência no navegador local com 27 de 27 (`docs/recomendacao.md`). **Concluído em 23/11/2026:** em produção, p95 de 151 ms com o cache vazio direto no Render e de 244 ms no pior caso, pela Vercel com o cache cheio, todos abaixo de 1 s (regra 1 do B-76), e conferência no navegador com 26 de 26 | M |
| B-92 | Modo sorteio nas listas de recomendação (F-42) | P3 | B-72, B-79 | Rota que devolve os N primeiros de uma lista pela lógica do "ver mais" (só a lista pedida), com as mesmas chaves e o mesmo 404; N em `config/recommendation.json`, com justificativa (valor inicial 50); botão "Sortear" nas prateleiras e no "ver mais"; página `/recomendacoes/<lista>/sorteio` com a semente e a posição na URL e o embaralhamento no navegador; "Quero jogar" na carta; `aria-live`, teclado e "reduzir movimento"; tempo da rota medido em produção pela metodologia do B-33. **Acrescentado em 11/11/2026 (decisão do autor):** uma requisição por sessão de sorteio, porque a visão geral já está no limite da instância gratuita (RNF-03); a semente na URL faz o voltar do navegador funcionar sem estado no servidor nem no navegador; compatível com o congelamento do modelo, porque listas, pontuação, interesses e prateleiras ficam iguais, e o N é de apresentação, não de pontuação. A carta é provisória e será refeita com a designer; a rota, a semente e o embaralhamento se mantêm. **Acrescentado em 11/11/2026 (B-96):** o sorteio recebe os filtros ativos e sorteia entre os primeiros da lista filtrada **Alterado em 24/11/2026 (decisão do autor):** P0 → P3; volta se o B-44 mostrar que as pessoas travam diante de listas longas mesmo com motivo. | M |
| B-96 | Filtros nas listas de recomendação (F-45) | Descartado | B-85, B-88, B-91, B-92, B-95 | A rota do "ver mais" aceita os filtros e os aplica sobre a lista até o teto, mantendo a ordem, com as facetas e as contagens combinadas; dados fora do índice por uma consulta ao banco por requisição, só para os ids da lista; filtros na página do "ver mais", com o estado na URL e "X de N jogos desta lista"; a rota do sorteio aceita os mesmos filtros; tempo do "ver mais" com filtros medido em produção pela metodologia do B-33, em `docs/recomendacao.md`. **Acrescentado em 11/11/2026, P0 com aprovação explícita do autor (regra de prioridade, PR-08).** Compatível com o congelamento do modelo: a pontuação, a ordem e as listas não mudam, e os filtros recortam o resultado **Descartado em 24/11/2026 (decisão do autor):** substituído pelo B-115 (filtros no índice, antes do teto) e pelo B-121 ("Combina comigo" com os filtros do catálogo). | M |
| B-118 | Diversificação nas listas e limite por franquia | P1 | B-117 | Reordenação MMR (seção 12) nos 100 primeiros de cada lista e nos jogos semelhantes; no máximo 1 jogo por franquia a cada 5 posições, com `franchises` e `collections` da IGDB; com α = 0 e sem limite, foto completa idêntica; diversidade intralista do top-20 sobe com o acerto@20 dentro do intervalo da rodada 3; precisão julgada no painel não cai. **Acrescentado em 24/11/2026 (plano de evolução, decisão do autor)** | M |
| B-119 | Penalidade de tom divergente | P1 | B-117 | Fórmula de tom da seção 12 nos jogos semelhantes e nas prateleiras "Porque você gostou de", com as etiquetas de tom em `config/`, revisadas pelo autor; com τ = 0, nada muda; ganho de precisão julgada no painel; Outer Wilds sem jogos de terror entre os 6 vizinhos; cache dos semelhantes refeito na recarga. **Acrescentado em 24/11/2026 (plano de evolução, decisão do autor)** | M |
| B-121 | "Combina comigo": afinidade no catálogo e na ficha (F-54) | P1 | B-106, B-115 | Ordenação no catálogo para quem tem perfil, com a ordem igual à pontuação do núcleo; "Combina com você porque…" na ficha; sem perfil, a opção não aparece; p95 em produção pela metodologia do B-33. Com o B-115, substitui o B-96. **Acrescentado em 24/11/2026 (plano de evolução, decisão do autor)** | M |
| B-128 | Prateleira "Um passo além" | P2 | B-118; dados de uso do B-100 | Atributos que mais aparecem junto com os do perfil sem estarem nele, rotulados como exploração; taxa de clique e de dispensa medidas contra as prateleiras comuns; rodada do protocolo. **Acrescentado em 24/11/2026 (plano de evolução, decisão do autor)** | M |
| B-130 | Experimento de embeddings (F-27) | P2 | B-117 | Embeddings de resumo e etiquetas como segundo canal de semelhança, calculados offline; só entra se ganhar do TF-IDF no painel julgado; memória e tempo de carga medidos; a explicação continua por atributos. **Acrescentado em 24/11/2026 (plano de evolução, decisão do autor)** | G |
| B-133 | Filtragem colaborativa item a item como sinal secundário (F-28) | P3 | — | Volta com 300 usuários com 5 ou mais jogos de peso positivo; só entra se ganhar no protocolo e no painel julgado (B-117), sempre com motivo ("quem salvou X também salvou Y"). **Acrescentado em 24/11/2026 (plano de evolução, decisão do autor);** esforço não estimado | — |

### E6. Implantação

| ID | Item | Prior. | Depende de | Critério de conclusão | Esf. |
| --- | --- | --- | --- | --- | --- |
| B-38 | Banco no Neon, criado com PostgreSQL 18; `migrate deploy` na implantação; limites do plano conferidos | P0 | — | Migrations aplicadas no banco remoto a partir do pipeline | P |
| B-39 | Implantação da API no Render com variáveis de ambiente e `GET /api/health` (F-15) | P0 | B-02, B-38 | Rota de saúde pública responde e informa o estado do banco | M |
| B-40 | Implantação do frontend na Vercel com *rewrite* para a API | P0 | B-02 | Cookie de sessão funciona no ambiente implantado | P |
| B-41 | Contingência local: dump do banco de produção, restauração no PostgreSQL embutido e roteiro de troca. O pacote embutido não traz `pg_dump` nem `pg_restore`: usar os binários portáteis oficiais do PostgreSQL 18 | P0 | B-04, B-14 | Demonstração completa roda só na máquina local, sem internet além das capas | P |
| B-83 | Renomeação para Penumbra: domínio, site, repositório e serviços | P0 | B-39, B-40 | Domínio próprio no site, com `indie-discovery.vercel.app` redirecionando (308); `WEB_ORIGIN` atualizado e login, logout e cookies conferidos no domínio novo (R-03); repositório, serviço no Render e projeto no Neon renomeados, com o CI e os deploys disparando; nome novo no site e no README. Antes de registrar, conferir o conflito com a série de jogos Penumbra (Frictional Games) e a disponibilidade do domínio. **Exceção consciente à regra de conflito (16/11/2026, decisão do autor):** a regra fixada antes da consulta parava o item se o INPI tivesse registro de terceiros de "Penumbra", em vigor ou em andamento, nas classes 9, 41 ou 42. A consulta encontrou PENUMBRA (Penumbra Studios Ltda., classe 41, em vigor), PENUMBRA DIGITAL (classe 42, em vigor) e Penumbra Filmes (classe 41, pedido em andamento). O nome fica mesmo assim: o projeto é acadêmico, um site de consulta e recomendação sem fins comerciais e sem pedido de registro de marca, e o risco prático foi considerado baixo. Se o projeto passar a ter fins comerciais, o nome é revisto, com consulta a especialista em marcas (R-17). Domínio: `penumbraindie.com.br`, registrado no registro.br em 16/11/2026, com o DNS no próprio registro.br (PR-05). **Acrescentado em 11/11/2026 (decisão do autor):** mudam só os nomes visíveis; os pacotes `@indie/*` e o banco `indie` ficam como estão, porque são internos, continuam corretos, e renomear o banco em produção é risco sem ganho. Precede o B-81 | M |
| B-81 | Envio de e-mail em produção pelo Resend (F-26) | P0 | B-80, B-83 | Subdomínio de envio verificado (SPF e DKIM) e registro DMARC; e-mail real chega na caixa de entrada do Gmail e do Outlook; se o provedor falhar, o pedido responde normalmente e a falha fica no log. **Acrescentado em 11/11/2026 (decisão do autor).** **Concluído em 21/11/2026 (PR #96):** `mail.penumbraindie.com.br` verificado no Resend, com DKIM, SPF e DMARC no registro.br, e envio ligado pelo `render.yaml`; teste real no Gmail com a entrega na caixa de entrada em 1 segundo, SPF, DKIM e DMARC aprovados, link intacto e aviso de senha alterada; falha do provedor conferida em produção, trocando por alguns minutos o `MAIL_FROM` por um remetente não verificado: o pedido respondeu normalmente, e o log registrou só `ResendRejectedError (HTTP_403)`, sem o endereço; DMARC trocado para `p=quarantine`. **Desvio aprovado pelo autor:** o Outlook não foi testado, porque o autor não tem conta lá; fica um subitem aberto no backlog para conferir a entrega quando houver uma conta de lá | P |
| B-97 | Atualização do Next.js de 16.4.2 para 16.4.6, com o `eslint-config-next` | P0 | B-82 | Next e `eslint-config-next` em 16.4.6; build sem o aviso de vulnerabilidade; testes, lint e conferências no navegador passando. **Acrescentado em 17/11/2026 (decisão do autor)**, antes do B-80, por causa da rodada de correções de segurança do Next de novembro de 2026 (corrigida a partir da 16.4.5) e do build local interrompido pelo aviso de vulnerabilidade da 16.4.2. **Aplicabilidade das falhas, conferida no código e em produção:** nenhuma alcança o projeto como ele é hoje. Não há `'use cache'`, `unstable_cache` nem Cache Components (quatro falhas de cache); não há rotas Edge nem route handlers (cookie HttpOnly vazado e injeção de resposta entre clientes, esta só em instalação própria); as capas usam `next/image` com `unoptimized`, sem configuração `images`, e o `/_next/image` responde 400 em produção (duas falhas do otimizador com SVG; a de outubro, crítica, já estava corrigida na 16.4.2, com o `sharp` 0.35.5). A atualização protege o uso futuro desses recursos e evita que o aviso quebre um deploy. **Concluído em 17/11/2026**; o log do build de produção da Vercel mostra "Next.js 16.4.6", sem `SecurityFatalError` (conferido pelo autor em 19/11/2026) | P |
| B-87 | Rodada diária de preços (F-36) | P2 | B-86 | Modo `precos` no workflow "Ingestão", agendado uma vez por dia depois das 15h de Brasília, no grupo de concorrência do banco de produção; grava só os preços que mudaram; falha da Steam não apaga preço gravado e fica no resumo; tempo, requisições e linhas gravadas por dia registrados em `docs/precos.md`. **Acrescentado em 11/11/2026 (decisão do autor)**; no mesmo dia, ganhou a atualização da demo (B-90), se a sonda aprovar a rota A **Alterado em 24/11/2026 (decisão do autor):** P0 → P2, com o B-86. | P |

### E7. Documentação e acabamento

| ID | Item | Prior. | Depende de | Critério de conclusão | Esf. |
| --- | --- | --- | --- | --- | --- |
| B-42 | Revisão final do Swagger: exemplos e erros em todos os endpoints P0 (F-15) | P0 | B-33 | Cada endpoint P0 tem esquema de entrada, saída e erros documentados | P |
| B-43 | README: arquitetura, como rodar local, variáveis, ingestão, testes, implantação e contingência | P0 | B-41 | Outra pessoa sobe o ambiente local seguindo só o README | P |
| B-45 | Correções priorizadas a partir do teste de usabilidade (sem funcionalidade nova) | P0 | B-44 | Problemas graves resolvidos ou registrados como limitação no TCC | M |

### E8. Avaliação e defesa (horas acadêmicas)

| ID | Item | Prior. | Depende de | Critério de conclusão | Esf. |
| --- | --- | --- | --- | --- | --- |
| B-44 | Teste de usabilidade com 8 a 12 jogadores (roteiro, sessões, SUS, análise) | P0 | B-34, B-35 | Resultados tabulados e análise escrita. **Acrescentado em 07/11/2026 (B-77):** observar se o jogador percorre a visão geral até o fim, com até 10 seções. **Acrescentado em 11/11/2026 (B-50):** observar se o jogador usa os jogos semelhantes para navegar entre fichas e se entende o "Em comum". **Acrescentado em 11/11/2026 (B-89):** observar se o jogador entende o convite para a lista de desejos da Steam e se clica nele. **Acrescentado em 11/11/2026 (B-90):** observar se o selo "Demo" chama a atenção nas listas e se o jogador clica no botão da demo. **Acrescentado em 11/11/2026 (B-92):** observar se o jogador usa o sorteio, quantos jogos sorteia por sessão e se usa o "Quero jogar" na carta. **Acrescentado em 11/11/2026 (B-94):** observar se o jogador encontra e usa a página do estúdio a partir da ficha. **Acrescentado em 11/11/2026 (B-96):** observar se o jogador usa os filtros no "ver mais" e se entende que eles recortam a lista ("X de N jogos") **Alterado em 24/11/2026 (decisão do autor):** vai para o Portão, depois da Fase 3, e ganha observações: teste de 5 segundos da página inicial, "experimentar", motivo nas fileiras, ações no cartão, modos renomeados, joias e uma comparação com e sem motivo na mesma pessoa; as observações de itens que vêm depois do Portão ou saíram do P0 ficam sem efeito. | G |
| B-46 | Roteiro de demonstração e dois ensaios cronometrados, um deles com a contingência local | P0 | B-45, B-41 | Demonstração completa dentro do tempo da banca, nos dois ambientes | M |
| B-47 | Escrita do TCC (contínua, cerca de 3 horas semanais) | P0 | — | Capítulos entregues ao orientador nos marcos combinados | — |
| B-48 | Slides da defesa | P0 | B-37, B-44 | Slides revisados pelo orientador | M |
| B-99 | Rodada 0: teste rápido com 5 jogadores | P0 | — | 5 sessões de 30 a 40 minutos na produção atual (2 pessoas que jogaram indie nos últimos 6 meses e 3 que não), com o roteiro e os critérios gravados antes da primeira; tabela de problemas por gravidade num doc do repositório, cada problema ligado a um item do backlog; linha de base: tempo até a primeira recomendação e quantas pessoas chegaram lá sem ajuda. **Acrescentado em 24/11/2026, P0 com aprovação do autor (D1)** | P |
| B-117 | Painel de referência julgado por pessoas | P1 | — | 30 jogos de referência, inclusos Hades, Celeste, Disco Elysium, Stardew Valley, Outer Wilds, Dredge e Unpacking; os 6 vizinhos de cada variante julgados como bom, aceitável ou ruim por 3 pessoas, sem saber a variante; 540 julgamentos da variante atual, com a concordância registrada; script que regenera os vizinhos e calcula a precisão julgada. **Acrescentado em 24/11/2026 (plano de evolução, decisão do autor)** | P |

**Acrescentado em 24/11/2026 (decisão do autor):** os épicos E9 a E14 organizam os itens do plano de evolução do produto por resultado para o jogador; os de algoritmo continuam no E5 e os de avaliação no E8. Itens existentes ligados a um épico novo continuam no épico de origem e aparecem citados na introdução de cada tabela. Três itens destravam quase tudo: a ingestão agendada (B-54), o sinal de qualidade (B-108) e a situação "jogável agora" (B-110).

### E9. Chegada e primeiro valor

O visitante entende a proposta e vê uma recomendação com motivo sem criar conta.

| ID | Item | Prior. | Depende de | Critério de conclusão | Esf. |
| --- | --- | --- | --- | --- | --- |
| B-104 | Página inicial que explica e convida a experimentar | P0 | B-105 para a chamada principal (antes dele, ela leva ao cadastro) | Proposta de valor no título; três provas curtas (recomendação com motivo, controle de popularidade, "tem português? onde jogar?"); chamada principal "Experimentar com 3 jogos ou gostos" e secundária "Ver o catálogo", visíveis sem rolar a 390 e a 1280 px; no teste de 5 segundos (B-44), ao menos 4 de 5 pessoas dizem que o site recomenda indies pelo gosto e explica o motivo; clique registrado (B-100). **Acrescentado em 24/11/2026, P0 com aprovação do autor (D1)** **Alterado em 30/11/2026 (decisão do autor):** escopo ampliado, P → M (cerca de 11 h). A página inicial tem cara de página inicial: cada seção é uma prévia com link para a página completa, nunca a página repetida. Topo com a proposta de valor, três provas (motivo, os três modos do B-113 e "tem português? onde jogar?") e as chamadas "Criar conta e escolher meus gostos" (até o B-105; com sessão, "Ver minhas recomendações" ou "Escolher meus gostos") e "Ver o catálogo"; prévia das recomendações, que com sessão traz os 5 primeiros jogos da lista principal pelo navegador, com os selos, o modo e "Ver todas as recomendações", e sem sessão um exemplo fixo, os 5 primeiros semelhantes de Celeste lidos em produção em 30/11/2026 (uma foto daquela data); prévia das coleções, com as 4 primeiras, a contagem e 3 capas, do cache público. O servidor confere só se o cookie `sid` existe: sem ele, nada da página espera a API. Evento `HOME_CLICK` com o destino e a página do site na exibição e no clique das listas, com a política atualizada. A prévia "Em breve" fica para depois do B-110 e do B-111, que tiram os anúncios parados | M |
| B-105 | Experimentar sem conta (F-47) | P0 | B-104; B-103 recomendado; B-100 para medir | `POST /api/recommendations/preview` com 3 a 10 escolhas, perfil em memória pelo mesmo núcleo, lista principal (20) com motivo e as duas primeiras prateleiras, sem gravar nada (e2e); a lista bate com a de uma conta com o mesmo estado, salvo os empates; 429 acima do limite e 503 com o índice indisponível; depois do cadastro, a conta nova contém as escolhas da prévia; p95 em produção pela metodologia do B-33. **Acrescentado em 24/11/2026, P0 com aprovação do autor (D1)** **Implementado em 30/11/2026, com as decisões do autor:** os jogos escolhidos entram como favoritos, na prévia e na conta, sem nota inventada (o favorito sem nota pesa 2, como a nota 5, e gera "Porque você gostou de"); `PUT /me/onboarding/choices` grava as escolhas depois do cadastro, com 409 para a partida a frio já concluída; opções de gostos públicas; cache de 451 prévias, pelo critério de no máximo 10 MB fixado antes de medir; limite de 20 prévias por minuto por IP; eventos `TRY_PREVIEW` e `TRY_SAVE` e a página `TRY`; a página inicial chama para `/experimentar`. Medições em `docs/recomendacao.md` **Concluído em 30/11/2026, com ressalva:** p95 da prévia em produção acima de 1 s, registrado como limitação da instância gratuita (RNF-03) | G |
| B-114 | SEO das fichas e sitemap (F-18; absorve o B-51) | P0 | B-102 recomendado | Título e descrição com o que a ficha responde; dados estruturados schema.org `VideoGame` validados numa amostra de 10 fichas; sitemap válido com todas as fichas e as coleções, sem páginas `noindex`, refeito após a ingestão; `robots.txt`; *canonical*; primeira medição do Google Search Console registrada. **Acrescentado em 24/11/2026, P0 com aprovação do autor (D1)** **Implementado em 27/11/2026, com as decisões do autor:** título "<Nome>: tem português? Onde jogar e jogos parecidos" e descrição em português montada com o suporte ao português e as plataformas, no lugar do resumo em inglês da IGDB; `VideoGame` com nome, imagem, gêneros, plataformas, idiomas, desenvolvedoras, publicadoras e data de lançamento, sem preço nem nota, e por isso sem resultado enriquecido; `WebSite` na página inicial; endereço de produção como constante e *canonical* em cada página pública; `robots.txt` que bloqueia `/api/` e os filtros do catálogo (o `/internal/` saiu em 28/11/2026, com a rota de revalidação do B-102); sitemap por um *Route Handler* que lê a rota nova `GET /api/sitemap` (só os slugs, 0,42 MB com o catálogo local), em cache por 1 dia com a tag que a ingestão revalida (**alterado em 28/11/2026:** sem a tag, com a retirada da revalidação depois da ingestão no B-102; um jogo novo entra no sitemap em até 1 dia), sem `lastmod`, com 503 e `Retry-After` quando a API não responde; política de privacidade sem mudança. O merge espera a reprodução do B-102, e a primeira medição, 7 dias depois do envio do sitemap, inclui o uso da Vercel, com a regra fixada antes de medir (`docs/seo.md`). **Registrado em 29/11/2026:** depois da confirmação do B-102, o autor enviou o sitemap ao Search Console às 23:55 UTC, com o status "processado", e "Testar URL publicada" em `celeste` e `hollow-knight` deu "O URL está disponível para o Google" nas duas; a contagem dos 7 dias começa no envio, e a medição de conclusão fica para 06/12/2026. **Conferido em produção em 30/11/2026:** sitemap com todas as fichas, as coleções e as páginas fixas, sem páginas `noindex` na amostra de 200 fichas; as 10 fichas da regra com o `VideoGame` sem erros nem avisos no Schema Markup Validator, validadas pelo autor no navegador (`docs/seo.md`). | P |
| B-120 | Referências fora do catálogo para dizer o gosto (F-53) | P1 | B-105 | Conjunto de referência fora do catálogo e do índice, só nas buscas da partida a frio, do "experimentar" e do perfil; medido com 2 mil e 5 mil jogos (cobertura de etiquetas, linhas e memória) antes de o autor decidir N (D7); nenhum jogo de referência em lista, semelhantes ou catálogo (e2e); perfil só com referências gera recomendações indie com motivo; critério indie e coleções intactos. **Acrescentado em 24/11/2026 (plano de evolução, decisão do autor)** | G |
| B-122 | Ordem padrão do catálogo neutra | P1 | B-108, B-109, B-110 | Padrão "Variados do dia": rodízio diário, com semente da data, entre jogos jogáveis acima do piso de qualidade; "Mais populares" como opção; mesma data, mesma ordem; nenhum jogo abaixo do piso na primeira página; o cache (B-102) revalida uma vez por dia. **Acrescentado em 24/11/2026 (plano de evolução, decisão do autor)** | P |
| B-129 | Cultura nas recomendações e "Feito no Brasil" | P2 | B-114 | Prateleira "Explore por cultura no seu gosto" só com 2 ou mais jogos da coleção curtidos; página "Feito no Brasil" (filtro de país com texto e SEO) no sitemap. **Acrescentado em 24/11/2026 (plano de evolução, decisão do autor)** | M |

### E10. Confiança no que é recomendado

Toda recomendação tem motivo visível, evidência de qualidade e situação correta. Ligado também ao B-25 ("Como funciona"), que continua no E3.

| ID | Item | Prior. | Depende de | Critério de conclusão | Esf. |
| --- | --- | --- | --- | --- | --- |
| B-106 | Motivo visível na visão geral e ancorado em jogos (F-48) | P0 | — (B-72 feito); B-100 para medir | Todo item da visão geral de um perfil por avaliações mostra ao menos um motivo; a âncora só cita jogos de peso positivo, nunca o próprio jogo; contrato com `reason.anchors`; tempo da visão geral local com acréscimo de no máximo 10%, medido como no B-79; foto completa em que só o campo novo muda; taxa de clique da principal antes e depois (B-100). **Acrescentado em 24/11/2026, P0 com aprovação do autor (D1)** | M |
| B-108 | Análises da Steam pelo PopScore da IGDB: ingestão e exibição (F-50) | P0 | B-54 | Medição e regra registradas em `docs/ingestao.md` antes do código (escala, cobertura por situação e por quartil de popularidade, 20 jogos conferidos à mão); plano B pela rota documentada `appreviews`, por decisão do autor, se reprovar; contagens no `Game` e `q_j` na carga do índice; RNF-02 mantido; atribuição visível; testes do mapeamento, da escala e de `q_j`. **Acrescentado em 24/11/2026, P0 com aprovação do autor (D1)** **Alterado em 03/12/2026 (B-108, decisão do autor):** a IGDB reprovou na cobertura (3,2% do catálogo com análises; medição em `docs/ingestao.md`), e as análises vêm da rota da loja da Steam que já traz as etiquetas (`GetItems`), no mesmo lote, sem requisição nova; R2' e R3' aprovadas (20 de 20); `q_j` como função pura com testes, ligada ao ranking só no B-109 | M |
| B-109 | Piso de qualidade e "joia" no ranking, com a rodada 4 | P0 | B-108 | Regras da seção 12, com os limiares gravados antes de medir (D6, decisão do autor); rodada 4 em `docs/avaliacao-offline.md` com a fração do top-20 abaixo do piso antes e depois, `q` médio por modo, ARP, cobertura e acerto@20; foto completa com o número de respostas mudadas; "Como funciona" atualizado. **Acrescentado em 24/11/2026, P0 com aprovação do autor (D1)** | M |
| B-110 | Situação "jogável agora": acesso antecipado e precisão da data | P0 | — | Medição do `game_status` da IGDB e da indicação de acesso antecipado da Steam com 20 casos conferidos à mão, com a regra escrita antes; situação `EARLY_ACCESS` e selo "Acesso antecipado"; precisão da data gravada pelo `date_format` e mostrada na ficha; Friday Night Funkin' e Voices of the Void, "Em breve" em produção em 24/11/2026, como acesso antecipado; filtro de situação com o valor novo. **Acrescentado em 24/11/2026, P0 com aprovação do autor (D1)** | M |
| B-111 | Anúncios parados fora das recomendações | P0 | B-110 | Distribuição dos "Em breve" sem data pela última atualização na IGDB e pela idade do registro, com a lista dos afetados revisada pelo autor; regra fixada depois de ver a distribuição e antes de aplicar, com o limite em `config/`; o jogo parado sai das recomendações e ganha o selo "Sem previsão", sem perder a ficha; teste com The Last Night. **Acrescentado em 24/11/2026, P0 com aprovação do autor (D1)** | P |
| B-112 | Lista principal só com jogáveis, "Em breve" logo abaixo | P0 | B-110 | "Para você" só com lançados e acesso antecipado, e "Em breve no seu gosto" em segundo lugar (D4, decisão do autor); o "ver mais" da principal respeita a regra; e2e da ordem da página; rodada 4 com a fração de "Em breve" por lista; quando o B-90 existir, os "Em breve" com demo entram na principal, e, quando o B-115 existir, a opção "Incluir 'Em breve' na lista principal". **Acrescentado em 24/11/2026, P0 com aprovação do autor (D1)** | P |
| B-113 | Nomes e explicação dos modos | P0 | — | Rótulos "Mais conhecidos", "Só pelo seu gosto" e "Fora do óbvio" (D5, decisão do autor), sem mudar os valores da API; frase sob o seletor e o efeito na lista; no B-44, os jogadores descrevem a diferença com as próprias palavras; textos iguais no "Como funciona". **Acrescentado em 24/11/2026, P0 com aprovação do autor (D1)** **Implementado em 28/11/2026, com as decisões do autor:** uma frase sob cada botão; o efeito só no "ver mais" do Fora do óbvio, com a contagem dos jogos da página que entraram por serem pouco conhecidos (o `lowKnown` que a API já manda); sem contagem na visão geral; textos em `modes.ts`, reaproveitados pelo B-25; política com os nomes novos, sem nova vigência. O critério do B-44 fica aberto até o teste de usabilidade. | P |

### E11. Ciclo de feedback e controle

A pessoa corrige a lista na hora e controla os critérios.

| ID | Item | Prior. | Depende de | Critério de conclusão | Esf. |
| --- | --- | --- | --- | --- | --- |
| B-107 | Ações no cartão: não me interessa, já joguei, quero jogar (F-49) | P0 | B-29 (feito), B-100 | "Não me interessa" (`DISMISSED`) só tira o jogo dos candidatos, sem peso no perfil (D3, decisão do autor); o jogo dispensado some de todas as listas pessoais na carga seguinte e volta ao desfazer; os semelhantes da ficha não mudam; rota na matriz de posse (B-30); nota rápida grava como a da ficha; foto completa sem mudança para perfis sem dispensa. **Acrescentado em 24/11/2026, P0 com aprovação do autor (D1)** | M |
| B-115 | Preferências de descoberta: português e plataformas no índice (F-51) | P1 | B-84, B-85, B-112 | Filtro nos candidatos, antes das listas e dos tetos; com "só português", nenhum item sem português em nenhuma lista (e2e); regra para idioma "não informado" registrada; sem preferências, foto completa idêntica; memória do índice e tempo local medidos antes e depois. Com o B-121, substitui o B-96. **Acrescentado em 24/11/2026 (plano de evolução, decisão do autor)** | M |
| B-116 | Perfil de gosto visível e editável (F-52) | P1 | B-107 | "Mais", "menos" e "ocultar" por atributo, com fatores fixados antes de medir; o ajuste vale na carga seguinte e pode ser desfeito; "ocultar Terror" tira todo jogo com Terror das listas pessoais; rota na matriz de posse; sem ajustes, foto completa idêntica. **Acrescentado em 24/11/2026 (plano de evolução, decisão do autor)** | M |

### E12. Retorno

Há um motivo semanal para voltar. Ligados também ao B-54 (E14), ao B-89 (E4) e ao B-90 (E3).

| ID | Item | Prior. | Depende de | Critério de conclusão | Esf. |
| --- | --- | --- | --- | --- | --- |
| B-123 | Radar semanal por e-mail (F-55) | P1 | B-54, B-110, B-101, B-100 (B-81 e B-98 feitos) | Opt-in explícito, desligado por padrão; só para endereço confirmado e inscrito; descadastro sem login; nenhum envio vazio; limite diário do Resend respeitado, com envio escalonado; sem rastreamento de abertura ou clique; aplicação separada, agendada no GitHub Actions; e2e do conteúdo com o envio falso; volta em 7 dias de inscritos e não inscritos medida (B-100). **Acrescentado em 24/11/2026 (plano de evolução, decisão do autor)** | G |
| B-124 | Calendário pessoal de lançamentos (F-56) | P1 | B-110 | Próximos 90 dias por mês, com as datas na precisão gravada e "sem data" à parte; jogo lançado sai na ingestão seguinte; e2e com data exata, só de mês e sem data. **Acrescentado em 24/11/2026 (plano de evolução, decisão do autor)** | M |
| B-132 | Seguir estúdio no Radar (parte do F-29) | P2 | B-94, B-123 | "Seguir" na página do estúdio; anúncio e lançamento entram no Radar só com novidade; rota na matriz de posse. **Acrescentado em 24/11/2026 (plano de evolução, decisão do autor)** | P |

### E13. Estúdios e neutralidade

O estúdio entra, corrige dados e, com público, vê o efeito, sem influir na ordem. Ligados também ao B-25 (E3) e ao B-94 (E3).

| ID | Item | Prior. | Depende de | Critério de conclusão | Esf. |
| --- | --- | --- | --- | --- | --- |
| B-125 | Canal do estúdio v0: inclusão e correção (F-59) | P1 | B-101; B-94 ajuda | Página "Para estúdios" e formulário para uma fila com aviso ao autor; inclusão aprovada entra na ingestão seguinte como exceção pública do critério, com motivo e fonte, e aparece no "Como funciona"; nenhuma exceção sem motivo e fonte; limite contra envio em massa; "Reportar erro" na ficha. **Acrescentado em 24/11/2026 (plano de evolução, decisão do autor)** | M |
| B-127 | Relatório público do estúdio (F-60) | P2 | B-100, B-94 | Por jogo, mensal, numa página ligada à do estúdio; nenhum número abaixo de 10 e nenhum dado individual; números iguais aos do relatório do B-100; entra com 200 contas ativas no mês. **Acrescentado em 24/11/2026 (plano de evolução, decisão do autor)** | M |
| B-131 | Kit de divulgação para estúdios | P2 | B-94, B-125 | Link e selo "Na Penumbra: para quem curte X" que apontam para a ficha; o selo não muda nada no ranking; o texto vem dos atributos do jogo. **Acrescentado em 24/11/2026 (plano de evolução, decisão do autor)** | P |

### E14. Medição e base técnica

O produto é medido, rápido e conforme à LGPD. Ligados também ao B-52, ao B-54, ao B-55 e ao B-70, na tabela de P1 abaixo.

| ID | Item | Prior. | Depende de | Critério de conclusão | Esf. |
| --- | --- | --- | --- | --- | --- |
| B-100 | Instrumentação de produto sem dado pessoal (F-57; absorve o B-49) | P0 | B-101 | Tabela `ProductEvent` com tipos de uma lista fechada no contrato; tipo desconhecido responde 400; limite por IP; e2e confere que nenhuma coluna guarda IP, e-mail ou *user agent*; a exclusão de conta (B-52) apaga os eventos; cliques de saída por loja e, quando o B-89 e o B-90 existirem, de lista de desejos e de demo; relatório com o funil e a taxa de clique por mil exibições; linhas por dia e tamanho no Neon medidos depois de uma semana. **Acrescentado em 24/11/2026, P0 com aprovação do autor (D1)** **Implementado em 25/11/2026, com as decisões do autor:** os eventos só levam a conta com o consentimento dela (LGPD, art. 7º, I, e art. 33, VIII), pedido por uma caixa desmarcada no cadastro e pela seção "Métricas de uso" do perfil; retirá-lo apaga os eventos da conta; sem sessão, os eventos são anônimos e sem identificador de visita, e a visita é a primeira página da aba, marcada no `sessionStorage`; com sessão e sem consentimento, nada é gravado, porque a lista mostrada identifica o perfil; tipos `PAGE_VIEW`, `LIST_IMPRESSION`, `RECOMMENDATION_CLICK`, `WANT_TO_PLAY` e `EXIT_CLICK`, e os itens seguintes acrescentam os seus; cadastro e primeira recomendação vêm das datas do `User`; exibição contada jogo a jogo, com metade da capa na tela; a lista só pelo tipo; origem da visita em categoria; limite de 60 envios por minuto por IP, só na memória, por legítimo interesse (R-26); retenção de 12 meses, pela limpeza diária; relatório por script (`pnpm events:report`), rodado pelo autor contra produção; política de privacidade atualizada no mesmo PR (`docs/metricas-de-uso.md`). **Conferido em produção em 25/11/2026:** PR #106; migration aplicada pelo job da CI; 25 de 25 itens por script no navegador, sem conta, com conta sem consentimento e com conta com consentimento, a 1280 e a 390 px. | M |
| B-101 | Política de privacidade e termos de uso (F-58) | P0 | — | Páginas `/privacidade` e `/termos` públicas, com data de vigência; links no rodapé e no cadastro; todo campo com dado pessoal do `schema.prisma` na política, conferido campo a campo. **Acrescentado em 24/11/2026, P0 com aprovação do autor (D1)** **Implementado em 24/11/2026:** páginas estáticas, com a data de vigência e o histórico de versões; o controlador é o autor, pessoa física, sem encarregado (Resolução CD/ANPD nº 2/2022), com uma caixa de e-mail só do projeto como canal; 18 anos para criar conta, só por declaração; aceite por um texto abaixo do botão do cadastro, sem caixa de seleção e sem gravar nada; a política descreve só o que existe hoje, e o B-100 e o B-123 a atualizam antes de coletar; um teste da API lê o schema e falha com campo pessoal fora do inventário; o IP saiu do log de pedidos da API. A transferência para os EUA se apoia na execução de contrato (LGPD, art. 33, IX), porque nenhum provedor adota as cláusulas-padrão da ANPD; o que ficou sem mecanismo claro está no R-26. Decisões e fontes em `docs/privacidade.md`. **Concluído em 24/11/2026:** PR #102; conferência no navegador em produção com 60 de 60, a 390 e a 1280 px, sem criar conta | P |
| B-102 | Páginas públicas servidas de cache | P0 | B-54 | ISR nas páginas públicas (ficha com revalidação diária e sob demanda depois da ingestão; página inicial e coleções a cada hora); com a API desligada, uma ficha já visitada responde 200; o 404 da ficha continua 404; a ingestão dispara a revalidação e registra no resumo; tempo da primeira resposta com a API fria, antes e depois. **Acrescentado em 24/11/2026, P0 com aprovação do autor (D1)** **Implementado em 25/11/2026, com as decisões do autor:** cache de dados do Next (`fetch` com prazo e tags) no lugar do ISR de página inteira, que exigiria a API no build, gravaria o estado de erro numa regeneração e é guardado por deploy na Vercel; ficha e semelhantes por 1 dia, início e coleções por 1 hora, busca do catálogo por 1 hora e opções dos filtros por 1 dia; só respostas 200 entram, e o 404 continua 404; revalidação sob demanda pela rota `POST /internal/revalidate`, com segredo próprio e o perfil `max`, chamada pela ingestão e registrada no resumo; sem o dado no cache, a página espera a API 8 s e depois avisa que o servidor está acordando, com novas tentativas automáticas e `noindex`, porque o Next não deixa a página responder 503; aviso depois de 5 s nas páginas da conta (`docs/cache.md`). **Alterado em 28/11/2026 (decisão do autor):** a ingestão não revalida mais o cache: a reprodução em produção confirmou que, na Vercel, depois do `revalidateTag`, a página espera a API em vez de entregar a cópia anterior; ficam só os prazos (1 dia na ficha, 1 hora nas coleções e no catálogo), e a conclusão passa a ser a medição de uma ficha com a cópia vencida e a API fria (`docs/cache.md`). **Concluído em 29/11/2026:** a medição com a API fria foi inconclusiva, porque pedidos de fora mantiveram a API acordada nas 6 tentativas; pelo protocolo do autor que a substituiu, com a cópia de uma coleção vencida e a API suspensa no Render, os 3 pedidos saíram da cópia anterior com 200, o conteúdo, sem o aviso e sem `noindex`, com primeiro byte de 0,45 a 1,41 s (`docs/cache.md`). | M |
| B-103 | Decisão: hospedagem sem hibernação no período de uso real | P0 | — | Opção (instância paga do Render do teste com usuários até a defesa, a gratuita com o B-102 e o B-126, ou outro provedor), custo mensal e período registrados neste documento; com a instância paga, p95 da visão geral abaixo de 1 s em produção (regra 1 do B-76). **D2, pendente (24/11/2026, decisão do autor):** depende de uma avaliação financeira do autor; o B-126 continua condicional. **Decidido em 30/11/2026 (decisão do autor): opção (b)**, manter a instância gratuita do Render, sem custo, por limitação financeira do autor; o dado da decisão foi o p95 da prévia do "experimentar" (B-105), de 1,0 a 1,5 s fora do cache. O B-126 deixa de ser condicional. **Acrescentado em 24/11/2026, P0 com aprovação do autor (D1)** | P |
| B-126 | Visão geral em cache por usuário e modo (condicional até 30/11/2026, quando o B-103 manteve a instância gratuita) | P1 | B-103, B-107, B-115, B-116 | Só se o B-103 mantiver a instância gratuita; resposta guardada por usuário e modo, invalidada ao mudar biblioteca, preferências, ajustes ou dispensas e a cada recarga do índice; foto idêntica; invalidação testada para cada gatilho; p95 medido em produção. **Acrescentado em 24/11/2026 (plano de evolução, decisão do autor)** | M |

### E15. Identidade visual e redesign

**Acrescentado em 30/11/2026 (decisão do autor).** A interface deixa de esperar a designer: a identidade Penumbra (conceito, paleta, tipos, componentes e movimento) foi proposta e aprovada pelo autor em 30/11/2026 e está em `docs/identidade-visual.md`. O B-135 a B-142 entram como P0, com aprovação explícita do autor (regra de prioridade, PR-08); o B-143 como P1. A ordem de execução, intercalada com a Fase 3, está no `BACKLOG.md` (seção "Fase R").

| ID | Item | Prior. | Depende de | Critério de conclusão | Esf. |
| --- | --- | --- | --- | --- | --- |
| B-135 | Etapa 0: fundação da identidade (tokens, fontes, tema escuro, marca, componentes base, cabeçalho, rodapé, estados) | P0 | — | Todas as páginas na identidade nova com a composição atual; testes por papel e texto passando; conferido a 390, 768 e 1280 px; aprovado pelo autor | G |
| B-136 | Cards de jogos, fileira e grade (variantes Capa, Linha e Destaque) | P0 | B-135 | Nome acessível e eventos do B-100 iguais; nada depende de hover no toque | M |
| B-137 | Página inicial | P0 | B-136 | Chamada principal visível sem rolar a 390 e a 1280 px (critério do B-104); conferida com e sem sessão | M |
| B-138 | Catálogo | P0 | B-136 | Filtros fora do caminho no celular; filtros ativos removíveis sem JavaScript; grade de capas | G |
| B-139 | Coleções | P0 | B-136 | Vitrine e página da coleção na identidade nova, sem padrões étnicos decorativos | M |
| B-140 | Recomendações | P0 | B-136 | Seletor de modo com o mesmo comportamento (`aria-pressed`, grava antes de pedir a lista) | M |
| B-141 | Login e autenticação | P0 | B-135 | As cinco páginas de conta no layout novo; o painel de arte não chama a API | M |
| B-142 | Ficha, partida a frio e experimentar | P0 | B-136 | As telas das tarefas do B-44 na identidade nova | M |
| B-143 | Perfil, páginas legais e 404 | P1 | B-135 | Composição própria depois do Portão | P |

### P1: depois do M2, se houver capacidade

| ID | Item | Prior. | Depende de | Critério de conclusão | Esf. |
| --- | --- | --- | --- | --- | --- |
| B-49 | Registro de cliques de saída (F-16) | Absorvido | B-24 | Evento gravado por clique; consulta agregada por jogo. **Acrescentado em 11/11/2026 (B-84):** os botões de loja do "Onde jogar" também são cliques de saída, com a loja registrada no evento. **Acrescentado em 11/11/2026 (B-89):** o link do convite para a lista de desejos da Steam é um clique de saída, com o tipo "lista de desejos": é o indicador mais próximo do benefício para os estúdios que a plataforma consegue medir, sem provar que o jogo foi adicionado. **Acrescentado em 11/11/2026 (B-90):** o botão "Jogar a demo na Steam" é um clique de saída, com o tipo "demo" **Absorvido em 24/11/2026 pelo B-100 (P0, decisão do autor).** | P |
| B-51 | Sitemap e robots (F-18) | Absorvido | B-24 | Sitemap lista as fichas públicas. **Acrescentado em 11/11/2026 (B-94):** inclui as páginas de estúdio **Absorvido em 24/11/2026 pelo B-114 (P0, decisão do autor).** | P |
| B-52 | Exclusão da própria conta (F-19) | P0 | B-27 | Após confirmação, não resta nenhum dado do usuário **Alterado em 24/11/2026 (D1, decisão do autor):** P1 → P0, na Fase 1, no épico E14; apaga também os eventos (B-100) e, quando o B-123 existir, a inscrição no Radar. **Implementado em 25/11/2026, com as decisões do autor:** exclusão no perfil, confirmada pela senha atual (`DELETE /api/me`, senha errada como 400 no campo, limites do login), imediata e definitiva; um único `DELETE` do `User` apaga o resto pela cascata, e um teste falha se uma relação com o `User` não for em cascata; aviso por e-mail só para endereço confirmado, sem texto digitado pela pessoa; contagem das exclusões só pela data (`AccountDeletion`), no relatório de uso; página `/conta-excluida`, sem indexação; política e termos atualizados (`docs/privacidade.md`, "Exclusão da conta"). A conta sem senha do B-68 vai precisar de outra confirmação. **Conferido em produção em 25/11/2026:** PR #107; migration aplicada pelo job da CI; 10 de 10 itens por script no navegador, com o corpo do `DELETE` passando pelo proxy da Vercel. **Concluído em 27/11/2026:** contas de teste de produção apagadas (19 por SQL pelo autor e a `+b98` pela interface); das duas `b76`, uma fica como conta de medição, e a outra o autor apagou à parte. | P |
| B-53 | Edição de nome e troca de senha (F-20) | P1 | B-17 | Troca exige a senha atual e encerra as outras sessões. **Acrescentado em 21/11/2026 (decisão do autor):** a troca do e-mail da conta, fora do escopo do B-98, pode entrar aqui, com nova confirmação do endereço novo **Alterado em 24/11/2026 (decisão do autor):** continua P1, fora das fases do plano de evolução. | M |
| B-54 | Ingestão agendada no GitHub Actions (F-21) | P0 | B-13 | Execução periódica registrada em `IngestionRun`; falha visível no CI. **Acrescentado em 11/11/2026 (B-87):** pode reaproveitar o agendamento da rodada diária de preços **Alterado em 24/11/2026 (D1, decisão do autor):** P1 → P0, na Fase 1, no épico E14; execução diária à noite, no grupo de concorrência do banco; no fim, recarga do índice e, depois do B-102, revalidação das páginas; falha vira alerta no CI; resumo com os jogos que passaram de "Em breve" a lançados. **Implementado em 24/11/2026, com as decisões do autor:** agendamento diário às 03:23 de Brasília (`23 6 * * *` em UTC); falha, ou cancelamento da execução agendada, abre uma issue com o rótulo `ingestao`, ou comenta na aberta, e a próxima execução bem-sucedida a fecha, com o modo `teste-alerta` para ensaiar o alerta; execução com ressalvas só gera aviso no resumo; novo alerta `RELEASE_STATUS_CHANGED`, com migration, para os jogos que estavam no catálogo e continuam nele, nas duas direções, e seção "Situação de lançamento" no resumo; política de privacidade sem mudança, porque não entra dado pessoal (regra do B-101); concluído na primeira execução agendada bem-sucedida em produção, e a conferência de uma semana fica como subitem, sem bloquear o B-100 (`docs/ingestao.md`, "Execução agendada"). **Concluído em 26/11/2026:** primeira execução agendada bem-sucedida em produção, com 23.824 jogos no catálogo e 87 jogos de "Em breve" a lançado, sem ressalvas; o GitHub a começou com 10 h 44 min de atraso. **Ajuste em 28/11/2026 (decisão do autor):** a gravação espera até 30 s para abrir a transação, depois de a execução agendada de 28/11 falhar ao abri-la, provavelmente com o Neon suspenso (`docs/ingestao.md`, "Falhas"). | P |
| B-55 | E2e no navegador do roteiro de demonstração com Playwright | P2 | B-35 | Roteiro completo roda no CI **Alterado em 24/11/2026 (decisão do autor):** P1 → P2, no épico E14; depois da interface da designer. | M |
| B-65 | ID dos jogos na Steam gravado pela ingestão, a partir do `external_games` da IGDB | P1 | B-13 | `Game.steamAppId` opcional e único, preenchido na próxima execução; cobertura medida e registrada em `docs/ingestao.md`. **Absorvido em 05/11/2026 pelo B-78 (P0):** as etiquetas da comunidade dependem do id da Steam | P |
| B-66 | Vínculo da conta Steam (F-31) | P2 | B-17, B-64 | `User.steamId` opcional e único; retorno da Steam validado com `check_authentication` antes de gravar; URL do avatar público gravada em `User.avatarUrl` e exibida no lugar das iniciais; desvincular apaga o Steam ID e o avatar vindo da Steam; botão na página de perfil **Alterado em 24/11/2026 (decisão do autor):** P1 → P2; depois do B-120. | M |
| B-67 | Importação da wishlist da Steam (F-30) | P2 | B-27, B-65, B-66 | Chamada da Web API da Steam testada com servidor simulado, inclusive a resposta vazia de perfil privado; resumo com importados e ignorados; aviso de wishlist possivelmente privada; reimportar não duplica; antes de começar, conferir os termos de uso da Web API e o endpoint vigente da wishlist. **Acrescentado em 11/11/2026 (decisão do autor):** a importação só acrescenta jogos ao "quero jogar" e nunca remove; tirar um jogo da lista da Steam não apaga nada na plataforma **Alterado em 24/11/2026 (decisão do autor):** P1 → P2; depois do B-120, com a importação das referências dele. | M |
| B-68 | Login com Google (F-32) | P3 | B-17, B-64 | Fluxo OpenID Connect com `state` e PKCE; `passwordHash` opcional para contas sem senha; vínculo pelo e-mail verificado; URL da foto da conta Google gravada em `User.avatarUrl`; botão nas páginas de entrar e cadastrar; e2e com provedor simulado **Alterado em 24/11/2026 (decisão do autor):** P1 → P3; volta se o funil (B-100) mostrar abandono no cadastro. | M |
| B-70 | `popularityNorm` calculado na carga do índice de conteúdo, como os pesos TF-IDF no B-31, e não gravado pela ingestão (decidido no B-33) | P2 | B-31 | O catálogo e as coleções ordenam por `popularityCount`, que dá a mesma ordem; a ingestão deixa de regravar quase todo `Game` quando a popularidade máxima muda (18.609 linhas mortas em 22.856 na primeira ingestão em produção depois do B-31); migration remove a coluna **Alterado em 24/11/2026 (decisão do autor):** P1 → P2, no épico E14; junto com o cálculo de `q_j` do B-108, se sair barato ali. | P |
| B-93 | Sortear no catálogo com os filtros atuais (F-43) | P3 | B-20, B-23 | Rota que sorteia um jogo entre os que passam nos filtros de `GET /api/games`, sem login, com contrato e Swagger; botão "Sortear" no catálogo, que abre a ficha do sorteado; e2e: o sorteado sempre passa nos filtros, e filtros sem resultado respondem 404 com mensagem na página. **Acrescentado em 11/11/2026 (decisão do autor)** **Alterado em 24/11/2026 (decisão do autor):** P1 → P3, com o B-92. | P |

### Capacidade

| Conjunto | Itens P / M / G | Estimativa (mínimo · ponto médio · máximo) |
| --- | --- | --- |
| P0 de desenvolvimento (E0 a E7) | 25 / 31 / 3 | 241 h · **355 h** · 470 h |
| Capacidade de desenvolvimento nas semanas 1 a 22 (12 h × 22) | — | 264 h |
| Semanas 23 e 24 (15 h × 2), sem item novo | — | 30 h, divididas entre ensaios, slides e absorção de atraso |
| **11/11/2026:** P0 de desenvolvimento ainda não concluído (E0 a E7), pelo recálculo abaixo, com o B-34 concluído, o B-62 e o B-63 na Fase B e o B-37 reestimado como G | 13 / 9 / 2 | 95 h · **138,5 h** · 182 h |
| **11/11/2026:** capacidade de desenvolvimento restante, semanas 5 a 22 (12 h × 18) | — | 216 h |

Com os itens acrescentados no M0 (B-56 a B-58), o ponto médio do P0 passou de 257 h para 275 h, e com o B-59 (aberto no B-11 como P e concluído como M), para 283 h, com o B-60 para 286 h e com o B-61 para 289 h, com o B-62 para cerca de 297 h e com o B-63 para cerca de 306 h e com o B-64 para cerca de 309 h e com o B-69 para cerca de 317 h. **Recontado em 03/11/2026:** a tabela não era atualizada desde o M0; pelas tabelas do backlog, o P0 tinha 24 itens P, 28 M e 2 G, 314 h no ponto médio, e com o B-71 e o B-72 (correção do F-11) passa a 329 h, 65 h acima da capacidade das semanas 1 a 22, com o B-73 (medição dos estilos, P) a 332 h, e com o B-74 (estilos, M) e o B-76 (tempo em produção, P) a 342 h, 78 h acima; o B-75 (filtro de estilo no catálogo) ficou como P1. **Ampliado em 05/11/2026:** o B-76 passou de P a G, para cobrir também a limpeza do módulo de recomendação, e foi para antes do B-72; o ponto médio do P0 vai a 355 h, 91 h acima. O ritmo real cobre a diferença: o M2 foi atingido na semana 3, com cerca de 14 semanas de folga. O autor decidiu não trocar nenhuma funcionalidade: a diferença é coberta pelas semanas 23 e 24 e pelo ritmo observado na semana 1, em que todo o E0 planejado para a sprint foi feito em um dia. O ritmo real é conferido a cada marco. Se a execução se aproximar do máximo, o plano de corte da seção 16 é aplicado nos marcos M1 e M2, e não na véspera da defesa. Os itens P1 só entram com horas que sobrarem depois do M2. **Acrescentado em 05/11/2026:** com o B-77 (P), o B-78 (G) e o B-79 (M), por escolha do autor, o ponto médio do P0 vai a cerca de 382 h, 118 h acima da capacidade das semanas 1 a 22; o B-65 (P1) é absorvido pelo B-78, e o B-75 (P1) é substituído por ele. A diferença é coberta pela mesma folga do ritmo real, conferida a cada marco. **Acrescentado em 11/11/2026:** com o B-50 (jogos semelhantes na ficha), promovido de P1 a P0 como M por decisão do autor, o ponto médio do P0 vai a cerca de 390 h, 126 h acima da capacidade das semanas 1 a 22; ele entra sem troca por outro item, coberto pela mesma folga do ritmo real, como o B-77 a B-79. **Acrescentado em 11/11/2026:** com a redefinição de senha por e-mail (B-80, G, e B-81, P), o botão de mostrar a senha (B-82, P) e a renomeação para Penumbra (B-83, M), por decisão do autor, o ponto médio do P0 vai a cerca de 419 h, 155 h acima da capacidade das semanas 1 a 22, coberto pela mesma folga. **Acrescentado em 11/11/2026:** com o "Onde jogar" na ficha (B-84, M) e o filtro por plataforma (B-85, P), por decisão do autor, o ponto médio do P0 vai a cerca de 430 h, 166 h acima da capacidade das semanas 1 a 22, coberto pela mesma folga. **Acrescentado em 11/11/2026:** com o preço da Steam na ficha (B-86, M), a rodada diária de preços (B-87, P) e o filtro "Em promoção" (B-88, P), por decisão do autor, o ponto médio do P0 vai a cerca de 443 h, 179 h acima da capacidade das semanas 1 a 22, coberto pela mesma folga. **Acrescentado em 11/11/2026:** com o convite para a lista de desejos da Steam (B-89, P), por decisão do autor, o ponto médio do P0 vai a cerca de 446 h, 182 h acima da capacidade das semanas 1 a 22, coberto pela mesma folga. **Acrescentado em 11/11/2026:** com a demo da Steam (B-90, M) e o filtro "Com demo" (B-91, P), por decisão do autor, o ponto médio do P0 vai a cerca de 457 h, 193 h acima da capacidade das semanas 1 a 22, coberto pela mesma folga. **Acrescentado em 11/11/2026:** com o modo sorteio nas listas de recomendação (B-92, M), por decisão do autor, o ponto médio do P0 vai a cerca de 464 h, 200 h acima da capacidade das semanas 1 a 22, coberto pela mesma folga; o sorteio no catálogo (B-93) é P1 e não entra na conta. **Acrescentado em 11/11/2026:** com a página do estúdio (B-94, M), por decisão do autor, o ponto médio do P0 vai a cerca de 472 h, 208 h acima da capacidade das semanas 1 a 22.

**Regra de prioridade (11/11/2026, decisão do autor; premissa PR-08, seção 3):** a partir desta data, toda funcionalidade nova entra como P1 por padrão e só vai para P0 com aprovação explícita do autor. Os itens P0 acrescentados em 11/11/2026 (B-50 e B-80 a B-92, cerca de 82 h no ponto médio, e o B-94, com mais 7,5 h) somam cerca de 90 h e aproximam o plano do limite da capacidade.

**Recálculo completo da capacidade (11/11/2026).** As frases acima comparam o P0 inteiro, feito e por fazer, com as semanas 1 a 22. Esta recontagem compara só o que falta com o tempo que resta, item a item, pelo `BACKLOG.md`. **Atualizada no mesmo dia** com o B-95 (P) e o B-96 (M), aprovados como P0 pelo autor; com eles, o ponto médio do P0 inteiro chega a cerca de 482 h (471,5 + 3 + 7,5), 218 h acima da capacidade das semanas 1 a 22. **Atualizada de novo em 11/11/2026**, com o B-34 concluído e o B-62 e o B-63 na Fase B pela medição (seção 15): o ponto médio do P0 inteiro cai para cerca de 467 h (482 − 7,5 − 7,5). **Reestimado em 11/11/2026 (B-37, decisão do autor):** o B-37 passa de M a G, porque o plano aprovado traz quatro famílias de perfis, os critérios C1 a C5 para dentro do repositório, a estratificação por tipo de atributo, o intervalo de confiança por *bootstrap* e três rodadas de medição; o ponto médio do P0 inteiro vai a cerca de 475,5 h (467 + 8,5).

- **P0 de desenvolvimento ainda não concluído (E0 a E7), 24 itens:**
  - 13 P: B-29, B-25, B-82, B-81, B-89, B-85, B-87, B-88, B-91, B-95, B-41, B-42 e B-43;
  - 9 M: B-50, B-83, B-84, B-86, B-90, B-92, B-94, B-96 e B-45;
  - 2 G: B-37 e B-80.
- **Horas restantes**, pela convenção desta seção (P = 2 a 4 h, M = 5 a 10 h, G = 12 a 20 h): 95 h no mínimo, **138,5 h no ponto médio** e 182 h no máximo (eram 88 h, 130 h e 172 h com o B-37 como M).
- **E8 fora da conta**, como na tabela acima ("P0 de desenvolvimento, E0 a E7"): o B-44 (G), o B-46 (M) e o B-48 (M) somam de 22 a 40 h, 31 h no ponto médio, e são horas acadêmicas; o B-46 e o B-48 ficam nas semanas 23 e 24.
- **Capacidade restante:** a semana 1 começou em 19/10/2026 (seção 14), então 11/11/2026 cai na semana 4. Sem contar o resto da semana 4, faltam as semanas 5 a 22, 18 semanas de 12 h: **216 h**. As semanas 23 e 24 somam mais 30 h (15 h cada), reservadas a ensaios, slides e absorção de atraso, sem item novo.
- **Escrita do TCC:** o B-47 (cerca de 3 h por semana) fica fora das 12 h de desenvolvimento, porque a premissa PR-02 divide as 15 h semanais em 12 de desenvolvimento e 3 de escrita e atividades acadêmicas. Por isso não é somado.
- **Diferença:** no ponto médio, sobram 77,5 h (216 − 138,5); no máximo, sobram 34 h (216 − 182). Com o B-37 como M, sobravam 86 h e 44 h. Antes do B-95 e do B-96, sobravam 74 h e 28 h; com eles, antes do B-34 concluído e da saída do B-62 e do B-63, sobravam 63,5 h e 14 h. As horas restantes não passam da capacidade restante em nenhum dos três pontos, e o plano de corte não é acionado. Se passassem, a primeira ordem acionada seria a 1 da seção 16 (os itens P1 e os P0 acrescentados em 11/11/2026 que estão nela).
- **Acrescentado em 17/11/2026:** o B-97 (P, atualização do Next.js, P0 por decisão do autor) soma de 2 a 4 h, 3 h no ponto médio, e não muda a conclusão acima.
- **Acrescentado em 17/11/2026 (B-98, decisão do autor):** a confirmação do e-mail no cadastro entra como P0 e M, de 5 a 10 h, 7,5 h no ponto médio. Ela reaproveita a tabela de tokens, o envio, os limites e o padrão das páginas do B-80; por isso fica em M, e não em G como o B-80. O ponto médio do P0 inteiro vai a cerca de 486 h (475,5 + 3 do B-97 + 7,5). **Recontagem do que falta, no mesmo dia,** com o B-37, o B-29, o B-83, o B-82 e o B-97 concluídos e o B-80 contado como aberto até o merge: 21 itens de P0 de desenvolvimento, 11 P (B-81, B-85, B-87, B-88, B-89, B-91, B-95, B-25, B-41, B-42 e B-43), 9 M (B-50, B-84, B-86, B-90, B-92, B-94, B-96, B-45 e B-98) e 1 G (B-80); somam 79 h no mínimo, 116,5 h no ponto médio e 154 h no máximo. 17/11/2026 cai na semana 5; sem contar o resto dela, as semanas 6 a 22 somam 204 h. Sobram 87,5 h no ponto médio e 50 h no máximo, e o plano de corte não é acionado.
- **Ritmo real como folga:** as sprints S1 a S9, planejadas para as semanas 1 a 18, estão concluídas na semana 4, exceto o B-63, que foi para a S10 e depois para a Fase B; o M1 saiu na semana 2 (previsto para a 12) e o M2 na semana 3 (previsto para a 16). O documento não mede horas reais por item, então a folga do ritmo não é convertida em horas aqui.
- **Registros que ficam como estavam:** a primeira linha da tabela acima (25 / 31 / 3, 355 h) e o item 2 da "Margem explícita" (seção 14) são a conta de 03/11/2026 e 05/11/2026, mantida como registro; a conta vigente é esta, que também está nas duas últimas linhas da tabela e no fim daquele item.
- **Acrescentado em 24/11/2026 (plano de evolução do produto, decisão do autor):** o plano estima as fases em horas (seção 14): fase 0, 12 a 16 h; fase 1, cerca de 24 h; fase 2, cerca de 17 h; fase 3, cerca de 44 h, o P0 inteiro em cerca de 100 h; fase 4, cerca de 60 h; fase 5, 50 a 56 h. Pela premissa PR-02 (12 h de desenvolvimento por semana), as semanas 6 a 15 (de 24/11/2026 ao fim de janeiro de 2027) somam 120 h, acima do P0; as semanas 16 a 23 somam 96 h, abaixo das fases 4 e 5 juntas (110 a 116 h, sem o B-45). A diferença sai da ordem de corte (seção 16), que começa pela fase 5; o ritmo real tem sido mais rápido que a premissa, mas o documento não mede horas reais por item. **Alterado em 24/11/2026 (B-134):** com a mídia na ficha, a fase 2 passa a cerca de 33 h e o P0 a cerca de 116 h, ainda abaixo das 120 h das semanas 6 a 15.
- **Acrescentado em 30/11/2026 (redesign, decisão do autor):** antes do Portão faltam a Fase 3 (cerca de 44 h), o B-25 (cerca de 3 h) e o redesign (B-135 a B-142, cerca de 90 h): cerca de 137 h no ponto médio. Pela premissa PR-02, de 01/12/2026 a 31/01/2027 há cerca de 96 h (9 semanas de 12 h, com o recesso a meia carga); pelo ritmo real de 24 a 30/11/2026 (cerca de 75 h de estimativas entregues numa semana), cabe com folga. O plano se sustenta acima de cerca de 15 h por semana; abaixo disso, vale a ordem de corte do redesign no ponto de controle de 15/01/2027, que não toca a Fase 3 nem o B-44.

## 14. Cronograma até a defesa (Fase A)

**24 semanas numeradas, em 11 sprints de duas semanas e duas semanas finais de margem.** A semana 1 é a primeira semana de desenvolvimento (19/10/2026). A semana 24 é ancorada no fim do período letivo do TCC II, em 24/04/2027. Cada sprint tem cerca de 24 horas de desenvolvimento e 6 horas acadêmicas.

### Marcos

| Marco | Fim da semana | Data | O que precisa ser verdade |
| --- | --- | --- | --- |
| **M0** Viabilidade dos dados | 2 | 01/11/2026 | Relatório da IGDB concluído: termos confirmados, cobertura dos campos medida, tamanho do catálogo definido, portão do F-06 decidido |
| **M1** Catálogo real e contas implantados | 12 | 10/01/2027 | Qualquer pessoa navega o catálogo real de jogos indie no ambiente implantado e consegue se cadastrar e entrar. **Atingido em 30/10/2026 (semana 2):** conferido em produção com 20.114 jogos, catálogo com filtros, ficha do jogo, cadastro, entrada e saída; tag `v0.1-M1`. A folga de cerca de dez semanas em relação ao cronograma confirma o ritmo observado na semana 1. Fica pendente da sprint S4 o B-61, que não faz parte do critério deste marco |
| **M2** Recomendação ponta a ponta pela API | 16 | 07/02/2027 | `GET /recommendations` devolve listas com motivo nos três modos, com o catálogo real, testadas e implantadas. **Atingido em 03/11/2026 (semana 3):** conferido em produção com 22.834 jogos, nos três modos, com perfis por avaliações e só por preferências; cerca de 200 ms fim a fim e de 33 a 62 ms no servidor, na mediana (RNF-03, `docs/recomendacao.md`); tag `v0.2-M2`. A folga em relação ao cronograma passou para cerca de 14 semanas. Fica pendente da sprint S7 o B-63, que não faz parte do critério deste marco |
| **M3** MVP final | 18 | 21/02/2027 | Critérios de prontidão da seção 16 atendidos, teste de usabilidade realizado. **Alterado em 24/11/2026 (decisão do autor):** era a semana 22 (21/03/2027); passa para o fim do Portão, depois do B-44 e do B-45, antes das fases 4 e 5 |
| **Congelamento para a escrita** | 23 | 28/03/2027 | Rodada 4 da avaliação offline e B-44 feitos. A partir daqui, nenhuma funcionalidade nova: só correções, testes, documentação e a escrita dos resultados. **Alterado em 24/11/2026 (decisão do autor):** era o congelamento de todos os P0 na semana 20 (07/03/2027); com o congelamento do modelo revogado, passa a ser o congelamento para a escrita dos resultados do TCC |
| **Banca** | a confirmar | até 24/04/2027 | Defesa (data exata a confirmar com o orientador). **Alterado em 24/11/2026 (decisão do autor):** era a semana 24, até 04/04/2027; o limite passa a ser o fim do período letivo (PR-03) |

A sprint S6 (semanas 11–12, entregando o M1) atravessa o recesso de fim de ano. É o ponto mais apertado do cronograma: a premissa de 15 horas semanais não se sustenta nas festas, então a carga deve ser puxada para as semanas 5–10 sempre que possível, deixando o recesso como folga declarada em vez de sprint cheia.

### Sprints

| Sprint | Semanas | Objetivo | Itens | Critério de conclusão | Riscos principais |
| --- | --- | --- | --- | --- | --- |
| S1 | 1–2 | Fundação e viabilidade dos dados | B-01, B-02, B-03, B-04, B-07 | Monorrepositório rodando local com hooks; **M0** | R-04, R-05, R-06 |
| S2 | 3–4 | Implantação e CI desde o início | B-05, B-08, B-38, B-39, B-40 | API e frontend vazios implantados, banco remoto com migrations, CI verde | R-09, R-13 |
| S3 | 5–6 | Integração com a IGDB | B-06, B-09, B-10, B-11 | Cliente e mapeador testados com fixtures; critério indie validado contra casos reais | R-04 |
| S4 | 7–8 | Catálogo real no banco | B-12, B-13, B-14, B-56, B-59, B-60, B-61 | Ingestão completa executada em produção e registrada | R-11, R-12 |
| S5 | 9–10 | Contas e segurança | B-15, B-16, B-17, B-18, B-64, B-22 | Cadastro, login e logout funcionando no ambiente implantado | R-03 |
| S6 | 11–12 | Interface pública de descoberta | B-20, B-21, B-23, B-24 | **M1** | R-01 |
| S7 | 13–14 | Biblioteca, índice de conteúdo e coleções | B-19, B-26, B-27, B-31, B-57, B-69 (o B-63 foi para a S10 em 11/11/2026) | Avaliações e listas pela API; índice carregado com memória medida; e2e de autenticação no CI | R-07, R-09 |
| S8 | 15–16 | Núcleo da recomendação | B-32, B-33 | **M2** | R-12, R-08 |
| S9 | 17–18 | Recomendação e coleções na interface | B-28, B-35, B-71, B-73, B-74, B-76, B-72, B-77, B-78, B-79, B-36, B-30, B-58 | Jogador avalia na ficha e vê a lista mudar; e2e de recomendação e de posse no CI | R-01 |
| S10 | 19–20 | Partida a frio, perfil e avaliação offline | B-34, B-37, B-29, B-83, B-82, B-97, B-80, B-81, B-98, B-50, B-84, B-85, B-86, B-87, B-88, B-89, B-90, B-91, B-95, B-94, B-92, B-96, B-25 (ordem de 11/11/2026, em "Por que esta ordem"; o B-62 e o B-63 foram para a Fase B no mesmo dia) **Alterado em 24/11/2026 (decisão do autor):** os itens abertos (B-86 a B-96 e B-25) passaram para as fases do plano de evolução, abaixo. | Todos os P0 prontos; pesos calibrados; **congelamento** | R-01, R-03, R-04, R-10, R-15, R-16 |
| S11 | 21–22 | Avaliação com usuários e acabamento | B-44, B-45, B-41, B-42, B-43 **Alterado em 24/11/2026 (decisão do autor):** o B-44 e o B-45 passam para o Portão, e o B-41, o B-42 e o B-43, para a preparação da banca (fases, abaixo). | **M3**: critérios de prontidão atendidos | R-10, R-13 |
| Margem | 23–24 | Preparação da banca e absorção de atrasos | B-46, B-48, revisão do texto **Alterado em 24/11/2026 (decisão do autor):** vira a preparação da banca, depois do congelamento para a escrita (semana 23). | Dois ensaios realizados, texto entregue, slides revisados | R-10 |

As dependências de cada item estão no backlog; a ordem acima respeita todas elas. A carga de S3, S4, S6 e S7 passa levemente das 24 horas no ponto médio e é compensada por S9 e S10, que ficam abaixo.

### Fases do plano de evolução (24/11/2026)

**Decisão do autor (24/11/2026):** a parte aberta do cronograma (o que restava da S10, a S11 e a Margem) passa a seguir as fases do plano de evolução do produto. A ordem segue o caminho do jogador (medir → chegar → confiar e reagir → voltar) e as dependências do backlog; nenhum P0 depende de um P1, e as citações "quando o B-xx existir" de alguns critérios não são dependências. O teste formal (B-44) só acontece com o ciclo principal completo.

| Fase | Período indicativo | Itens, na ordem | Esforço estimado | Por que nesta posição |
| --- | --- | --- | --- | --- |
| 0 · Ouvir e decidir | A partir de 24/11/2026 (semana 6) | B-99, B-103, B-101. O B-85, que o plano punha aqui, foi concluído em 24/11/2026 | 12 a 16 h | O teste com 5 pessoas pode mudar a ordem das fases 2 e 3; a hospedagem (D2, pendente) decide se o B-126 entra |
| 1 · Base | Até o fim de janeiro de 2027, com as fases 2 e 3 | B-54, B-100, B-52, B-102, B-114 | Cerca de 24 h | Sem medição não há como saber se o resto funcionou; o SEO leva meses para render, então começa cedo |
| 2 · Chegada | Até o fim de janeiro de 2027 | B-104, B-105, B-113, B-134, B-25 (primeira versão). **Alterado em 24/11/2026 (decisão do autor):** o B-134 entra antes do B-25 | Cerca de 47 h (eram 17 h; o B-134 soma cerca de 16 h, e os escopos ampliados do B-104 e do B-105, cerca de 7 h cada, em 30/11/2026) | Nada mais importa se a pessoa não chega à recomendação |
| 3 · Confiança e reação | Até o fim de janeiro de 2027 | B-108, B-110, B-111, B-112, B-109 com a rodada 4, B-106, B-107 | Cerca de 44 h | Dados antes das regras que os usam; o motivo e as ações vêm depois, para mostrar a qualidade e a situação já corretas |
| R · Identidade visual e redesign (acrescentada em 30/11/2026, decisão do autor) | De 01/12/2026 ao fim de janeiro de 2027, intercalada com as fases 2 e 3, com ponto de controle em 15/01/2027 | B-135 a B-142, na ordem do `BACKLOG.md` (seção "Fase R") | Cerca de 90 h (65 a 120 h) | O teste de usabilidade (B-44) deve medir a interface que vai à banca; a fundação e os cards vêm antes das partes visuais da Fase 3, para elas não serem refeitas |
| Portão | Primeira quinzena de fevereiro de 2027; M3 na semana 18 (21/02/2027) | B-44 (8 a 12 jogadores) e B-45 | — | O teste formal mede o ciclo principal já completo, a tempo de entrar no texto |
| 4 · Controle e retorno | Fevereiro e março de 2027, em paralelo à escrita | B-115, B-116, B-90, B-89, B-124, B-123, B-122, B-121 | Cerca de 60 h | Retorno só vale a pena com a lista já confiável; o Radar usa situação, demo e qualidade |
| 5 · Algoritmo e estúdios | Fevereiro e março de 2027 | B-117, B-118, B-119, B-120, B-94, B-125, B-126 se o B-103 pedir | 50 a 56 h | Melhorias medidas contra uma régua humana; é a primeira fase a cortar se o prazo apertar |
| Preparação da banca | Do congelamento para a escrita (semana 23, 28/03/2027) até a banca | B-41, B-42, B-43, B-46, B-48; B-47 contínuo | — | Sem item novo: escrita dos resultados, ensaios e slides |

**Calendário indicativo (hipótese, pela premissa PR-02):** fases 0 a 3 até o fim de janeiro de 2027; B-44 na primeira quinzena de fevereiro; M3 na semana 18 (21/02/2027); fases 4 e 5 entre fevereiro e março, em paralelo à escrita; congelamento para a escrita no fim de março (semana 23, 28/03/2027); banca em data a confirmar com o orientador, até 24/04/2027. Os P1, P2 e P3 fora das fases estão no `BACKLOG.md`.

### Por que esta ordem

- **Dados primeiro (S1).** A IGDB é a maior incerteza do projeto. Descobrir na semana 2, e não na 10, que um campo não existe ou que os termos mudaram deixa tempo para reagir.
- **Implantação na semana 4 (S2).** Problemas de cookie, *rewrite*, variáveis e migrations aparecem cedo, quando o sistema ainda é pequeno. Cada sprint seguinte termina implantado.
- **Testes junto com o código.** Cada item já inclui seus testes (definição de pronto); as suítes e2e de autenticação, biblioteca e recomendação entram logo depois das funcionalidades que cobrem, não no fim.
- **Recomendação pela API antes da interface (S8 antes de S9).** O núcleo do TCC fica pronto e testado com quatro sprints de folga antes da banca.
- **Congelamento na semana 20.** Deixa duas semanas para usabilidade, correções e documentação, e mais duas de margem. **Alterado em 24/11/2026 (decisão do autor):** o congelamento passa para a semana 23 (28/03/2027), como congelamento para a escrita dos resultados, depois da rodada 4 e do B-44.
- **Etiquetas da comunidade antes dos testes e da calibração (B-77 a B-79 antes do B-36 e do B-37).** **Acrescentado em 05/11/2026 (decisão do autor):** os três itens mudam as listas que o e2e de recomendação testa e que a avaliação offline calibra; feitos depois, os dois teriam de ser refeitos. A ordem é: medição das etiquetas (B-77), etiquetas na plataforma (B-78) e recomendações específicas (B-79). As prateleiras em fileira de capas vêm antes, como ajuste de design do B-72.
- **Congelamento do modelo de recomendação depois do B-79.** **Acrescentado em 05/11/2026 (decisão do autor):** a partir daí, nenhuma fonte de dados nova e nenhuma regra nova de prateleira até a defesa. O que surgir vira calibração do B-37, dentro das regras existentes, ou fica para a Fase B (seção 15). **Em vigor desde 10/11/2026**, com o B-79 concluído. **Revogado em 24/11/2026 (decisão do autor):** o plano de evolução do produto muda o ranking (piso de qualidade, diversidade, tom e filtros de candidatos) e traz sinais novos ("não me interessa" e ajustes do perfil); as regras novas estão na seção 12, "Evolução planejada", e cada uma é medida antes de entrar.
- **Ordem da S10 (11/11/2026, decisão do autor).** Respeita as dependências do backlog: **Substituída em 24/11/2026 (decisão do autor)** pelas fases do plano de evolução (acima); os itens já concluídos da S10 ficam como registro.
  1. **Primeiro, o núcleo da tese, que nunca é cortado:** B-34 (partida a frio) e B-37 (avaliação offline e calibração), com o B-62 e o B-63 antes do B-37, que depende deles. O B-63 sai da S7 para cá. Motivo: as funcionalidades novas não podem atrasar o que a banca avalia. **Alterado em 11/11/2026:** o B-62 e o B-63 foram para a Fase B pela medição antes de implementar (seção 15), e o B-37 deixou de depender deles.
  2. B-29 (perfil).
  3. Conta e acesso: B-83 (renomeação e domínio), B-82, B-80 e B-81. **Alterado em 17/11/2026 (decisão do autor):** o B-97 (atualização do Next.js) entra entre o B-82 e o B-80, e o B-98 (confirmação do e-mail), depois do B-81.
  4. Ficha e dados da Steam: B-50, B-84, B-85, B-86, B-87, B-88, B-89, B-90 e B-91.
  5. Navegação: B-95 e B-94.
  6. Recomendação na interface: B-92 e B-96.
  7. **Por último, o B-25 ("Como funciona")**, que recebeu subitens de vários itens novos e precisa deles prontos.

### Escrita do TCC e atividades acadêmicas (cerca de 3 horas semanais)

| Semanas | Foco da escrita |
| --- | --- |
| 1–8 | Introdução, fundamentação (sistemas de recomendação, viés de popularidade, mercado indie) e metodologia, incluindo as pesquisas de campo já realizadas |
| 9–18 | Desenvolvimento: requisitos, arquitetura, modelagem, recomendação, testes, a partir deste documento |
| 19–22 | Avaliação e resultados: avaliação offline (B-37) e usabilidade (B-44) |
| 23–24 | Conclusão, revisão final com o orientador, slides e ensaios |

Reuniões com o orientador a cada sprint, levando o que foi implantado e o trecho escrito. Este documento é revisado em cada marco, registrando o que mudou e por quê. **Alterado em 24/11/2026 (decisão do autor):** a avaliação e os resultados (rodada 4 e B-44) vão até o congelamento para a escrita, na semana 23; as semanas seguintes, até a banca, ficam para a conclusão, a revisão com o orientador, os slides e os ensaios.

### Margem explícita

**Reescrita em 24/11/2026 (decisão do autor).** A versão anterior fica logo abaixo, como registro.

1. **Nenhum item de desenvolvimento depois do congelamento para a escrita (semana 23, 28/03/2027).** As semanas até a banca (data a confirmar com o orientador, até 24/04/2027) ficam para a escrita dos resultados, a revisão com o orientador, os slides e os dois ensaios.
2. **Folga das estimativas.** O P0 do plano de evolução (fases 0 a 3, cerca de 100 h) cabe nas semanas 6 a 15 (120 h pela premissa PR-02). As fases 4 e 5 (110 a 116 h) passam das semanas 16 a 23 (96 h); a diferença sai da ordem de corte (seção 16), que começa pela fase 5.
3. **Ordem de corte (seção 16),** aplicada só até recuperar o atraso, sem nunca tocar nas fases 0 a 3 nem no B-44.
4. **Itens P1 fora do caminho crítico.** Nenhum P0 depende deles (conferido em 24/11/2026); as citações "quando o B-xx existir" de alguns critérios P0 não são dependências.

**Versão anterior (até 24/11/2026), mantida como registro:**

1. **Semanas 23 e 24 sem nenhum item de desenvolvimento.** Os ensaios e slides ocupam parte das 30 horas; o restante absorve atrasos.
2. **Folga das estimativas.** O ponto médio do P0 (355 h, recontado em 03/11/2026 com os itens B-71 a B-76, sem o B-75, que é P1, e com o B-76 ampliado em 05/11/2026) passa 91 h da capacidade das semanas 1 a 22 (264 h); a diferença sai das semanas 23 e 24 se o ritmo da semana 1 não se mantiver. **Atualizado em 11/11/2026:** a conta vigente é o recálculo da seção 13, que compara só o que falta com o tempo que resta: 138,5 h de P0 de desenvolvimento no ponto médio (182 h no máximo) contra 216 h das semanas 5 a 22, com 77,5 h de sobra (34 h no máximo), sem contar as semanas 23 e 24. Eram 130 h, com 86 h de sobra, antes do B-37 reestimado como G, e 152,5 h, com 63,5 h de sobra, antes do B-34 concluído e da saída do B-62 e do B-63 para a Fase B. **Atualizado em 17/11/2026 (B-98):** 116,5 h no ponto médio (154 h no máximo) contra 204 h das semanas 6 a 22, com 87,5 h de sobra (50 h no máximo).
3. **Plano de corte (seção 16)**, aplicado em M1 ou M2 se o atraso acumulado passar de uma sprint.
4. **Itens P1 fora do caminho crítico.** Nenhum P0 depende deles; só entram depois do M2 com horas que sobrarem.

## 15. Plano pós-defesa (Fase B)

**A Fase B só começa depois da banca e não tem prazo fixo.** Ela segue em blocos de duas semanas, na ordem abaixo, e cada bloco termina implantado. Os itens P1 que tiverem entrado antes da defesa saem da lista.

### Bloco 1: completar o P1

| Ordem | Itens | Motivo da ordem |
| --- | --- | --- |
| 1 | B-52 exclusão de conta, B-53 edição de perfil | Obrigações básicas com os dados de quem usar a plataforma publicamente |
| 2 | B-54 ingestão agendada | Sem ela, o catálogo envelhece, sobretudo os jogos "em breve" |
| 3 | B-49 cliques de saída | Primeiro indicador do benefício para os estúdios, necessário para qualquer conversa futura com desenvolvedores |
| 4 | B-51 sitemap, B-93 sorteio no catálogo | Melhoram a descoberta sem login e a chegada por buscadores. Os jogos semelhantes (B-50), que estavam nesta linha, passaram a P0 em 11/11/2026, e o sorteio no catálogo entrou nela no mesmo dia |
| 5 | B-55 e2e no navegador | Protege o fluxo principal antes de mudanças maiores |
| 6 | B-65 ID da Steam na ingestão, B-66 vínculo da Steam, B-67 importação da wishlist | Primeira integração com uma plataforma externa de jogadores; reduz a partida a frio de quem já usa a Steam |
| 7 | B-68 login com Google | Cadastro mais rápido; vem depois porque não muda a recomendação |

**Alterado em 24/11/2026 (decisão do autor):** com o plano de evolução do produto, o P1 entra antes da defesa, nas fases 4 e 5 (seção 14). Desta tabela, o B-52 e o B-54 viraram P0; o B-49 e o B-51 foram absorvidos pelo B-100 e pelo B-114; o B-55, o B-66 e o B-67 foram para P2 (Bloco 2); o B-68 e o B-93, para P3 (Bloco 3); o B-53 continua P1, fora das fases. O Bloco 1 passa a ser o que sobrar das fases 4 e 5 e o B-53, na ordem das fases.

### Bloco 2: P2, cada item com condição de entrada

| ID | Funcionalidade | Só começa quando |
| --- | --- | --- |
| F-22 | Sugestão de jogo ausente pela URL da loja, com moderação | Os cliques de saída mostrarem uso real e houver tempo para moderar; exige o papel `ADMIN` e um `RolesGuard` **Alterado em 24/11/2026 (decisão do autor):** absorvida pelo F-59 (B-125, P1), que entra antes da defesa, na fase 5. |
| F-27 | Recomendação híbrida com embeddings | A cobertura de resumos medida no B-07 for suficiente e o protocolo da seção 12 for aplicado antes da adoção **Alterado em 24/11/2026 (decisão do autor):** o experimento é o B-130 e só entra se ganhar do TF-IDF no painel julgado (B-117). |
| F-29 | Avisos de lançamento, inclusive "Seguir estúdio", com aviso de lançamento por e-mail | O volume de avisos couber no plano do provedor de e-mail (seção 6). **Alterado em 11/11/2026:** dependia do F-26, que passou a P0; o canal de e-mail passa a existir com o B-81. **Acrescentado em 11/11/2026 (B-94, decisão do autor):** "Seguir estúdio" depende só do F-29, porque a página do estúdio existe com o B-94 e o canal de e-mail com o B-81 **Alterado em 24/11/2026 (decisão do autor):** o aviso de lançamento por e-mail passa para o Radar (F-55, B-123, P1); fica o "Seguir estúdio" (B-132), que entra com o B-94 e o B-123 feitos. |
| F-23 | Área do estúdio | Houver um método de verificação de identidade do estúdio e interesse demonstrado por desenvolvedores. **Acrescentado em 11/11/2026:** parte da página do estúdio (F-44, B-94), que já existe sem ação do estúdio **Alterado em 24/11/2026:** vai para P3 (Bloco 3). |
| F-25 | Recursos de comunidade | Houver base de usuários ativa que justifique moderação **Alterado em 24/11/2026:** vai para P3 (Bloco 3). |
| F-28 | Filtragem colaborativa | Houver volume de interações suficiente para superar a recomendação por conteúdo no protocolo offline **Alterado em 24/11/2026:** vai para P3 (Bloco 3, B-133). |
| F-33 | Foto de perfil enviada pelo usuário | Houver armazenamento de objetos sem custo (Cloudflare R2 é o candidato: tem plano gratuito e não cobra a saída de dados) e tempo para validar tipo e tamanho, redimensionar, limitar o envio e apagar a foto junto com a conta (F-19) **Alterado em 24/11/2026:** vai para P3 (Bloco 3). |
| F-37 | Preços em outras lojas, menor preço histórico completo e as prateleiras "Em promoção no seu gosto" e "Com demo no seu gosto" | Houver fonte cujos termos permitam um site público, confirmados por escrito (a GG.deals é a candidata, `docs/precos.md`), sempre sem keyshops; consoles só com fonte oficial. As prateleiras são regras novas, por isso só depois do congelamento do modelo; a de demos não depende da fonte externa, só do B-90. **Acrescentado em 11/11/2026 (decisão do autor)**, com a prateleira de demos acrescentada no mesmo dia (B-90) **Alterado em 24/11/2026:** vai para P3 (Bloco 3). |
| F-60 (B-127) | Relatório público do estúdio | Houver 200 contas ativas no mês; depende do B-100 e do B-94. **Acrescentado em 24/11/2026** |
| B-128 | Prateleira "Um passo além" | O B-118 estiver feito e houver dados de uso do B-100. **Acrescentado em 24/11/2026** |
| B-129 | Cultura nas recomendações e "Feito no Brasil" | O B-114 estiver feito. **Acrescentado em 24/11/2026** |
| B-131 | Kit de divulgação para estúdios | O B-94 e o B-125 estiverem feitos. **Acrescentado em 24/11/2026** |
| F-36, F-38 (B-86 a B-88) | Preço da Steam, rodada diária e filtro "Em promoção" | O B-54 estiver em produção e o B-44 apontar falta de preço. **Movidos de P0 em 24/11/2026** |
| F-41 (B-91) | Filtro "Com demo" | O B-90 estiver feito. **Movido de P0 em 24/11/2026** |
| F-46 (B-95) | Filtro por período | O B-110 estiver feito, com a precisão de data. **Movido de P0 em 24/11/2026** |
| F-30, F-31 (B-66, B-67) | Vínculo da Steam e importação da lista de desejos | O B-120 estiver feito: a lista de desejos traz jogos fora do recorte. **Movidos de P1 em 24/11/2026** |
| B-55 | E2e no navegador do roteiro de demonstração | A interface da designer estiver pronta. **Movido de P1 em 24/11/2026** |
| B-70 | `popularityNorm` na carga do índice | Junto com o cálculo de `q_j` do B-108, se sair barato ali. **Movido de P1 em 24/11/2026** |

**Acrescentado em 11/11/2026 (B-94, decisão do autor):** a prateleira "Do estúdio de `<jogo que você curtiu>`" é regra nova de prateleira e fica para a Fase B, depois do congelamento do modelo, como as prateleiras do F-37. **Alterado em 24/11/2026 (decisão do autor):** o congelamento do modelo foi revogado; a prateleira continua fora do plano de evolução.

**Acrescentado em 11/11/2026 (B-96, decisão do autor):** filtrar as listas de recomendação antes do teto, o que daria, por exemplo, os 100 jogos de Switch mais afins ao perfil. No P0, os filtros só recortam a lista já montada até o teto. Ficou para depois porque exige carregar plataforma, preço, demo e idioma no índice e mexe no caminho dos candidatos, no módulo congelado e com o problema de tempo de resposta (RNF-03); custo estimado G. **Alterado em 24/11/2026 (decisão do autor):** entra antes da defesa como o B-115 (P1, fase 4), que filtra os candidatos no índice por português e plataforma; o B-96 foi descartado.

**Acrescentado em 11/11/2026 (B-62 e B-63, regra fixada pelo autor antes de medir):** modo de jogo e perspectiva (B-62) e palavras do resumo (B-63) como blocos do vetor de conteúdo ficam para a Fase B. Com as etiquetas da comunidade Steam no vetor (B-78), o vetor idêntico ao de 10 ou mais jogos caiu de 21% para 0,9% do catálogo, e o de até 2 atributos de 17,8% para 1,9%; cada bloco reduz as duas porcentagens em menos de 2 pontos percentuais (`docs/recomendacao.md`, seção "Modo de jogo, perspectiva e palavras do resumo"). Só entram depois de testados como variantes do protocolo do B-37, se melhorarem o acerto@10, o critério do M0. **Alterado em 24/11/2026 (decisão do autor):** os dois vão para P3 (Bloco 3), como variantes do B-130.

### Bloco 3: P3, com a condição de volta

**Acrescentado em 24/11/2026 (decisão do autor):** ideias válidas que não entram no ciclo atual.

| Item | Por que não agora | Volta quando |
| --- | --- | --- |
| B-133 Filtragem colaborativa item a item (F-28) | Sem base de usuários, não há o que aprender | 300 usuários com 5 ou mais jogos de peso positivo; só entra se ganhar no protocolo e no painel julgado, sempre com motivo |
| B-92 Sorteio nas listas (F-42); B-93 Sortear no catálogo (F-43) | Excesso de escolha se resolve melhor com menos itens, mais bem explicados (B-106, B-112) | O B-44 mostrar que as pessoas travam diante de listas longas mesmo com motivo |
| B-68 Login com Google (F-32) | Não muda a descoberta | Os dados do funil (B-100) mostrarem abandono no cadastro |
| B-62 Modo e perspectiva; B-63 Palavras do resumo | Medidos em 11/11/2026: menos de 2 pontos percentuais de efeito | Como variantes do B-130, julgadas no painel (B-117) |
| Controle deslizante de popularidade | Os três modos ainda não foram testados com pessoas | O B-44 mostrar que três modos não bastam |
| Duração do jogo ("jogos curtos no seu gosto") | Sem fonte medida; o HowLongToBeat não tem API oficial | Uma fonte de tempo para terminar (a IGDB, se tiver) for medida e cobrir mais de 50% dos jogos lançados |
| F-25 Comunidade e listas públicas | Exige base e moderação | Base ativa que justifique moderação |
| F-23 Área do estúdio com verificação | O B-125 cobre o essencial sem verificação de identidade | Estúdios pedirem para editar a própria página |
| F-33 Foto de perfil; F-37 Preços em outras lojas | Não contribuem para a descoberta | Nas condições do Bloco 2 de antes de 24/11/2026, acima |
| Dividir "Sobrenatural" (subitem do B-74) | Detalhe de vocabulário | O B-44 apontar confusão |
| Redefinição de senha para contas do Google (subitem do B-80) | Acompanha o B-68 | Com o B-68 |

### O que muda na arquitetura na Fase B

Nada estrutural até F-22: os novos recursos são módulos novos no mesmo monólito. A única decisão prevista é o `RolesGuard` para a moderação. Mudanças de hospedagem só se os limites gratuitos forem atingidos por uso real, e não por antecipação. **Alterado em 24/11/2026 (decisão do autor):** o plano de evolução do produto também não muda a arquitetura: o monólito modular, o índice em memória e as funções puras de pontuação comportam tudo. Mudam o modelo de dados (colunas no `Game` e as tabelas de eventos e de pedidos de estúdio), a ingestão (campos novos da IGDB e o conjunto de referência), o pipeline de pontuação (um estágio de filtros e um de reordenação, seção 12) e o frontend (páginas públicas em cache e ações nos cartões); o Radar roda como aplicação separada, agendada no GitHub Actions, como a ingestão.

## 16. Riscos e critérios de sucesso

Gravidade: **Alta** ameaça a defesa · **Média** atrasa ou empobrece o MVP · **Baixa** incômodo contornável.

### Riscos

| ID | Risco | Grav. | Impacto | Mitigação |
| --- | --- | --- | --- | --- |
| R-01 | **Atraso acumulado** por estimativas otimistas ou aprendizado mais lento | Alta | MVP incompleto na banca | Estimativas com faixa; verificação de horas reais a cada sprint; plano de corte acionado em M1 ou M2 se o atraso passar de uma sprint; congelamento na semana 20; duas semanas de margem **Acrescentado em 24/11/2026 (decisão do autor):** o escopo do plano de evolução contra a data da defesa é coberto pela ordem de corte nova (plano de corte, abaixo), com o P0 inteiro antes do Portão. |
| R-02 | **Arquitetura excessiva**: camadas, abstrações e padrões além do necessário | Média | Horas gastas em estrutura em vez de funcionalidade | Lista fechada de padrões da seção 7, com o que **não** fazer; padrão novo só com justificativa registrada neste documento |
| R-03 | **Autenticação e cookies** falhando no ambiente implantado (domínios, `Secure`, `SameSite`) | Média | Login funciona local e não em produção | Mesma origem via *rewrite*; implantação desde a semana 4; e2e de autenticação; login testado no ambiente implantado ao fim de S5 |
| R-04 | **Cobertura insuficiente da IGDB** para país, idioma, resumo ou jogos pequenos e não lançados | Média | Filtros vazios; recomendação pobre para parte do catálogo | Medição no M0; portão do F-06; "não informado" em vez de esconder; limitação descrita no TCC. **Acrescentado em 11/11/2026 (B-84):** a cobertura de links de loja de console, que o M0 não mediu (ele mediu só Steam, itch.io, Epic e GOG), é medida no B-84; a loja com menos de 9 de 10 links corretos na amostra fica só como plataforma, sem botão |
| R-05 | **Mudança de termos ou indisponibilidade da IGDB** | Alta | Sem fonte de catálogo | Termos confirmados no M0; ingestão em lote, nunca em tempo de requisição (RNF-02); dump do banco preserva o catálogo; atribuição visível. **Acrescentado em 24/11/2026 (B-134):** a CDN de imagens da IGDB é uma dependência em tempo de exibição; se ela cair, somem a capa e a mídia da ficha, e as páginas continuam funcionando, com a imagem substituta da capa e a ficha sem galeria, o que o B-134 confere no navegador com a CDN bloqueada; o trailer depende do YouTube |
| R-06 | **Incompatibilidade entre NestJS 12, Prisma 7, formato de módulo e Jest** | Média | Dias perdidos em configuração | Verificação no B-02, logo na semana 1; alternativa definida (ESM com Vitest); decisão registrada no README. **Ocorreu no B-02:** resolvido com Node 24 + `--experimental-vm-modules`, mantendo CommonJS e Jest |
| R-07 | **Testes deixados para o fim** | Média | Regressões perto da banca; falta de evidência no TCC | Testes fazem parte da definição de pronto; CI bloqueia integração; suítes e2e com sprint definida |
| R-08 | **Expansão de escopo com IA** ou outras ideias novas | Média | Desvio do caminho crítico | IA fora do MVP, com condições de entrada na seção 12; toda ideia nova vai para a Fase B, salvo troca por item de mesmo custo |
| R-09 | **Hibernação da hospedagem gratuita** (API dorme após 15 minutos; banco suspende após 5) | Baixa | Primeira requisição lenta durante a demonstração | Acordar API e banco alguns minutos antes da apresentação; aviso de carregamento na interface; contingência local |
| R-10 | **Obrigações acadêmicas concorrentes** (outras disciplinas, provas, estágio) | Alta | Semanas com menos horas que o previsto | Premissa de 15 horas revista em cada marco; escrita contínua em vez de concentrada no fim; plano de corte |
| R-11 | **Catálogo grande demais** para o banco gratuito ou para a memória da API | Média | Falha na carga ou na inicialização | Tamanho medido no M0 e memória medida no B-31; recorte por data ou popularidade mínima |
| R-12 | **Recomendações percebidas como ruins**, por palavras-chave ruidosas ou pesos mal calibrados | Média | Proposta central enfraquecida na banca | Peso menor para palavras-chave e descarte por limites; calibração com protocolo offline e *baselines*; teste de usabilidade com tempo para ajustes |
| R-13 | **Mudança ou fim de um plano gratuito** durante o projeto | Média | Ambiente de demonstração fora do ar | Limites conferidos nas semanas 3 e 21; banco que não expira; contingência local ensaiada (B-41, B-46). **Acrescentado em 11/11/2026 (B-83):** renovação anual do domínio da Penumbra antes do vencimento |
| R-14 | **Curadoria das coleções culturais** consome mais tempo que o previsto ou resulta em coleções pequenas | Média | Diferencial enfraquecido na demonstração | Candidatos sugeridos automaticamente; começar com 8 a 10 coleções e mínimo de 10 jogos cada; critério de curadoria público em "Como funciona" |
| R-15 | **Etiquetas da Steam indisponíveis**: a rota da loja não tem documentação pública, e a Valve pode mudar os termos ou cortar o acesso. **Acrescentado em 07/11/2026 (B-77)** | Média | Etiquetas novas deixam de chegar | As etiquetas ficam gravadas pela ingestão (B-78), e nenhuma requisição de usuário chama a Steam (RNF-02); se a rota falhar, a ingestão não falha e mantém as gravadas; a reserva da IGDB cobre os jogos sem etiqueta; a ficha cita "Etiquetas da comunidade Steam", sem sugerir endosso da Valve. **Alterado em 07/11/2026 (B-78):** antes da primeira coleta bem-sucedida não há etiqueta gravada para manter, e a ingestão falha sem gravar nada; antes do merge, uma sonda só de leitura confere, do GitHub Actions, se a loja responde. **Acrescentado em 11/11/2026 (B-86, B-87):** a mesma rota passa a fornecer os preços; se ela parar de devolver preços, ficam os últimos gravados, com a data da coleta, e a rodada diária registra a falha no resumo (`docs/precos.md`). **Acrescentado em 11/11/2026 (B-90):** se a sonda aprovar a rota A, a mesma rota passa a fornecer a demo; se ela falhar, a demo gravada fica até a próxima rodada bem-sucedida. **Acrescentado em 03/12/2026 (B-108):** a mesma chamada passa a trazer o resumo das análises (`include_reviews`); se ele parar de chegar, ficam as análises da última coleta bem-sucedida, e a ficha continua citando a Steam como fonte, com link para a página do jogo |
| R-16 | **Provedor de e-mail indisponível ou e-mails no spam**. **Acrescentado em 11/11/2026 (B-80, B-81)** | Média | Quem esqueceu a senha não recebe o link | Se o provedor falhar, o pedido responde normalmente e a falha fica no log, sem expor o erro a quem pediu; subdomínio de envio com SPF, DKIM e DMARC; teste real de entrega nas caixas do Gmail e do Outlook (B-81). **Acrescentado em 17/11/2026 (B-80, B-98):** até o B-81, a produção roda com o envio desligado (`MAIL_TRANSPORT=off`): o pedido responde normalmente e o log registra só que nada foi enviado, sem o destinatário e sem o link; a confirmação do e-mail (B-98) evita mandar e-mails para endereços errados, cujos retornos prejudicam a reputação do domínio de envio. **Acrescentado em 19/11/2026 (B-81):** domínio `mail.penumbraindie.com.br` verificado no Resend, com DKIM, SPF e DMARC; o domínio principal declara que não envia e-mail (`v=spf1 -all`). **Conferido em 21/11/2026 (B-81):** a falha do provedor em produção, com um remetente não verificado, deixou o pedido responder normalmente e registrou no log só `ResendRejectedError (HTTP_403)`; o e-mail real chegou na caixa de entrada do Gmail, com SPF, DKIM e DMARC aprovados, e o DMARC passou a `p=quarantine`; o Outlook ficou sem teste (seção 6). **Acrescentado em 21/11/2026 (B-98):** o link de redefinição só vai para endereços confirmados, e o envio não sai para domínios reservados a testes |
| R-17 | **Conflito do nome Penumbra com marcas registradas**: PENUMBRA (Penumbra Studios Ltda.) e Penumbra Filmes na classe 41, PENUMBRA DIGITAL na classe 42, e a série de jogos Penumbra, da Frictional Games. **Acrescentado em 16/11/2026 (B-83)** | Baixa | Pedido de troca de nome ou notificação do titular de uma marca | Uso acadêmico, sem fins comerciais e sem pedido de registro de marca (exceção consciente registrada no B-83, decisão do autor); se o projeto passar a ter fins comerciais, o nome é revisto, com consulta a especialista em marcas |
| R-18 | **Números do TCC desatualizados:** a rodada 3 da avaliação offline deixa de descrever o sistema depois das mudanças no ranking. **Acrescentado em 24/11/2026 (plano de evolução)** | Alta | Resultados desatualizados na banca | Rodada 4 antes do congelamento para a escrita; uma opção dos scripts reproduz a configuração da rodada 3 |
| R-19 | **Escala ou cobertura das análises do PopScore desconhecidas** (B-108). **Acrescentado em 24/11/2026 (plano de evolução)** | Média | O sinal de qualidade não entrega | Sonda antes do código, com a regra escrita antes; plano B na rota documentada de análises da Steam |
| R-20 | **CPU de 0,1 com mais estágios no pipeline** (filtros, reordenação, motivo ancorado). **Acrescentado em 24/11/2026 (plano de evolução)** | Média | O tempo da visão geral piora | Cada item medido como no B-79; decisão de hospedagem (B-103) ou cache da visão geral (B-126) |
| R-21 | **Abuso da prévia pública** do "experimentar" (B-105). **Acrescentado em 24/11/2026 (plano de evolução)** | Média | CPU esgotada por robôs | Limite por IP, teto de escolhas e cache por combinação. **Implementado em 30/11/2026 (B-105):** 20 prévias por minuto por IP, 10 escolhas por pedido e cache de 451 combinações; as opções de gostos ficam com o índice carregado, e a prévia fora do cache levou 33 ms de mediana no local |
| R-22 | **Crescimento da tabela de eventos no Neon** (B-100). **Acrescentado em 24/11/2026 (plano de evolução)** | Média | Banco gratuito cheio | Medir na primeira semana; reter 12 meses e agregar o resto |
| R-23 | **Limite diário do Resend** (100 e-mails por dia no plano gratuito) para o Radar (B-123). **Acrescentado em 24/11/2026 (plano de evolução)** | Baixa | O Radar não chega a todos | Opt-in, envio escalonado por dia, só com novidade |
| R-24 | **LGPD:** coleta de eventos e e-mails de produto sem base declarada. **Acrescentado em 24/11/2026 (plano de evolução)** | Média | Coleta sem base legal declarada | Política de privacidade (B-101) antes do B-100 e do B-123 |
| R-25 | **Retrabalho com o redesenho da designer** nas telas novas. **Acrescentado em 24/11/2026 (plano de evolução)** **Alterado em 30/11/2026 (decisão do autor):** o redesign passa a ser feito no projeto (E15), sem a designer; o risco vira o de refazer telas da Fase 3 duas vezes | Média | Horas perdidas em interface | Interface funcional mínima e testes por papel e texto, como a diretriz de 10/11/2026 já manda. **Alterado em 30/11/2026:** a fundação e os cards (B-135, B-136) vêm antes das partes visuais da Fase 3, que já nascem com os componentes novos |
| R-26 | **Transferência internacional sem mecanismo claro** para parte dos dados: os registros técnicos da Vercel e do Render (IP de quem visita, por legítimo interesse, que o art. 33, IX da LGPD não cobre), a falta de DPA no plano Hobby da Vercel e as capas carregadas direto de `images.igdb.com` (Twitch, EUA). Nenhum provedor adota as cláusulas-padrão da ANPD (Resolução CD/ANPD nº 19/2024). Também o enquadramento no ECA Digital (Lei nº 15.211/2025), que não depende da idade declarada nos termos. **Acrescentado em 24/11/2026 (B-101)**. **Ampliado em 24/11/2026 (B-134):** a mídia na ficha aumenta as imagens buscadas na CDN da IGDB, e o trailer carrega o player do YouTube (Google, EUA) no clique. **Ampliado em 25/11/2026 (B-100, decisão do autor):** o IP no limite de envio das métricas de uso, por legítimo interesse, só na memória da API por até 1 minuto, também sem mecanismo claro. **Ampliado em 30/11/2026 (B-105, decisão do autor):** o IP no limite de prévias do "experimentar" (`POST /api/recommendations/preview`), com a mesma base e o mesmo tratamento | Média | Questionamento na banca ou pela ANPD | Declarado na política; IP fora do log da API; dados da conta pela execução de contrato (art. 33, IX); servir as capas pelo próprio domínio fica como mitigação possível, fora do B-101 (decisão do autor); levar os pontos ao orientador. Detalhes em `docs/privacidade.md` |

### Plano de corte

Aplicado de cima para baixo, só até recuperar o atraso. Cada corte é registrado neste documento e no TCC como limitação.

**Alterado em 24/11/2026 (decisão do autor):** a ordem de corte do plano de evolução substitui o corte 1 da tabela abaixo. Cortar, de cima para baixo, só até recuperar o atraso: B-126 → B-119 → B-118 (com o B-117) → B-120 → B-121 → B-125. Depois deles, seguem os cortes 3, 5, 6 e 7 da tabela; o corte 2 já estava sem efeito, e o 4 fica sem efeito, porque o B-21 e o B-85 estão concluídos e o B-88, o B-91 e o B-95 foram para P2. A tabela fica como registro do plano de 11/11/2026.

| Ordem | Corte | O que se perde |
| --- | --- | --- |
| 1 | Todos os itens P1, os jogos semelhantes na ficha (B-50), a redefinição de senha por e-mail (B-80 e B-81), o "Onde jogar" na ficha (B-84), o preço da Steam na ficha (B-86 e B-87), o convite para a lista de desejos da Steam (B-89), a demo da Steam (B-90), o modo sorteio nas listas de recomendação (B-92), a página do estúdio (B-94), os filtros nas listas de recomendação (B-96) e os testes opcionais de componentes do frontend | Os jogos semelhantes na ficha, complemento do núcleo, a redefinição de senha por e-mail, o "Onde jogar" e o preço da Steam na ficha, o convite para a lista de desejos da Steam, a demo da Steam, o modo sorteio nas listas de recomendação, a página do estúdio e os filtros nas listas de recomendação; nada mais do MVP |
| 2 | Palavras do resumo no vetor de conteúdo (B-63) passam a P1. **Sem efeito desde 11/11/2026:** o B-63 foi para a Fase B (seção 15) | Distinção entre os cerca de 13% de jogos que continuam com vetor idêntico depois de modo e perspectiva (decisão do M0, seção 8.9) |
| 3 | Swagger só com esquemas de entrada e saída, sem exemplos | Parte da documentação |
| 4 | Filtros de idioma, país, plataforma, promoção, demo e período (B-21, B-85, B-88, B-91 e B-95) passam a P1 | Recorte secundário de navegação |
| 5 | Partida a frio só com escolha de gêneros e temas, sem a etapa de avaliação (a avaliação continua disponível na ficha) | Um passo de conveniência |
| 6 | Página de perfil só de leitura (remoção feita pela ficha do jogo) | Conveniência |
| 7 | Catálogo reduzido por data de lançamento | Amplitude do catálogo |

**Nunca são cortados:** contas e sessão (F-01), ingestão com critério indie e vetores (F-02 a F-04), catálogo e ficha (F-05, F-07), avaliações (F-08), partida a frio mínima (F-10), recomendações com motivo e modos (F-11, F-12), avaliação offline (F-14), testes críticos, implantação e contingência local. **Acrescentado em 24/11/2026 (decisão do autor):** também as fases 0 a 3 do plano de evolução e o B-44.

### Critérios para considerar o MVP pronto (marco M3)

O MVP está pronto quando **todos** os itens abaixo forem verdadeiros e verificados no ambiente implantado:

| Área | Critério verificável |
| --- | --- |
| Fluxos essenciais | O roteiro de demonstração roda do início ao fim sem intervenção manual: cadastro → partida a frio → recomendações com motivo → troca de modo com lista diferente → avaliação de um jogo → lista atualizada → ficha com link oficial → logout |
| Requisitos | Cada critério de aceitação dos P0 (seção 4) foi conferido e marcado, incluindo a decisão registrada do portão do F-06 |
| Persistência | Avaliações, listas, preferências e modo continuam após logout, novo login e reinicialização da API |
| Validações | Entradas inválidas nos endpoints P0 devolvem 400 no formato padronizado; nenhuma rota `/me/*` aceita identificador de outro usuário (inventário das rotas do B-30, seção 8) |
| Testes críticos | Unitários de pontuação, TF-IDF, critério indie e mapeamento, e e2e de autenticação, posse dos dados e recomendação, todos verdes no CI da `main` |
| Segurança | Lista da seção 8 revisada item a item antes do congelamento (RNF-01) |
| Independência da IGDB | Demonstração executada com as credenciais da IGDB removidas da API (RNF-02) |
| Documentação mínima | Swagger com todos os endpoints P0; README que permite subir o ambiente local; relatório do M0; relatório da avaliação offline |
| Avaliação | Protocolo offline executado, com resultados comparados aos *baselines*; teste de usabilidade realizado e analisado |
| Ambiente | Ambiente implantado responde à rota de saúde; contingência local ensaiada com sucesso pelo menos uma vez |

Não há metas de cobertura de testes nem de tempo de resposta: os tempos são medidos e relatados (RNF-03), e o critério de testes é a lista de suítes críticas acima.

## 17. Referências técnicas

Consultadas em setembro e outubro de 2026. Versões e limites de planos gratuitos mudam; os pontos marcados "a confirmar" neste documento são verificados nas tarefas indicadas.

### Frameworks e bibliotecas

- NestJS. *Pipes* (validação e opção `schema` com Standard Schema). <https://docs.nestjs.com/pipes>
- NestJS. *Standalone applications*. <https://docs.nestjs.com/standalone-applications>
- NestJS. *Logger* (opção `json` do `ConsoleLogger`). <https://docs.nestjs.com/techniques/logger>
- NestJS. Notas de lançamento da v12.0.0 (requisitos de Node.js, pacotes ESM, Standard Schema). <https://newreleases.io/project/github/nestjs/nest/release/v12.0.0>
- Prisma. Changelog do Prisma ORM 7 (gerador `prisma-client`, *driver adapters*, `prisma.config.ts`). <https://www.prisma.io/changelog/2025-11-19>
- Next.js. *Metadata and OG images* (metadados gerados em Server Components). <https://nextjs.org/docs/app/getting-started/metadata-and-og-images>
- Next.js. *rewrites* (proxy para URL externa). <https://nextjs.org/docs/app/api-reference/config/next-config-js/rewrites>

### Segurança

- OWASP. *Password Storage Cheat Sheet* (parâmetros do Argon2id). <https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html>
- OWASP. *Cross-Site Request Forgery Prevention Cheat Sheet* (SameSite e verificação de origem). <https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html>

### Dados e hospedagem

- IGDB. *API Documentation* (autenticação pela Twitch, limites de requisição, termos de uso; confirmados no B-07). <https://api-docs.igdb.com/>
- Wikidata. Propriedades *Internet Game Database game ID* (P5794), *country of origin* (P495), *developer* (P178) e *country* (P17); dados em domínio público (CC0). <https://www.wikidata.org/wiki/Property:P5794>
- Wikidata. *Query Service* (consultas SPARQL). <https://query.wikidata.org/>
- Render. *Deploy for Free* (hibernação após 15 minutos; Postgres gratuito expira em 30 dias). <https://render.com/docs/free>
- Neon. *Pricing* (plano gratuito). <https://neon.com/pricing>
- Copes, F. *Hosting free tiers* (comparação de planos gratuitos, consultada em setembro de 2026). <https://flaviocopes.com/hosting-free-tiers/>

### Recomendação e viés de popularidade

- Abdollahpouri, H. et al. *User-centered evaluation of popularity bias in recommender systems*, 2021. <https://arxiv.org/abs/2103.06364v1>
- Klimashevskaia, A. et al. *A survey on popularity bias in recommender systems*, 2024. <https://arxiv.org/abs/2308.01118v2>
- Steck, H. *Calibrated Recommendations*. Proceedings of the 12th ACM Conference on Recommender Systems (RecSys '18), 2018, p. 154–162. <https://doi.org/10.1145/3240323.3240372>
- SteamDB. *SteamDB rating*: nota ajustada pelo número de análises. <https://steamdb.info/blog/steamdb-rating/> (consultado em 24/11/2026)

### Documentos do próprio projeto

- *Plataforma Web de Descoberta de Jogos Independentes: proposta* (versão conceitual).
- Análise das entrevistas com desenvolvedores na BGS 2026.
- Análise da pesquisa com jogadores e decisão de escopo.

# Rota UNEB — planejamento estratégico vivo

Objetivo: uma plataforma de preparação para o vestibular da UNEB, com português (Brasil) na interface, inglês como língua estrangeira, preparação objetiva sem módulo de redação, histórico de estudo confiável e prioridade para provas reais. Este roteiro orienta as próximas intervenções; a ordem pode ser ajustada quando houver dependências técnicas ou regressões.

## Ordem de execução

| Prioridade | Fase | Entrega verificável |
|---|---|---|
| P0 | Estabilidade, conta e idioma | Corrigir regressões, revisar português, alterar senha com segurança, gerenciar sessões, confirmar migrações e funcionamento real. |
| P1 | Fonte curricular e arquitetura | Conferir o Anexo II na publicação primária, versionar a matriz; separar camada de dados, serviços, componentes e módulos de aprendizagem sem quebrar rotas, IDs ou dados. |
| P1 | Módulos de videoaulas gratuitas | Catálogo por eixo e assunto; curadoria de links do YouTube; trilhas integradas a aulas, questões, revisão e planejamento. Cobertura medida por assunto, não por número de links. |
| P1 | Provas oficiais UNEB | Consolidar cadernos e gabaritos por versão, expandir o acervo e integrar a resolução autorizada de itens reais; preservar links oficiais quando a reprodução integral não estiver autorizada. |
| P1 | Resolução em vídeo por questão oficial | Um vídeo principal específico para cada questão oficial disponível, vinculado à edição, dia, versão do caderno e número. Depende de identificação inequívoca do item e de vídeo correspondente. |
| P2 | Sincronização de estudo | Progresso das provas, aulas, vídeos, revisões, favoritos e planejador com conflitos tratados e exportação. |
| P2 | Pedagogia e seleção inteligente | Incidência histórica medida em amostra documentada, recomendações por lacunas e desempenho, questões tradicionais de nível compatível e autorais de apoio. |
| P2 | Design responsivo | Revisão do desktop e celular, acessibilidade, navegação e carregamento progressivo. |
| P3 | Validação final | Testes integrados no navegador e no Cloudflare/D1, auditoria de conteúdo, desempenho e links. |

## Estratégia de aprendizagem com vídeo

Cada disciplina agrupa eixos do edital; cada eixo referencia assuntos com IDs estáveis. Um assunto pode pertencer a mais de um eixo sem duplicar seu acervo ou progresso. A matriz atual possui 55 eixos em 9 grupos curriculares; o catálogo inicial contém 123 etiquetas distintas por grupo. Esses números não atestam cobertura integral do edital.

- Organizar por pré-requisitos: fundamentos, teoria, exemplos resolvidos, aplicações no padrão UNEB e revisão.
- Curadoria por assunto: videoaula principal gratuita e, quando útil, reforço, revisão curta ou resolução de exercícios. Preferir explicações em português; preservar os textos de língua inglesa quando pedagogicamente pertinentes.
- Atribuir duração, canal, título, ID de vídeo, papel pedagógico, nível, assuntos efetivamente cobertos, data de verificação e estado de disponibilidade. Não cadastrar links inventados nem tratar uma busca como videoaula selecionada.
- Abrir pelo YouTube ou usar incorporação oficial sob demanda (sem reprodução automática); fallback para abrir no YouTube se o autor bloquear incorporação. Não copiar, baixar ou republicar vídeos. A reprodução depende da disponibilidade pública do serviço e dos direitos do autor.
- Preferir vídeo focado, correto, gratuito, com boa explicação e escopo adequado ao edital. Evitar exigir inscrição ou pagamento. Registrar lacunas quando não houver vídeo adequado.
- Interface dinâmica: busca, filtros, duração, pré-requisitos, trilha sugerida, marcar como estudado manualmente, reabrir aula, praticar questões relacionadas. Não assumir que abrir um vídeo equivale a assisti-lo ou dominar o conteúdo.
- Diagnóstico futuro: associar erros e assuntos fracos a vídeos específicos; priorizar revisão pendente e incidência comprovada; não inferir incidência apenas pela quantidade de questões autorais.
- Métricas separadas: eixos representados, assuntos identificados, assuntos com videoaula principal verificada, lacunas curriculares, resoluções verificadas por edição e porcentagem de cobertura. Nunca apresentar um catálogo vazio como conteúdo pronto.

## Vídeos de resolução de questões reais

Usar uma chave composta por edição, dia, versão exata do caderno e número, com link oficial e, quando possível, vínculo ao ID estável da questão. Não misturar numeração de cadernos diferentes. O vídeo principal deve resolver a questão exata, e o vínculo deve ser conferido pelo enunciado, alternativas e gabarito final. Pode ser um trecho de uma resolução completa se houver marcação temporal precisa e conferida; nesse caso, indicar o intervalo e não apresentar o vídeo como exclusivo da questão. Se a questão for anulada, identificar essa condição. Não usar vídeo genérico como resolução individual. Ausência de vídeo mantém estado pendente.

Meta: uma resolução gratuita principal por questão oficial elegível, sem prometer disponibilidade universal. Vídeos extras são opcionais. Preservar procedência e licença; quando não houver autorização para reprodução da questão na plataforma, permitir resolver pelo caderno original vinculado. Uma aula autoral similar nunca será classificada como questão oficial.

## Sequência de implementação dos módulos

1. Definir catálogo de IDs estáveis e testes de correspondência com a matriz existente (estrutura inicial em `catalogo_videoaulas.json`).
2. Conferir o edital em fonte primária; detalhar etiquetas amplas em objetivos de aprendizagem, registrar dependências e versionar a matriz.
3. Modularizar carregamento e componentes; criar página de trilhas, filtros e estados vazios sem afetar estudos existentes.
4. Curar um lote piloto por disciplina, validar links, metadados e adequação; medir lacunas reais.
5. Expandir por prioridade comprovada e pré-requisitos até cobrir todos os assuntos do edital verificado.
6. Integrar cada aula e vídeo ao banco, diagnóstico, revisão e planejador, com progresso separado e sem contagem artificial de XP.
7. Consolidar provas reais por edição e versão; acrescentar resoluções individuais verificadas por lote.
8. Revalidar periodicamente links, restrições de incorporação e atualização do edital. Substituir vídeos indisponíveis sem apagar o progresso.

## Estado desta rodada

- Registro estratégico e estrutura inicial de módulos: implementados.
- Conferência primária do edital e curadoria audiovisual: pendentes.
- Nenhum vídeo real foi cadastrado nesta rodada.
- Interface das trilhas, player e progresso audiovisual: pendentes.
- Migrações 3 e 4 no D1: dependem de confirmação da aplicação no ambiente existente.
- Últimos testes confirmados antes desta rodada: commit `0cf35902` aprovado; a nova execução deve ser verificada separadamente.

### Segurança da conta — atualização

Alteração de senha autenticada, revogação de todas as sessões ao alterar a senha e consulta/encerramento das demais sessões: código implementado, validação automatizada e implantação pendentes nesta rodada. Não requer migração adicional. A exclusão definitiva permanece pendente.

### Trilhas audiovisuais — interface inicial

A página Videoaulas e seu módulo JavaScript independente (`assets/video-trails.mjs`) foram implementados, com carregamento sob demanda, pesquisa, filtros, indicadores de cobertura, links de aula escrita e de treino por assunto. Somente vídeos com estado verificado e metadados válidos serão exibidos. O catálogo continua sem vídeos; conferência do edital, curadoria, progresso audiovisual e player incorporado permanecem pendentes. Testes da segurança da conta (`54f5b16`) aprovados antes desta rodada.

### Auditoria curricular — primeira conferência documental

Em 04/12/2026 foi localizada a confirmação institucional do Edital 082/2026 e a página do processo no sistema de seleção. O PDF primário não ficou acessível; foi inspecionada visualmente a cópia da republicação (páginas físicas 67–69). Os 13 módulos de Português, Literatura e Inglês receberam objetivos didáticos preliminares, rastreáveis às páginas. Etiquetas do banco permanecem intactas. Os seis grupos restantes e a lista de obras do Anexo III precisam de conferência. Objetivo não equivale a vídeo verificado. Testes da interface inicial (`b0bff77`) aprovados.

### Auditoria curricular — Humanas e Matemática

Conferência visual das páginas físicas 72–77 da cópia da republicação em 04/12/2026. Mais 22 módulos receberam objetivos de aprendizagem, totalizando 35 módulos e 80 objetivos preliminares em seis grupos. A numeração e os vínculos anteriores foram preservados. O item 1.3 de Lógica Matemática aparece truncado no PDF consultado e permanece pendente de confirmação. A cobertura audiovisual segue em zero; Física, Química, Biologia e as obras literárias ainda precisam de revisão. Testes do commit `13f5cc9` aprovados antes desta intervenção.

### Auditoria curricular — Ciências da Natureza

Conferência visual das páginas físicas 78–84 da [cópia da republicação](https://blog.pensarcursos.com.br/wp-content/uploads/2026/10/edital-082-2026-Republicacao.pdf) em 04/12/2026. Os 20 módulos restantes receberam objetivos, totalizando 55 módulos e 146 objetivos preliminares em nove grupos. A fisiologia vegetal aparece de modo amplo, sem menção explícita a fitormônios; o título de relatividade não detalha o assunto. Ambos são sinalizados na interface, sem inferência de obrigatoriedade. A validação da fonte primária, a conferência da lista de obras e o cruzamento exaustivo de subitens continuam pendentes. Nenhum vídeo foi cadastrado. Testes do commit `2ec95c7` aprovados antes desta intervenção.

### Sequência pedagógica e leitura literária

Todos os 55 módulos receberam pré-requisitos sugeridos (decisão pedagógica, não exigência do edital), com ordenação topológica e detecção de ciclos. As dez obras indicadas no Anexo III foram catalogadas a partir da página física 87 da republicação, sem reprodução de conteúdo das obras. A interface exibe a lista e os pré-requisitos. A confirmação do PDF primário e a curadoria de vídeos continuam pendentes. Testes de `f003498` aprovados.

### Curadoria audiovisual — lote piloto de Matemática

Em 04/12/2026, quatro videoaulas gratuitas tiveram páginas do YouTube identificadas e duração aproximada corroborada por páginas de referência. Foram associadas a conjuntos numéricos, razão e proporção, porcentagem e trigonometria no triângulo retângulo. Estado `verified` nesta rodada significa conferência de metadados públicos, não revisão integral do conteúdo. `verificationLevel`, `durationApproximate`, `metadataSourceUrl` e `scopeNote` explicitam essa limitação. Não contabilizar estas quatro aulas como cobertura completa dos 146 objetivos. As demais lacunas permanecem abertas. Testes do commit `cc0c271` aprovados. Próxima prioridade: ampliar a curadoria e criar acompanhamento local de progresso audiovisual.

### Progresso audiovisual e reprodução opcional

Implementados player oficial do YouTube com carregamento sob demanda, domínio de privacidade aprimorada, sem reprodução automática solicitada pela plataforma e alternativa de link externo; marcação manual reversível, contagem de vídeos distintos e armazenamento local isolado por conta. A conclusão não altera XP nem representa domínio curricular. O backup inclui o progresso audiovisual; registros de vídeos retirados do catálogo são preservados, sem contar como disponíveis. Sincronização na nuvem e validação do player em navegador real continuam pendentes. Testes de `3493fcb` aprovados antes da intervenção.

### Recomendações audiovisuais por desempenho

Implementadas recomendações no painel Desempenho: associação exata entre disciplina/assunto do catálogo e questões do banco, prioridade abaixo de 70% com pelo menos três questões distintas, sinal inicial para amostras menores e exploração sem tentativas. Aulas principais já concluídas localmente saem das sugestões; vídeos repetidos são deduplicados. Assuntos prioritários sem vídeo são listados como lacunas. As respostas oficiais e o XP permanecem fora deste algoritmo; não se atribui incidência histórica nem domínio. A recomendação abre a trilha já filtrada. A integração ao planejador, o catálogo mais amplo e a sincronização em nuvem seguem pendentes. Testes de `539f8b0` aprovados antes desta intervenção.

### Curadoria audiovisual — segundo lote

Confirmada a aprovação dos testes do commit `5070768`. Em 04/12/2026, foram cadastradas cinco novas aulas com metadados públicos confirmados: citologia, genética, ecologia, tabela periódica e reforço breve de progressão aritmética. As referências de duração são aproximadas; não houve revisão integral do conteúdo nem teste de reprodução. Três candidatos de Física têm links e referências de conteúdo, mas o acesso direto não foi confirmado, por isso permanecem `pending`, invisíveis na interface. Catálogo: 9 vídeos com metadados conferidos, 8 assuntos com aula principal e 3 candidatos pendentes. A seleção de uma aula não comprova cobertura de todos os objetivos nem incidência na UNEB.

### Curadoria audiovisual — Física e Química

Testes do commit `b136a8a` aprovados. Foram incluídas sete novas aulas com metadados públicos do YouTube: quatro de Física (dinâmica, termologia, óptica e eletricidade), duas de ligações químicas e uma de misturas. As quatro durações de Física foram obtidas da listagem do canal; as três de Química ainda não foram confirmadas e são registradas como `null`, exibidas como duração não confirmada. A validação do catálogo e os testes foram ajustados para distinguir duração desconhecida de duração inválida. Os três candidatos anteriores de Física permanecem pendentes. Total: 16 vídeos com metadados conferidos, 14 assuntos com aula principal. Não houve teste de reprodução nem revisão integral; as aulas são predominantemente introdutórias.

### Curadoria audiovisual — Linguagens e Humanas

Testes do commit `6d8d89c` aprovados. Em 04/12/2026 foram incluídos 11 vídeos com identificação pública e metadados, incluindo funções e figuras de linguagem, interpretação, prosa romântica, estratégias de leitura em inglês, Revolução Industrial, revisão de História Geral, cartografia e climatologia. Duração desconhecida permanece `null`; o material de revisão ou exercícios não substitui aula principal. Dois candidatos sobre Independência da Bahia e falsos cognatos aguardam confirmação do acesso direto ao vídeo. Total: 27 vídeos com metadados conferidos, 21 assuntos com aula principal, 5 candidatos pendentes. A revisão integral e teste de reprodução não foram realizados.

### Biblioteca audiovisual das obras indicadas

Testes do commit `da44bef` aprovados. A lista foi reconferida visualmente na página física 87 da cópia da republicação. Quatro vídeos com metadados públicos foram associados a Olhos d’água, Torto Arado, Contos indígenas brasileiros e Niketche; dois são análises principais e dois recursos complementares. Nenhum conteúdo integral das obras foi reproduzido. A interface reaproveita o player sob demanda e o progresso manual, com métricas literárias separadas da cobertura curricular. A conclusão de vídeo não significa leitura da obra. A reprodução e a revisão integral dos vídeos continuam pendentes, e a fonte primária do edital não foi validada. As seis obras restantes permanecem sem vídeo cadastrado.

### Curadoria literária — segundo lote

Testes do commit `e7ecd4c` aprovados. Em 04/12/2026 foram adicionados quatro recursos literários com metadados públicos: análise institucional de Torto Arado pela UESB, reforço interdisciplinar da mesma obra, comentário de um conto de Cadernos Negros 32 e análise de Capitães da Areia. A reprodução não foi testada; alguns acessos diretos falharam na consulta, portanto os registros representam confirmação de metadados, não garantia de disponibilidade. Total: 8 vídeos literários em 6 obras, 4 obras com análise principal. Foi registrado o projeto oficial Terças Literárias (PROGRAD UNEB, Vestibular 2025) como fonte de descoberta, com anúncio da SEC e canal oficial, sem contabilizar links de canal como aulas. As gravações individuais ainda precisam de identificação. A fonte primária do edital 2027 e as análises integrais seguem pendentes.

### Sincronização audiovisual — fundação no servidor

Testes de `5b34bdd` aprovados. Criados `migration_part5.sql` e `/api/video-progress` (GET/POST autenticados). Registro por usuário e ID de vídeo, incluindo desmarcações persistentes; controle de versão, repetição idempotente, rejeição de IDs não liberados e conflito explícito. Não afeta XP ou questões. A migração no D1 de produção e a interface de sincronização ainda estão pendentes; os dados locais existentes continuam intactos.

### Sincronização audiovisual — interface e comparação explícita

Testes de `161d9ff` aprovados. A seção Videoaulas oferece consulta à nuvem sob demanda, comparação de registros locais com remotos e decisão por vídeo (enviar local ou usar nuvem). Ausência de registro não é inferida como desmarcação deliberada. Antes de aplicar uma escolha, o cliente consulta novamente a versão e o estado local; POST usa controle de versão do servidor. Mudança de conta ou navegação invalida a resposta da interface, erros e conflitos não causam sobrescrita automática. O progresso de vídeos retirados continua preservado localmente. A migração 5 no D1 de produção e o teste real entre dispositivos seguem pendentes. Não foi implementada sincronização automática nem fila offline nesta etapa.

### Resoluções em vídeo das questões oficiais — estrutura e validação

Testes do commit `8e01a81` aprovados. Cadastradas identidades exatas dos dez cadernos existentes (425 questões, 204 gabaritos registrados). O módulo `assets/official-resolutions.mjs` valida edição/dia, versão, URL oficial, número, gabarito registrado, ID do YouTube, evidência de correspondência e data de conferência. A interface do acervo mostra links individuais e a contagem de resoluções. Questões anuladas, sem gabarito oficial e registros pendentes não recebem links validados. O catálogo permanece sem resoluções reais nesta rodada: nenhuma associação foi inventada. A próxima etapa é curadoria individual com conferência documental e expansão dos gabaritos. Nenhuma mudança no D1.

### Auditoria das fontes de gabarito — edições 2024 a 2026

Testes de `59c1037` aprovados. As publicações oficiais indexadas confirmaram os seis links individuais definitivos (2024: 1/0 e 2/0; 2025: 14/0 e 15/0; 2026: 61/0 e 62/0). As páginas de publicação, os PDFs e as tabelas individuais não puderam ser reabertos nesta consulta; nenhuma nova letra foi registrada. O campo `answerKeyAudit` preserva publicação, data, link individual e limitação de acesso. A folha de respostas exibe cobertura por caderno, fonte do anúncio e tradução de rótulos. Totais existentes: 204 letras registradas, 207 pendentes, 14 anuladas. Os 204 registros anteriores não foram revalidados integralmente nesta rodada. As resoluções exatas continuam sem associações reais.

### Primeiras resoluções oficiais — Matemática UNEB 2024

Testes de `9cb9de7` aprovados. Em 04/12/2026 a consulta aos trechos indexados das páginas 3–5 do espelho oficial retificado revelou as anulações de Q7 e Q14; corrigidos acervo, indicadores comparativos e testes (202 letras registradas, 207 pendentes, 16 anuladas, 425 questões). Os 13 itens válidos de Matemática desse caderno foram associados a dois vídeos públicos: Aruã Dias (Q1) e João Matos (Q2–6, Q8–13, Q15), com capítulos e identidade confrontados com as descrições públicas e trechos oficiais indexados. A versão integral do PDF não abriu nesta consulta; não houve reprodução nem revisão da solução falada. Não foram copiados enunciados ou alternativas. A validação refere-se à identidade das questões, não à qualidade da explicação. As questões anuladas não recebem links.

### Curadoria de resoluções — UNEB 2023, Matemática

Testes de `24a2e8c` aprovados. Em 04/12/2026, a descrição pública da aula `nU7YG4SM3q8` (ATUAL CURSO DE MATEMÁTICA, publicada em 14/01/2023) permitiu identificar 12 capítulos compatíveis com os temas catalogados das questões válidas de Matemática do segundo dia. As três questões anuladas (3, 12 e 14) ficaram fora da seleção. O caderno oficial Prova 2 e seu gabarito definitivo não abriram nesta consulta; por isso todos os 12 registros são candidatos `pending` com `chapter-metadata`, sem letra inferida, e sem links liberados. O contador de candidatos é separado das resoluções identificadas e ignora duplicatas. A confirmação do vídeo de 2024 de João Matos pelo índice público não equivale à reconferência dos seus capítulos; o PDF retificado e os vídeos diretamente não abriram nesta rodada. As 13 associações anteriores não foram alteradas.

### Curadoria audiovisual — aprofundamento em Natureza

Testes do commit `3ed976d` aprovados. Consulta pública em 04/12/2026 identificou dez recursos de Física, Química e Biologia (nove novos registros e um candidato anterior de Ondulatória promovido após corroboração de metadados). Foram contemplados oito novos assuntos com aula principal: cinemática, ondulatória, propagação de calor, pH, equilíbrio químico, fotossíntese, divisão celular e fisiologia vegetal. Fontes incluem páginas indexadas do YouTube, referências educacionais e índices secundários; `playbackVerified:false` explicita que reprodução e revisão integral não foram testadas. Duração desconhecida fica `null`. O candidato anterior de movimento uniforme permanece pendente, distinto da nova introdução à Cinemática. Cobertura curricular: 29/123 assuntos com aula principal e 37 vídeos com metadados identificados; não equivale à cobertura integral dos objetivos do edital. Não houve alteração nos gabaritos ou resoluções oficiais.

### Curadoria audiovisual — Matemática, fundamentos recorrentes

Testes do commit `ae1da11` aprovados. Em 04/12/2026, adicionados nove recursos sobre progressões, função afim, função quadrática e vértice, princípio fundamental da contagem, arranjos, probabilidade, áreas, perímetros e volumes. As referências vieram de metadados públicos do YouTube e fontes educacionais secundárias, incluindo fontes explícitas para três durações; as demais permanecem desconhecidas (`null`). A aula de PA e PG foi selecionada como entrada do tópico, não como cobertura integral. As três aulas de geometria têm escopos distintos. Nenhuma revisão integral ou teste de reprodução foi realizado; `playbackVerified:false` em todos os novos registros. Matemática: 10/19 tópicos com aula principal; geral: 35/123 e 46 videoaulas curriculares. Mantidos os gabaritos e resoluções oficiais sem alteração.

### Curadoria audiovisual — lacunas iniciais de Matemática

Testes de `e6be8d1` aprovados. Pesquisa pública em 04/12/2026 identificou dez recursos, nove principais e um de exercícios, para lógica, MMC, equações, distância no plano, juros, porcentagem sucessiva, estatística, sistemas lineares e trigonometria. Links e metadados obtidos de resultados do YouTube e referências educacionais; duração total e reprodução não verificadas, registradas como `null` e `playbackVerified:false`. Matemática possui 19/19 tópicos com ao menos uma aula principal; essa métrica não prova cobertura integral de cada objetivo. Geral: 44/123 tópicos, 56 recursos curriculares. Próximas prioridades: Natureza, aprofundamento por objetivo e auditoria de disponibilidade. Não houve alteração em provas ou gabaritos.

### Curadoria audiovisual — segundo aprofundamento de Natureza

Testes de `dec1b60` aprovados. Pesquisa pública em 04/12/2026 identificou 15 novos recursos (11 principais e quatro complementares), com IDs e fontes explícitos, incluindo trabalho educacional publicado pela ABQ, materiais indicados pela SME de Goiânia, metadados do YouTube e referências secundárias. Duração confirmada documentalmente apenas para o vídeo de Paulo Valim (18 min e 51 s, conforme estudo da ABQ); demais durações permanecem `null`. Reprodução atual e revisão integral não testadas, `playbackVerified:false`. Os tópicos genéricos Física e Biologia e Física moderna e nuclear permanecem sem aula principal; não preencher categorias amplas apenas para atingir 100%. Cobertura inicial: 55/123 tópicos, 71 vídeos curriculares. Química: 10/10 tópicos com entrada principal; a cobertura de objetivos específicos permanece incompleta. Não houve alteração no acervo oficial.

### Curadoria audiovisual — Linguagens, primeiro lote de expansão

Testes de `dcbfd89` aprovados. Em 04/12/2026, adicionados 11 recursos (nove principais e dois complementares), com fontes públicas identificadas: interpretação, tipologia, crase, conjunções, semântica, variação linguística, intertextualidade, Realismo e primeira geração modernista. Fontes diretas do YouTube e referências secundárias identificadas por URL; recurso de semântica com Libras e LSE e indicação da SME de Goiânia para variação linguística. Durações não confirmadas (`null`); reprodução e revisão integral não testadas (`playbackVerified:false`). Os recursos principais representam entradas nos tópicos, não a cobertura integral de objetivos. Total curricular: 82 vídeos, 64/123 assuntos com aula principal. Não houve alterações no acervo oficial.

### Curadoria audiovisual — lacunas de Português e Literatura

Testes de `95ba1fe` aprovados. Adicionados seis vídeos curriculares de Noslen (inferência, referenciação, sintaxe, verbos, conjugação e prosa de 1930), um fragmento de análise de Capitães da Areia de Altemir e vínculo à análise de Brasil Escola previamente cadastrada. A fonte Unoesc, página 122, foi inspecionada visualmente para identificar título e ID de Pressupostos e Subentendidos; a abertura direta falhou. A página direta do vídeo anteriormente cadastrado de Brasil Escola também não abriu nesta consulta, fato registrado no escopo do vínculo curricular. Os recursos compartilhados têm deduplicação por YouTube ID no progresso. A contagem curricular e literária usa IDs únicos separadamente; a união evita dupla contagem. Ajustados rótulos de cobertura para deixar explícito que se trata de aula inicial e metadados, não revisão integral. Português 13/13, Literatura 5/5; geral 70/123. Total: 90 vídeos curriculares únicos, 9 literários únicos, 97 IDs distintos na união. Nenhuma revisão integral ou teste de reprodução; gabaritos e resoluções oficiais inalterados.

### Organização da sala de aula e sequências didáticas — 04/12/2026

A prioridade atual é a qualidade da experiência de estudo, antes da expansão indiscriminada do catálogo. Implementada sala de aula responsiva, navegação anterior/próxima, retomada local por conta, progresso deduplicado por vídeo e acesso às questões existentes. Mantidos os IDs e o progresso anteriores. Os 55 módulos possuem lessonPlan explícito, com 216 posições (186 vídeos curriculares distintos); a ordem foi ajustada manualmente em 26 módulos, e os demais preservam a ordem curada, com separação de teoria/aprofundamento, revisão e exercícios resolvidos. A lista de prática por assunto usa os vínculos atuais de questões, sem prometer que sejam oficiais ou suficientes. Novos vídeos liberados fora de lessonPlan permanecem acessíveis por fallback; vídeos suspensos são omitidos. O catálogo possui 209 IDs curriculares registrados, 186 aprovados pelo filtro e 123/123 assuntos com aula inicial; auditoria tem 28/70 lacunas com vínculos parciais, 42 aguardando revisão específica e nenhuma confirmada integralmente. Estratégia: priorizar playlists de professores como Samuel Cunha e Marcelão, revisar por objetivos, evitar redundância, preservar identidade visual própria, incluir questões de fixação e resoluções oficiais verificadas. Próximos passos: testes de navegação e dados, validação visual em desktop/mobile, organização de trilhas por disciplina e avaliação de aprendizagem; sem afirmar cobertura integral ou reprodução testada.

### Central de cursos, avaliações e anotações — 04/12/2026

Central de cursos com nove disciplinas e 55 módulos, progresso deduplicado e navegação à sala de aula. Avaliações formativas locais em todos os módulos: 22 com 5–10 questões textuais, 33 treinos curtos; 240 posições de questões, com compartilhamentos. Não equivalem à cobertura integral, não alteram XP e não incluem imagens nesta versão. Caderno pessoal por videoaula e conta, com salvamento local imediato, limite de 8.000 caracteres, indicação de aulas anotadas, tratamento de armazenamento inválido e conflitos entre abas, sem sincronização de notas. Em caso de falha de gravação, o rascunho permanece apenas na sessão aberta. Próximos passos: favoritos, índice de anotações e revisão personalizada; ampliar recursos de revisão, avaliações e resoluções oficiais; validar interface publicada e persistência em navegador real.

### Biblioteca pessoal — 04/12/2026

Implementados favoritos por vídeo e conta, biblioteca de anotações e favoritos com busca por título, assunto, disciplina e texto das notas, filtro por coleção, status de conclusão e acesso à aula exata. Indexação deduplicada dos vídeos curriculares disponíveis, sem incluir vídeos exclusivos da seção literária nesta versão. Registros locais não sincronizados, sem alteração do XP. Próxima etapa: revisão personalizada e recomendações baseadas em resultados das avaliações, com expansão do banco de questões e cobertura das lacunas.

### Revisão personalizada — 04/12/2026

Central de revisão por erros na última avaliação de cada módulo. Novos resultados guardam respostas, identificadores e revisões das questões; recomendações recalculadas somente se a seleção atual corresponde ao registro. Resultados antigos sem respostas ou com seleção alterada pedem nova avaliação, sem inferir erros pela nota. Filtros por disciplina, acesso à aula exata, prática por assunto e retorno à avaliação. Dados locais, sem XP ou sincronização adicional. Próxima etapa: revisar a experiência de navegação e ampliar os recursos de revisão/exercícios dos módulos prioritários, com verificação de fontes e de reprodução no navegador.

### Revisão ativa dos erros — 04/12/2026

A central de revisão recomenda aulas com base em respostas da última avaliação válida por módulo. Novo treino permite refazer somente as questões erradas por assunto, com explicação após resposta e resultado separado. Rascunhos mantidos durante a sessão; seleção invalidada se a avaliação ou revisão da questão mudar. O treino não altera a nota original, XP, progresso ou registros persistentes. Para atualizar o diagnóstico, refazer a avaliação completa. Próximos passos: validar navegação e persistência no navegador, ampliar revisão e exercícios resolvidos por módulo e revisar fontes das aulas já cadastradas antes de liberar novos recursos.

### Curadoria de Física — 04/12/2026

Duas aulas de fenômenos ondulatórios incluídas com metadados identificados em resultados indexados do YouTube (sem confirmação de reprodução); cinco candidatos de cinemática e espelho plano mantidos pendentes devido à indisponibilidade da página direta nesta consulta. Ordem de ondulatória: conceitos iniciais, fenômenos, interferência. Total de 221 IDs curriculares registrados, 193 aprovados pelo filtro interno e 223 posições de aula nos 55 módulos. Auditoria mantém 31/70 lacunas com vínculos parciais e 39 aguardando revisão específica. Ondulatória pertence ao pré-requisito de óptica; a lacuna 17 permanece pendente para não confundir vínculo de módulo com cobertura. Próxima etapa: validar candidatos, complementar óptica e ampliar exercícios resolvidos, além de validar os metadados já cadastrados.

### Óptica — 04/12/2026

Duas revisões do Professor Boaro com títulos e autoria localizados no índice do YouTube: espelho plano (gro868gV1CU) e revisão geral ENEM 2022 (87dbt1tJ-wY). Refração e dispersão (gvUfJXHybIY) e campo visual (WDDJsiN-_aY) permanecem candidatos, com fontes secundárias e página direta inacessível nesta consulta. Não houve teste de reprodução. Lacuna 17 passa a vínculo parcial por espelho plano, sem presumir cobertura de prismas, refração ou lentes. Catálogo: 224 IDs registrados, 195 aprovados pelo filtro interno, 225 posições. Auditoria: 32/70 grupos com vínculos parciais, 38 aguardando revisão. Priorizar revisões e resolução de exercícios em vídeo, sem classificar aulas mistas como exclusivamente de exercícios. A verificação retrospectiva de todos os recursos já cadastrados continua necessária.

### Fixação e gráficos — 04/12/2026

Gráficos de MU/MUV (Professor Boaro, NuIKXgcBBnY) inseridos após MUV; exercícios de primeira lei de Mendel (Paulo Jubilut, LVrX8vYrODU) na etapa de exercícios do módulo de genética. Metadados corroborados por resultados públicos do YouTube; reprodução não testada. Candidato HRiAwJJ_nfU de estequiometria identificado pelo Blog do Enem, mantido pendente por falha de abertura direta. Catálogo: 227 IDs, 197 liberados pelo filtro interno, 227 posições. Quatro módulos possuem exercícios em vídeo e 12 revisão em vídeo. A auditoria mantém 32 grupos parcialmente vinculados, com dois vínculos adicionais nos grupos já identificados. Verificação retrospectiva de fontes anteriores permanece necessária.

### Sequências de Química — 04/12/2026

Canal oficial do Marcelão (https://www.youtube.com/channel/UCHqTiCfWd6NCeXuRrD8ODAA) consultado como referência de organização das séries. Três vídeos com IDs e descrições localizados nos resultados indexados do YouTube foram incluídos: interações intermoleculares, propriedades físicas e introdução às funções inorgânicas. Geometria molecular e tabela periódica do mesmo extensivo registradas como candidatas, sem confirmação direta. Cinco candidatos anteriores não puderam ser abertos nesta consulta e permanecem pendentes. Orientações de sequência e retomada dos recursos compartilhados adicionadas aos módulos; IDs, progresso e vínculos de questões mantidos. Catálogo: 232 vídeos distintos registrados, 200 liberados pelo filtro interno, 231 posições; Química: 28 vídeos liberados. Auditoria: 34/70 lacunas com vínculos parciais, 36 aguardando revisão. Metadados anteriores não foram revalidados integralmente; reprodução e disponibilidade de incorporação não testadas. Próximo passo: revisar soluções, estequiometria e exercícios, com fontes verificáveis.

### Soluções e estequiometria — 04/12/2026

Quatro vídeos com títulos, canais e datas identificados nos resultados públicos do YouTube: diluição e mistura de soluções (d-b3W5ELkzw), introdução ao cálculo estequiométrico em duas partes (cQUfUtHpuos, W6_yFulL4cs), rendimento (zk3Jlw7Fdbs). Sequências atualizadas nos módulos 1, 3 e 4, mantendo progresso deduplicado. O canal oficial do Marcelão confirma a existência das aulas 2 e 3 de Química II, mas não foi possível recuperar seus identificadores diretos com segurança; candidatos anteriores crUYW3QBqr8, 0S7yfvQzYg8 e HRiAwJJ_nfU permanecem pendentes por indisponibilidade de consulta direta. Não houve teste de reprodução. Total: 236 IDs registrados, 204 liberados pelo filtro interno, 236 posições de aula, 32 vídeos distintos de Química. Auditoria permanece em 34/70 lacunas com vínculos parciais. Nenhum novo vídeo foi classificado como exclusivamente de exercícios sem confirmação. Próximo passo: melhorar a organização interna por capítulos e distinguir aulas novas das retomadas compartilhadas, além de ampliar exercícios e verificar retrospectivamente o acervo.

### Capítulos temáticos — 04/12/2026

Divisão editorial de 15 módulos extensos em 48 capítulos, cobrindo 120 posições de aulas, preservando a sequência previamente definida e os IDs. Os demais módulos mantêm agrupamento por etapa, com fallback para novos vídeos ainda sem capítulo. Cada capítulo recolhível mostra progresso derivado das conclusões existentes e abre ao selecionar uma aula. Identificação de 29 vídeos compartilhados entre módulos, com progresso e anotações únicos por ID. Cartões dos módulos exibem a quantidade de capítulos editoriais. Validação estrutural: correspondência integral entre capítulos e sequências, sem perda ou duplicação interna; não implica validação pedagógica integral, reprodução ou teste visual no navegador. Próxima etapa: distinguir claramente as retomadas dos conteúdos inéditos na navegação e validar a experiência real de uso; posteriormente ampliar os recursos de revisão e resolução.

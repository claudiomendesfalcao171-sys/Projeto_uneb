# Planejamento do Rota UNEB

O objetivo é preparar para a prova objetiva da UNEB com questões oficiais, treino complementar, trilhas gratuitas e progresso confiável. As fontes de cobertura são `matriz_edital.json`, `auditoria_lacunas_curriculares.json` e `prioridades_lacunas_curriculares.json`. Os arquivos de conteúdo e o histórico Git preservam os detalhes das rodadas anteriores.

## Prioridade atual — organização visual

O redesenho segue uma identidade própria do Rota UNEB. O padrão da plataforma combina navegação lateral no desktop, atalhos no celular, uma ação de estudo em destaque e cartões por área ou disciplina. Cada fase deve preservar as rotas, a acessibilidade por teclado e o progresso dos estudantes.

1. Estrutura compartilhada, painel, cursos e acervo redesenhados na primeira entrega. Conferir buscas, filtros, retorno de foco e ausência de rolagem horizontal.
2. A segunda entrega organiza o banco em filtros e resumo do treino, inclui um índice navegável nas aulas e separa o simulado personalizado dos dois dias no formato UNEB. O plano destaca minutos previstos e tarefas concluídas por data. Critérios de integração: verificar a seleção e os estados vazios, a persistência, a navegação por teclado e as larguras de 320 a 1440 px. Os PRs registram as evidências e a publicação de cada fase.
3. A terceira entrega cobre foco, contraste e texto ampliado na tela de acesso, nas revisões, nos cartões e no desempenho. Conferir estados vazios, com histórico e com textos longos. A publicação de cada entrega fica registrada no PR e no manifesto do Cloudflare.
4. O piloto cobre os quatro objetivos da seção 5 com teoria, exemplos, revisão e prática escrita. A sala de videoaulas mostra esses objetivos e os metadados conferidos no player. A próxima etapa é confirmar a reprodução e revisar os exemplos dos vídeos, com atenção à recuperação de bases percentuais e à demonstração dos dois regimes de juros. [Piloto de proporcionalidade e finanças](PILOTO-MATEMATICA.md)

| Prioridade | Entrega | Critério de conclusão |
|---|---|---|
| P0 | Corrigir Videoaulas e controlar a integração | Catálogo e sala de aula carregam. Uma aula principal por assunto. Capítulos e IDs preservados. Suíte automatizada e teste no navegador aprovados. Branch protegida por PR e checks obrigatórios. |
| P1 | Tornar o deploy verificável e reversível | Prévia Pages com D1 isolado, migrações testadas em instalação e atualização, smoke tests de conta e estudo, SHA publicado identificável e rollback documentado. |
| P1 | Preservar progresso entre dispositivos | Validar a sincronização explícita do acervo na prévia hospedada, automatizar conflitos resolvíveis de vídeo e validar o ciclo de exportação e restauração das folhas e planejar a recuperação dos demais dados locais. |
| P1 | Validar um piloto pedagógico | Confirmar edital e obras na fonte primária. Para objetivos escolhidos, conferir teoria, exemplo, prática e revisão. Medir cobertura por objetivo e registrar as lacunas. |
| P2 | Expandir acervo, curadoria e diagnóstico | Conferir gabarito final e versão por caderno. Vincular resoluções exatas, priorizar assuntos pela evidência histórica disponível e testar recomendações com amostras suficientes. |
| P2 | Reduzir custo de manutenção | Modularizar por fluxo coberto pelos testes, concluir recuperação e exclusão de conta, revisar retenção e validar acessibilidade e desempenho em celular. |

## Estado histórico da rodada inicial (preservado para rastreabilidade)

- A regressão surgiu em `7f7a366`: o assunto de Dinâmica recebeu duas aulas principais verificadas. O recurso de Stevin passa a reforço, mantendo o vínculo com o módulo e o capítulo. O carregador identifica o assunto, o ID ou os IDs de vídeo e a regra violada.
- As referências de ensino corroboram o escopo introdutório de [Dinâmica](https://cesecmvb.webnode.page/estudos-orientados/ensino-medio/fisica-medio/), a indicação de [Stevin pela EEAA](https://www.eeaaonline.net/base-comum/f%C3%ADsica/profa-iara/1%C2%BA-ano) e o tema geral de [Estática e hidrostática no Colégio Belo Futuro](https://sites.google.com/colegiobelofuturo.com.br/projetoenem/roteiro-de-estudos/semana-10). A consulta direta ao YouTube ficou indisponível nesta rodada. Canal e duração dos dois recursos de hidrostática, reprodução dos três vídeos e presença de exercícios no vídeo de revisão seguem pendentes.
- A suíte local com Node 22 aprovou 285 testes. O Chromium confirmou catálogo, sala, capítulo de Stevin, persistência da conclusão após recarregar e acesso ao banco de questões em 1440 e 390 px. O teste também revelou e cobriu uma chamada prematura aos filtros do banco fora da tela de questões.
- A proteção da `main` permanece pendente até confirmação da regra no GitHub. O PR e os resultados de CI registram a evidência da correção.
- As migrações, o binding e o SHA de produção continuam sem confirmação. A sincronização do acervo usa a API existente e depende da tabela da migração 3. O backup permite restaurar as folhas do acervo oficial na interface em validação. Os demais dados ainda aguardam importação.
- Os 55 módulos e 146 objetivos são um mapeamento preliminar. A contagem de aulas cadastradas mede disponibilidade no catálogo. A avaliação de cobertura exige conferir o conteúdo contra cada objetivo e a fonte primária.

**Prioridade histórica:** configurar a barreira de integração e a prévia isolada.

## Infraestrutura de prévia

- O trabalho de prévia segue em branch dependente do PR #1 para preservar seu progresso e facilitar revisão separada. O gate da `main` e o check do Pages do PR #1 são verificados antes de promover a correção.
- O ambiente local usa Pages Functions e D1 descartável. Foram adicionados testes para banco novo, migrações com dados legados fictícios, verificação da versão e rotas de conta e progresso no emulador.
- Pendências remotas: confirmar binding da prévia separado de produção, aplicar esquema à prévia hospedada, ativar o comando de build que emite o manifesto, incluir `preview-d1` nos checks exigidos e executar o smoke test contra a publicação com o SHA esperado.

## Sincronização do acervo

- Implementada comparação por edição, dia, questão e campo. A escolha é explícita, preserva a folha local em caso de erro e verifica versão e conta antes de gravar. A exportação mantém o formato atual.
- Validar a integração no Pages com D1 de prévia quando o binding estiver disponível. A publicação continua condicionada aos critérios de proteção e validação dos PRs anteriores.

## Restauração das folhas oficiais

- O importador lê o backup versão 1 da conta conectada, compara os campos com o acervo atual e preenche os registros ausentes após confirmação. Se o dispositivo mudar entre a revisão e a confirmação, a interface recalcula a comparação.
- O teste em navegador exporta o arquivo em um contexto e restaura em outro, preservando campos existentes. A importação é local e não exige migração. A reversão do recurso é feita na interface, preservando a chave de armazenamento usada pelo acervo.
- Os demais dados do backup ainda aguardam importação. A publicação hospedada permanece sujeita à proteção da branch e à validação com D1 isolado.

## Consolidação — 05/12/2026

Este estado prevalece sobre as pendências históricas acima. PRs #1 a #5 integrados na main (SHA `7b6519a11c605b55786540cf88e84ea0d0a19e2f`). Ruleset 28823343 exige PR, base atualizada e os checks security-and-syntax, browser-videoaulas e preview-d1; bloqueia exclusão e force push. O mantenedor configurou o D1 separado de Preview, inicializou as dez tabelas e confirmou persistência em conta fictícia. Não houve alteração remota do banco de produção nesta rodada. A publicação do PR #5 foi aprovada pelo Cloudflare; smoke test do SHA e verificação independente de produção continuam pendentes. Não confundir aprovação de CI com revisão didática ou reprodução de vídeos.

**Próxima prioridade:** auditar a matriz preliminar de 146 objetivos, expandir o piloto de Matemática com fontes primárias e registrar lacunas por objetivo; preservar IDs, inglês como única língua estrangeira e redação fora do escopo. A recuperação dos demais dados locais, curadoria audiovisual e diagnóstico histórico continuam pendentes.

## Publicação de 06/12/2026

- O PR #13 atualizou as ações da CI. O PR #8 reuniu a ampliação do piloto de Matemática, com cinco questões autorais de Trigonometria e quatro exercícios de revisão. O PR #14 padronizou mensagens de estudo e orientações de sincronização.
- O commit `3ffc51f83f5635276124ab9d28a04be79c45cb19` da `main` passou pelos três checks obrigatórios. O check do Cloudflare Pages também registrou sucesso. A integração dispensou migração do D1. [Execução da CI](https://github.com/claudiomendesfalcao171-sys/Projeto_uneb/actions/runs/47621209516)
- A consulta inicial ao manifesto recebeu HTTP 403. Nesta rodada, o site oficial serviu o SHA `87251de81f35a72bf1a0aff01e41cfb589d9d795` depois da integração dos PRs #17, #18 e #19. O smoke test verificou os hashes publicados e a resposta anônima da API. O Chromium verificou a tela de acesso e os fluxos de estudo com sessão fictícia e gravações bloqueadas.
- A cobertura curricular acrescentada ao piloto permanece parcial até a conferência do edital e a revisão audiovisual. [Piloto de Matemática](PILOTO-MATEMATICA.md)

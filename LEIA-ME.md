# Rota UNEB

Plataforma de preparação objetiva para o vestibular da UNEB. A interface é em português, com inglês como língua estrangeira. O projeto usa Cloudflare Pages, Pages Functions e D1.

- `index.html` é a entrada da interface. `assets/` contém os módulos de aprendizagem.
- `functions/api/[[path]].js` implementa a API e requer um binding D1 chamado `DB`.
- Os JSONs da raiz contêm questões, aulas, matriz curricular, acervo oficial e catálogo audiovisual.
- [AGENTS.md](AGENTS.md) registra o protocolo permanente. [PLANEJAMENTO.md](PLANEJAMENTO.md) é a referência para status e prioridades.

## Navegação de estudo

No celular, a barra inferior dá acesso direto a Início, Aulas, Videoaulas e Questões. Abra **Mais** para acessar Simulados, Provas anteriores e as preferências de exibição. No PC, a barra lateral reúne todas as seções. No Banco de questões, disciplina, assunto, dificuldade e quantidade ficam à vista. Abra **Mais filtros** para buscar por texto ou filtrar por área, fonte e prioridade. Os filtros ficam disponíveis enquanto a sessão está aberta e podem ser restaurados com **Limpar filtros**. Com um simulado salvo, o painel inicial mostra o progresso e oferece a retomada direta. **Continue estudando** abre a última aula escrita ou videoaula selecionada nesta conta e neste navegador.

Na biblioteca **Aulas**, busque por título ou conceito com ou sem acentos. Use **Situação** para exibir pendentes ou concluídas. Área, disciplina, busca e situação são mantidas até o fim da sessão.

Em **Revisões**, o **Caderno de erros** mostra até 12 questões. O botão **Praticar questões que errei** seleciona até 10 do caderno completo.

Em **Videoaulas**, busque por assunto ou título no topo da tela e abra um resultado diretamente na sala de aula. A seção **Explorar catálogo completo** reúne objetivos, recursos e filtros por disponibilidade.

Em **Plano de estudos**, a tela abre nas tarefas de hoje quando a data está no calendário. Use **Semana** ou selecione um dia para consultar o mesmo plano. **Configurar plano** permite escolher a data de início, os dias disponíveis e o tempo de estudo antes de gerar um novo calendário.

## Verificação local com Node 22

```sh
BASE_SHA="$(git rev-parse origin/main)" node --test tests/*.test.mjs
npm --prefix tests/browser ci
cd tests/browser
npx playwright install chromium
npm test
```

Em Linux, use `npx playwright install --with-deps chromium` se faltarem bibliotecas do navegador. Com Chromium de sistema disponível, use `CHROMIUM_PATH=/caminho/do/chromium npm test`. O teste abre a interface real em servidor efêmero, com sessão fictícia e sem acesso ao D1 ou ao YouTube. Confere Videoaulas, Provas anteriores, navegação, treino e retomada de simulados, com cenários a 320, 390, 768 e 1440 px.

## Integração

1. Atualize as referências remotas e crie uma branch de trabalho a partir de `origin/main`.
2. Execute as verificações locais. Abra um PR para `main` com resultados, limitações e forma de reversão.
3. Exija os jobs `security-and-syntax`, `browser-videoaulas` e `preview-d1` do workflow **Automated checks** antes da integração. Atualize o PR com a base e repita a CI se a `main` mudar.
4. No GitHub, use **Settings → Rules → Rulesets** ou **Settings → Branches** para exigir PR, os três checks na base atualizada e bloquear force push e exclusão. Aplique a regra a administradores, sem exceção rotineira. Se os checks ainda não estiverem disponíveis na configuração, aguarde sua primeira execução no PR.
5. Se precisar reverter uma alteração já integrada, crie um PR de reversão e valide a revisão. Para incidentes em produção, confirme o último deploy estável no Cloudflare antes de selecionar um rollback. Preserve o D1.

A CI sozinha sinaliza falhas. O bloqueio de integração depende da regra efetivamente configurada no GitHub. Em 05/12/2026, a API confirmou o ruleset 28823343 ativo, com PR obrigatório, base atualizada, bloqueio de exclusão e force push e os três checks security-and-syntax, browser-videoaulas e preview-d1.

## Banco D1

Use `schema.sql` para banco novo. Em banco existente, confirme o estado do esquema e valide `migration_part1.sql` a `migration_part5.sql` em ambiente isolado antes de aplicar as pendências. As duas primeiras migrações dão suporte ao histórico de respostas, limites de autenticação e índices. As partes 3, 4 e 5 criam as tabelas do acervo oficial, do perfil opcional e do progresso audiovisual. Sem essas tabelas, as respectivas rotas indicam migração pendente. Antes de qualquer alteração remota, confirme o binding, o ambiente e a forma de recuperação.

## Prévia isolada e verificação pós-deploy

O job `preview-d1` exercita a aplicação com Pages Functions e D1 em armazenamento temporário local. Ele cria uma conta fictícia, verifica as rotas autenticadas de progresso e confirma o SHA servido. A suíte principal também testa atualização a partir do [esquema legado](tests/fixtures/legacy-schema.sql), preservação de dados de exemplo e reaplicação das cinco migrações. A origem do esquema inicial é o commit `27cb12d`.

```sh
npm --prefix tools/preview ci
npm --prefix tools/preview test
```

Para ativar a prévia hospedada, confirme no painel do Cloudflare que **Preview** tem um binding `DB` com identificador diferente do banco de **Production**. Use apenas dados fictícios. Confirme a disponibilidade sem custo antes de provisionar. Valide o esquema no D1 da prévia antes de executar cenários autenticados.

Para publicar o manifesto de versão, configure o comando de build do Pages como `node tools/preview/build.mjs` e o diretório de saída como `.pages-dist`. O script usa `CF_PAGES_COMMIT_SHA` quando o Pages fornece essa variável. Os arquivos públicos são montados em um diretório separado, com `functions/` na raiz do projeto para compilação pelo Pages. Valide primeiro em prévia. Ao ajustar os checks obrigatórios para a próxima etapa, mantenha `preview-d1` obrigatório (configuração confirmada em 05/12/2026).

Após o deploy, use o SHA do commit esperado no GitHub, independentemente do manifesto servido:

```sh
node tools/preview/smoke.mjs https://URL-DO-DEPLOY SHA-COMPLETO-DO-GITHUB
```

O smoke test é somente leitura. Ele confere o SHA, os hashes do HTML, das aulas escritas, do banco de questões e de dois arquivos de Videoaulas, além da resposta anônima da API. Faça os testes que gravam dados apenas no D1 isolado. Se a verificação falhar depois da publicação, confira o SHA anterior no Cloudflare e repita o teste nesse deploy antes de qualquer reversão. A configuração hospedada exige acesso ao painel ou à API do Cloudflare.


## Sincronizar cadernos oficiais

Em **Provas anteriores**, selecione a edição e o dia. Abra **Sincronizar este caderno** e clique em **Comparar com a nuvem**. Cada diferença mostra a resposta deste dispositivo e a da conta. Escolha qual registro manter. Um campo sem registro não apaga a resposta do outro dispositivo. Uma resposta limpa explicitamente aparece como **Em branco**.

O caderno pode continuar sendo preenchido no navegador quando a conexão estiver indisponível ou quando faltar a migração 3. Os campos deste dispositivo continuam disponíveis na exportação. Gabaritos oficiais verificados e questões anuladas ficam fora da sincronização. Se outro dispositivo gravar depois da comparação, o aplicativo atualiza os valores e pede uma nova escolha. A sincronização usa a API existente e não exige migração adicional.

## Restaurar folhas do acervo oficial

Em **Exportar dados**, selecione o JSON da mesma conta em **Restaurar folhas do acervo oficial**. Revise as contagens e confirme em **Importar campos faltantes**. A restauração usa o formato de backup versão 1 e preenche apenas campos sem registro. Preserva os registros locais, inclusive respostas deixadas em branco, e ignora questões indisponíveis, anuladas e gabaritos oficiais.

O processo grava somente neste navegador, sem enviar o arquivo à API. Para compartilhar os campos recuperados entre dispositivos, use separadamente a comparação com a nuvem no acervo. A restauração cobre respostas e gabaritos manuais das provas oficiais. Os demais dados do backup ainda não têm importação.

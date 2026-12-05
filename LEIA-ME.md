# Rota UNEB

Plataforma de preparação objetiva para o vestibular da UNEB. A interface é em português, com inglês como língua estrangeira. O projeto usa Cloudflare Pages, Pages Functions e D1.

- `index.html` é a entrada da interface. `assets/` contém os módulos de aprendizagem.
- `functions/api/[[path]].js` implementa a API e requer um binding D1 chamado `DB`.
- Os JSONs da raiz contêm questões, aulas, matriz curricular, acervo oficial e catálogo audiovisual.
- [AGENTS.md](AGENTS.md) registra o protocolo permanente. [PLANEJAMENTO.md](PLANEJAMENTO.md) é a referência para status e prioridades.

## Verificação local com Node 22

```sh
BASE_SHA="$(git rev-parse origin/main)" node --test tests/*.test.mjs
npm --prefix tests/browser ci
cd tests/browser
npx playwright install chromium
npm test
```

Em Linux, use `npx playwright install --with-deps chromium` se faltarem bibliotecas do navegador. Com Chromium de sistema disponível, use `CHROMIUM_PATH=/caminho/do/chromium npm test`. O teste abre a interface real em servidor efêmero, com sessão fictícia e sem acesso ao D1 ou ao YouTube. Confere a sala de aula e a persistência local em duas larguras de tela.

## Integração

1. Atualize as referências remotas e crie uma branch de trabalho a partir de `origin/main`.
2. Execute as verificações locais. Abra um PR para `main` com resultados, limitações e forma de reversão.
3. Exija os jobs `security-and-syntax` e `browser-videoaulas` do workflow **Automated checks** antes da integração. Atualize o PR com a base e repita a CI se a `main` mudar.
4. No GitHub, use **Settings → Rules → Rulesets** ou **Settings → Branches** para exigir PR, os dois checks na base atualizada e bloquear force push e exclusão. Aplique a regra a administradores, sem exceção rotineira. Se os checks ainda não estiverem disponíveis na configuração, aguarde sua primeira execução no PR.
5. Se precisar reverter uma alteração já integrada, crie um PR de reversão e valide a revisão. Para incidentes em produção, confirme o último deploy estável no Cloudflare antes de selecionar um rollback. Preserve o D1.

A CI sozinha sinaliza falhas. O bloqueio de integração depende da regra efetivamente configurada no GitHub. Na verificação desta rodada a API não mostrou rulesets, e a consulta de proteção retornou HTTP 403 para a integração.

## Banco D1

Use `schema.sql` para banco novo. Em banco existente, confirme o estado do esquema e valide `migration_part1.sql` a `migration_part5.sql` em ambiente isolado antes de aplicar as pendências. As duas primeiras migrações dão suporte ao histórico de respostas, limites de autenticação e índices. As partes 3, 4 e 5 criam as tabelas do acervo oficial, do perfil opcional e do progresso audiovisual. Sem essas tabelas, as respectivas rotas indicam migração pendente. Antes de qualquer alteração remota, confirme o binding, o ambiente e a forma de recuperação.

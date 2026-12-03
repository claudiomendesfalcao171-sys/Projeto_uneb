# Rota UNEB — Parte 1

## Arquivos incluídos
- `functions/api/[[path]].js`: API completa para Cloudflare Pages Functions.
- `index.html`: interface completa, atualizada para registrar respostas pelo servidor.
- `schema.sql`: schema completo recomendado para banco novo.
- `migration_part1.sql`: migração aditiva para banco D1 já existente.

## Instalação no repositório

1. Crie a pasta `functions/api/` na raiz do repositório.
2. Coloque `[[path]].js` dentro dela. O caminho final deve ser `functions/api/[[path]].js`.
3. Substitua o `index.html` pelo arquivo deste pacote.
4. Mantenha o `questoes.json` existente na raiz do projeto. A API importa esse arquivo para conferir o gabarito no servidor.
5. **Se o D1 já contém usuários/dados:** NÃO execute o `schema.sql` sobre o banco existente como se fosse uma migração. Execute `migration_part1.sql` uma única vez no D1 atual.
6. Se for um banco novo, execute `schema.sql`.
7. No Cloudflare Pages, confirme que o binding D1 se chama exatamente `DB`.
8. Crie uma variável/secret `RATE_LIMIT_SECRET` com uma string longa e aleatória. Exemplo de geração local: `openssl rand -hex 32`.
9. Faça deploy e teste cadastro, login, resposta, logout e login novamente.

## Importante sobre a senha
- Novas contas exigem senha com pelo menos 10 caracteres.
- Contas existentes com senhas de 6 a 9 caracteres continuam podendo entrar.
- No primeiro login bem-sucedido, o hash antigo de 100 mil iterações é atualizado para 310 mil iterações.
- O arquivo antigo da API aceitava XP e estatísticas informados pelo navegador. O endpoint `/api/sync` foi desativado; o novo HTML usa `/api/answer`.

## Atenção ao caminho do arquivo
Cloudflare Pages Functions reconhece funções dentro da pasta `functions/`. O link antigo do repositório mostrava `[[path]].js` na raiz. Para a rota `/api/*`, use o caminho `functions/api/[[path]].js`. Remova ou deixe de publicar a cópia antiga na raiz para evitar confusão.

## Limitações desta Parte 1
- O limitador é baseado no IP observado pelo Cloudflare e persistido no D1. O segredo `RATE_LIMIT_SECRET` deve ser configurado.
- O bloqueio é por IP e endpoint; em redes compartilhadas, usuários legítimos podem compartilhar o limite.
- A verificação de origem exige o cabeçalho `Origin` igual à origem do próprio site. Integrações externas que chamem a API diretamente não serão aceitas.
- O histórico registra respostas do modo de estudo. Persistência de simulados e painel administrativo ficam para etapas posteriores.
- Não há migração automática de dados antigos para `answer_history`; o histórico começa a ser registrado após a atualização.
- A API usa import estático do `questoes.json`. Mantenha esse arquivo na raiz e preserve os campos `id`, `o` e `a`.

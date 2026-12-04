# Rota UNEB — Parte 4

## O que esta entrega acrescenta
- Painel de desempenho com tentativas registradas, aproveitamento geral e cobertura do banco.
- Diagnóstico dos assuntos praticados, ordenados pelo menor aproveitamento.
- Botão para iniciar um treino focado diretamente em cada assunto.
- Recomendação do próximo passo com base no histórico disponível.
- Mantém autenticação, correção no servidor, filtros, revisão espaçada, simulado e fila offline.

## Arquivos e caminhos no GitHub
- `index.html`: substituir na raiz do repositório.
- `functions/api/[[path]].js`: colocar neste caminho (crie as pastas `functions/api`).
- `schema.sql`: referência do esquema completo; não é necessário executá-lo nesta parte.
- `questoes.json`: manter na raiz, sem alterações.

## Atenção ao arquivo de API que aparece atualmente na raiz
Na captura do repositório, `[[path]].js` aparece na raiz. Para Cloudflare Pages Functions, o endpoint `/api/...` deve ficar em `functions/api/[[path]].js`.
1. Crie as pastas `functions/api` na raiz.
2. Adicione nelas o arquivo `[[path]].js` fornecido neste pacote.
3. Depois de confirmar que o deploy está funcionando, remova o antigo `[[path]].js` da raiz para evitar confusão. O arquivo na raiz não é o caminho convencional de Pages Functions.

## Banco D1
Esta parte não altera tabelas e não exige migração. Não apague nem recrie o banco. Se as migrações das partes anteriores ainda não foram aplicadas, siga a ordem indicada nas instruções dessas partes antes de testar respostas sincronizadas.

## Testes
Validação sintática do JavaScript embutido no HTML e da API. Não foi realizado teste de ponta a ponta em uma implantação Cloudflare Pages/D1 real.

## Migração 3 — acervo oficial

Aplique `migration_part3.sql` no D1 existente (`rota-uneb-db`) antes de ativar a sincronização da interface. O comando é aditivo e idempotente; não exclui tabelas nem altera XP ou histórico autoral. A API `/api/official-progress` usa versões por campo para rejeitar sobrescritas conflitantes e mantém respostas em branco como registros explícitos. Até a integração da interface, o acervo continua salvando localmente. Se a tabela estiver ausente, apenas a nova rota informa `OFFICIAL_MIGRATION_REQUIRED`; as demais funções permanecem independentes.

## Migração 4 — perfil opcional

Execute `migration_part4.sql` no D1 existente. É aditiva e pode ser repetida. A seção Minha conta permite enviar, carregar e limpar nome de exibição e objetivo na nuvem após confirmação. Foto permanece no navegador. Sem a migração, a conta local permanece utilizável; a rota de perfil informa `PROFILE_MIGRATION_REQUIRED`.

## Planejamento estratégico e módulos audiovisuais

Consulte `PLANEJAMENTO.md` para a ordem de desenvolvimento e `catalogo_videoaulas.json` para a estrutura inicial de trilhas baseada na matriz curricular. O catálogo começa sem vídeos: IDs e vínculos estão preparados, mas a curadoria e a conferência primária do edital permanecem pendentes.

### Migração 5 — progresso audiovisual

No D1 existente, execute o conteúdo de `migration_part5.sql` uma vez (pode repetir com segurança). A rota `/api/video-progress` prepara a sincronização por vídeo, com proteção por conta e versão. A interface de Videoaulas permite consultar a nuvem, comparar diferenças e escolher individualmente o registro local ou remoto. Aplicar a migração não envia automaticamente dados dos dispositivos. Sem migração, os registros locais continuam funcionando.

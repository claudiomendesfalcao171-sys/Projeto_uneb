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

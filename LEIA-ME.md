# Rota UNEB — Parte 3

## O que esta entrega acrescenta
- Filtro por área do conhecimento.
- Filtro por assunto, atualizado conforme a área.
- Busca textual no enunciado, assunto, área e fonte.
- Escolha de 5, 10, 20 ou todas as questões encontradas.
- Contagem dinâmica dos resultados antes de iniciar o treino.
- Preserva treino adaptativo, revisão espaçada, simulado e sincronização offline das partes anteriores.

## Arquivos
- `index.html`: substitua o arquivo atual da raiz.
- `functions/api/[[path]].js`: mantenha/substitua pela versão incluída (compatível com as partes 1 e 2).
- `schema.sql`: referência completa do esquema.
- `migration_part2.sql`: incluído apenas para referência; não execute novamente se já aplicado.
- `questoes.json`: mantenha o arquivo atual, sem alterações.

## Instalação
1. Extraia o ZIP.
2. Substitua `index.html` na raiz do projeto.
3. Mantenha `questoes.json` na raiz.
4. Mantenha `functions/api/[[path]].js` no caminho indicado.
5. Não recrie nem apague o banco D1. Esta parte não exige nova migração.
6. Faça commit e deploy no Cloudflare Pages.

## Testes desta entrega
Validação sintática do JavaScript embutido no HTML e do arquivo da API; teste local da filtragem com o banco atual. Não foi feito deploy nem teste de integração ao vivo no Cloudflare Pages/D1.

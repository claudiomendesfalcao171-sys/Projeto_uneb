# Rota UNEB — Parte 2: banco de dados e sincronização

## Arquivos
- `functions/api/[[path]].js`: API completa atualizada; mantém a conferência do gabarito no servidor e registra o modo de atividade.
- `index.html`: interface completa com fila local de sincronização.
- `schema.sql`: schema completo atualizado para banco novo.
- `migration_part2.sql`: migração aditiva para banco D1 já existente.

## Instalação
1. Substitua `functions/api/[[path]].js` pelo arquivo deste pacote.
2. Substitua `index.html`.
3. Mantenha `questoes.json` na raiz.
4. No D1 existente, execute `migration_part2.sql` uma única vez.
5. Faça deploy no Cloudflare Pages.

Não execute `schema.sql` sobre um banco que já contém usuários. Ele é apenas para criação de banco novo. Preserve também `RATE_LIMIT_SECRET` e o binding D1 `DB` configurados na Parte 1.

## O que muda
- As respostas são gravadas primeiro em uma fila local por usuário.
- A fila é enviada ao servidor quando há conexão.
- Cada resposta mantém o mesmo `attemptId` até confirmação, permitindo repetição segura sem pontuar duas vezes.
- A fila é isolada por nome de usuário no mesmo navegador.
- A sincronização tenta novamente ao recuperar conexão e quando a página volta a ficar visível.
- O cabeçalho informa quantas respostas ainda estão pendentes.
- O servidor armazena o modo `study`, `review` ou `sim` junto ao histórico.

## Limitações e cuidados
- A fila usa `localStorage` do navegador. Limpar os dados do site ou trocar de navegador/dispositivo antes da sincronização pode apagar respostas ainda pendentes.
- A fila não substitui backup da conta nem permite sincronização offline entre dispositivos.
- A sincronização ocorre em sequência para preservar a ordem dos eventos.
- Se a sessão expirar, as respostas permanecem na fila local; entre novamente na mesma conta para tentar sincronizar.
- Se o navegador bloquear o armazenamento local, o sistema interrompe o registro da resposta em vez de descartá-la silenciosamente.

# Protocolo de desenvolvimento do Rota UNEB

## Ciclo de trabalho

- Ao receber `P`, `p`, `prossiga` ou `Prossiga`, execute um ciclo completo. Consulte o estado remoto, a branch padrão, os resultados da CI, os PRs e o [planejamento vigente](PLANEJAMENTO.md). Selecione e implemente o maior lote coerente que puder validar com qualidade.
- Use o repositório e as fontes primárias como referência. Questione propostas com baixo valor para a preparação e corrija a causa dos gargalos recorrentes. Priorize automação verificável e minimize a intervenção do mantenedor.
- Trabalhe em branch curta baseada na `main` atual. Separe mudanças por objetivo, preserve modificações em andamento e prepare PR com evidências. Siga o fluxo de integração descrito no [guia do repositório](LEIA-ME.md).
- Publique cada entrega funcional em um commit no GitHub assim que os testes pertinentes passarem. Use o PR e a prévia para acompanhar o trabalho. Quando os checks da branch protegida e a prévia passarem, integre o PR autorizado e confirme o SHA e o funcionamento do site oficial antes de anunciar a publicação.
- Preserve a versão estável de produção, os dados dos usuários e os identificadores de questões, aulas, módulos e capítulos. Mantenha compatibilidade de dados. Solicite autorização antes de operações destrutivas, irreversíveis ou que gerem gastos.
- Preserve a força dos validadores e testes. Registre falhas e limitações com a evidência disponível. Use conta fictícia e armazenamento isolado para testes.
- Encerre com implementação funcional, testes aprovados, verificação em navegador quando aplicável, documentação atualizada, evidência verificável e reversão definida. Se algum critério faltar, registre status parcial. Inclua alterações, resultados, commits, PR, pendências, decisões que dependam do mantenedor e próxima prioridade.

## Critérios pedagógicos

- Priorize questões oficiais da UNEB com fonte legítima e identificação de edição, dia, versão e número. Use questões complementares de vestibulares tradicionais de nível equivalente e explicite a procedência.
- Use amostras documentadas para identificar padrões de cobrança. Busque cobertura verificável de cada objetivo do edital a partir da fonte primária.
- Organize videoaulas gratuitas em módulos e capítulos, com teoria, exemplos resolvidos, prática e revisão. Confira o ID e o papel pedagógico antes de publicar. Registre separadamente evidência de identificação, disponibilidade, reprodução e revisão didática.
- Vincule cada resolução audiovisual oficial à questão e ao gabarito final correspondentes. Use cadernos oficiais como referência e respeite as condições de reprodução.
- Priorize diagnóstico de desempenho e personalização com base em evidências de aprendizagem. Use interface em português do Brasil, inglês como única língua estrangeira e deixe redação fora do escopo atual.

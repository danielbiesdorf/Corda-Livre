# Revisão e merge da entrega visual do Claude

Data: 2026-12-10. Entrega revisada: `claude/practice-polish`, commit `4bb3300`, base `ed121d3`. Integração na branch `codex/practice-visuals`, a pedido do usuário; sem push ou alteração da main nesta rodada.

## Resultado da revisão

Aprovada para integração. A entrega preserva IDs, valores dos controles e marcadores do build. Não muda detector, captura, pontuação ou dados musicais. O input de importação continua ligado ao mesmo evento e passa a permitir foco pelo teclado. A troca de “original” por “tempo do arranjo” descreve corretamente a velocidade de estudo.

Conferidos os estados visuais de entrada, preparação, espera/recuperação, partes e movimento reduzido contra o controlador atual. Os ajustes de integração em `6c3eab6` conectam as classes propostas pelo Claude aos controles reais, removem estilos inline conflitantes e mantêm cores por dedo. Não foram encontrados novos achados bloqueantes nesta rodada.

O conteúdo original do Claude já estava aplicado por cherry-pick em `e6e02e3`. O merge registra também a relação entre as branches no histórico. O único conflito foi no fim de `src/style.css`: a branch do Claude terminava antes dos ajustes posteriores de integração. Foram preservados o CSS dele e todos os ajustes adicionais já presentes. Antes de adicionar este registro, `git diff --cached HEAD` confirmou que o conteúdo resultante era idêntico ao estado revisado e testado.

## Verificações

- `npm test` executado novamente em 2026-12-10: **126 aprovados, zero falhas, zero ignorados**, incluindo geração do build.
- Regressões de inicialização, HTML independente, HTTP/CSP, iniciador/ZIP, captura e cancelamento, prévia, calibração simulada, velocidade, espera, seções, placares e backups preservadas.
- `git diff --check` sem erros antes da integração; estado do merge conferido antes do commit.
- A conferência visual anterior nesta conversa mostrou pista e status visíveis no notebook, ausência de overflow na largura estreita e funcionamento de seleção de seção/prévia em 73%. Não se declara um novo ensaio de navegador ou hardware nesta rodada apenas por repetir os testes automatizados.

## Limites

Testes de captura/julgamento/calibração usam simulação, e a fixture de altura usa notas gravadas CC0. Não certificam latência ou precisão em violão/microfone real. Leitor de tela e matriz ampla de navegadores continuam pendentes. A avaliação heurística e as propostas restantes estão em `docs/ux-review.md` e `docs/practice-polish-handoff.md`.

O merge não implementa automaticamente todas as propostas do handoff, como pauta fixa ou controle segmentado de modos. Funcionalidades e limitações atuais permanecem documentadas nos contratos de calibração e prática.

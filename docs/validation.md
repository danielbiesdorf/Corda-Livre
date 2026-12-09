# Registro de validação

Migração de 2026-12-09, Windows, Node.js v26.13.1 e Git 2.56.1.windows.1.

## Resultados observados

| Verificação | Resultado | Evidência/alcance |
| --- | --- | --- |
| Comparação das origens | Aprovada | 18 arquivos em cada cópia, todos com SHA-256 idêntico; versão 0.1.1 |
| Preservação de conteúdo | Aprovada | src/app.mjs, music.mjs, style.css, icon.svg, modelo HTML e LICENSE preservados; HTML regenerado idêntico ao original |
| Cópia ao destino | Aprovada | 29 arquivos da preparação conferidos em hash antes de criar o Git |
| Build e testes no destino | Aprovados | npm test gerou o build e executou 15 testes, zero falhas |
| Iniciador no Windows | Aprovado no modo de teste | INICIAR.cmd --no-open --port 3790 gerou HTMLs e iniciou o HTTP na nova pasta |
| Afinador | Aprovado na navegação | Clique real no botão abriu a tela e seus controles no navegador embutido |
| Configurações | Aprovadas na navegação | Clique abriu o diálogo e os controles de compensação/sensibilidade |
| Começar a praticar | Aprovado na navegação | Clique abriu Encontre o pulso |
| Exploração sem microfone | Aprovada | Início entrou em andamento; pausa mostrou Em pausa e Continuar |
| Console do navegador | Sem erros/avisos observados | Consulta após os fluxos acima em localhost:3790 |
| Checkout novo sem dist/ | Aprovado | Worktree codex/core iniciou sem artefatos; npm test gerou o build e passou nos 15 testes |
| Arquivos gerados no Git | Excluídos | git check-ignore confirmou os dois HTMLs; git status ficou limpo após o build |
| Origens após migração | Preservadas | Nova conferência SHA-256 dos 18 arquivos em cada origem, sem diferenças |

O iniciador foi testado com --no-open para usar a automação de navegador disponível; não se declara teste do lançamento automático no navegador padrão do Windows. A captura de microfone não foi ativada durante esta migração.

## Categorias

- Sinais sintetizados: detector, ataques e julgamento, sem instrumento físico.
- DOM simulado: inicialização e eventos em node:vm; não equivale a navegador real.
- HTTP: servidor, rotas, métodos, hosts e CSP.
- Navegador real: cliques e estados visíveis na página.
- Hardware real: instrumento e entrada física; não executado nesta migração.

## Limites explícitos

Não há validação de precisão/latência em hardware real. A automação disponível aceita HTTP/HTTPS, mas não permite navegar para file://. A abertura direta é coberta estruturalmente e por DOM simulado, sem alegação de teste real em arquivo local.


## Rodada core 1 — 2026-12-09

Branch codex/core, sem merge em main. npm test: 32 testes aprovados, zero falhas, Windows/Node.js v26.13.1. Os testes novos reproduzem falhas de liberação/cancelamento de captura e combo e verificam a correção; detalhes em docs/core-round-1.md. A captura, interrupções e desconexão são simuladas.

O teste real do iniciador isolado no Windows confirma a instrução Extrair Tudo antes de tentar carregar server.mjs ausente. O servidor da branch foi iniciado por INICIAR.cmd --no-open --port 3792. No navegador embutido, foram conferidos começar drill, exploração, início/pausa/retomada, configurações, afinador e acionamento da referência Mi4, sem erros/avisos no console. Não há medição acústica, teste físico de entrada nem teste real de navegação file://.

Revisão cruzada ainda pendente; resultado não é certificação de precisão com instrumento real.

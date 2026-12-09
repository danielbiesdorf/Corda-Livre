# Rodada core 1: captura, transporte e pontuação

Base: 3d1de3a. Branch: codex/core. A rodada escolheu correções de confiabilidade antes de novos controles de áudio. Não modifica src/index.html, src/style.css ou src/icon.svg e não integra em main.

## Correções

1. Falha ao criar/conectar o grafo de áudio liberava a UI, mas podia manter o microfone concedido ativo. A captura agora só é publicada depois da preparação do grafo; falhas liberam nós e tracks.
2. Pedidos de microfone pendentes são compartilhados e podem ser invalidados pelo segundo clique no afinador. Um resultado tardio é liberado sem afetar uma captura mais nova.
3. O início de sessão tem uma geração própria. Trocar de tela, ocultar a página ou cancelar não permite que um resume/getUserMedia antigo inicie a prática depois. O cancelamento é lógico; não promete fechar o diálogo de permissão do navegador.
4. Abrir configurações também cancela inícios/repetições pendentes; uma sessão não inicia por trás de um diálogo. Suspensão/interrupção do AudioContext pausa o transporte, libera captura e orienta retomada explícita. Contexto fechado é recriado quando necessário. Falhas da referência sonora do afinador geram uma mensagem, sem rejeição não tratada.
5. judge expira perdas anteriores antes de calcular o próximo bônus. Exemplo: após quatro acertos, perder a quinta nota e acertar a sexta agora resulta em combo 1 e 100 pontos, independentemente de requestAnimationFrame já ter desenhado a perda. Antes, uma tela atrasada podia atribuir combo 5 e 110 pontos.
6. mergeDrillProgress é usado no fim da sessão e na importação. Em empate no melhor percentual, conserva a velocidade maior. Recordes de placar e contagem de tentativas são preservados; repetir um backup não soma novamente tentativas/XP.

## Contrato e interface

Mantidos os IDs, formato de progresso v1, referências de afinação, janelas de julgamento e fórmula dos pontos. A função pura mergeDrillProgress é uma adição ao módulo existente, não uma dependência externa. O botão tuner-mic pode mostrar Cancelar solicitação enquanto espera permissão.

Proposta para uma próxima rodada com Claude, ainda não implementada: um seletor de entrada e atualização de dispositivos, além de uma área de calibração guiada no diálogo de áudio. Antes de adicionar IDs e handlers, combinar estados de permissão, ausência/desconexão e cancelamento, e definir como medir/validar a compensação. Não atribuir a um teste sintetizado a precisão de uma calibração física.

## Validação desta rodada

- npm test: 32 testes aprovados no Windows/Node.js v26.13.1. Inclui regressões para os casos acima, sinais gerados, CSP, HTML autocontido e boot por DOM simulado.
- O teste do iniciador copia somente INICIAR.cmd para uma pasta temporária e o executa no Windows. A mensagem orienta Extrair Tudo; não aparece MODULE_NOT_FOUND.
- INICIAR.cmd --no-open --port 3792 gerou e serviu a branch para navegação real no navegador embutido.
- Cliques reais: começar drill, explorar, iniciar, pausar, continuar, abrir configurações e abrir afinador; o botão de referência Mi4 foi acionado. Sem erros/avisos observados no console. Não houve medição acústica da referência.
- As falhas de permissão, desconexão, conexão de grafo e statechange são testes com objetos simulados. Nenhum instrumento ou microfone físico foi validado.
- file:// permanece coberto por estrutura e DOM simulado; a ferramenta de navegador disponível não permite navegar nesse protocolo.

## Pedido de revisão ao Claude

Revise o diff main...codex/core, especialmente src/app.mjs, src/music.mjs e os testes novos. Confira liberação de tracks em todos os caminhos, invalidação de promises antigas, retomada após interrupção, combo independente do render e compatibilidade de backup. Relate arquivo/local, reprodução, impacto e possíveis lacunas no simulador. Não edite a branch codex/core em paralelo.

A revisão independente está pendente. Não havia commits ou mudanças na branch claude/interface no início desta rodada; nenhum diff de interface foi recebido para revisar. Seleção de entrada, calibração guiada e testes com hardware continuam pendentes.

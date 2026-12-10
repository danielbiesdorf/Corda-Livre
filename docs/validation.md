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


## Integração isolada e protótipo visual — 2026-12-09

Base core 409adcb, interface Claude ce99f34; combinação em codex/practice-visuals, sem merge em main. npm test no Windows/Node 26.13.1: 43 aprovados, zero falhas. Inclui build, sinais sintetizados, DOM/áudio simulados, HTTP/CSP e cmd real. Seis testes novos em visual-timing verificam dedos nas casas 4/6 e no arpejo, formatos, duração de colcheias/pausas, fase do guia em trocas de corda, espaçamento e backup antigo.

INICIAR.cmd --no-open --port 3793 iniciou o servidor real. No navegador embutido: trilha de 11 drills, Mude de posição, exploração, início/pausa a 50%, cores na segunda posição (casa 4 dedo 2 amarelo e casa 6 dedo 4 rosa), configurações e formatos de leitura. Preferências letra/quatro subdivisões sobreviveram à recarga; fechar sem salvar restaurou a opção anterior; nomes desenharam Fá/Sol♯/Lá/Lá♯. Inspeções a 1366×768, aproximadamente 1366×658 de área útil e 375×812: sem overflow horizontal; pista visível no notebook, mais rolagem vertical no estreito. Console sem avisos/erros nos fluxos observados. Ajuste de viewport restaurado após a inspeção.

Sobreposição da bolinha com o título do alvo corrigida; rótulos de compasso passam a omitir desenho quando colidiriam com TOQUE AQUI. Avaliação completa e lacunas em docs/heuristic-evaluation.md. Hardware, sustentação, latência acústica, NVDA e abertura file:// real continuam não validados. O teste ZIP reproduz iniciador sem arquivos, não um instrumento nem a experiência completa de release. Sem alegar detecção física do dedo. Calibração automática e conteúdo externo são planos, não implementações prontas.

Correção adicional de cancelamento: openSettings e reset-progress limpam returnValue antes de reabrir os diálogos. Esc não pode reaproveitar um save/confirm anterior. Os dois cenários falharam antes e passaram após a correção em tests/dialog-cancel.test.mjs (simulação dos eventos e persistência; não apaga dados de usuário para testar).

Verificação adicional no navegador real: após salvar letras, reabrir, escolher nomes e pressionar Esc, a reabertura manteve letras. Afinador e Começar a praticar também foram revalidados; sem erros/avisos observados. A proteção do diálogo de apagar progresso foi validada em simulação, sem apagar armazenamento real.


## Prévia sonora e timbre de cordas de aço — 2026-12-09

Na pasta Documents/Softwares/Corda-Livre, branch codex/practice-visuals. Build e 59 testes aprovados: 16 adicionais cobrem mapeamento de cada corda/casa em todos os drills a 50/100/150%, duração e agendamento, metrônomo separado, pausa/retomada, timer atrasado, ausência de julgamento/XP, permissão antiga, troca de modo, ocultação, repetição, andamento, preparação cancelada, erro de saída/codec e integridade das amostras embutidas. Contexto e captura desses testes são simulados; Oggs têm origem e hashes verificados.

Navegador Chromium em localhost:3794 servido por INICIAR.cmd --no-open: toggle, preparação, contagem, início e pausa em Mude de posição; preparação e pausa também em graves, escala de Dó, arpejo e circuito, cobrindo a decodificação das 19 notas gravadas. Retorno à prática e créditos em Sobre observados; sem erros/avisos no console. O resultado sem precisão/XP foi observado na prévia inicial e permanece coberto em regressão após trocar o timbre. Não há medição acústica ou declaração de precisão do detector em instrumento real. Escuta subjetiva final do timbre cabe ao usuário; o som é de gravações do instrumento, não oscilador triangular.

## Biblioteca de músicas — 2026-12-09

Pasta solicitada Documents/Softwares/Corda-Livre, branch codex/practice-visuals. Build e 70 testes aprovados (zero falhas): 59 regressões anteriores e 11 novas verificações do catálogo, fontes transcritas, durações, pausas, anacruse/3/8, último sustain, busca, níveis/estrelas, navegação, resultado, IDs de progresso, importação repetida e áudio de todos os seis arranjos a 50/150%. Contexto, microfone e armazenamento dos testes de controlador são simulados. Integridade das 22 gravações CC0 conferida em todas as atividades; build verifica cobertura e SHA-256.

Servidor real iniciado por INICIAR.cmd --no-open --port 3794. No Chromium embutido: menu Músicas, três cards/seis arranjos, busca por fur elisa, filtro sem resultados, botão Praticar abrindo a música, Ouvir com decodificação das novas posições, início/pausa de Für Elise com grade de três pulsos, conclusão da prévia curta e retorno às músicas. Histórico lista os arranjos junto aos drills. Sem erros/avisos no console nos fluxos inspecionados. Houve um timeout de automação ao clicar; inspeção subsequente mostrou que a ação havia sido executada, sem repetir o clique.

Layout observado no viewport padrão de notebook e a 375×812: três colunas no PC e uma coluna estreita, sem rolagem horizontal (scrollWidth 360 para viewport 375). Override de viewport restaurado e abas de teste fechadas. Estrelas/pontos importados e escrita de resultados de música foram verificados em DOM/armazenamento simulados; não foi criado um recorde falso no navegador do usuário.

Fontes e alterações musicais: docs/music-sources.md. O teste confirma a duração escrita/reproduzida, não sustentação física, reconhecimento de acordes, conforto da digitação ou precisão do detector com violão real. Abertura file:// continua coberta por estrutura/VM; navegação real nesse protocolo não é permitida pela automação. Revisão independente do novo diff pelo Claude ainda pendente, com roteiro em docs/repertoire-review-handoff.md. Sem merge em main ou publicação.

## Für Elise completa e importação MusicXML/MXL — 2026-12-09

Base b4c47af, na pasta solicitada Documents/Softwares/Corda-Livre, branch codex/practice-visuals. npm test: **87 aprovados, zero falhas, zero skips**, com build. Os 17 testes adicionais verificam repetições/casas, duração independente do próximo ataque, pausas/tuplets, redução de acordes antes de ligar sustentações, escolha de posição/dedo, correções editoriais sem modificar a fonte, cobertura da forma completa e hash, XML com backup/pautas, MXL real em memória, rejeição de entidades, lote de dois arquivos, ativação explícita/idempotente, preservação do catálogo em falhas/sem revisão/IDs repetidos, limites numéricos, prática inicial em 65% versus prévia em 100%, e build com títulos contendo tokens de substituição e fechamento de script.

Leitor XML/.NET e CLI foram executados de verdade com PowerShell 7; não são mocks. Casos usam partituras próprias mínimas e o arquivo CC0 completo fixado por hash. Regeneração da coleção incluída produziu novamente 551 ataques, 106 compassos escritos, 127 passagens e 234,375 segundos de música. Relatório rastreia todos os compassos de origem e as simplificações. Isso verifica estrutura e adaptação declarada; não certifica equivalência a uma performance integral de piano nem pedagogia.

Cobertura/hash das **52 gravações Ogg** (4.160.489 bytes) e sua incorporação no HTML aprovadas; samples:sync informa nenhuma posição ausente. Regressões anteriores de file:// continuam estruturais/VM e boot sem módulos externos; não houve navegação real file://. Regressão de ZIP executa o iniciador real isolado e verifica a orientação para extrair antes de chamar servidor ausente.

No Chromium real em localhost:3794: catálogo mostra sete arranjos, filtro até nível 3 oculta a versão completa e nível 5 a inclui; duração mostra 3min54s. Ouvir iniciou sem solicitar microfone, percorreu a peça inteira e terminou em PRÉVIA CONCLUÍDA com **551 notas / 100%**, sem pontuação ou XP. Acesso Praticar abriu o arranjo com prévia desligada. Prévia a 50% começou e pausou corretamente; reload do build final abriu afinador e configurações, sem salvar alterações. Nenhum erro/aviso no console nos fluxos observados. Aba temporária fechada. Observação da UI não é análise subjetiva do timbre, medição de saída acústica ou teste de entrada física.

INICIAR.cmd --no-open --port 3796 regenerou os HTMLs e iniciou o servidor HTTP no Windows com a versão completa; sem exigir PowerShell para usar o app. Não foi testado o lançamento automático no navegador padrão. Testes de julgamento, agendamento, captura e persistência usam sinais/DOM/áudio simulados; nenhum recorde falso foi salvo no navegador real.

O detector mantém o bloqueio mínimo de 160 ms entre ataques. A adaptação contém 67 intervalos de 156,25 ms a 100%: essas passagens rápidas podem perder notas na prática, e velocidades ainda maiores ampliam esse limite. Começar em 50%/65%, conforme o aviso do arranjo. A prévia não usa esse detector. Não se declara precisão de nota/ritmo com instrumento real em qualquer velocidade. Sustentação/abafamento e acordes continuam sem avaliação.

Revisão independente do novo diff pelo Claude continua pendente; roteiro em docs/import-review-handoff.md. Fonte, créditos e escolhas editoriais em docs/music-sources.md e THIRD_PARTY_NOTICES.md. Nenhum merge em main, remoto, push ou publicação.

Ajuste de início conservador após a inspeção do detector: practiceSpeed=0,65 na versão completa; Ouvir do catálogo continua em 100%. Fluxos e BPM inicial cobertos em simulação separada da execução musical. O reconhecimento rápido não foi alterado nem certificado.

Conferência adicional no navegador real após o ajuste: Praticar abriu em 65% / BPM mostrado 62, prévia desligada; Ouvir do catálogo abriu em 100% / BPM 96, microfone desligado. Sem erros/avisos observados em localhost:3796; aba temporária fechada.

## Revisão de ataques rápidos e diagnóstico — 2026-12-09

109 testes aprovados, zero falhas/skips neste Windows. Detalhes, achados e comparação com gravações em docs/fast-attacks-review.md. A captura de entrada Realtek e o medidor foram exercitados no Chromium a 48 kHz, sem gravação persistida. O usuário confirmou reconhecimento de notas após atualizar. Ataques rápidos e latência com instrumento físico ainda não foram medidos.

## Revisão e merge visual — 2026-12-10

Entrega Claude 4bb3300 revisada contra ed121d3 e o conteúdo já integrado em e6e02e3/6c3eab6. npm test executado novamente: 126 aprovados, zero falhas e zero skips, incluindo build. O conflito de CSS por cherry-pick anterior foi resolvido preservando o estado testado; antes do registro documental, o merge não alterava conteúdo. Detalhes e limites em docs/practice-polish-review.md. Sem novo ensaio físico de instrumento, sem push e sem alteração da main por esta rodada.

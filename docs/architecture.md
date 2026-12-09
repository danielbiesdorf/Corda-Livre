# Arquitetura

| Arquivo | Responsabilidade |
| --- | --- |
| src/index.html | Modelo de interface e IDs do controlador |
| src/style.css e src/icon.svg | Apresentação e ícone original |
| src/music.mjs | Notas, drills, YIN, ataques, julgamento e validação de progresso |
| src/app.mjs | Sessão, captura, metrônomo, canvas, eventos e armazenamento |
| scripts/build.mjs | HTMLs completos em dist/ |
| scripts/server.mjs | HTTP em loopback, sem receber áudio |
| tests/ | Detector, julgamento, captura simulada, boot e HTTP |

O controlador ainda reúne áudio e interface. A migração organiza caminhos sem refatorar seu comportamento. Separá-lo em adaptadores menores é uma tarefa futura.

## Build e distribuição

O build lê src/ usando caminhos relativos ao próprio script e normaliza quebras de linha. Junta os quatro módulos próprios (music, imported-repertoire, repertoire, app), retira exports nomeados e imports conhecidos, e verifica o JavaScript com node:vm. Imports adicionais exigem atualizar o empacotador e seus testes.

CSS, script e ícone são embutidos em dist/index.html e dist/Corda Livre.html, com conteúdos idênticos. O resultado não depende de carregar módulos por file://. O servidor autoriza o script incorporado pelo hash CSP exato.

## Áudio e relógio

Web Audio solicita entrada mono sem cancelamento de eco, supressão de ruído ou ganho automático. Um AnalyserNode fornece 4096 amostras; a análise ocorre aproximadamente a cada 35 ms. YIN estima uma fundamental. AttackTracker preserva o instante de subida da amplitude e espera a nova altura se estabilizar para emitir o ataque.

AudioContext.currentTime é o relógio da sessão. O metrônomo agenda sons com antecedência, e requestAnimationFrame desenha a tablatura no mesmo eixo. A preparação acompanha o compasso/anacruse; drills mantêm quatro pulsos. A velocidade altera o intervalo dos pulsos, sem mudar a afinação sintetizada. Uma tolerância permite receber ataques atrasados pelo processamento antes de expirar notas.

Compensação adicional é subtraída do instante detectado. Pausar libera o microfone; retomar readquire a entrada. A captura não é conectada aos alto-falantes. O algoritmo avalia somente notas isoladas.

## Persistência e rede

localStorage: cordalivre.progress.v1 e cordalivre.settings.v1. Áudio não é persistido. Backups JSON são validados; IDs desconhecidos são descartados e números limitados. Importação combina melhores resultados sem somar novamente totais de um backup.

Arquivo local, navegador ou porta diferentes podem ter armazenamento distinto. Progresso não fica na pasta do código. Não há login, banco de dados ou telemetria.

O servidor aceita GET/HEAD somente dos HTMLs conhecidos. Fontes e documentação não são servidos. Hosts inesperados e métodos de escrita são recusados. A escuta é limitada a 127.0.0.1.


## Captura e transporte: rodada core 1

A captura possui uma requisição pendente compartilhada e uma geração de cancelamento. Tracks e nós locais só passam para o estado ativo depois da conexão; falhas ou resultados obsoletos são liberados. O transporte possui outra geração para cancelar inícios que aguardam contexto ou permissão. Ocultar a página invalida inícios pendentes. Interrupções do contexto pausam a sessão e liberam o microfone; a retomada é explícita.

judge expira notas perdidas antes de conceder combo, tornando o placar independente da frequência de desenho. mergeDrillProgress preserva os melhores valores e desempata percentual pela velocidade maior. O formato de armazenamento permanece v1. Veja docs/core-round-1.md.

Referências consultadas para o ciclo de vida: [estado de BaseAudioContext](https://developer.mozilla.org/en-US/docs/Web/API/BaseAudioContext/state), [getUserMedia](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia), [MediaStreamTrack.stop](https://developer.mozilla.org/en-US/docs/Web/API/MediaStreamTrack/stop). Parar uma track é explícito; não depende do evento ended para liberar a captura.


## Protótipo de leitura

src/music.mjs guarda digitações e durações autorais, além de helpers puros de rótulo, espaçamento e fase da bolinha. src/app.mjs desenha caudas, grade, arco e guia sobre o mesmo elapsed() do julgamento. A grade visual não altera notas nem janelas. Falhas/perfeito não trocam o preenchimento dos dedos. Configurações novas usam settings.v1 com defaults compatíveis. O instalador temporário dos controles deve ser coordenado com Claude antes de migrar para HTML/CSS. Veja docs/visual-contract.md.


## Prévia sonora de violão de aço

Build lê manifesto e verifica hashes dos Ogg antes de embutir base64 no marcador STEEL_SAMPLES do controlador. Os dois HTMLs permanecem autossuficientes. prepareSteelGuitar decodifica apenas notas do drill, com cache por contexto e pedidos compartilhados por corda/casa; o relógio inicia após a preparação. steelNote agenda AudioBufferSourceNode na altura gravada e aplica fade para limitar duração. O mesmo timer de 25 ms agenda metrônomo e prévia 110 ms à frente. Navegação/pausa invalidam inícios e cancelam as fontes. O modo de escuta não captura entrada, não passa por judge/expireNotes e não escreve progresso. Licença e origem em THIRD_PARTY_NOTICES.md.


## Catálogo e linha de tempo musical

src/repertoire.mjs define obras, arranjos, digitação, durações e busca/estrelas. ACTIVITIES reúne os drills e os arranjos sem misturar o denominador de conclusão dos drills. O controlador instala a navegação/tela Músicas e usa o mesmo transporte/canvas para músicas. O build remove imports conhecidos dos quatro módulos próprios, verifica cobertura das gravações para todas as atividades e embute CSS/áudio. Progresso permanece no mapa v1 por ID de atividade.

createSession calcula a contagem com o compasso e a anacruse e define endTime a partir da extensão escrita e da última sustentação. measureAt fornece pulso, barra e número do compasso para canvas/metrônomo. Notas não recebem duração automaticamente pelo próximo ataque. O catálogo atual é monofônico; expansões com acordes exigem outro contrato.


## Pipeline opcional de partituras

content/collection.json é o manifesto por fonte/arranjo, com revisão, licença, hash, pauta e parâmetros musicais. scripts/import-musicxml.mjs executa o leitor .NET scripts/read-musicxml.ps1 em PowerShell 7, sem avaliar XML ou extrair ZIP no disco. scripts/lib/adapt-score.mjs expande repetições, reduz a monofonia e sugere posições. content/imported/ guarda dados e auditoria; --activate gera src/imported-repertoire.mjs somente de itens revisados. Nenhum desses passos é executado pelo app ou pelo build normal.

O catálogo gerado só contém literais JSON. Build o incorpora antes de repertoire, com tratamento de texto e fechamento de script; títulos externos são texto nos cards e escapados nas telas que usam innerHTML. scripts/sync-steel-samples.mjs lista posições ausentes; --download incorpora gravações CC0 fixadas em commit. Cobertura/hash são verificados antes de gerar HTML. Limites e comandos em docs/importing-musicxml.md.

## Calibração e treino configurável

src/calibration.mjs gera o chirp, reúne buffers com cobertura e mede retornos por correlação normalizada a 6 kHz; rejeita retornos ausentes/ambíguos, dispersão e faixas incompatíveis. O controlador agenda cinco sinais em AudioContext.currentTime e libera PCM/fontes ao concluir ou cancelar. Metadados opcionais vão para settings.v1, sem áudio persistido.

src/practice.mjs define partes alinhadas às barras, clones rebasedos, IDs por seção/modo e percentuais livres. O empacotador incorpora seis módulos próprios. A preparação desloca startTime antes da contagem musical. O modo guiado congela elapsed() no alvo e suspende o agendador, mantendo a captura; a nota recuperada usa judgeAssisted e o relógio é realinhado na retomada. Progresso v1 valida o catálogo ampliado; scoringVersion=2 identifica os placares ponderados, com legacyScore preservando o anterior.

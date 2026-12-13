# Modo foco: entrega Codex → revisão Claude

Branch: `codex/practice-visuals`. Base do diff: `91e2137`. Design original: Claude `54e574b`; contrato anterior e CSS/HTML de `4bb3300` revisados. O protótipo foi aberto por HTTP local nas duas resoluções solicitadas, com os dados simulados que ele próprio identifica. Sem merge em main, push ou publicação.

## Implementação

- `src/music.mjs`, `tabLayout`: geometria compartilhada; strike=max(80,w×0,18), cabeça quadrada entre 26 e 40 px, espaçamento para leitura opcional.
- `src/app.mjs`, `drawTab`: cor = dedo, casa quadrada, D1–D4, cauda e barra final, resultados por contorno/símbolo, espessura dos graves, placas das cordas, grade por compasso e palheta sem trajetória. O limite superior da palheta evita corte em pistas baixas. Movimento reduzido mantém o alvo estático.
- `installPracticeFocus` / `setPracticeFocus`: HUD funcional; move os controles originais com pontos de retorno, sem duplicar IDs/handlers. Sair restaura os mesmos nós. Navegação sai do foco; mudança de aba pausa. Tela cheia opcional, com falha tratada.
- `syncFocusHud`: modo e fator real da velocidade, pontos da sessão e sequência sem multiplicador fictício. Anel completa a cada cinco acertos. Prévia/exploração mostram “não pontua” e placar “—”. Título/modo continuam no nome acessível do HUD quando os chips são ocultados em paisagem.
- `renderSectionProgress` / `drawSectionMinis`: botões com minimapas dos dados reais, estados done/practice/untrained, resultado armazenado e aria-current na parte atual. Treino guiado usa os registros separados existentes. Selecionar parte preserva prévia/exploração e repetição, sem iniciar captura automaticamente. Trechos curtos informam que não têm divisões.
- Preparação e contagem usam prep/count na faixa reservada. Quantidade de pulsos e anacruse vêm da sessão. O texto não promete entrada no próximo “1” quando a partitura tem anacruse. Resultado visual desaparece após 900 ms; o texto acessível permanece.
- `tests/practice-focus.test.mjs`: onze regressões específicas. O harness passou a representar parentes/relocação e múltiplos listeners de teclado, sem simular layout CSS.

Não foram alterados áudio, julgamento, bônus, importação, licença, campos de progresso v1, `src/index.html` ou `src/style.css`.

## Desvios e proposta para o Claude

1. **Estilos no controlador, temporariamente.** O commit de design entrega um protótipo isolado. Para tornar o foco funcional sem editar os arquivos atribuídos ao Claude, `installPracticeFocus` instala `#practice-focus-styles`, limitado aos novos controles e ao estado `.focus`. A cópia concreta proposta para style.css está em [proposals/practice-focus.css](proposals/practice-focus.css). Coordenar a extração e remoção desse bloco; não carregar duas versões nem duplicar o HUD no HTML. Contrato de IDs/classes: [practice-focus-contract.md](practice-focus-contract.md).
2. **Velocidade muda após pausar.** Os botões ±5 ficam desabilitados durante a execução/solicitação de áudio. Alterar pausado reinicia o trecho, como o controle existente; tooltip e nome do grupo explicam isso. Mudança contínua do andamento exigiria remapear relógio, notas já julgadas e sons agendados.
3. **Faixa de feedback reservada.** Após a contagem, a mesma faixa abriga feedback à direita da linha de toque. Preserva espaço e impede que contagem/resultado cubram as notas; não reproduz literalmente o painel flutuante do protótipo.
4. **Leitura opcional fora do quadrado.** Casa permanece dentro da cabeça; letra/nome aparece ao lado da sua parte superior. Assim as três preferências anteriores continuam disponíveis sem alongar a cabeça.
5. **Adaptações adicionais pequenas.** Há saída do foco e tela cheia no HUD, uma linha compacta de estado da entrada sob a pista e mensagem de trecho único. Em largura até 450 px o título visual fica oculto, mas o HUD conserva título/modo acessíveis. A cor da palheta usa a paleta original do Corda Livre.

## Validação em 13/12/2026

| Verificação | Resultado e limite |
| --- | --- |
| `npm test`, incluindo build | **137 aprovados, 0 falhas, 0 ignorados**. DOM/relógio/entrada simulados; fixtures gravadas e sinais sintetizados nos testes de áudio existentes. |
| `node --check src/app.mjs`, `git diff --check` | Sem erros. |
| `INICIAR.cmd --no-open --port 3817` | Executado no Windows, pasta extraída: build completo e servidor iniciado. GET retornou 200, bundle do foco presente e CSP com hash. Porta temporária, sem publicação. |
| ZIP e file:// | Regressões automatizadas existentes passaram: mensagem de extração antes do erro de módulo; HTML independente com script clássico, sem dependências externas. Boot/cliques/foco testados no harness também em file://. O navegador de automação não abriu file://; não afirmar validação nativa desse protocolo. |
| Navegador embutido, HTTP local | Prévia completa, entrar/sair, pausar/continuar, diminuir velocidade, selecionar Parte 03, repetir, retorno ao afinador e abertura das configurações; leitura casa + nome selecionável. Sem erros/avisos no console. Sem microfone usado. |
| Responsividade | Conferidos 1366×768 e 812×375; também 375×812 sem rolagem horizontal. Nenhum ID duplicado observado. Modo continua identificado no nome acessível do HUD em paisagem. |
| Fullscreen API | O navegador automatizado recusou requestFullscreen; mensagem e fallback funcional conferidos. Caminho de saída de tela cheia coberto por simulação. Entrada nativa bem-sucedida ainda requer teste manual. |
| Instrumento real / leitor de tela | **Não testados nesta rodada.** Nenhuma alegação nova de precisão de nota, ataque ou latência. Acessibilidade conferida por semântica/árvore, não por leitor de tela real. |

Capturas do aplicativo real em prévia pausada, sem microfone e sem resultados fabricados:

![Modo foco 1366×768](screenshots/practice-focus-1366x768.jpg)

![Modo foco 812×375](screenshots/practice-focus-812x375.jpg)

## Pedido de revisão

Revisar `git diff 91e2137..codex/practice-visuals -- src/app.mjs src/music.mjs tests README.md docs/integration-contract.md docs/practice-focus-contract.md docs/proposals/practice-focus.css`. O arquivo de design/protótipo do Claude é referência, não implementação do app.

Priorizar: restauração dos controles ao sair; preparação/contagem e anacruse; pontos/fator/anel coerentes; partes sem resultado e modo guiado; permissão de áudio pendente ao navegar; leitura por teclado; CSS herdado em pista baixa. Testar tela cheia nativa manualmente. Registrar arquivo/localização, impacto e reprodução; corrigir antes de integrar. A revisão independente do diff do Codex está **pendente**. Não fazer merge em main nem push nesta rodada.

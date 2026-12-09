# Revisão de experiência e revisão do diff do Codex

Rodada Claude 1, 2026-12-09. Branch claude/interface, base 3d1de3a. Arquivos alterados: src/index.html, src/style.css e os documentos docs/research.md, docs/pedagogy.md e este. Nenhum ID existente foi removido ou renomeado; nenhum ID novo é usado pelo controlador.

## Avaliação da experiência atual

Pontos fortes: visual coerente e calmo; textos honestos sobre limitações; trilha sem bloqueios; exploração pelo teclado separada da prática real; boa área de clique; foco visível.

Problemas encontrados, por impacto:

1. **Prática fora da tela em notebook.** Em 1366×768 (área útil medida 1366×657), o botão Iniciar ficava em y=863 e a tablatura terminava em y=793. Era preciso rolar para começar e, durante o drill, não se via a pista inteira.
2. **Ícone ▶ na sobreposição da tablatura parecia um botão**, mas não era clicável.
3. **"Confira a nota" não aparecia na legenda**: o aluno recebia um feedback vermelho sem explicação, e não sabia que ele não pontua nem zera o combo.
4. **Direção da compensação de latência ambígua** ("ajuste a compensação"), sem dizer para que lado.
5. **Como ler a tablatura** só era explicado na dica do drill 2.
6. **Acessibilidade**: glifos decorativos (▦ ≋ ◷ ✦ …) eram lidos por leitor de tela; faltava link para pular a navegação; o canvas tinha aria-label sem papel de imagem; com a barra lateral recolhida (≤850 px), os botões de navegação não tinham dica visual do nome; dois textos pequenos ficavam abaixo de 4,5:1 de contraste (rodapé da barra lateral 4,44:1 e versão no rodapé 4,47:1).
7. Versão inconsistente: "v0.1" na barra lateral e "v0.1.1" no rodapé.

## Mudanças implementadas

| Problema | Mudança | Verificação |
| --- | --- | --- |
| 1 | Transporte (Iniciar/Pausar/Reiniciar/Explorar) movido para logo acima do cartão do jogo; espaçamentos da tela de prática compactados com `:has()`; tablatura com 264 px de altura quando a janela tem até 820 px de altura (espaço entre cordas ≥ 33 px para notas de 28 px). | Navegador embutido em 1366×657: Iniciar em y=253–299 (antes 863–909); tablatura em y=386–650 (antes 501–793). |
| 2 | Glifo trocado por ♩ e texto "Use o botão Iniciar acima. Depois de quatro pulsos de preparação…". O aviso de permissão do microfone passou para essa sobreposição e some no modo de exploração. | Captura de tela. |
| 3 | Legenda com "Confira a nota / a afinação" (marcador vazado) e "Passou" explicando que o combo zera. | Captura de tela. |
| 4 | Diálogo de áudio: "Tarde → aumente; Cedo → diminua". Coerente com app.mjs, que subtrai o valor do instante detectado. A legenda aponta para ⚙. | Leitura do código. |
| 5 | Bloco recolhível "Como ler a tablatura" (`<details>`, sem JavaScript) no cartão Como praticar. | Captura de tela. |
| 6 | `aria-hidden` nos glifos; link "Pular para o conteúdo" e `main` focável; `role="img"` no canvas; `title` nos botões de navegação; `aria-current="page"` inicial em Minha trilha; cores ajustadas para 5,8:1 e 6,0:1. | Tab mostra o link; contraste calculado pela fórmula WCAG. |
| 7 | "v0.1.1" na barra lateral. | — |

Validação: `npm test` com 15 testes aprovados após as mudanças; navegação real no navegador embutido (Chromium) em 1366×657 e 375×812: abrir drill, alternar para exploração, iniciar, Espaço, pausar ("Em pausa", "▶ Continuar"); sem erros no console. Não houve teste com microfone, instrumento, leitor de tela real, Firefox ou Safari. `:has()` exige navegador de 2023 em diante; em navegador mais antigo só a compactação deixa de valer.

## Propostas ao Codex para src/app.mjs (não implementadas)

1. **HTML inválido no card do drill**: `renderProgress` cria `<p>` dentro de `<button class="drill-card">`. Botões só aceitam conteúdo de frase. Trocar por `<span class="drill-sub">`; o Claude ajusta o CSS (`.drill-copy p` → `.drill-copy .drill-sub`) na mesma integração.
2. **Mostrar o que foi ouvido em "Confira a nota"**: hoje só aparece o alvo. Sugestão: `Ouvi Ré3 · alvo Mi4, corda 1, casa 0`. Ajuda a distinguir corda errada de oitava errada.
3. **Cancelar o pedido de microfone na prática**: enquanto o navegador pede permissão, Iniciar fica desabilitado sem opção de cancelar nessa tela (no afinador já existe "Cancelar solicitação").
4. **Contraste dos números de tempo no canvas** (`#728468` sobre `#17251b`, 3,96:1, 11 px): usar `#93a687` (≈ 6:1).
5. **Contagem regressiva no leitor de tela**: `game-feedback` é `aria-live` e anuncia 4, 3, 2, 1 e cada acerto, competindo com `accessible-target`. Considerar `aria-live="off"` durante a sessão e anunciar só a próxima nota e o resultado final.
6. Textos e drills em docs/pedagogy.md (propostas 1 a 4).

## Revisão independente do diff do Codex (main...codex/core, commit 958e191)

Inspecionado: src/app.mjs, src/music.mjs, os quatro documentos alterados e os testes novos (audio-lifecycle, scoring-regressions, launcher, helper app-harness). Executado: `npm test` numa cópia exportada com `git archive codex/core`, sem tocar no worktree do Codex: **31 aprovados, 1 falha** (achado A). Também foram feitos experimentos com as funções puras de music.mjs. Não executei o app da branch no navegador nem testei com microfone.

### A. O teste do iniciador depende de o cmd procurar na pasta atual — reproduzido

- Local: tests/launcher.test.mjs:12, `spawnSync(ComSpec, ['/d','/c','INICIAR.cmd'], {cwd: folder})`.
- Reprodução: com a variável `NoDefaultCurrentDirectoryInExePath=1` definida (configuração de segurança do Windows, presente neste ambiente), o cmd responde "'INICIAR.cmd' não é reconhecido…", o processo sai com status 1 e stdout vazio, e o teste falha em `/Extrair Tudo/`.
- Impacto: `npm test` falha em máquinas com essa política, sem defeito no iniciador. O status 1 passa por acaso e mascara a causa.
- Correção sugerida: passar o caminho absoluto, `join(folder,'INICIAR.cmd')`. Verificado: com o caminho absoluto, o mesmo ambiente imprime "Extrair Tudo".

### B. Uma perda registrada dentro de `judge` não gera o feedback "Passou" — caminho de código confirmado, frequência depende do tempo

- Local: src/music.mjs, `judge` chama `expireNotes(session, time)`; src/app.mjs `tick` só mostra "Passou" e o flash vermelho quando o **seu próprio** `expireNotes` devolve notas.
- Reprodução (funções puras): `colcheias` a 150% (pulso 0,667 s, janela 0,293 s, notas a cada 0,333 s). Acertar 4 notas, pular a 5ª, acertar a 6ª no tempo: `judge` marca a 5ª como `miss` e devolve `perfect` com combo 1; uma chamada seguinte de `expireNotes` devolve `[]`. No app, o `tick` só expiraria a 5ª nota 0,373 s depois dela, mais a compensação configurada; o ataque da 6ª chega 0,333 s depois mais o atraso de análise (≥ 45 ms de espera do AttackTracker e o intervalo de 35 ms). É uma corrida: com um quadro atrasado ou a página ocupada, `judge` vence.
- Impacto: o aluno vê "Perfeito!" e o combo cair de 4 para 1 sem nunca ter visto "Passou". O placar está correto (é a correção pretendida); o feedback fica incompreensível. O mesmo acontece quando o ataque é de nota errada: aparece "Confira a nota", e a perda anterior some.
- Sugestão: `judge` devolver também as notas expiradas (ex.: `result.expired` ou um campo na sessão como `session.lastExpired`), e o controlador mostrar "Passou" quando houver perdas novas, venham de `tick` ou de `judge`. Teste: harness que chama `submitNote` sem rodar `tick` e espera ver a perda refletida no feedback ou na contagem.

### C. Pontos conferidos sem achado

- Liberação de tracks: `releaseCapture` é chamado em falha de conexão, em resultado obsoleto, no `catch` e em `stopMic`; resultados tardios não substituem uma captura mais nova (`stream !== captured`). Coberto pelos testes 1, 3 e 8 de audio-lifecycle.
- Gerações de início e de captura: trocar de tela, ocultar a página, abrir configurações e entrar em modo de repetição invalidam inícios pendentes; `stopSession` reabilita Iniciar.
- `mergeDrillProgress`: não altera a entrada; reimportar não infla tentativas; empate de precisão fica com a velocidade maior. Formato v1 preservado.
- Pontuação: janelas e valores mantidos; combo agora não depende da cadência de desenho (teste "render cadence").

### D. Lacunas de teste

- O harness não executa `tick`/requestAnimationFrame. Por isso não há teste do que o aluno **vê** (feedback, flash, `session-position`) após perdas, pausa/retomada ou fim de sessão. O achado B passa por essa lacuna.
- `querySelector('dialog[open]')` no harness depende de `.open` do elemento falso; não cobre fechar com Esc (`cancel`).
- O evento `statechange` é simulado chamando `changeState`; não há teste de contexto `interrupted` (Safari) nem de contexto fechado e recriado com captura ativa.
- O caso "permissão pendente na prática" (achado de UX 3) não tem teste nem UI de cancelamento.

### Observações de sincronização percebida (sem defeito novo)

A tolerância do `tick` (80 ms + compensação) atrasa o aparecimento de "Passou" em relação à linha de toque; a 60 BPM a nota perdida fica vermelha cerca de 0,38 s depois de cruzar a linha. É coerente, mas convém registrar em docs/limitations.md que o "Passou" é intencionalmente tardio.

---

# Rodada 2 — refinamento visual e avaliação heurística (practice-polish)

Data: 2026-12-09. Autor: Claude. Branch claude/practice-polish, base ed121d3 (codex/practice-visuals, com a integração de ataques rápidos e o diagnóstico de entrada).

**Arquivos alterados:**

- src/style.css;
- src/index.html, só microcopy e semântica estáticas, com todos os IDs preservados;
- este documento;
- docs/practice-polish-handoff.md.

## Escopo, método e limites

**Ambiente.** Navegador embutido (Chromium), servidor local do próprio worktree (`node scripts/server.mjs --port 3811 --no-open`). O armazenamento é separado por porta, então nenhum recorde, progresso ou preferência real foi criado ou alterado.

**Larguras.** 1366×657 (área útil de um notebook 1366×768), 1920×969 (área útil de 1920×1080) e 375×812.

**Tarefas executadas:**

- abrir a trilha, entrar no drill 1 e na peça Für Elise completa;
- explorar pelo teclado, iniciar, pausar, continuar e reiniciar;
- abrir as configurações, alterar, cancelar e confirmar que a mudança foi descartada;
- usar o afinador, a biblioteca de músicas e o progresso;
- focar a importação pelo teclado.

**Limites:**

- Sem microfone, instrumento ou leitor de tela reais.
- Os estados do medidor de entrada foram verificados criando cópias temporárias do painel na página, apenas para conferir cores e símbolos. Não são testes de áudio.
- Os controles novos do Codex ainda não existem nesta base. O CSS deles foi conferido com marcação temporária injetada na página, sem gravar nada nem commitar. Isso não significa que esses controles funcionam.
- As capturas de tela ficaram na sessão e não foram commitadas: imagens não estão na lista de arquivos autorizados. As medidas abaixo substituem as imagens.

**Severidade (escala Nielsen):** 0 = sem problema, 1 = cosmético, 2 = dificuldade recuperável, 3 = prejudica uma tarefa central, 4 = impede o uso.

**Evidência:**

- **O** = observado no navegador;
- **C** = leitura de código;
- **H** = hipótese a validar com pessoas ou com hardware;
- **P** = proposta.

## Achados

| ID | Fluxo | Problema | Sev. | Impacto | Reprodução / evidência | Estado |
| --- | --- | --- | --- | --- | --- | --- |
| R2-01 | Prática, notebook | A linha de status abaixo da pista (microfone, nota ouvida, posição) ficava fora da primeira tela: pista em y=386–650 e status em y=665–683, com 658 px de altura útil. | 3 | Durante o exercício não se via se o microfone ouvia nem em que nota se estava, sem rolar. | **O:** abrir o drill 1 a 1366×657 e medir `#tab-wrap` e `#session-position`. | **Corrigido (CSS):** pista em y=327–613, 286 px de altura (antes 264). Status em y=624–642. |
| R2-02 | Prática, monitor grande | A pista tinha altura fixa de 292 px e sobrava área vazia a 1920×969. A distância entre cordas segue a altura (`tabLayout`: gap = (h−122)/5). | 2 | Cordas mais próximas do que o necessário, e leitura menos confortável a distância. | **O:** 1920×969, `#tab-wrap` com 292 px. | **Corrigido:** a altura acompanha a janela, `clamp(250px, 100vh − 372px, 380px)`. 380 px a 1920×969 (gap ≈ 52 px). |
| R2-03 | Prática | A legenda dos dedos (a chave das cores) aparecia depois do painel "Sinal da entrada", a ~220 px da pista. | 2 | Quem estranha uma cor precisa procurar a legenda longe do que está lendo. | **O:** `#finger-legend` em y=874 e o painel de entrada em y=710, a 1366. | **Corrigido:** a legenda vem logo abaixo da pista, e o painel de entrada depois. Só a ordem visual mudou. A legenda não tem elemento focável, então a ordem de foco segue igual. |
| R2-04 | Prática | O painel "Sinal da entrada" ocupava 152 px para uma linha de estado. | 1 | Empurra o conteúdo para baixo. | **O.** | **Corrigido:** uma linha (título, medidor, ação) mais o estado: 92 px. |
| R2-05 | Prática | Durante a sessão, o botão Iniciar desabilitado ("Em andamento") parecia um botão principal apagado. | 1 | Ruído e sugestão de uma ação indisponível. | **O.** | **Corrigido:** passa a parecer um chip de estado, com contorno tracejado. |
| R2-06 | Prática, preparação | A contagem regressiva aparece só como um número pequeno no centro do placar, com "Prepare-se · conte os pulsos". A preparação das mãos vai ganhar segundos próprios (Codex). | 3 | Hoje não há tempo para pegar a palheta, e o número pequeno não chama atenção. | **O:** iniciar e observar `#game-feedback`. **C:** `tick()` chama `setFeedback(String(count), …)` sem tipo. | **P:** classes `count` e `prep` já estilizadas (numeral grande, cor própria para a preparação). O Codex precisa passá-las em `setFeedback` (handoff). |
| R2-07 | Configurações | O diálogo tinha 1360 px de conteúdo numa janela útil de 590 px. **Pronto** ficava em y=1317, a ~730 px de rolagem. A entrada de áudio e o teste vinham depois da compensação. | 3 | Configurar a entrada e salvar exigia uma rolagem longa. Quem rola pouco pode fechar no × e perder o ajuste (fechar = cancelar). | **O:** abrir ⚙ a 1366×657, medir `scrollHeight` e a posição do botão `save`. | **Corrigido:** duas colunas acima de 900 px (atraso/sensibilidade e entrada/teste) e visualização embaixo, em duas colunas. Conteúdo de 819 px, e **Pronto** fixo no rodapé visível (y=584–630) em qualquer rolagem. Em telas estreitas, Pronto ocupa toda a largura e também fica fixo. |
| R2-08 | Configurações / entrada | Os estados do medidor tinham só texto, todos na mesma cor. | 2 | "Sem sinal", "baixo" e "saturado" se distinguiam apenas lendo a frase. | **C:** `renderInputState` define `data-state`. **O:** cópias temporárias. | **Corrigido:** cada estado tem um símbolo decorativo (oculto para leitores de tela) e uma cor. O medidor fica âmbar em "baixo" e vermelho em "saturado" e "sem sinal". O texto continua sendo a fonte da informação. |
| R2-09 | Configurações | Dentro das configurações, o painel diz "Teste o microfone nas configurações". | 1 | Instrução circular. | **O.** | **P:** texto por contexto (handoff). |
| R2-10 | Biblioteca | O nível do arranjo era um número numa caixa, perto de ☆☆☆, e o selo da capa era um número num círculo sem rótulo. | 2 | É fácil ler "2" como pontuação ou ver a dificuldade como estrelas. | **O.** | **Corrigido:** o selo da capa diz "Nível 2 +" (a partir do nível). Cada arranjo mostra "Nível 2". As estrelas ficam douradas e associadas a "Sem resultados ainda" ou ao recorde. |
| R2-11 | Velocidade | "100% · original" sugere o andamento da obra original. 100% é o andamento do arranjo de estudo. | 2 | Expectativa errada, por exemplo em Für Elise. | **O.** | **Corrigido (HTML):** "100% · tempo do arranjo", com o valor inalterado. |
| R2-12 | Progresso, teclado | O input de importação tinha `hidden` dentro de um `label`. Com isso ficava fora da ordem de tabulação (achado H03 do Codex). | 3 para quem usa só teclado | Impossível importar progresso sem mouse. | **C/O:** antes, Tab não alcançava o controle. | **Corrigido:** input visualmente oculto mas focável (`.file-input`), e o rótulo mostra o foco com `:focus-within`. O mesmo ID e o mesmo evento `change`. Verificado: `focus()` atinge o input e o contorno aparece. |
| R2-13 | Leitura da tablatura | O guia dizia "Os números embaixo contam o compasso: 1, 2, 3, 4", mas em 3/8 há três pulsos. Também não explicava a cor (dedo) nem a cauda (duração). | 2 | Confusão entre dedo e casa, já apontada pelo Codex. | **O.** | **Corrigido (HTML):** cor = dedo, com o significado de cada cor e a observação de que não é casa nem resultado. Cauda = duração sugerida. Números = pulsos do compasso. |
| R2-14 | Prática, texto inicial | A sobreposição inicial é reescrita pelo controlador (app.mjs:496). Minha versão estática só aparece antes da primeira troca de modo. | 1 | Texto inconsistente entre o primeiro carregamento e os seguintes. | **C.** | **P:** atualizar a cópia no controlador (handoff). |
| R2-15 | Prática, opções novas | O grupo de opções do Codex (preparação, %, esperar, parte) acrescenta uma linha. Medido com marcação temporária a 1366×657: o status volta a cair abaixo da primeira tela (y=683). | 2 (futuro) | Volta parcialmente o problema de R2-01. | **O** (marcação temporária). | **Mitigado:** o grupo é compacto (uma linha de ~52 px) e a pista encolhe até 250 px quando ele existe. **P:** colocar `#practice-options` dentro de `.practice-toolbar` ou atrás de uma divulgação "Opções de treino". |
| R2-16 | Legenda de dedos e controles instalados | Estilos inline no controlador (legenda, painéis, fieldsets) impedem ajustar padding, borda e cor sem `!important`. | 1 | Inconsistência de espaçamento, e manutenção difícil. | **C:** app.mjs 753, 754, 763, 764, 820–829. | **P:** lista de remoção no handoff. |
| R2-17 | Ouvir / praticar / esperar | Os três modos aparecem só como um chip no cabeçalho ("Prática com microfone" ou "Exploração · sem XP"), um botão de texto e uma caixa "Ouvir notas (prévia)" na barra. O modo "Esperar pela nota" vai somar um quarto estado. | 2 | **H:** não fica claro o que pontua e o que espera, principalmente ao alternar a prévia, que recomeça o drill. | **O** + **C.** | **P:** controle segmentado de modo (Ouvir · Praticar · Praticar esperando) no lugar do chip mais a caixa, com a frase "pontua / não pontua" ao lado (handoff). |
| R2-18 | Antecipação a 375 px | A linha de toque fica em x=74 de ~320 px. Sobra pouco horizonte em andamentos rápidos (H05 do Codex). | 2 | Leitura antecipada curta no celular. | **O.** | Sem mudança. **P:** no celular, linha de toque a 16% e cabeças de 24 px (canvas, Codex). |
| R2-19 | Movimento reduzido | Com a preferência de movimento reduzido, a pista continua rolando (H06 do Codex). As transições CSS já eram desligadas, e agora também as animações. | 2 | Pessoas sensíveis a movimento contínuo. | **C.** | **P:** modo de leitura estática (handoff). |

## Heurísticas em foco

**Tempo e antecipação.** A pista ganhou altura no notebook e no monitor, e os 78% à direita da linha de toque continuam servindo de horizonte. A preparação ainda depende do controlador (R2-06). Uma recomendação de canvas para o Codex: mostrar uma barra de progresso da preparação sobre a pista, em vez de só o número.

**Carga visual.** No notebook, a primeira tela agora traz só cabeçalho, opções, transporte, placar, pista e status. Legenda, entrada e instruções vêm em seguida, nessa ordem de utilidade.

**Consistência:**

- os botões usam a mesma forma de pílula, também na biblioteca;
- os rótulos de nível usam a palavra "Nível";
- a ordem dos estados da entrada é sempre a mesma, nos três lugares onde o painel aparece;
- os novos controles herdam a altura de alvo (40 px) dos demais.

**Recuperação de erro:**

- configurações com Pronto visível;
- entrada com estado inequívoco e ação "Escolher / testar entrada" ao lado do medidor;
- cancelar continua restaurando os valores (verificado).

**Ouvir, praticar e esperar.** Continua sendo o ponto mais fraco da hierarquia (R2-17). Uma proposta concreta está no handoff.

## Verificação desta rodada

- `npm test`: **109 testes, 102 aprovados, 7 ignorados, 0 falhas.** Os ignorados exigem PowerShell 7 para os leitores XML/MXL nativos, ausente neste ambiente.
- Navegador, sem erros no console: navegação, início da exploração, pausa, abertura das configurações, cancelamento (a subdivisão alterada voltou ao valor salvo), afinador e progresso. Sem rolagem horizontal a 375 px nas telas de prática, afinador, músicas e progresso.
- O HTML independente é gerado por scripts/build.mjs, que incorpora style.css. Não alterei o build nem o iniciador.

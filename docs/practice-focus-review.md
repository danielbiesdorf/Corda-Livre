# Modo foco: revisão do Claude

Branch `claude/focus-review`, criada de `463010b`. Diff revisado: `91e2137..463010b` (implementação Codex `3f05784` + design `463010b`). Sem merge em main, push ou publicação.

## Commits

| Commit | Conteúdo |
| --- | --- |
| `fc89ea0` | Migração: `#practice-focus-styles` sai de `installPracticeFocus()` e vira a seção "Modo foco" no fim de `src/style.css`, mesmos seletores sob `#view-practice.focus`. Legenda usa `--finger-0..4` (valores iguais a FINGER_STYLES, conferidos no navegador). `docs/proposals/practice-focus.css` removido; contrato, handoff e integration-contract apontam para style.css. Em app.mjs, só a remoção do bloco e do comentário. |
| (commit 2) | Correções visuais: rótulos D1–D4 em pista baixa, rótulo de modo restaurado ao sair do foco, fundo da legenda no foco, capturas atualizadas e este relatório. |

Exceção usada em `src/app.mjs`: extração dos estilos (commit 1) e dois ajustes de apresentação (R-03, R-04). Julgamento, pontuação, progress.v1, áudio e captura não foram tocados.

## Achados

Severidade: **alta** bloqueia uso; **média** atrapalha uma tarefa ou leitura; **baixa** é cosmética ou de borda. "Preferência" não é defeito.

| ID | Sev. | Onde | Impacto e reprodução | Situação |
| --- | --- | --- | --- | --- |
| R-01 | média · a11y | `style.css` `#view-practice.focus #pause-button:disabled{display:none}` + `pauseSession` | Pausar pelo teclado perde o foco: o botão Pausar fica desabilitado e oculto, e `document.activeElement` vira `body`. Repro conferida: foco em `#pause-button` → ativar → `activeElement` = BODY. Fora do foco o botão desabilitado também perde o foco (pré-existente); no foco ele ainda some. | **Proposta Codex**: ao pausar com o foco no HUD, mover o foco para `#play-button` ("Continuar"). Não corrigido: é fluxo de sessão. Só com CSS não resolve, porque um botão desabilitado perde o foco de qualquer jeito. |
| R-02 | média · fluxo | `installPracticeFocus` / toast de microfone | No foco, a recusa do microfone mostra "Você também pode explorar pelo teclado", mas `#demo-button` e `#note-preview` ficam ocultos no foco. Não há como trocar de modo sem sair. Repro: microfone bloqueado → foco → Iniciar. | **Proposta Codex**: seletor de modo no HUD (Ouvir / Praticar / Explorar) ou texto do toast que mande sair do foco quando `focusActive`. |
| R-03 | baixa | `syncFocusHud` reescreve `#practice-mode-label` | Ao sair do foco, o rótulo original continuava com o texto do HUD ("Praticar · pontua no ritmo" em vez de "Prática com microfone"; "Ouvir · não pontua" em vez de "Prévia sonora · sem XP"). | **Corrigido** em `setPracticeFocus(false)`: recalcula o texto pelo estado (prévia/exploração/guiado/microfone). Conferido nos dois modos. |
| R-04 | média · legibilidade | `drawTab`, rótulo `D${finger}` | Em pista baixa (812×375: gap ≈ 25 px, cabeça 26 px), D1–D4 ficavam desenhados sobre a corda de cima e sobre caudas vizinhas. | **Corrigido**: se `gap < size/2+18`, o rótulo vai à esquerda da cabeça sobre placa escura. Pistas altas não mudam (1366×768: acima da cabeça). Cor continua = dedo. |
| R-05 | baixa · visual | `.finger-legend` (polish) dentro do foco | O fundo `--surface-low` da legenda virava uma caixa justa atrás de "Cor = dedo". | **Corrigido**: `background:none` e alinhamento central no foco. |
| R-06 | baixa | toast fora de `#view-practice` | Em tela cheia nativa, só o elemento em tela cheia é renderizado. Toasts (áudio indisponível, falhas) ficam invisíveis. Diálogos usam a camada superior e aparecem. | **Proposta Codex**: anexar `.toast` ao elemento em tela cheia enquanto ela durar. Precisa de teste manual. |
| R-07 | baixa · robustez | `style.css`, regra polish `#view-practice:has(#practice-options:not([hidden])) .tab-wrap{height:clamp(…)}` | Especificidade maior que o `height:auto` do foco. Funciona só porque `flex:1` ignora `height`. | Registrado, sem mudança. Se o layout do foco deixar de ser flex, sobrescrever. |
| R-08 | baixa · pré-existente | `renderPracticeOptions` | Escreve "Prática com microfone" mesmo em modo prévia ao re-renderizar opções. | Proposta Codex (anterior ao foco). |
| P-01 | preferência | topbar oculta no foco | Engrenagem de configurações não fica acessível dentro do foco; mudar leitura/subdivisão exige sair. | Opcional: botão ⚙ no HUD. |
| P-02 | preferência | 812×375 | Placa do rótulo de uma nota que está saindo pela esquerda é cortada pela coluna das letras das cordas. | Aceitável: nota já passou. |

## Verificado sem defeito

Navegador embutido, HTTP local em porta isolada (`3813`), armazenamento separado, sem microfone (bloqueado), prévia sonora:

- Entrar/sair 5×: 0 IDs duplicados, nenhum marcador de retorno sobrando. Sidebar/topbar/rodapé recuperam `hidden`/`inert`. Iniciar/Pausar continuam funcionando após sair, com handlers preservados.
- Escape sai do foco e devolve o foco a `#focus-toggle`. Com diálogo aberto, Escape não sai. Navegar para Afinador sai do foco. O afinador abre normal e as configurações abrem depois.
- Preparação → contagem (2 pulsos, texto de anacruse) → notas. A faixa reservada não cobre a pista. Feedback de resultado some visualmente após 900 ms, mas o texto continua.
- Prévia: "não pontua", placar e sequência "—". Velocidade ±5 desabilitada durante execução, habilitada pausada; mudar reinicia com mensagem. "pontos × 0,65" igual ao fator de `renderPointMultiplier`.
- Trocar parte no foco mantém prévia e repetição. `aria-current="step"` na parte certa; playhead coerente. Repetição alterna `#loop` e `aria-pressed`.
- Tela cheia recusada → toast "Não foi possível abrir tela cheia. O modo foco continua ativo." e o foco segue.
- 1366×768: HUD 87 / faixa 66 / pista 497 / rodapé 94 px. 812×375: 57 / 42 / 201 / 53 px. Sem rolagem horizontal ou vertical. Geometria idêntica antes e depois da migração.
- Build: `dist/index.html` e `Corda Livre.html` incorporam a seção "Modo foco". Nenhum `src`/`href` externo. Nenhuma dependência nova.

## Testes

- `npm test` (inclui build): **137 testes, 130 aprovados, 0 falhas, 7 ignorados**. Os 7 ignorados exigem PowerShell 7, ausente neste ambiente; Codex relatou 0 ignorados no dele.
- Capturas novas, aplicativo real em prévia pausada, Chrome headless por CDP, sem dados fabricados: [1366×768](screenshots/practice-focus-1366x768.jpg), [812×375](screenshots/practice-focus-812x375.jpg).

## Limites

- Testes simulados e prévia sonora não provam precisão de nota, ataque ou latência em instrumento real. O microfone não foi usado.
- A entrada bem-sucedida em tela cheia nativa e o R-06 precisam de confirmação manual. O navegador de automação recusa `requestFullscreen`.
- Estados de parte com resultado salvo (done/practice, guiado) não foram exercitados no navegador, porque o armazenamento isolado está vazio. A cobertura vem dos testes do Codex.
- Movimento reduzido conferido só por leitura de código (CSS `transition:none`, palheta estática). Não foi emulado.
- Sem leitor de tela real; semântica conferida pela árvore e pelos atributos.

## Para o Codex

Revisar `git diff 463010b..claude/focus-review`. Propostas: R-01, R-02, R-06, R-08. Se aceitar R-03/R-04 como estão, a ponte de estilos está encerrada. Não reinstalar `<style>` no controlador.

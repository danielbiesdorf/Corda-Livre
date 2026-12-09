# Handoff: refinamento visual (Claude → Codex)

Branch: `claude/practice-polish`, base `ed121d3` (`codex/practice-visuals`). Nada foi enviado por push, publicado ou integrado à main. A avaliação completa está em docs/ux-review.md, "Rodada 2".

## O que mudou

| Arquivo | Mudança |
| --- | --- |
| src/style.css | Seção "Claude practice-polish" no fim do arquivo, sem reescrever regras anteriores. Detalhes abaixo. |
| src/index.html | Só texto e semântica estáticos. IDs, valores e marcadores do build preservados. Detalhes abaixo. |
| docs/ux-review.md | Avaliação heurística da rodada 2. |
| docs/practice-polish-handoff.md | Este documento. |

**src/style.css:**

- tokens no estilo Material 3 e cores dos dedos como variáveis;
- tela de prática compacta, com a pista proporcional à janela;
- ordem visual: legenda dos dedos antes do painel de entrada;
- painel de entrada compacto;
- estados do medidor com símbolo e cor;
- diálogo de configurações em duas colunas, com Pronto fixo;
- estilos para os controles novos do contrato;
- rótulos de nível na biblioteca;
- foco visível no import e no `summary`;
- animações desligadas com movimento reduzido.

**src/index.html:**

- O input `#import-progress` trocou `hidden` pela classe `file-input`. Assim fica focável pelo teclado; o mesmo ID e o mesmo `change`.
- A opção de velocidade de valor 1 passou de "100% · original" para "100% · tempo do arranjo".
- O guia "Como ler a tablatura" agora explica a cor = dedo, a cauda = duração e os números = pulsos do compasso.
- Microcopy mais curta no topo das configurações e na sobreposição inicial.

Nenhum arquivo do Codex foi tocado: app.mjs, music.mjs, repertoire.*, calibration.mjs, scripts, tests, content, package.json e os contratos.

## Antes e depois (medido no navegador, sem dados reais)

| Medida | Antes | Depois |
| --- | --- | --- |
| 1366×657: pista (`#tab-wrap`) | y=386–650, 264 px | y=327–613, 286 px |
| 1366×657: linha de status (`#session-position`) | y=665–683, fora da tela | y=624–642, visível |
| 1366×657: legenda dos dedos | y=874, depois do painel de entrada | logo abaixo da pista (y=665) |
| 1920×969: pista | 292 px | 380 px |
| Painel "Sinal da entrada" na prática | 152 px | 92 px |
| Configurações a 1366×657: conteúdo / posição do Pronto | 1360 px; Pronto em y=1317 | 819 px; Pronto fixo em y=584–630 |
| 375 px: rolagem horizontal (prática, afinador, músicas, progresso) | nenhuma | nenhuma |

As capturas foram feitas na sessão e não estão no repositório: imagens não estão entre os arquivos autorizados.

## Contrato visual pronto para os controles novos

Todos os seletores abaixo já estão estilizados em src/style.css. Nenhum controle foi criado no HTML.

### Grupo de prática: `#practice-options.practice-options`

Cada campo é `label.practice-field`, com o texto e depois o controle. No PC fica numa linha compacta de ~52 px; no celular, em grade.

```html
<div id="practice-options" class="practice-options" role="group" aria-label="Opções de treino">
  <label class="practice-field">Preparação <input id="prep-seconds" type="number" min="0" max="30" step="1" inputmode="numeric"> <small>s</small></label>
  <label class="practice-field">Velocidade <input id="speed-custom" type="number" min="10" max="200" step="1" inputmode="numeric"> <small>%</small></label>
  <label class="practice-field"><input id="wait-for-note" type="checkbox"> Esperar pela nota</label>
  <label class="practice-field">Parte <select id="practice-section">…</select></label>
</div>
```

- `#speed` continua como atalho.
- Recomendação: inserir o grupo **dentro** de `.practice-toolbar`. Nesse caso o CSS remove a borda e o fundo próprios. Como bloco separado, acrescenta uma linha, e a 1366×657 a pista encolhe para 250 px para manter a maior parte do status visível.

### Seções: `#section-progress.section-progress`

Use uma lista. O texto de cada item é obrigatório: os símbolos são decorativos e ocultos para leitores de tela.

```html
<ol id="section-progress" class="section-progress" aria-label="Partes do exercício">
  <li data-state="done">Parte 01 · 92% no ritmo</li>
  <li data-state="practice" data-mode="guided">Parte 02 · 61%</li>
  <li data-state="untrained" aria-current="true">Parte 03 · ainda não treinada</li>
</ol>
```

- **Valores de `data-state`:**
  - `untrained`: contorno tracejado e ○;
  - `done`: ✓ verde;
  - `practice` (resultado abaixo do critério): ↻ âmbar.
  - Também são aceitos os sinônimos `nao-treinada`, `concluida` e `treinar`.
- **Parte ativa:** `aria-current="true"` (ou `step`, ou a classe `active`) recebe contorno de 2 px na cor de destaque e ▶.
- **Modo com ajuda:** `data-mode="guided"` (ou `guiado`) acrescenta o selo "com ajuda".
- **Itens clicáveis:** se as partes selecionarem a seção, use `<button>` dentro do item ou direto em `.section-progress`. O CSS cobre `.section-progress > button` com o mesmo visual.
- **Dados:** não invente percentuais. Mostre "ainda não treinada" quando não houver resultado. O critério de "done" deve ser o mesmo dos drills (80%).

### Entrada e calibração

- Os painéis `#input-settings-panel`, `#input-tuner-panel` e `#input-practice-panel` (ou a classe planejada `.input-diagnostics`) ficam como linha compacta: título, medidor e ação, com estado e detalhe abaixo.
- `[id$="-status"][data-state]` mostra cor e símbolo para cada estado:

  | Estado | Símbolo | Cor |
  | --- | --- | --- |
  | desligada | ○ | neutro |
  | aguardando / iniciando / referência | … | neutro |
  | sem-sinal | ✕ | vermelho |
  | baixo | ↓ | âmbar |
  | som | ∿ | azul |
  | nota | ♪ | verde |
  | saturado | ▲ | vermelho claro, negrito |

  O medidor acompanha a cor nos estados baixo, saturado e sem-sinal.
- `#input-test[aria-pressed="true"]` e `#calibrate-input[aria-busy="true"]` recebem destaque. Proposta: definir esses atributos enquanto o teste ou a calibração rodam.
- `#calibration-status[data-state="ok"|"erro"|"falha"]` muda de cor. `.calibration-help` deve ser uma lista curta (`<ul>`).
- **Ordem sugerida no grupo de entrada:** escolher a entrada → Testar → medidor → Calibrar → estado → ajuda.

### Feedback (`setFeedback`, terceiro argumento)

| Classe | Uso | Visual pronto |
| --- | --- | --- |
| `count` | contagem de pulsos (hoje sem classe em `tick()`) | numeral grande, detalhe pequeno |
| `prep` | segundos de preparação das mãos | numeral grande em azul |
| `waiting` | "Esperando a nota…" no modo esperar | azul, sem cor de erro |
| `recovered` | nota recuperada após espera | azul claro, distinto do perfeito |

`perfect`, `early`, `late` e `miss` continuam como estão.

## Propostas que dependem do controlador (por função e ID)

1. **Remover estilos inline** (app.mjs):
   - `installVisualOptions`: tirar `group.style.cssText` e o `style` do `<legend>`; aplicar a classe `settings-group`. O CSS atual já estiliza o fieldset pelo ID `#tab-visual-options`.
   - Legenda dos dedos: `legend.style.cssText` → classe `finger-legend`. Nos `<span style="color:…">`, trocar por `class="finger finger-N"`, com N = 0..4, e usar as variáveis `--finger-N`, que já existem com as mesmas cores de `FINGER_STYLES`. Não mude o significado: cor = dedo, nunca casa nem resultado.
   - `inputWidget`: remover o `cssText` do painel, do `meter`, do `status` e do `detail`; adicionar `class="input-diagnostics"` ao painel.
   - `installInputControls`: remover o `cssText` do fieldset; adicionar a classe `settings-group`.
   - Depois disso, posso trocar os seletores por ID por classes numa rodada curta.
2. **Ordem no diálogo** (`installInputControls`): inserir `#audio-input-options` **antes** do parágrafo da compensação, e não depois da sensibilidade. A ordem fica: escolher a entrada → testar/calibrar → sensibilidade → compensação. Hoje o CSS mostra duas colunas sem reordenar o DOM, porque reordenar visualmente quebraria a ordem de foco.
3. **Texto do painel nas configurações** (`installInputControls` / `renderInputState`): no estado inicial, "Teste o microfone nas configurações" é circular dentro do próprio diálogo. Sugestão: em `input-settings`, "Clique em Testar entrada e toque uma corda solta."
4. **Contagem e preparação** (`tick`): `setFeedback(String(count), 'Prepare-se · conte os pulsos', 'count')`. Na preparação: `setFeedback(String(segundos), 'Pegue a palheta e posicione a mão', 'prep')`.
   - Canvas: durante a preparação, uma barra fina sobre a pista que esvazia até zero. O primeiro alvo fica realçado na linha de toque, sem mover a pista.
5. **Sobreposição inicial** (app.mjs:496), para a prática: "Aperte Iniciar acima. Você terá alguns segundos de preparação e uma contagem de pulsos antes da primeira nota. Toque quando o número encostar na linha clara." Use a frase só quando a preparação existir. Até lá, mantenha a contagem.
6. **Modo visível** (R2-17): trocar o chip `#practice-mode-label` mais a caixa `#note-preview` por um controle segmentado de três opções: Ouvir · Praticar · Praticar esperando a nota (radios num `fieldset`, nomes acessíveis). Ao lado, uma frase: "Não pontua", "Pontua no ritmo" ou "Pontua metade; espera a nota certa".
   - `#wait-for-note` pode continuar como checkbox se for mais simples. Nesse caso, o chip do cabeçalho deve dizer "Praticar · espera a nota".
7. **Velocidade:** quando `#speed-custom` existir, mostre em `#bpm-value` o BPM efetivo e diga ao lado "pontos × 0,72" (o fator real), para deixar explícito que os pontos são multiplicados pela velocidade. Não use "original": 100% é o tempo do arranjo de estudo.
8. **Biblioteca:** renomear "estrelas" no texto de ajuda para "Estrelas = seu resultado (60/80/95%); Nível = dificuldade do arranjo". No selo da capa, `aria-hidden` está correto. O CSS acrescenta "Nível … +", que significa "a partir do nível".
9. **Canvas no celular (H05):** abaixo de 550 px, linha de toque em 16% da largura (hoje `max(74, w*.22)`) e cabeças de 24 px.
10. **Movimento reduzido (H06):** oferecer "pauta fixa", com cursor andando sobre o compasso atual e a página virando a cada compasso.
11. **Cards de drill (H07):** trocar o `<p>` dentro do `button` por `<span class="drill-sub">`. Ajusto o CSS (`.drill-copy p` → `.drill-copy .drill-sub`) quando isso entrar.

## Testes

- `npm test` neste worktree: **109 testes, 102 aprovados, 7 ignorados, 0 falhas.** Os ignorados exigem PowerShell 7 para os leitores XML/MXL nativos. Nenhum teste foi alterado.
- No navegador (Chromium embutido, porta 3811, armazenamento isolado), sem erros no console:
  - navegação;
  - drill e peça;
  - explorar, iniciar, pausar e continuar;
  - configurações: abrir, alterar e cancelar, com restauração confirmada;
  - afinador, biblioteca e progresso;
  - foco no import;
  - 1366×657, 1920×969 e 375×812.
- Não testado: microfone real, leitor de tela, Firefox/Safari, abertura `file://` no navegador (a automação não abre esse protocolo) e o iniciador Windows. Não alterei o build nem o `INICIAR.cmd`, e o HTML independente incorpora o mesmo style.css.

## Limitações e riscos

- **`:has()`:** usado para compactar a prática e colorir o medidor por estado. Navegadores anteriores a 2023 perdem só esses refinamentos.
- **`content: "…" / ""`:** sintaxe de texto alternativo vazio, para ocultar símbolos decorativos de leitores de tela. Navegadores sem suporte podem ler o símbolo, mas o texto do estado continua presente.
- **Ordem visual com `order`:** só a legenda dos dedos troca de lugar com o painel de entrada. A legenda não tem elemento focável.
- **Altura da pista:** acompanha `100vh`. Barras do navegador que mudam a altura, como no celular, podem redimensionar a pista. O canvas se redesenha a cada quadro durante a sessão e no evento `resize`.
- **Seletores por ID:** alguns dependem de IDs instalados pelo controlador (`#finger-legend`, `#input-*-panel`, `#tab-visual-options`). Se o Codex renomeá-los, o estilo some sem quebrar o funcionamento.

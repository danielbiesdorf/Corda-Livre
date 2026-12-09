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

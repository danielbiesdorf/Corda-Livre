# Modo foco: contrato para revisão do Claude

Base: `91e2137`, branch `codex/practice-visuals`. Design: Claude `54e574b`, após revisão de `4bb3300` e do protótipo nas duas resoluções solicitadas. Sem alteração de `src/index.html` ou `src/style.css`.

## Proposta de estrutura e estilos

O controlador instala o HUD funcional (estrutura, eventos, movimento dos controles). A apresentação está em `src/style.css`, seção "Modo foco", com os mesmos seletores sob `#view-practice.focus` e a legenda gerada a partir de `--finger-0..4` (iguais a FINGER_STYLES). A ponte temporária `#practice-focus-styles` foi removida na revisão do Claude (branch `claude/focus-review`). Não instalar um segundo HUD no HTML nem recriar estilos no controlador.

- `#focus-toggle`: entrar/sair, `aria-pressed`; `#view-practice.focus` ocupa a janela, sem exigir Fullscreen API.
- `#focus-hud`: transporte original, `#focus-title`, modo original, `#focus-part`, `#focus-speed-down`, `#focus-speed-value`, `#focus-speed-up`, `#focus-factor`, placar e sequência originais. `#focus-combo-ring` é decorativo, progresso até o próximo grupo de cinco acertos; jamais um multiplicador fictício.
- `#focus-fullscreen`: tela cheia opcional por gesto; falha não impede foco. Escape sai da tela cheia primeiro, depois do foco. Navegação restaura os controles e sai da tela cheia.
- `#focus-cue`: faixa reservada antes do canvas; recebe o feedback original. Preparação/contagem não cobrem notas. Resultados desaparecem visualmente após 900 ms; texto acessível permanece.
- `#focus-footer`: repetição com `aria-pressed`, mapa original e legenda original. `canvas.section-mini` decorativo; `#section-playhead` decorativo indica posição real. Estados e resultados vêm exclusivamente de progress.v1, separados para treino guiado.

Nós com IDs existentes são movidos e restaurados, preservando handlers, estado e identidade. Velocidade em passos de 5 pontos percentuais, 10–200%; durante a execução os botões ficam desabilitados. Pausar e alterar reinicia o exercício, como o seletor atual; instrução explícita no HUD. Prévia/exploração não pontuam. Sequência não é multiplicador de pontos.

## Canvas

`tabLayout` é a única fonte de gap/strike/tamanho quadrado: strike=max(80,w×0,18), cabeça=clamp(26,gap×0,62,40). Notação opcional aparece ao lado da parte superior da cabeça para preservar o quadrado e o número da casa. Cores exclusivamente de FINGER_STYLES. Resultado apenas contorno/símbolo (inclui recuperada azul); perda com 35% de opacidade. Sem trajetória pontilhada, arte externa ou braço 3D. Palheta usa rhythmGuide no relógio de áudio; movimento reduzido fixa a palheta na próxima corda.

## Invariantes e validação

Não alterar julgamento, bônus, calibração, armazenamento v1 ou captura. Documentar testes simulados separadamente de instrumento real. Claude deve revisar o diff contra `91e2137` antes de integrar. Entrega e desvios em `docs/practice-focus-handoff.md`.

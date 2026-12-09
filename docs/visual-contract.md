# Contrato do protótipo visual — 2026-12-09

Branch codex/practice-visuals, baseada em codex/core 409adcb e claude/interface ce99f34. A combinação é isolada: main e a branch do Claude não foram alteradas. Este contrato documenta o protótipo para revisão do Claude antes de qualquer integração na principal.

## Dados e compatibilidade

- Nota ganha finger: 0 = solta; 1 = indicador; 2 = médio; 3 = anelar; 4 = mínimo; null/ausente = não indicado. A digitação é escrita pelo autor do drill, nunca calculada pela casa no desenho. Não representa detecção da mão pelo microfone.
- durationBeats é a duração sugerida, positiva, em pulsos. Nos drills atuais: até 1 pulso, ou 0,5 nas colcheias; as pausas deixam um espaço real antes do próximo ataque. A cauda ocupa durationBeats × beatSeconds no mesmo eixo dos ataques. Não é medição de sustentação real.
- Foi acrescentado o drill original posicoes. Casa 4 pode usar o dedo 4 ou o dedo 2; casa 6 usa o dedo 4 nesse exercício. Não reinterpretar a cor como casa.
- Cor de preenchimento: solta #c1c8cc, indicador #77dbb3, médio #f6ce74, anelar #9abcf5, mínimo #ee91cf. D1–D4 complementam a cor. Resultado usa contorno, símbolo e texto; não substitui a cor do dedo.
- DRILLS e createSession preservam string, fret, midi, beat, time e result. Nenhuma mudança nas janelas de julgamento ou no progresso v1. Backups antigos não precisam ter posicoes.
- tabPresentation retorna rótulo, cor, dedo e duração. tabLayout calcula espaçamento para que nomes e colcheias não se sobreponham. rhythmGuide interpola entre ataques agendados, usando o mesmo tempo de elapsed() e o relógio de áudio; a chegada à nota corresponde a phase=1.

## Leitura e ritmo

Seis linhas: e B G D A E, fina em cima. Linha de ataque fixa; números das casas nos blocos móveis. Cauda é a extensão à direita da cabeça, terminada por uma pequena barra. Bolinha branca encontra a região imediatamente acima da cabeça no instante do ataque. Pontilhado antecipa a trajetória entre cordas. É uma implementação original, sem ativos do Yousician.

A grade numera os quatro pulsos dos compassos simples desta biblioteca. Linhas de compasso são mais fortes; subdivisões pontilhadas são mais fracas. 1 = pulso, 2 = ta/di, 4 = ta/ka/di/mi dentro de CADA pulso, não quatro compassos. A grade não acrescenta notas ao exercício. Referência pedagógica: [Takadimi, amostra do livro, segunda divisão do pulso](https://takadimi.net/Library/RhythmBooksamplerch1-6.pdf#page=9).

## Preferências e interface

Chave existente cordalivre.settings.v1 recebe notation (fret/letters/solfege), subdivisions (1/2/4), motionGuide (boolean). Valores antigos recebem padrões sem apagar latência, sensibilidade ou progresso. Pronto salva; fechar/cancelar restaura. Redução de movimento do sistema desliga o guia por padrão e sempre suprime seu salto e pontilhado; a pista continua se movendo.

IDs adicionais criados pelo controlador: tab-visual-options, tab-notation, tab-subdivisions, tab-motion-guide, finger-legend. O grupo entra antes de Pronto, a legenda após a área de jogo. src/index.html e src/style.css do Claude foram incorporados como entregues, sem nova edição direta nesta rodada. Não criar outro controle com esses IDs. Proposta para a próxima rodada do Claude: mover a estrutura do grupo e os estilos inline para o modelo/CSS, coordenando a remoção de installVisualOptions e mantendo os testes e IDs.

Notation fret: 6; letters: 6 · A♯; solfege: 6 · Lá♯. A altura real não muda. Nesta versão os acidentes são escritos com sustenidos, sem análise de tonalidade/enarmonia. D1–D4 identificam dedos; a oitava aparece no diagnóstico de altura, não na cabeça das notas.

## Revisão solicitada ao Claude

Revisar src/app.mjs, src/music.mjs e tests/visual-timing.test.mjs a partir de 6ba398a. Verificar sincronismo, colisões de rótulos, desenho em trocas de corda, leitura de dedos versus casas e efeito das preferências. Não editar o worktree do Codex. Entregar achados com arquivo/local, impacto e reprodução em sua branch. Codex corrige e revalida; merge em main depende de autorização do usuário.

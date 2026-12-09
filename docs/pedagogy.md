# Pedagogia: trilha e instruções

Rodada Claude 1, 2026-12-09. Os drills ficam em src/music.mjs, arquivo do Codex. Por isso este documento **propõe** mudanças de dados e textos; nada aqui foi alterado em music.mjs. Todos os exercícios propostos são originais: padrões genéricos de cordas soltas, casas e escala, sem trechos de músicas ou de métodos publicados.

## Princípios

1. Uma novidade por drill: corda, casa, subdivisão ou mudança de direção, nunca duas ao mesmo tempo.
2. Precisão antes de velocidade: começar mais lento é o caminho normal, não um "modo fácil".
3. O detector é monofônico e estima ataques pela amplitude: os drills devem pedir notas separadas, e o texto não deve prometer avaliar o que o app não mede (acordes, postura, abafamento).
4. Cada instrução diz o que fazer com as mãos e o que observar no feedback.

## Diagnóstico da trilha atual

| # | Drill | Novidade | Notas/BPM | Observação |
| --- | --- | --- | --- | --- |
| 1 | Encontre o pulso | pulso, corda solta | 12 · 60 | Bom começo. "Abafe entre os toques" é técnica de mão esquerda que o iniciante ainda não tem; trocar por uma instrução concreta. |
| 2 | Conheça as cordas | 3 cordas agudas | 12 · 60 | Bom. |
| 3 | Explore os graves | 3 cordas graves | 12 · 60 | A dica diz que as cordas graves "soam uma oitava abaixo do que você pode esperar". A frase confunde (a transposição de oitava vale para todo o violão na partitura e não aparece na tablatura). Remover. |
| 4 | Um dedo de cada vez | casas 1–4 | 16 · 60 | Bom. Toda a mão esquerda só na corda Mi aguda. |
| 5 | Atravesse as cordas | troca de corda com casas | 16 · 65 | Junta duas novidades (troca de corda + casas em outras cordas) e sobe o andamento. Aceitável, mas é o primeiro salto grande. |
| 6 | Suba e desça a escala | escala de Dó | 15 · 65 | Bom. Única peça com casas nas cordas graves. |
| 7 | Dobre o movimento | colcheias | 24 · 60 | **Maior salto da trilha**: de 65 notas por minuto para 120, e com notas repetidas na mesma altura (o ponto fraco do detector de ataque). |
| 8 | O silêncio também conta | pausas | 12 · 70 | Bom conceito. |
| 9 | Desenhe um arpejo | arpejo de Mi menor | 16 · 65 | Bom. |
| 10 | Seu circuito diário | revisão | 24 · 75 | Bom fechamento. |

Lacunas: nenhum drill trabalha casas nas cordas graves antes da escala; não há passo intermediário antes das colcheias; o critério de conclusão (80% em qualquer velocidade) não mostra ao aluno o próximo objetivo de andamento.

## Proposta 1: textos (sem mudança de contrato)

Trocar só o campo `tip` destes drills:

- `primeiro-pulso`: "Toque a corda mais fina, solta, uma vez em cada clique do metrônomo. Conte em voz alta 1, 2, 3, 4. Se o som ainda estiver soando no próximo pulso, encoste a palma da mão direita de leve nas cordas logo depois do toque."
- `cordas-graves`: "Use a palheta ou o polegar com leveza. As três linhas de baixo da tablatura são as cordas mais grossas: Ré, Lá e Mi. Mantenha o mesmo volume nas três."
- `colcheias`: acrescentar ao fim: "Se perder notas, reduza para 65% ou 80%: duas notas por pulso é o dobro de toques do drill anterior."

## Proposta 2: dois drills novos (muda DRILLS e a contagem de drills)

Impacto: o total vai de 10 para 12; `stat-drills` e o texto "10 drills originais" do hero precisam acompanhar (o texto do hero é do Claude e será atualizado na mesma integração). IDs novos não afetam backups v1: sanitizeProgress já ignora IDs ausentes e aceita os existentes. Os IDs atuais não mudam.

**`graves-casas` · "Caminhe no grave"** — capítulo 1, depois de `primeiras-casas`, 60 BPM.
Subtítulo: "Casas nas cordas Mi e Lá."
Padrão (corda, casa), duas vezes: `[5,0],[5,3],[4,0],[4,2],[4,3],[4,2],[4,0],[5,3]` (Mi2, Sol2, Lá2, Si2, Dó3, Si2, Lá2, Sol2).
Dica: "Use o dedo 3 na casa 3 e o dedo 2 na casa 2. Deixe o polegar atrás do braço, na altura do dedo médio. Na volta, levante o dedo e deixe a corda solta soar."
Motivo: prepara a escala (drill 6), que hoje é a primeira vez com casas nos graves.

**`colcheias-soltas` · "Duas por pulso"** — capítulo 2, antes de `colcheias`, 50 BPM.
Subtítulo: "Colcheias alternando duas cordas soltas."
Padrão, quatro vezes: `[1,0],[0,0],[1,0],[0,0]`, com `beat = i / 2` (16 notas, 8 pulsos).
Dica: "Conte 'um e dois e'. Toque a corda Si no número e a Mi aguda no 'e', sempre alternando palheta para baixo e para cima."
Motivo: introduz a subdivisão sem casas e mais devagar. Alternar duas alturas também evita o caso de nota repetida, que o detector separa pior; a nota repetida continua treinada em `colcheias`.

Ordem resultante: Primeiros sons (1–3) · Mãos em movimento (Um dedo de cada vez, Caminhe no grave, Atravesse as cordas, Escala) · No tempo certo (Duas por pulso, Dobre o movimento, O silêncio também conta) · Crie consistência (Arpejo, Circuito).

Testes sugeridos ao Codex: notas dentro de 0..5 / casas inteiras; `midi` coerente com STRINGS; beats crescentes; `colcheias-soltas` com janela perfeita de min(90 ms, 18% do pulso) a 150%; contagem dos capítulos atualizada no teste de boot.

## Proposta 3: objetivo visível por drill (muda o formato do drill)

Adicionar o campo opcional `goal` (texto curto) e mostrá-lo no card do drill e no cartão "Como praticar". Exemplos: "Um toque por pulso, sem correr." / "Trocar de corda sem parar o movimento." Exige: campo no contrato, exibição em app.mjs e um elemento novo em index.html (ID a combinar, sugestão `drill-goal`).

## Proposta 4: metas de andamento (futuro, exige progresso v2)

Hoje o progresso guarda só a velocidade do melhor percentual. Uma meta por andamento ("80% a 80% → 80% a 100% → 80% a 125%") daria um próximo passo claro depois de concluir um drill. Requer guardar o melhor resultado por velocidade, migração de v1 para v2 e testes com backups antigos. Não implementar antes de combinar o formato.

## Rotina sugerida ao aluno (texto para a interface, já compatível)

1. Afinar (1 minuto).
2. Um drill já concluído, a 100%, para aquecer.
3. O próximo drill da trilha a 65% ou 80% até passar de 80%.
4. Repetir o mesmo drill a 100% num outro dia.

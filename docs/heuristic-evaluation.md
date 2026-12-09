# Avaliação heurística detalhada — protótipo visual

Data: 2026-12-09. Inspeção por um avaliador (Codex), baseada no código, no diff ce99f34 do Claude e em tarefas no navegador embutido Chromium via localhost:3793. A análise de Claude em docs/ux-review.md é uma entrada independente anterior; ele ainda não revisou este novo protótipo. Não é teste de usabilidade com participantes nem validação de áudio físico.

Método: dez princípios de [Nielsen/NNGroup](https://www.nngroup.com/articles/ten-usability-heuristics/). Severidade abaixo é estimativa deste avaliador: 0 = sem achado no escopo, 1 = cosmético, 2 = dificuldade recuperável, 3 = prejudica uma tarefa central, 4 = impede uso. Não significa conformidade certificada. Evidência: N = navegador observado; C = código; S = teste simulado; H = depende de hardware/usuário, pendente.

## Tarefas e contexto

Abrir trilha; entrar em Mude de posição; selecionar 50%; explorar; iniciar e pausar; ler casas 4–6; abrir configurações; salvar letra + quatro subdivisões; recarregar; trocar para nome da nota; cancelar; conferir legenda e grade. Também inspecionados os fluxos de afinador e início da prática na integração. Sem solicitar microfone físico. Testadas larguras 1366 e 375; no notebook a área da pista chegou aproximadamente a y=650 em altura útil de 658 px, sem rolagem horizontal. Na largura 375, canvas de aproximadamente 322 px: vê-se menos antecipação e há rolagem vertical normal. Não afirmar desempenho em todos os celulares.

## Matriz das dez heurísticas

| Princípio | Estado e evidência | Severidade residual | Encaminhamento |
| --- | --- | --- | --- |
| 1. Estado visível | N/C: preparação de quatro pulsos, pausa, modo sem XP, alvo e retorno de notas. Core corrige perda de combo anteriormente encoberta por acerto. Indicador de entrada ainda é genérico e não identifica dispositivo. | 3, áudio | Identificar entrada ativa, nível e estado de calibração antes de tocar. |
| 2. Linguagem e correspondência | N/C: seis cordas, casa zero, dedos e nomes opcionais. O mínimo mantém rosa nas casas 4 e 6. Duração agora visível; sustentação não avaliada. Sustenidos apenas e D1–D4 ainda exigem orientação inicial. | 2 | Microtutorial casa/dedo/pulso/pausa e opção enarmônica futura. |
| 3. Controle e saída | N/S: pausar, continuar, reiniciar, voltar e cancelar preferências funcionam. Captura tardia é descartada. C: durante pedido de microfone da prática falta botão explícito Cancelar no transporte; voltar/configurações invalidam o pedido. | 2 | Claude propor estado solicitando + cancelar; Codex mantém token de cancelamento. |
| 4. Consistência | N/C: navegação e transporte coerentes; preenchimento sempre indica dedo, resultado usa contorno/símbolo/texto. Contagem de drills atualizada para 11. Grupo visual é inserido pelo controlador, com estilos locais, fora da estrutura declarativa do Claude. | 1 | Consolidar grupo e tokens com Claude, mantendo contrato de IDs. |
| 5. Prevenção de erros | S/C: HTML gerado contém script completo; iniciador orienta Extrair Tudo; teste usa pasta com espaços e busca de executável restrita. N: duração explicitamente descrita como sugerida. H: falta impedir início com entrada inadequada/volume insuficiente. | 3, áudio | Pré-checagem de nível/ruído e calibração com fallback. |
| 6. Reconhecimento | N: números, nomes opcionais, caudas, grade e trajetória reduzem dependência de memória. N/C: opções estão atrás da engrenagem; explicação detalhada e legenda ficam abaixo da pista no notebook. | 2 | Testar atalho de leitura próximo ao transporte e legenda compacta visível. |
| 7. Flexibilidade | N/S: 50–150%, exploração, repetição e formatos de leitura. C: mudar velocidade pausado reinicia; não há loop de trecho nem modo de leitura estática. | 2 | Explicitar reinício ao mudar andamento; depois trechos e avanço manual. |
| 8. Hierarquia e economia | N: transporte acima do canvas; números legíveis, cores separadas do julgamento. Foi corrigida sobreposição da bolinha com TOQUE AQUI e protegido o rótulo de compasso. N: quatro subdivisões + nomes são densos na largura 375. | 2 em tela estreita; 1 no PC | Manter subdivisão 1 por padrão; teste comparativo com usuários antes de mais adornos. |
| 9. Diagnóstico e recuperação | S/C: erro de altura inclui ouvido/alvo com oitava; perdas de combo não somem no próximo acerto. Erros de permissão e ZIP têm orientação. H: sem distinguir acusticamente ruído, corda errada ou duplicação; milissegundos manuais exigem tentativa. | 3, áudio | Assistente de entrada e calibração, confiança/erro claros e sem prometer diagnóstico que não se mede. |
| 10. Ajuda no contexto | N/C: dicas originais, detalhes de leitura, feedback explicado e privacidade visível. C: ajuste de atraso ainda técnico; falta uma introdução interativa curta. | 2 | Primeiro treino guiado e ajuda específica quando a mesma falha se repete. |

## Achados reproduzíveis ainda abertos

| ID | Arquivo/local | Reprodução e impacto | Prioridade / responsável |
| --- | --- | --- | --- |
| H01 | src/app.mjs, ensureMic/startSession; src/index.html, transporte | Em um navegador sem permissão concedida, iniciar prática e deixar o pedido pendente. O transporte não oferece cancelamento direto, embora navegação cancele logicamente. | P1 / Claude desenha, Codex integra; S cobre liberação tardia. |
| H02 | src/app.mjs, openSettings; src/index.html, latency/sensitivity | Tocar consistentemente tarde exige escolher ms manualmente; não há lista de entradas. Não se pode atribuir erro ao músico sem medir caminho acústico. | P0 / Codex; H pendente. |
| H03 | src/index.html, import-progress; src/style.css, input oculto | O acionador de importação é label para input oculto, sem botão nativo equivalente. Pode falhar para navegação apenas por teclado. Inspeção C, sem auditoria completa por leitor de tela. | P1 / Claude propõe botão, Codex liga evento. |
| H04 | src/index.html, game-feedback/accessible-target/toast | Há múltiplos anúncios ao vivo durante a prática. Leitor de tela pode interromper o alvo com status repetidos. C; não validado com NVDA. | P1 / revisão com leitor real. |
| H05 | src/app.mjs, drawTab; src/music.mjs, tabLayout | Abrir a 375 px com nomes e quatro subdivisões. Cabeças não se sobrepõem; o horizonte fica curto. Isso limita preparação motora em velocidades maiores. | P1 / comparar modo compacto, sem reduzir fonte ilegível. |
| H06 | src/app.mjs, drawTab; preferência de movimento | Preferência reduzida remove salto/pontilhado, mas a pista continua rolando. Não é alternativa estática completa. | P1 / especificar cursor sobre pauta fixa. |
| H07 | src/app.mjs, renderProgress | Cards de drill usam p dentro de button por innerHTML. Estrutura HTML inválida preexistente, com risco de semântica inconsistente. Não observada falha de clique no navegador testado. | P2 / Codex trocar por spans e alinhar CSS com Claude. |
| H08 | src/music.mjs, posicoes; src/app.mjs, legenda | Acrescentar drill altera denominador de conclusão de 10 para 11. Backups continuam íntegros, mas usuário antigo pode ver percentual geral cair. | P2 / explicar novos conteúdos, não apagar resultados. |

## Correções e aceite desta rodada

- Fixes da revisão Claude A/B: launcher e fila de eventos de perda, testes em tests/launcher.test.mjs e tests/review-feedback.test.mjs. Não são só alterações visuais.
- N: opções letra/quatro subdivisões persistiram após recarga; cancelar restaurou seleção; opção de nomes desenhou Fá, Sol♯, Lá e Lá♯. Casa 6 apareceu rosa e casa 4 amarelo na segunda posição. Pausa congelou a pista.
- N: notebook e largura estreita sem overflow horizontal; console sem avisos/erros durante os fluxos. Sem teste de contraste instrumental de todos os pixels, daltonismo ou captura física.
- S: 43 testes passaram, incluindo seis novos para dedos, nomes, duração, fase do guia, espaçamento e backup antigo. Sinais sintetizados não comprovam precisão no instrumento.
- Abertura file:// coberta por estrutura/VM; a automação bloqueia navegação nesse protocolo. ZIP incompleto testado no cmd real; execução do app completo ainda deve ser conferida por um usuário após extrair um pacote de release.

## Próxima sessão com o usuário

Comparar pista antiga e nova em três tarefas: 8 notas no pulso, troca de corda e mudança de posição. Observar quantas vezes perde o ponto de ataque, confunde dedo com casa ou precisa desviar os olhos. Pedir que explique pulso, subdivisão e cauda sem ajuda. Com instrumento real, registrar equipamento, navegador, entrada, andamento, acertos e falsos ataques. Medir atraso separadamente de compreensão visual. Só então definir metas e declarar melhoria de precisão.

Correção adicional de cancelamento: openSettings e reset-progress limpam returnValue antes de reabrir os diálogos. Esc não pode reaproveitar um save/confirm anterior. Os dois cenários falharam antes e passaram após a correção em tests/dialog-cancel.test.mjs (simulação dos eventos e persistência; não apaga dados de usuário para testar).

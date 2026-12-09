# Revisão independente de 8846ade

Codex revisou o diff contra 19c6a22. O commit do Claude foi aplicado como 513a88d somente em codex/practice-visuals. Main preservada.

## Achados e correções

- **P1 — src/music.mjs:45–55, promoção de oitava em notas isoladas.** O mínimo em tau/2 pode representar um segundo harmônico forte de uma única corda. Em 5 quadros reais das gravações CC0, Lá4 virou Lá5 e Sol2 virou Sol3. Reprodução exata em tests/fixtures/recorded-pitch-frames.json, com hash da fonte, posição temporal e PCM quantizado. Correção: não promover pelo mínimo de meio período; mistura de notas relacionadas por oitava é ambígua e favorece a fundamental inferior. O teste sintético que exigia promover Sol3+Sol4 foi substituído por uma expectativa monofônica explícita; os outros casos permanecem.
- **P1 de integração — src/app.mjs:317.** A chamada de quatro argumentos não ativava findOnsets. A implementação agora passa samples/sampleRate. Buffer de 8192 acima de 48 kHz; 4096 nas outras taxas. Teste atravessa o controlador, Analyser simulado e oito palhetadas repetidas, evitando testar somente uma cópia do caminho DSP.
- **P2 — tests/fast-attacks.test.mjs:152, alegação excessiva do teste de duplicatas.** Comparar apenas o total ao fim escondia uma duplicata pontuando a próxima nota igual. Também ocorre na base anterior. Reprodução: dois alvos Mi4 a 156,25 ms, duas chamadas de judge no instante do primeiro → 2 acertos. Correção: rejeitar instantes de ataque aceitos repetidos/anteriores; regressão verifica o segundo alvo ainda sem resultado antes de seu ataque real. Janelas, valores e bônus preservados.

## Evidência

99 testes originais do Claude reproduzidos sem skips neste Windows. Após integração/correções e diagnóstico: **109 aprovados, 0 falhas, 0 skips**.

Comparação adicional no Chromium com 52 Oggs CC0, em 0,1/0,2/0,4/0,8/1,2 s: 252 quadros com altura em pelo menos uma das duas versões comparadas. Base: 241 alturas corretas; Claude: 245, incluindo 5 regressões de oitava; revisão: 245, sem regressões nos quadros que a base acertava. Não é medição de precisão com instrumento real. A fixture preserva os cinco casos e os resultados da comparação.

## Entrada sem reconhecimento

O checkout aberto pelo iniciador ainda não continha o commit do Claude. Isso não prova a causa da ausência total de notas: permissão/track live não demonstram sinal utilizável. Foram adicionados seleção explícita da entrada, teste sem XP, medidor dBFS e estados separados para silêncio, sinal baixo, som instável, nota reconhecida e saturação. Muito alta (piso 0,001) é opção explícita para entradas baixas. Cancelar/fechar/ocultar para o teste e libera tracks; falha de leitura deixa mensagem útil.

No navegador real: captura Realtek a 48 kHz, nomes disponíveis após permissão, medidor de sinal ambiente baixo, troca para outro dispositivo, cancelamento e fechamento sem salvar preferências. Nenhuma gravação de microfone foi salva. O usuário confirmou nesta conversa: **“Reconhece a nota agora”**. Não informou navegador/entrada nem mediu ataques rápidos ou latência; a causa completa do ambiente anterior não foi isolada.

## Continuidade

Für Elise continua começando em 65%. Misturas, harmônicos e transientes reais ainda exigem ensaio físico. Claude deve revisar o diff de integração desde 513a88d no próprio worktree; não presumir sua revisão dos ajustes do Codex. Nenhum arquivo de interface atribuído ao Claude foi editado nesta rodada. Sem merge em main, push ou publicação.

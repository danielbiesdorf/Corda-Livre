# Ataques rápidos e repetidos

Branch: `claude/fast-attacks`, a partir de `19c6a22` (`codex/practice-visuals`). Autor: Claude. Revisão pendente: Codex.

**Exceção à divisão de arquivos.** O detector (`src/music.mjs`) pertence ao núcleo do Codex. Esta rodada recebeu autorização explícita do usuário para alterar apenas:

- `src/music.mjs`, no detector, no `AttackTracker` e em funções auxiliares;
- `tests/`;
- este documento.

`src/app.mjs`, o build, a interface e os contratos compartilhados não foram alterados. As mudanças necessárias nesses arquivos estão em "Propostas", abaixo.

**Escopo da evidência.** Todos os números deste documento vêm de sinais sintetizados em teste, com cadência de análise simulada. Nenhum resultado foi medido com violão, interface de áudio ou microfone reais. Esses números não demonstram precisão com instrumento real.

## Diagnóstico

O caminho de um ataque no app é este:

1. `analyzeMic` roda a cada ~35 ms, com jitter.
2. Calcula o RMS das últimas 256 amostras, cerca de 5 ms.
3. Roda `detectPitch` (YIN) sobre ~1536 + 678 amostras, cerca de 46 ms a 48 kHz.
4. Chama `AttackTracker.update`.
5. Chama `submitNote(onset - startTime - latência)`.
6. `judge` usa uma janela de min(0,3 s; 0,44 × tempo).

O limite de 160 ms não era a única causa. Medido na base, com o trecho mais denso de Für Elise completa (61 intervalos de 156 ms em 12 s) e cordas soltas abafadas:

| Velocidade | Acertos na base |
| --- | --- |
| 65% | 46/49 |
| 100% | 38/64 |
| 150% | 42/78 |

Causas, em ordem de impacto:

1. **Refratário medido do instante de emissão, não do onset.** A base emitia o ataque 1–2 quadros depois do onset real. Mesmo assim, comparava `time - lastAttack > 0.16`, usando o instante em que o ataque foi reportado. Com o jitter, o intervalo efetivo variava entre ~160 e ~230 ms. O pendente também exigia 140 ms desde o pendente anterior.
2. **O RMS de 5 ms não vê uma nova palhetada na mesma nota.** A nota anterior ainda soa, e uma nova palhetada pode ser mais fraca do que ela. Nesse caso, a regra `rms > 1,8 × envelope` não dispara. Na base, 16 Mi4 repetidos com a corda vibrando deram:

   | Velocidade | Acertos |
   | --- | --- |
   | 50% (312 ms) | 11/16 |
   | 100% | 2/16 |
   | 150% | 1/16 |

   Isso independe do refratário.
3. **Mistura de duas cordas.** Quando a corda anterior ainda soa, o YIN encontra o período comum. Exemplos: Si3+Mi4 dá Mi2, e Sol4+Dó4 dá Dó3. A nota é rejeitada como errada. Isso acontece mesmo a 50%, se a corda solta não for abafada.
4. **Estimativa de onset com viés.** A base usava `pending - 8 ms`, ou `time - 35 ms` na mudança de altura. O atraso médio era de +15 a +23 ms. Isso consome a janela "perfeita" (min(90 ms; 0,18 × tempo)) quando a latência configurada não está calibrada.
5. **Janela de altura longa em taxas baixas.** A 22,05 kHz, 1536 amostras são ~70 ms, e essa janela ainda contém a nota anterior.

O expirar e o julgamento (`judge` e `expireNotes`) não precisaram mudar. Um ataque marca no máximo uma nota, e o resultado não depende de quando o quadro de renderização expira as notas. Há testes para os dois casos.

## O que mudou em `src/music.mjs`

### `detectPitch`

- **Janela:** `size = min(1536, ceil(0,035 × taxa))`. Nada muda a 44,1 e 48 kHz, e a 22,05 kHz a janela passa a ter 772 amostras.
- **Correção de mistura:** depois do mínimo YIN escolhido, procura mínimos locais em τ/m (m = 2…6). Se algum tiver valor < 0,3 (`MIXTURE_DIP`), usa o menor deles.
  - Em notas isoladas, mesmo com fundamental fraca, esses mínimos ficam ≥ 0,45, medidos em Mi2, Lá2 e Ré3.
  - Em misturas com resíduo até ~40% da amplitude da nota nova, ficam em 0,16–0,21.
  - Não é reconhecimento polifônico. Com cordas de amplitude parecida, a ambiguidade continua (veja "Limitações").
- **Retorno:** inclui `span`, os segundos de áudio mais recentes que influenciaram a estimativa. É um campo adicional, sem quebra de compatibilidade.

### `findOnsets(samples, sampleRate, endTime, fromTime, floor, history)` (nova, exportada)

Localiza onsets dentro do buffer de análise:

- Mede a energia da primeira diferença (realça o transiente) em blocos de 2 ms, alinhados ao fim do buffer.
- Compara janelas de ~12 ms com a mais forte das três janelas anteriores. Isso evita que o batimento de duas alturas próximas (um semitom, ~20 Hz) seja tomado por um ataque.
- `history` guarda as janelas de quadros anteriores. Com isso, um onset no começo do buffer também tem referência.
- Razão mínima: 1,4. Também exige energia bruta acima do piso de sensibilidade.
- **Confirmação:** a energia de alta frequência deve ficar ≥ 1,3× a anterior durante os 12 ms seguintes. Uma palhetada renova os parciais altos. Um toque no tampo ou um clique sobre nota sustentada não renova, e é descartado.
- Onsets perto demais do fim do buffer ficam para o próximo quadro.

Precisão medida em teste: ±4 ms a 44,1, 48 e 96 kHz.

### `AttackTracker`

A assinatura é compatível: `update(rms, pitch, time, floor)` continua funcionando. Ela aceita dois argumentos opcionais, `samples` e `sampleRate`.

As constantes estão em `ATTACK_LIMITS`, exportado:

| Constante | Valor | Uso |
| --- | --- | --- |
| `minGap` | 70 ms | Intervalo mínimo entre **estimativas de onset**, não entre emissões. Corresponde a semicolcheias a ~210 BPM. |
| `pendingLife` | 120 ms | Validade de um onset pendente. |
| `settle` | 1,2 | Multiplicador de `pitch.span` no modo RMS. |
| `bufferSettle` | 1,5 | Multiplicador de `pitch.span` no modo buffer. |

**Modo RMS (fiação atual do app):**

- Mantém a regra do envelope e acrescenta uma condição: subida de 25% sobre o quadro anterior. Sem ela, o envelope atrasado aceitava o 2º ou 3º quadro da mesma nota.
- O onset é estimado no meio do intervalo entre os quadros.
- Mudanças de altura sem subida de amplitude (legato, ataque suave) são confirmadas em dois quadros. Depois de silêncio, basta um. A estimativa é `primeiro quadro - span`.

**Modo buffer (proposto):** usa `findOnsets`, por isso o onset e as notas repetidas vêm do próprio áudio.

**Nos dois modos:**

- O ataque é emitido quando a maior parte da janela de altura já está depois do onset: `settle × span`. Antes disso, uma corda nova ainda pode conter a nota anterior.
- O mesmo pendente não é emitido duas vezes.
- Um onset mais fraco logo após o pendente (batimento ou decaimento) não o substitui.

## Evidência antes/depois (simulada)

Os casos ficam em `tests/fast-attacks.test.mjs`. O simulador fica em `tests/helpers/attack-sim.mjs`. O que o simulador modela:

- **Som da corda:** harmônicos com inarmonicidade e decaimento por parcial, ruído de palhetada e velocidade variável.
- **Fim da nota:** a nota termina ao ser cortada pela próxima nota na mesma corda, ou ao levantar o dedo (20 ms após a duração escrita). As cordas soltas têm resíduo configurável.
- **Ruído:** ruído de fundo, zumbido de 60 Hz, vibrato, tremolo e cliques.
- **Cadência de análise:** 35 ms com jitter e travamentos periódicos.

Rodando esse mesmo arquivo de testes contra o `src/` de `19c6a22`, 10 dos 12 testes falham. Os dois que passam guardam regressões, não melhorias: sustentação sem ataques falsos e compatibilidade da API.

### Für Elise completa, trecho mais denso (12 s, 48 kHz, cadência com jitter)

Os valores são acertos/notas e o erro médio do onset em ms. Com resíduo de 30 ms nas cordas soltas (abafamento normal):

| Velocidade | Base | Novo, modo RMS (app atual) | Novo, modo buffer (proposto) |
| --- | --- | --- | --- |
| 65% | 46/49, +16,5 | 49/49, +5,9 | 49/49, −0,6 |
| 100% | 38/64, +21,6 | 63/64, +4,8 | 64/64, −0,6 |
| 125% | 36/70, +17,7 | 69/70, +6,5 | 70/70, −0,3 |
| 150% | 42/78, +23,2 | 73/78, +8,7 | 78/78, 0,0 |

Com as cordas soltas soando 250 ms além da nota, a mistura se torna o fator dominante:

| Velocidade | Base | Novo, modo RMS | Novo, modo buffer |
| --- | --- | --- | --- |
| 100% | 37/64 | 60/64 | 61/64 |
| 150% | 40/78 | 69/78 | 75/78 |

Peça completa, 551 notas, a 100% com resíduo de 30 ms:

| Versão | Acertos | Rejeitadas |
| --- | --- | --- |
| Base | 501 | 12 |
| Novo, modo RMS | 543 | 0 |
| Novo, modo buffer | 547 | 3 |

### Notas repetidas (16 × Mi4 com nova palhetada, corda vibrando)

| Velocidade | 50% | 65% | 80% | 100% | 125% | 150% |
| --- | --- | --- | --- | --- | --- | --- |
| Base | 11 | 6 | 4 | 2 | 3 | 1 |
| Novo, modo RMS | 11 | 6 | 5 | 3 | 4 | 2 |
| Novo, modo buffer | 16 | 16 | 16 | 16 | 16 | 16 |

No modo RMS, as notas repetidas quase não melhoram. A nova palhetada muitas vezes é mais fraca do que a nota que ainda soa, e 5 ms de RMS a cada 35 ms não bastam para vê-la. Essa é a principal razão da proposta de fiação.

### Casos cobertos pelos testes

Os testes cobrem os dois modos, exceto quando indicado:

- **Nota repetida com nova palhetada**, de 312 a 104 ms entre ataques. Só no modo buffer.
- **Nota grave repetida com ataque suave**, a 65%, 100% e 150%.
- **Mudanças rápidas de altura entre cordas e posições**, até 150%.
- **Sustentação sem novos ataques:** Mi2, Lá2, Sol3, Mi4, vibrato, tremolo e toques no tampo. O modo RMS da base disparava um ataque extra no Mi2.
- **Ruído, zumbido e volume irregular.** Ruído sozinho não gera ataques.
- **Troca de corda com resíduo:** sem ataques extras com a corda anterior soando livre, e reconhecimento com abafamento parcial.
- **Mistura de duas notas** (unidade de `detectPitch`): Mi4/Si3, Si3/Mi4, Sol4/Dó4, Sol4/Sol3. Também confere que notas graves com fundamental fraca permanecem na oitava correta.
- **Cadência irregular:** 22,05, 44,1, 48 e 96 kHz × três temporizadores × velocidades de 50%, 100% e 150%.
- **Um ataque marca uma nota.** Duplicar os onsets não marca nenhuma nota a mais, e o expirar preguiçoso e o imediato dão o mesmo resultado.
- **`findOnsets`:** onset localizado com ±4 ms de precisão.
- **API:** a chamada com quatro argumentos continua compatível.

Tolerâncias explícitas no modo RMS:

- até 3 notas perdidas por trecho acima de 125%;
- no reconhecimento com resíduo, nenhuma exigência de acerto, só de não gerar ataques extras.

Ficaram tolerâncias porque o modo RMS tem um limite estrutural, documentado acima, e não para esconder falhas do modo buffer.

## Testes

- `npm test`: 99 testes, 92 aprovados, 7 ignorados e 0 falhas.
  - A base tem 87 testes: 80 aprovados e 7 ignorados. Os 7 ignorados exigem PowerShell 7 para ler XML/MXL e já eram ignorados neste ambiente.
  - Esta branch acrescenta 12 testes.
- `tests/fast-attacks.test.mjs` leva ~14 s. A maior parte é a matriz de cadência, com 72 execuções.
- Custo: o `findOnsets` em um buffer de 4096 amostras é uma passada linear com somas acumuladas. Ele não alterou de forma mensurável o tempo da peça completa simulada: ~20 s para sintetizar e analisar 3 min de áudio, contra ~19 s na base.

## Propostas (não implementadas, exigem acordo)

1. **Fiação em `src/app.mjs`, uma linha em `analyzeMic`:**

   ```js
   const onset = tracker.update(rms, pitch, now, settings.sensitivity, samples, context.sampleRate);
   ```

   O buffer já existe (`samples`, `fftSize` 4096). `now = context.currentTime` é usado como o instante da última amostra. Em navegadores, o `AnalyserNode` entrega o último bloco renderizado, por isso a diferença deve ficar em poucos ms. Isso precisa ser medido em aparelhos reais, e a latência calibrada absorve um desvio constante.
2. **Contrato (`docs/integration-contract.md`), somente adições:**
   - `detectPitch` retorna também `span`;
   - `AttackTracker.update(rms, pitch, time, floor, samples?, sampleRate?)`;
   - exportar `findOnsets` e `ATTACK_LIMITS`.
3. **A 96 kHz,** 4096 amostras cobrem só 43 ms. Um quadro travado pode perder um onset antes da confirmação: o teste tolera 1 perda a mais acima de 125%. Proposta: usar `fftSize = 8192` quando `sampleRate > 48000`.
4. **`practiceSpeed` de Für Elise completa (hoje 0,65).** Não foi alterado.
   - Pela simulação, no modo buffer o trecho mais denso fica completo a 100%. No modo RMS atual, faltaria ~1 nota em 64, e as repetições continuam frágeis.
   - Recomendo considerar 1,0 somente depois de três condições:
     1. a fiação acima ser integrada;
     2. o roteiro manual abaixo ser executado em pelo menos um violão com microfone e uma interface de áudio;
     3. esse roteiro mostrar ≥ 95% de acertos nos trechos de semicolcheias.
   - Até lá, 0,65 continua prudente.

## Limitações e riscos

- **Tudo é simulado.** O simulador não reproduz certos fenômenos: ressonância do corpo, cordas vizinhas vibrando por simpatia, sustain de cordas de aço, palhetadas muito leves, AGC e supressão de ruído do navegador (o app já pede para desligá-los), e compressão de microfones de notebook.
- **Duas cordas de amplitude parecida soando juntas continuam ambíguas.** Os mínimos do YIN ficam em 0,30–0,41 com resíduo em ~60% da amplitude. Esses casos podem ser lidos como subarmônico e rejeitados. Abafar a corda anterior resolve, e o roteiro manual inclui um caso para isso.
- **Ataques muito suaves** (ligado, hammer-on, pull-off) dependem da mudança de altura: confirmação em dois quadros e estimativa de onset menos precisa. No modo RMS, notas repetidas suaves podem não ser contadas.
- **Constantes ajustadas em simulação:** `onsetRatio` 1,4, `sustainRatio` 1,3, `MIXTURE_DIP` 0,3 e `settle`/`bufferSettle`. Podem precisar de ajuste com áudio real. Valores mais baixos de `onsetRatio` aumentam o batimento falso, e mais altos perdem repetições graves.
- **`minGap` de 70 ms** limita repetições a ~14 por segundo, acima de qualquer exercício atual.
- **As gravações CC0 do pré-escutar** (`assets/steel-guitar`) não foram usadas como evidência. São amostras isoladas, já cortadas, e não cobrem ataques rápidos, então não acrescentariam informação além da síntese. Usá-las exigiria decodificar Ogg no navegador.

## Roteiro manual (violão real)

Faça este roteiro com a fiação proposta aplicada numa branch de integração, e repita com a fiação atual para comparar.

**Preparação:**

- Violão afinado, microfone a 30–50 cm, ou interface de áudio. Registre o aparelho, o navegador e a taxa (`context.sampleRate`).
- Calibre a latência no app antes de começar.
- Anote em cada passo: acertos/total, notas "erradas" e ataques extras.

**Passos:**

1. **Sustentação:** toque Mi2 solto e deixe soar 4 s. Repita com Lá2, Sol3 e Mi4, com vibrato numa nota presa, e batendo de leve no tampo enquanto a nota soa. Esperado: 1 ataque por nota.
2. **Repetição com palheta:** 16 Mi4 soltos, alternando palhetada para baixo e para cima, com metrônomo a 96 BPM em semicolcheias de colcheia (156 ms). Depois a 120 e a 144 BPM. Esperado: 16/16.
3. **Repetição grave com dedo:** 12 Sol2 (6ª corda, casa 3) com o polegar, nas mesmas velocidades.
4. **Troca de corda:** alterne Si3 solto e Mi4 solto, primeiro abafando a corda anterior e depois deixando soar. Anote a diferença.
5. **Für Elise completa a 65%, depois a 100%,** só nos compassos de semicolcheias. Anote os acertos por trecho e o desvio de tempo exibido.
6. **Volume:** repita o passo 2 tocando muito suave, e depois forte, com ruído de ambiente (ventilador ou conversa).
7. **Ligados:** Mi4–Fá4–Sol4 em hammer-on e pull-off na 1ª corda. Esperado: contagem por mudança de altura, possivelmente com atraso maior.

**Critério de aceitação** para considerar `practiceSpeed` 1,0: ≥ 95% de acertos nos passos 2 e 5 a 100%, e zero ataques extras no passo 1, nos dois tipos de entrada (microfone e interface).

## Revisão e integração posteriores pelo Codex

A integração e seus achados estão em docs/fast-attacks-review.md. O modo buffer agora é chamado pelo controlador. Foram corrigidas promoções de oitava observadas nas gravações CC0 e uma lacuna do teste de duplicatas. Os números anteriores pertencem ao commit original e a sinais sintetizados; não devem ser atribuídos à revisão sem repetir o ensaio.

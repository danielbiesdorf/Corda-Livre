# Modo foco: especificação visual (Claude → Codex)

Protótipo: `docs/prototypes/practice-focus.html`. É autocontido e usa dados simulados, sem microfone. Abra direto no navegador.

O usuário pediu uma pista no estilo dos apps comerciais de prática. Este desenho é **original do Corda Livre**: a paleta, as formas, a palheta-guia, o mapa por partes e os textos são próprios. Ele adota apenas convenções comuns ao gênero:

- pista horizontal que rola até uma linha de toque;
- notas com comprimento;
- placar e velocidade visíveis;
- navegação por trechos.

**Não fazer:**

- perspectiva 3D de braço;
- textura de corda enrolada;
- bolinha branca com rastro pontilhado;
- minimapa com alças brancas e ícone de mão;
- fundos temáticos coloridos;
- quadrado "5x".

Também não copiar telas, cores ou ícones de outro produto.

## Estrutura (de cima para baixo, tela inteira)

1. **HUD (uma linha):**
   - pausar (botão redondo);
   - título do exercício com o chip do modo ("Praticar · pontua no ritmo", "Ouvir · não pontua" ou "Praticar · espera a nota");
   - subtítulo com a parte;
   - à direita: velocidade − / % / +, com "pontos × fator" embaixo, os pontos e o anel de combo com o multiplicador.
2. **Pista (todo o espaço restante):**
   - seis cordas, da e fina em cima até o E grosso;
   - a espessura cresce para os graves; as cordas graves têm um cinza mais quente, sem textura;
   - letras das cordas em placas à esquerda;
   - grade de pulsos, com o compasso mais forte e o rótulo "c. N";
   - linha de toque em 18% da largura (mínimo de 80 px), com faixa luminosa e o rótulo "TOQUE".
3. **Mapa de partes (rodapé):**
   - botão de repetir;
   - até quatro partes clicáveis, cada uma com um minimapa das notas na cor dos dedos, estado (✓ concluída / ↻ treinar / ○ não treinada) e resultado real;
   - cursor da posição atual;
   - legenda "dedo 0–4" à direita.

## Notas

- **Cabeça:** quadrado arredondado (raio de 28%) com a casa. Tamanho = `clamp(26, gap×0,62, 40)` px.
- **Preenchimento = dedo**, com as cores de `FINGER_STYLES`. "D1–D4" pequeno acima da cabeça.
- **Cauda:** barra de 10 px com a cor do dedo em 55% de opacidade, até o fim da duração sugerida, terminando numa barra vertical de 3×18 px.
- **Resultado:** só contorno e símbolo, nunca o preenchimento.

  | Resultado | Contorno | Símbolo |
  | --- | --- | --- |
  | Perfeito | verde | ✓ |
  | Cedo / tarde | âmbar | ~ |
  | Passou | vermelho tracejado, nota com 35% de opacidade | × |

## Guia

Uma **palheta** verde-lima, em vez de bolinha, salta da nota anterior para a próxima sobre a linha de toque. Ela pousa acima da cabeça no instante do ataque (a fase = 1 do `rhythmGuide` existente).

Só o ponto de pouso da próxima nota aparece, como um anel fino. Não há rastro pontilhado.

Com movimento reduzido: sem salto. A palheta acompanha a corda alvo e o "Perfeito" não se move.

## Preparação e contagem

Faixa compacta no topo da pista, sem cobrir a área por onde as notas chegam:

- Preparação: numeral azul + "Pegue a palheta e posicione a mão" + "Depois: contagem de 4 pulsos".
- Contagem: numeral + "Conte os pulsos" + "A primeira nota chega à linha clara no próximo 1".

A faixa some quando a música começa. Implementação: as classes `prep` e `count` já propostas para `setFeedback`, ou um elemento próprio sobre o canvas.

## Feedback

"Perfeito", "Tarde", "Cedo" ou "Passou" aparece à direita do rótulo TOQUE e some em 0,9 s. A região central não é coberta.

## Responsivo

| Faixa | Comportamento |
| --- | --- |
| ≥ 1366 px | layout completo |
| ≤ 700 px de largura | sem o centro do HUD, sem a legenda |
| ≤ 520 px de altura (celular deitado) | HUD em uma linha só com o título; partes sem minimapa, em uma linha; sem legenda |

Conferido a 1366×657 e 812×375, sem rolagem horizontal.

## Integração sugerida (Codex)

- **Nova vista ou estado da prática:** `#view-practice.focus`, com tela cheia usando a Fullscreen API opcional. Os IDs atuais permanecem: `#play-button`, `#pause-button`, `#speed`, `#speed-custom`, `#game-score`, `#game-combo`, `#game-feedback`, `#practice-section`, `#section-progress`, `#tablature`. O CSS posiciona o HUD e o mapa.
- **`drawTab`:**
  - cabeça quadrada;
  - cauda com a barra final;
  - resultado como contorno;
  - palheta-guia;
  - cordas com espessura progressiva;
  - placas das letras;
  - linha de toque em `max(80, w*0.18)`.

  `tabLayout` continua dono de `gap`/`strike`.
- **Mapa de partes:** cada parte de `#section-progress` como `<button>`, com um `<canvas>` decorativo (`aria-hidden`) de minimapa. O texto informa o estado e o resultado. Nada é inventado: "não treinada" quando não houver dado.
- **Velocidade − / +:** passo de 5%, nos limites 10–200% do contrato. "pontos × fator" mostra o fator real.
- **Pontos e combo:** o anel mostra o progresso até o próximo multiplicador. Se o motor não tiver multiplicador, mostre só a sequência de acertos.

No protótipo, a regra de pontos é ilustrativa.

## Limites

O protótipo não usa áudio nem julgamento real: os resultados são sorteados por posição. Ele não valida legibilidade com pessoas. A medida de sucesso continua sendo um teste com o usuário: perder menos ataques e confundir menos dedo com casa.

# Importação pessoal: revisão do Claude

Branch `claude/import-review`, criada de `432a499` (implementação Codex sobre `463010b`). Diff revisado: `git diff 463010b..432a499`. Nenhum merge em main, push, publicação ou incorporação de outras branches.

## Resposta direta

**Arrastar → conferir → salvar → ouvir: concluído com arquivos reais.** O fixture `tests/fixtures/personal-exercise.musicxml` foi solto na `#music-dropzone` por um evento de arrastar do próprio Chrome (`Input.dispatchDragEvent` com o caminho do arquivo no disco, não um `File` construído em JS). Em seguida:

1. o relatório foi conferido;
2. "Adicionar à minha biblioteca" foi clicado com o mouse;
3. o card apareceu;
4. a prévia tocou, pausou, continuou e mudou de velocidade.

Ressalvas importantes:

- **Seletor nativo:** não foi aberto. "Selecionar pelo botão" usou `DOM.setFileInputFiles`, que entrega arquivos reais do disco ao `#music-files` e dispara o `change` real, mas sem a janela do sistema. O clique no botão abrindo a janela do Windows ainda precisa de confirmação manual.
- **Áudio:** com o Chrome headless mudo, não houve escuta. A prévia avançou nota a nota sem erro de áudio, mas o timbre não foi ouvido.

## Ambiente

| Item | Valor |
| --- | --- |
| Navegador | Chrome 158.0.8127.108 headless, perfil temporário, controlado por CDP. Sem microfone. |
| Servidor | `INICIAR.cmd --port 3814 --no-open` (build completo + servidor), worktree desta branch. |
| Armazenamento | Perfil novo (0 chaves no início). `http://localhost:3814` como biblioteca principal; `http://127.0.0.1:3814` (outra origem, outro localStorage) para a restauração separada. |
| Arquivos | `tests/fixtures/personal-exercise.musicxml`, mais arquivos originais criados para esta revisão (não versionados, sem material de terceiros). São eles: `revisao-duas-pautas.musicxml` (uma parte, 2 pautas, ligadura, pausa), `revisao-comprimido.mxl` (deflate), `revisao-corrompido.mxl`, `quebrado.xml`, `nao-e-partitura.pdf` (texto com extensão .pdf), `titulo-html.musicxml` (título com marcação HTML), `revisao-nova.musicxml`, `revisao-cota.musicxml` e três JSON (backup adulterado, JSON que não é backup, JSON quebrado). |

## Achados

Severidade: **alta**: perda de dados ou resultado errado silencioso em uso comum. **Média**: resultado errado, ou mensagem inútil, em caso plausível. **Baixa**: borda, cópia ou cosmético. Todos os defeitos de código abaixo são do Codex (`score-reader`, `score-adapter`, `personal-library`, `app.mjs`, `music.mjs`); ficam como propostas.

### Defeitos confirmados

| ID | Sev. | Onde | Impacto | Reprodução |
| --- | --- | --- | --- | --- |
| I-01 | **alta** · perda de dados | `music.mjs` `sanitizeProgress` + boot de `app.mjs` (l. 24), persistência em `app.mjs:865` (fim de sessão) e `:973` (importar progresso) | Resultados de músicas pessoais só sobrevivem se a biblioteca for lida antes. Com a biblioteca corrompida, apagada ou ainda não restaurada, o progresso em memória perde os registros `user-*`. O próximo fim de sessão com microfone ou importação de progresso grava sem eles, de forma permanente e silenciosa. | No navegador, origem 127.0.0.1: (a) registro de progresso **simulado** gravado direto no storage para `user-35b4…` → aparece em Meu progresso; (b) `cordalivre.library.v1` corrompida → recarregar → aviso de biblioteca, a linha some e o storage ainda contém o registro até o próximo `persist()`. Em Node: `sanitizeProgress(raw, ACTIVITIES)` descarta o registro. **Proposta:** preservar como estão os registros `user-[a-f0-9]{32}` com formato válido que não estejam no catálogo, em vez de descartar. |
| I-02 | média · resultado errado | `score-adapter.mjs` `unfoldMeasures` | Uma barra de repetição final sem início explícito sempre volta ao compasso 0 e **sobrescreve** a região anterior em `regions`. `\|: A :\| B :\|` toca `A B A B` (esperado `A A B B`). `A B :\| C :\|` toca `A B C A B C`, e a primeira repetição se perde. Sem aviso no relatório. | `node probe.mjs` (scratchpad), casos H1/H1b. **Proposta:** a repetição sem início volta ao fim da repetição anterior (ou ao início, se não houver). Recusar se a região já existir. |
| I-03 | média · mensagem | `score-reader.mjs` `unpackMXL` (DecompressionStream) | Um MXL corrompido mostra o erro cru do navegador, em inglês. | Selecionar `revisao-corrompido.mxl` → "revisao-corrompido.mxl: The compressed data was not valid: invalid code lengths set." **Proposta:** envolver a leitura do stream e lançar "Arquivo MXL corrompido." |
| I-04 | baixa · mensagem | `app.mjs` `loadNextPersonalFile` (JSON.parse) | Um JSON quebrado mostra o erro cru do motor JS. | `json-quebrado.json` → "Expected property name or '}' in JSON at position 1 …". **Proposta:** capturar o erro e dizer "JSON inválido: use um backup exportado pelo Corda Livre." |
| I-05 | baixa · conteúdo | `score-reader.mjs` `readMusicXML` | Notas `<cue/>` (indicação, não tocadas) entram na melodia. | Probe H3: compasso com uma nota cue e uma nota real → 2 notas. **Proposta:** ignorar `kid(item,'cue')`, como as appogiaturas, e contar no relatório. |
| I-06 | baixa · compatibilidade | `score-reader.mjs` `xmlTree` (regex de tag `[^<>]`) | XML válido com `>` dentro de valor de atributo é recusado com "Atributo XML inválido". Raro em MusicXML. | Probe H2: `<words font-family="a>b">`. |
| I-07 | baixa · compatibilidade | `score-reader.mjs` | Um compasso sem nenhuma nota/pausa (só `<measure/>`) recusa a partitura inteira ("Compasso vazio…"). | Probe H4. Editores costumam escrever pausa, por isso a severidade é baixa. |
| I-08 | baixa · UX | `savePersonalImport` + ID por hash | Reimportar o mesmo conteúdo com outro título informa "1 já estava", mas o título novo é descartado sem explicação. Ao contrário, a mesma partitura com outro BPM vira outra música (BPM entra no hash). | Reimportar o fixture com título "Título diferente" → biblioteca mantém "Meu primeiro exercício". Salvar `titulo-html.musicxml` (mesmas notas de `revisao-duas-pautas`) com BPM 90 → nova entrada. **Proposta:** dizer "já existe como «…»; o título não foi alterado". Documentar que BPM diferente cria outra música. |
| I-09 | baixa · visual, pré-existente | `repertoire.css:6` `#view-songs select{background:#121d17}` | O shorthand apaga a seta de todos os selects em Músicas, inclusive o filtro "Dificuldade do arranjo". | Captura `import-04-error-812x375.jpg` (filtro sem seta). Corrigido **só** nos selects da importação (ver commit). **Proposta:** usar `background-color` em repertoire.css. |

### Hipóteses (não reproduzidas)

- Partituras de violão sem `<transpose>` (apenas clave com `clef-octave-change=-1`) são lidas na altura escrita, uma oitava acima do som real. O mapeamento continua tocável, e a opção "Uma oitava abaixo" corrige. Vale avisar no relatório quando a clave indica oitava.
- `dragleave` dispara ao passar sobre os filhos da área, então o destaque pode piscar durante o arraste. Não observado: o arraste do CDP não passa por filhos.
- Cancelar durante uma leitura assíncrona longa: o código usa `importGeneration` em todos os pontos de espera e parece correto. Com arquivos pequenos não foi possível acertar a janela de tempo.

### Preferências

- A área de importação fica acima do catálogo e empurra as músicas para baixo da dobra. Talvez ficar recolhida depois da primeira importação.
- O formulário diz "pulsos/min" e o card diz "semínimas/min" para o mesmo número. Correto em 4/4, mas a unidade poderia ser igual nos dois.
- Não há como remover uma música pessoal (documentado como fora do escopo).

### Verificado sem defeito

- **Parsing:** notas, pausa, colcheia, mínima, ligadura (C5+C5 → 2 tempos) e pauta 2 (C3 G2 C3) conferidas nota a nota no storage após salvar.
- **Troca de parte e pauta:** P2 mostra 3/4, 60 e 2 notas. Pauta 2 mudada pelo **teclado** (ArrowDown real) recalcula para 3 notas.
- **Entidades:** DOCTYPE com subset interno e `&nbsp;` recusados com mensagem. O título com marcação aparece como texto no formulário, no card e no backup; nenhum `<img>` criado.
- **MXL deflate real (gerado com zlib):** lido, com título interno.
- **Arquivos rejeitados:** PDF recusado com mensagem clara. Backup com nota adulterada (casa ≠ altura) recusado.
- **IDs:** estáveis entre origens. Restaurar duas vezes: "0 adicionada(s) · 4 já estava(m)".
- **Falhas preservam a biblioteca:** XML inválido, PDF, MXL corrompido, JSON adulterado/quebrado, cancelamento e cota cheia; a biblioteca ficou igual em todos.
- **Fila:** 5 arquivos → salvar um, pular, erros sucessivos com "Pular" disponível. Cancelar limpa e preserva.
- **Teclado e semântica:** ordem de tabulação lógica; todos os controles com nome (rótulo implícito ou `aria-label`). `#music-files` focado mostra contorno de 3 px na área. Status `role=status`/`aria-live=polite`; `aria-busy` alterna.
- **Build independente:** os testes de HTML independente passam; a busca por dependências externas está no build. Nenhum upload: `performance` registra só a própria origem (`localhost:3814`), e o `dist/index.html` não tem `src`/`href` externos.

## Resultados por fluxo

Legenda: **real** = gesto/arquivo real pelo navegador; **parcial** = arquivo real entregue sem a janela nativa; **simulado** = estado criado por script, identificado.

| Fluxo | Resultado | Como |
| --- | --- | --- |
| Arrastar arquivo para a área | ✅ | real (drag do Chrome com caminho do disco) |
| Selecionar pelo botão | ✅ sem a janela nativa | parcial (`setFileInputFiles` → `change` real) |
| Conferir relatório antes de salvar | ✅ 5 notas, 4/4, 72, ~7 s; nada salvo antes do clique | real |
| Alterar parte/pauta e conferir notas | ✅ P1/P2; pauta 1 (6 notas) / pauta 2 (3 notas) | parte: `value`+`change` por script; pauta: tecla real |
| Salvar e localizar o card | ✅ card com crédito e relatório | clique de mouse real |
| Prévia: ouvir, pausar, continuar, velocidade | ✅ 5/5 notas; pausa/continuar; 50% → 36 BPM | real; áudio mudo, timbre não ouvido |
| Praticar sem microfone | ✅ tablatura com notas importadas, 65%, exploração pelo teclado | real; microfone não usado |
| Recarregar e persistir | ✅ "1 / 20", card presente | real |
| Importar de novo sem duplicar | ✅ "0 adicionada · 1 já estava" (ver I-08) | parcial |
| Vários arquivos, salvar/pular/cancelar | ✅ | parcial |
| Exportar biblioteca | ✅ download real de 3 593 bytes, 4 entradas | real (download do Chrome) |
| Restaurar em armazenamento separado | ✅ 4 adicionadas; repetir → 4 duplicadas | real (drop do JSON baixado em 127.0.0.1) |
| MXL comprimido | ✅ | parcial |
| XML inválido / formato incompatível | ✅ mensagens claras (exceto I-03/I-04) | parcial |
| Falha preserva biblioteca | ✅ inclusive cota cheia | **cota simulada**: storage preenchido com lixo por script; o clique em salvar foi real; o lixo foi removido depois |
| Teclado e mensagens acessíveis | ✅ (ver seção acima) | real; sem leitor de tela |
| Layout 1366×768 e 812×375 | ✅ sem rolagem horizontal; correções visuais abaixo | real |

## Correções visuais (commit `2d3ad07`, só `src/personal-import.css`)

- **Seta dos selects:** restaurada nos selects do formulário (Parte, Pauta, Transposição); antes pareciam campos de texto (I-09).
- **Área de soltar compacta:** com um arquivo ou backup em revisão, a área encolhe e o formulário/botão salvar ficam mais perto, o que ajuda em 812×375.
- **Estado ocupado:** a área fica esmaecida com cursor de progresso.
- **Mensagens:** erro e sucesso ganham ⚠/✓ (símbolo decorativo, além da cor) e erro usa `--error`.
- **Telas baixas:** espaçamento menor em `max-height:520px`.

Nenhum controle duplicado no HTML; IDs do instalador intactos.

Capturas (Chrome headless, biblioteca de teste):

- `screenshots/import-01-drop-report-1366x768.jpg`: relatório após arrastar, **antes** da correção (selects sem seta).
- `screenshots/import-02-form-1366x768.jpg` e `import-03-form-812x375.jpg`: formulário depois da correção.
- `screenshots/import-04-error-812x375.jpg`: erro de XML com ⚠.
- `screenshots/import-05-practice-1366x768.jpg`: tablatura da música importada.
- `screenshots/import-06-quota-1366x768.jpg`: mensagem de cota (cota simulada).

## Testes

- `npm test` antes e depois do commit visual: **150 testes, 143 aprovados, 0 falhas, 7 ignorados.** Os 7 ignorados exigem PowerShell 7, ausente neste ambiente; o Codex relatou 0 ignorados.
- Probes de leitor/adaptador (H1–H9) em Node, com material original; script fora do repositório.

## Limitações

- O seletor nativo do Windows não foi aberto. A entrega de arquivo pelo botão foi parcial, como descrito.
- Áudio mudo: a prévia com gravações transpostas para posições sem amostra exata não foi ouvida, e a qualidade do timbre transposto não foi avaliada.
- Sem microfone, instrumento real ou leitor de tela. Nada aqui afirma precisão de nota, ataque ou latência.
- A cota cheia foi simulada; o registro de progresso de I-01 também.
- Durante o teste, duas exportações caíram na pasta Downloads do usuário antes de configurar o diretório do Chrome. Eram cópias idênticas do backup de teste e foram movidas para o scratchpad. Nenhum outro arquivo foi tocado.

## Para o Codex

Prioridade: I-01 (perda de resultados), I-02 (ordem de repetição), I-03/I-04 (mensagens), depois I-05…I-09. Revisar `git diff 432a499..claude/import-review`.

# Prévia sonora — contrato da rodada

Implementação na pasta solicitada pelo usuário, branch codex/practice-visuals. Sem merge em main. Codex altera controlador, testes e documentação; nenhum arquivo HTML/CSS/SVG atribuído ao Claude é editado nesta rodada.

- Novo controle note-preview: checkbox nativo "Ouvir notas (prévia)", instalado pelo controlador na practice-toolbar. Claude deve preservar o ID e coordenar a retirada do instalador antes de movê-lo ao modelo.
- Prévia é modo de escuta exclusivo: não solicita microfone, não julga nem atribui pontos/XP/progresso. Exploração pelo teclado e prática continuam disponíveis ao sair. O modo não persiste; abrir outro drill volta à prática.
- Alternar o toggle interrompe a sessão e cancela permissões pendentes; o usuário inicia a nova modalidade. Isso evita que os alto-falantes gerem acertos pelo microfone.
- Gravações reais de violão de aço Meta Steel Guitar/Meta Open Sound, CC0. 19 arquivos Ogg selecionados, com SHA-256 e revisão fixada no manifesto. Reprodução por AudioBufferSourceNode + GainNode, sem biblioteca externa. Dados e licença incorporados no HTML; créditos em THIRD_PARTY_NOTICES.md e Sobre. Nenhum download durante o uso. O triângulo sintetizado inicial foi substituído.
- Seleção pelo par string/fret e MIDI do manifesto; sem transposição ou mudança de playbackRate. Instante = startTime + note.time; duração = durationBeats × beatSeconds, com fade de saída de 60 ms incluído nessa duração. Quatro pulsos de preparação. O agendador tem 110 ms de antecedência e não reproduz uma rajada de notas antigas se o relógio saltar.
- Pausa, navegação, ocultação, reinício, interrupção e mudança de modo param sons ativos e agendados. Retomar preserva a posição e toca os próximos ataques, sem repetir a nota já iniciada. Repetição reinicia após dois segundos, mantendo o modo e andamento.
- Resultado de prévia informa fim da escuta; não mostra precisão, combo ou pontuação simulada. Pontos e combo exibem travessão durante a prévia. Formato de progresso v1 preservado.

A prévia usa gravações isoladas; não simula articulações completas, acordes ou a mão do aluno. A decodificação é feita antes de iniciar o relógio, só para as notas do drill, com cache por contexto. Cancelamento durante essa preparação invalida o início antigo. Falha de codec oferece nova tentativa, sem substituir silenciosamente por outro timbre. Testes de mapeamento/agendamento não comprovam latência de saída nem precisão do detector com instrumento físico. O novo diff aguarda revisão independente do Claude.

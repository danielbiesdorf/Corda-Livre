# Fontes musicais e decisões dos arranjos — 2026-12-09

O usuário pediu músicas reconhecíveis, níveis por arranjo e durações corretas. Consultamos partituras e fontes musicais, não geramos tempos a partir de uma gravação ou de espaçamento ASCII. As obras escolhidas são tradicionais ou de Beethoven; nosso mapeamento para violão e os arranjos de baixos alternados foram escritos nesta rodada. Não incorporamos PDFs, gravações de performances dessas páginas, letras, capas ou arranjos comerciais do Yousician. Os únicos áudios incorporados são as notas isoladas CC0 do Meta Open Sound, com origem em THIRD_PARTY_NOTICES.md.

## Brilha, Brilha, Estrelinha

Referência de leitura: [partitura de Twinkle, Twinkle, Little Star, Pianoscales](https://www.pianoscales.org/pdf/Twinkle%20Twinkle%20Little%20Star.pdf). A edição tem aviso de copyright; o PDF não foi copiado para o projeto. Consultamos os valores do tema tradicional: semínimas e mínimas, em 4/4. A sequência foi escrita novamente em dados e mapeada para seis cordas.

- Melodia: 42 notas, 48 semínimas (12 compassos), forma A–B–B–A. Cada frase de sete notas tem valores 1,1,1,1,1,1,2. A última nota conserva dois pulsos completos.
- Nível 1: melodia inteira, 72 semínimas/minuto como andamento de estudo.
- Nível 3: versão própria com baixos alternados, 64 semínimas/minuto. Ataques da melodia mantidos; sua liberação é encurtada explicitamente para caber o baixo no último meio pulso. Notas não soam simultaneamente. Essas articulações pertencem ao nosso arranjo, não são apresentadas como valores da edição de referência.

## Für Elise — WoO 59

Referência principal: [Mutopia 931](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=931), edição por Stelios Samelis, fonte Breitkopf & Härtel 1888, atualizada em 2015-08-18, marcada Public Domain pelo editor. Conferimos diretamente o [LilyPond da edição](https://www.mutopiaproject.org/ftp/BeethovenLv/WoO59/fur_Elise_WoO59/fur_Elise_WoO59.ly): compasso 3/8, anacruse de uma colcheia dividida em duas semicolcheias, pausas de semicolcheia e primeira terminação em Lá de semínima.

- Tema inicial: 35 ataques da mão direita, com suas pausas, sem a mão esquerda. Alturas abaixadas uma oitava para alcançar as primeiras casas do violão. Trecho de 24 colcheias, incluindo a anacruse e a terminação parcial anterior à repetição; não é a peça completa.
- A unidade do relógio é a colcheia. Cada semicolcheia vale 0,5; cada colcheia, 1; a semínima final, 2. Não usar o BPM como se fosse sempre semínima.
- Contagem: dois pulsos silenciosos; a anacruse entra no terceiro pulso da preparação e o primeiro compasso completo começa em seguida. Metrônomo, grade e notas compartilham essa fase.
- Motivo inicial (nível 2): primeiros nove ataques. A última nota conserva uma colcheia e recebe dois pulsos de silêncio para fechar o recorte de estudo. Não é uma transcrição do acompanhamento original.
- Tema (nível 3): 120 colcheias/minuto; motivo a 112. São escolhas pedagógicas. A fonte traz semínima=72 (equivalente a 144 colcheias/minuto); não prometemos um único andamento universal para interpretações de Beethoven.

## Ode à Alegria

Referências: [Noctave, tema e partitura CC0](https://noctavepiano.com/en/sheet-music/beethoven-hymne-a-la-joie/) e [partitura do tema, PianoMother](https://www.pianomother.com/assets/images/freesheetmusic/easypianomusic/ode-to-joy-sheet-music.pdf). A consulta foi usada para conferir a figura longo–curto nas terminações. Nenhum PDF ou arquivo de áudio dessas páginas foi incluído.

- Tema inicial em Dó maior: 30 notas, 32 semínimas (oito compassos), não a melodia completa de dezesseis compassos nem a sinfonia. Terminações: semínima pontuada (1,5), colcheia (0,5), mínima (2).
- Nível 1: tema a 80 semínimas/minuto. Nível 3: arranjo próprio com baixos alternados a 68, com liberações encurtadas como em Estrelinha.

## O que o app mede

beat é o início, durationBeats é o tempo escrito/sugerido de sustentação e beats é a extensão do trecho, incluindo pausas finais. Uma nota pode terminar antes do próximo ataque. A cauda e a prévia respeitam esses dados; a avaliação pelo microfone continua julgando altura e ataque, sem medir duração sustentada ou abafamento.

Níveis 1–3 são classificações próprias do Corda Livre: 1 = melodia com figuras simples, 2 = cromatismo/anacruse em recorte curto, 3 = tema com subdivisões/trocas ou baixos alternados. Não equivalem a níveis de conservatório ou do Yousician. Estrelas são resultados, não dificuldade: 1/2/3 a 60/80/95% em qualquer velocidade. A velocidade do melhor percentual acompanha o registro.

Polifonia/acordes simultâneos ainda não estão implementados. A estrutura de obras e arranjos permite ampliar o catálogo; adicionar acordes exige contrato e motor de avaliação próprios. A adaptação musical merece revisão humana/por professor; os testes verificam os dados e a sincronização, não certificam pedagogia ou execução real.


## Für Elise — forma completa adicionada nesta rodada

A versão Completa · melodia adaptada (nível 5, ID song-elise-completa) foi acrescentada sem trocar os IDs dos recortes. Fonte digital: [MusicXML identificado como OpenScore CC0](https://raw.githubusercontent.com/sightreader/sheet-music/4eefd949bbc7a17983259e3df504fad6c38a8269/Beethoven%20-%20Bagatelle%20No.%2025%20(Fur%20Elise).musicxml), no espelho sightreader/sheet-music, revisão fixa 4eefd949bbc7a17983259e3df504fad6c38a8269. Arquivo original e hash estão no manifesto e nos créditos. O cabeçalho informa OpenScore (CC0), exportação MuseScore 3.2.3 em 2019-10-06 e fonte musescore.com/score/4053926.

Foi selecionada P1/pauta 1, a pauta superior do piano. A forma percorre os 106 fragmentos de compasso numerados 0–105. Repetições e casas produzem 127 passagens: 0–8, 0–7, 9–23, 10–22, 24–105. As primeiras casas 8 e 23 não são tocadas novamente na segunda passagem. Os fragmentos parciais nas terminações mantêm seus tempos escritos; não recebem preenchimento automático até 3/8.

São **551 ataques, 375 colcheias**, terminando no Lá do compasso de origem 105, com pausa final preservada. O andamento de estudo é **96 colcheias/minuto**, aproximadamente 3min54s de música mais 1,25s de preparação. A indicação da fonte é semínima=72 (colcheia=144). Portanto, 100% no app é o andamento do arranjo de estudo, não uma alegação de velocidade original de performance.

A adaptação transpõe uma oitava abaixo e dobra outras 13 notas por oitava para caber na faixa MIDI 48–76. Seleciona a nota mais aguda de cada ataque, reduzindo 51 componentes simultâneos; 3 ornamentos sem duração são omitidos. Não inclui a mão esquerda nem todos os acordes do piano. Duração e pausas são explícitas; não foram definidas apenas pelo próximo ataque. O algoritmo sugere posições/dedos para o violão, ainda sujeitos a revisão pedagógica e conforto real.

Na comparação com a edição Mutopia 931, cinco fechamentos trazem D4 na fonte OpenScore e E4 no LilyPond de referência. Escolhemos E4 nos compassos de origem **22, 46, 60, 90 e 104**, posição 0,75 semínima. As correções em content/collection.json exigem correspondência exata ao valor original. O raw MusicXML fica intacto; sourceMidi e editedMidi preservam a diferença por nota. Outros Rés de passagens distintas não foram alterados. Isso é uma escolha editorial documentada, não uma afirmação de que todas as edições devem ser iguais.

Nível 5 é uma classificação interna pela extensão, passagens rápidas e mudanças de posição; não é uma certificação de dificuldade. Não houve revisão de professor nem execução com violão real nesta rodada. O relatório contém mapa completo das repetições e contagens para revisão independente.

Para a ferramenta, consultamos a referência W3C de [backup](https://www.w3.org/2021/06/musicxml40/musicxml-reference/elements/backup/), [repeat](https://www.w3.org/2021/06/musicxml40/musicxml-reference/elements/repeat/), [ending](https://www.w3.org/2021/06/musicxml40/musicxml-reference/elements/ending/) e [MXL](https://www.w3.org/2021/06/musicxml40/tutorial/compressed-mxl-files/). Não foi incorporado código de bibliotecas dessas páginas. Uso em lote: [importação](importing-musicxml.md).

A prática de Für Elise completa abre em **65%**, por causa das passagens rápidas e do limite atual de ataques do detector; o botão Ouvir do catálogo inicia em 100% do andamento de estudo. O campo opcional practiceSpeed do manifesto define essa velocidade inicial entre as opções do app, sem alterar as notas/durações ou o andamento base. O usuário pode escolher outra velocidade.

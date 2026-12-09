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

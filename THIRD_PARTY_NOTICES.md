# Materiais de terceiros

O código próprio do Corda Livre permanece MIT. As gravações abaixo são CC0; não são apresentadas como gravações originais do Corda Livre. Não há biblioteca npm ou código de terceiros incorporado nesta rodada.

## Meta Steel Guitar — Meta Open Sound

- Origem: [facebookincubator/Meta-open-sound](https://github.com/facebookincubator/Meta-open-sound).
- Revisão fixada: 514c926efecdb3c7812bf00eedf8e5c8d61dd681.
- Diretório: systems/instruments/meta-steel-guitar/ogg.
- Licença do instrumento: [CC0 1.0 Universal](https://github.com/facebookincubator/Meta-open-sound/blob/514c926efecdb3c7812bf00eedf8e5c8d61dd681/systems/instruments/meta-steel-guitar/LICENSE). Cópia integral em assets/steel-guitar/LICENSE-CC0.txt e no HTML distribuído.
- Uso: 52 gravações Ogg da camada Vel02, uma por combinação de corda/casa usada nas atividades atuais. Total 4.160.489 bytes de áudio original.
- Arquivos e SHA-256: assets/steel-guitar/manifest.json. Arquivos selecionados preservados sem conversão; o player aplica envelope curto de entrada/saída e limita a sustentação à duração do exercício, sem alterar altura ou velocidade da gravação.
- Reprodução local com Web Audio; os dados são incorporados ao HTML no build. Nada é baixado durante o uso. Créditos também aparecem em Sobre o projeto.

As outras bibliotecas e serviços citados em docs/research.md continuam sendo pesquisa. Não aplicar a licença deste instrumento aos demais materiais daquele repositório ou a catálogos de músicas.


## Melodias de domínio público

Brilha, Brilha, Estrelinha (melodia tradicional) e temas de Beethoven (Für Elise e Ode à Alegria), com fontes, extensão dos recortes e decisões dos nossos arranjos em docs/music-sources.md. A edição de Für Elise consultada é Mutopia 931, marcada Public Domain por Stelios Samelis. Não foram incorporados os PDFs ou áudios das páginas de partituras. Capas do catálogo são ilustrações próprias em CSS.


## Für Elise completa — MusicXML OpenScore

- Composição: Ludwig van Beethoven, WoO 59. A composição é histórica e a fonte digital se identifica como OpenScore (CC0) em identification/rights.
- Arquivo preservado: content/sources/fur-elise-openscore.musicxml, exportado com MuseScore 3.2.3 em 2019-10-06. Campo source da partitura: https://musescore.com/score/4053926.
- [Espelho fixado em sightreader/sheet-music](https://github.com/sightreader/sheet-music/blob/4eefd949bbc7a17983259e3df504fad6c38a8269/Beethoven%20-%20Bagatelle%20No.%2025%20(Fur%20Elise).musicxml), commit 4eefd949bbc7a17983259e3df504fad6c38a8269. Não se atribui esta licença aos outros arquivos do espelho.
- SHA-256: f665fc5d0c8ad5c96e7e099a4bf927756d1087ea5a58d0d85816c2e8c3530f5c. Original não foi modificado.
- Licença indicada: CC0 1.0; texto integral em assets/steel-guitar/LICENSE-CC0.txt (a mesma licença, sem confundir as origens da partitura e das gravações).
- Adaptação pelo Corda Livre: todas as seções e repetições da pauta superior, redução a melodia monofônica, transposição e ajustes de registro/digitação. Não inclui a gravação de uma performance de terceiros.
- Cinco escolhas editoriais D4→E4, nos compassos de origem 22, 46, 60, 90 e 104, alinham fechamentos à edição Mutopia 931. São ajustes explícitos do arranjo; a fonte e seus valores originais permanecem auditáveis. Detalhes em content/collection.json e docs/music-sources.md.
- Relatório reproduzível em content/imported/song-elise-completa.json: 106 compassos escritos, 127 passagens após repetições, 551 ataques da adaptação; 51 notas simultâneas descartadas, 3 ornamentos omitidos e 13 mudanças de oitava adicionais à transposição geral.

## Fixtures de áudio gravado

Os cinco quadros em tests/fixtures/recorded-pitch-frames.json derivam das gravações Meta Steel Guitar CC0 já descritas acima. Decodificados no Chromium a 48 kHz e quantizados para PCM S16LE/base64 para regressão offline. Cada quadro registra nome/hash da fonte e instante final; não são gravações do microfone do usuário.

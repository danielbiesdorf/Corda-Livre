# Contrato da biblioteca de músicas

Rodada autorizada pelo usuário na pasta Documents/Softwares/Corda-Livre. Branch codex/practice-visuals; main preservada. Codex é responsável pelos novos src/repertoire.mjs, src/repertoire.css, controlador, build, testes e documentos. HTML, CSS e SVG existentes atribuídos ao Claude não são editados.

Nova tela view-songs e botão data-view=songs, instalados pelo controlador antes de registrar a navegação. IDs: songs-grid, songs-search, songs-level, songs-count, songs-empty. Cards mostram obras, arranjos com IDs estáveis, nível fixo, estrelas por precisão e recordes por arranjo. Fontes musicais em docs/music-sources.md. Sem imagens ou materiais do Yousician.

ACTIVITIES reúne os 11 drills e os arranjos. Progresso v1 conserva o mapa drills, agora validado pelo catálogo completo no app; sanitizeProgress aceita catálogo opcional, mantendo DRILLS como padrão para clientes antigos. Nenhum reset. Estrelas: 60/80/95% = 1/2/3, em qualquer velocidade; recordes de pontos e precisão podem ser de sessões distintas. Ouvir/explorar não grava resultados.

Cada arranjo informa beatsPerBar, beatUnit, pickupBeats, início beat e durationBeats explícitos de cada nota. Silêncio é ausência de notas em intervalos deliberados. countInBeats padrão = beatsPerBar - pickupBeats, para anacruse no fim do compasso de preparação; drills continuam quatro pulsos. endTime considera extensão total e sustentação da última nota. Grade, acento de metrônomo, prévia e caudas usam esse mesmo relógio. Andamentos do catálogo são escolhas de estudo, não uma alegação de BPM original único.

Primeira entrega: melodias monofônicas e arranjos próprios com baixos alternados, sem acordes simultâneos. Duração desenhada/reproduzida não é julgamento da sustentação real. Para polifonia futura, discutir novos dados e avaliação antes de habilitar um botão de acordes.

O build incorpora terceiro módulo próprio e stylesheet separado da biblioteca, além de verificar a cobertura das gravações CC0 para todas as atividades. Não usar arquivos gerados como fontes. Claude deve coordenar futura migração de estrutura ao HTML, sem duplicar IDs.

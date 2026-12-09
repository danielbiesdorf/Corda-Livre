# Importar músicas em lote

O importador opcional converte partituras MusicXML (.musicxml/.xml) e MusicXML comprimido (.mxl) em arranjos de uma nota por vez. Não captura áudio nem copia catálogos de sites. Cada arquivo precisa de fonte, licença e crédito registrados; conferir a licença de uma coleção não dispensa conferir cada partitura e arranjo.

## Requisitos e exemplo já incluído

Node.js 20+ e **PowerShell 7**, comando pwsh no PATH. PowerShell 7 é necessário somente para a ferramenta de importação; iniciar, construir e usar o aplicativo continua exigindo apenas Node e navegador. Não altere a política de execução do sistema. Se o executável estiver fora do PATH, defina CORDA_POWERSHELL com seu caminho. Não use o Windows PowerShell 5 como substituto automático.

Na raiz do projeto, a coleção incluída pode ser regenerada sem rede:

~~~sh
npm run import:musicxml -- --manifest content/collection.json
~~~

Isso cria os arranjos e o relatório em content/imported/, preservando o catálogo ativo. Für Elise já acompanha este checkout convertida e ativada; não é necessário rodar o importador para ouvi-la.

## Adicionar várias obras

1. Obtenha arquivos autorizados: por exemplo, composições e edições em domínio público ou CC0, ou material próprio exportado do seu editor de partituras. Preserve a edição original em content/sources/. Não use arquivos comerciais só porque estão disponíveis para baixar.
2. Acrescente um objeto por arranjo ao array jobs de content/collection.json. IDs devem ser novos e permanentes; versões de uma mesma obra compartilham songId. Copie um item existente como base, **removendo corrections**, que são ajustes específicos daquela fonte. Comece com reviewed=false.
3. Rode o comando acima. Cada item gera seu JSON; content/imported/report.json lista sucessos e falhas. Arquivos são relativos à pasta do manifesto. O limite é 100 itens por lote e 10 MB por arquivo.
4. Revise o JSON, o relatório e a partitura: escolha de pauta, alturas, pausas, ligaduras, repetições, forma completa, dedos e conforto das mudanças de posição. Confira original e adaptação por escuta. Corrija o manifesto e gere novamente. reviewed=true registra essa revisão; não significa certificação por professor ou outra IA.
5. Ative explicitamente, complete as gravações necessárias e valide:

~~~sh
npm run import:musicxml -- --manifest content/collection.json --activate
npm run samples:sync
npm run samples:sync -- --download
npm test
~~~

Sem --download, a sincronização só lista posições sem gravação. Com ele, baixa notas isoladas CC0 do instrumento Meta Steel Guitar na revisão fixada no manifesto. O build falha se faltar gravação; não substitui silenciosamente por sintetizador.

Abra INICIAR.cmd e confira as novas obras em Músicas. Cada uma terá Ouvir e Praticar, nível, estrelas e progresso por ID. 100% da velocidade corresponde ao andamento **do arranjo de estudo**.

## Campos do manifesto

~~~json
{
  "version": 1,
  "jobs": [{
    "id": "song-minha-obra-melodia",
    "songId": "minha-obra",
    "title": "Minha obra",
    "composer": "Nome do compositor",
    "name": "Melodia adaptada",
    "level": 2,
    "file": "sources/minha-obra.musicxml",
    "sourceUrl": "https://example.org/partituras/minha-obra.musicxml",
    "license": "CC0-1.0",
    "attribution": "Autor e edição da partitura; licença conferida na fonte",
    "part": "P1",
    "staff": 1,
    "bpm": 80,
    "transpose": -12,
    "minMidi": 48,
    "maxMidi": 76,
    "maxFret": 12,
    "reviewed": false
  }]
}
~~~

Este é um modelo de metadados; o endereço example.org não fornece uma partitura. Use a origem real e a licença efetiva. SHA-256 é opcional para arquivo local, mas recomendado; é obrigatório para baixar com --fetch. No PowerShell: Get-FileHash -Algorithm SHA256 -LiteralPath content/sources/minha-obra.musicxml. --fetch só baixa fontes ausentes e verifica o hash antes de salvar; nunca sobrescreve a fonte existente. Não é um buscador automático de músicas.

bpm usa a figura do denominador do compasso: em 3/8, é colcheias por minuto. Sem bpm, usa o andamento escrito convertido para essa unidade; sem andamento na fonte, assume semínima=60, o que precisa de revisão. Part/staff selecionam a parte e a pauta. Título/compositor podem vir da partitura; declare-os no manifesto para evitar metadados incompletos. theme aceita stars/elise/joy (capas próprias simples); os demais campos de apresentação são opcionais.

## Conversão e limites

- Lê MusicXML score-partwise sem namespace, inclusive dentro de MXL; seleciona uma parte/pauta, respeita divisions, backup/forward, duração escrita e pausas. DTD/entidades externas não são resolvidas. MXL é lido em memória sem extrair caminhos do ZIP.
- Expande repetições simples e primeiras/segundas casas. Preserva subdivisões fracionárias e ligações representáveis; relatório registra ligações sem correspondência e sobreposições encurtadas. Tempos não são inferidos da distância entre caracteres de uma tablatura.
- Reduz ataques simultâneos à nota mais aguda da pauta selecionada, omite notas de ornamento sem duração e muda registros por oitavas quando necessário. Isso produz uma **adaptação monofônica**, não a execução completa de todas as vozes do piano.
- Escolhe cordas/casas/posições por custo de movimento. O dedo segue a posição escolhida, e não o resto da divisão da casa por quatro. Essa sugestão algorítmica ainda precisa de avaliação humana.
- Rejeita explicitamente mudanças de andamento/compasso, saltos D.C./D.S./coda, repetições aninhadas, compassos condensados, microtons e score-timewise. Não lê Guitar Pro, MIDI, tablatura ASCII, Cifra Club ou Ultimate Guitar. Conversão no editor de partituras pode ser uma etapa manual, desde que os direitos permitam.
- Arranjos novos precisam de atualização dos créditos de terceiros e revisão da licença antes de distribuir o app. Preencher license não comprova autorização. Vídeos/gravações/letras/capas não são importados.

## Arquivos gerados e proteção do catálogo

content/imported/*.json guarda música, arranjo, hash/origem/licença e auditoria. O relatório inclui compassos escritos/tocados, mapa de repetições, quantidade de ataques, duração, acordes reduzidos, ornamentos omitidos, ajustes de oitava e correções editoriais. src/imported-repertoire.mjs é o catálogo gerado: não edite manualmente. O build incorpora os dados no HTML, sem consultas à internet durante o treino.

--activate reúne **todos** os JSONs revisados da pasta de saída, inclusive de lotes anteriores. Falha no lote, arquivo sem revisão ou ID repetido impede substituir o catálogo ativo. Um erro de importação não apaga os resultados locais do navegador. Para retirar uma obra do catálogo, remova deliberadamente seu JSON gerado e seu item do manifesto antes de reativar. --out e --catalog permitem usar pastas temporárias para experimentar sem afetar o app.

Für Elise e seus ajustes estão documentados em [fontes musicais](music-sources.md). A ferramenta automatiza a parte repetitiva; revisão musical e teste com instrumento real continuam etapas distintas.

A prática de Für Elise completa abre em **65%**, por causa das passagens rápidas e do limite atual de ataques do detector; o botão Ouvir do catálogo inicia em 100% do andamento de estudo. O campo opcional practiceSpeed do manifesto define essa velocidade inicial entre as opções do app, sem alterar as notas/durações ou o andamento base. O usuário pode escolher outra velocidade.

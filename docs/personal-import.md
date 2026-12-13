# Biblioteca pessoal: importação dentro do app

Implementação Codex sobre 463010b, em codex/practice-visuals, sem integrar claude/focus-review ou alterar main. A apresentação nova usa personal-import.css; index.html/style.css do Claude permanecem intactos. Contrato: [personal-import-contract.md](personal-import-contract.md).

## Uso

Em Músicas → Suas músicas, seus exercícios, arraste ou selecione MusicXML (.musicxml/.xml), MXL ou um backup JSON da biblioteca. A seleção pode ter vários arquivos; cada partitura é conferida antes de adicionar a próxima. Cancelar/pular não apaga músicas já salvas.

Escolha parte/instrumento e pauta; confira o BPM na unidade do compasso, título, compositor, transposição e nível. A importação é monofônica: o relatório mostra notas de acordes retiradas, registros movidos por oitava, ornamentos omitidos, ligações não resolvidas e durações encurtadas. Nível é uma indicação escolhida pelo usuário, não uma classificação automática de dificuldade.

As músicas aparecem no mesmo catálogo, com busca, filtros, Praticar/Ouvir, velocidades e os controles de treino existentes. Partes automáticas aparecem quando há compassos suficientes. A prática pessoal abre a 65%; ouvir pelo card usa 100%, como as músicas iniciais. Não há reprodução fiel de acordes de piano ou transcrição de áudio.

Exportar minha biblioteca guarda as músicas em JSON compacto. Restaurar usa a mesma área, combina com o que já existe e ignora duplicatas; não substitui silenciosamente o catálogo. Para transferir resultados, exporte também o progresso na tela Meu progresso e restaure a biblioteca antes dele. A biblioteca depende do navegador e do endereço/porta, como o progresso.

## Implementação e limites

- score-reader.mjs: leitor XML próprio e limitado, sem DOM, DTD remoto, entidades ou execução de conteúdo. MusicXML score-partwise; namespaces e declarações externas comuns são aceitos sem resolver a URL. UTF-8, UTF-16 com identificação e codificações ocidentais declaradas são lidas localmente.
- MXL: índice ZIP limitado a 200 entradas, nomes/CRC/tamanhos conferidos, container.xml obrigatório, compressão armazenada ou deflate. Sem extrair arquivos para o disco. Arquivo até 4 MiB, entrada expandida até 8 MiB, total declarado do ZIP até 16 MiB. Se DecompressionStream('deflate-raw') não estiver disponível no navegador, usar MusicXML sem compressão.
- score-adapter.mjs: mesmo adaptador do CLI; scripts/lib/adapt-score.mjs mantém a API por reexport. Repetições simples e primeiras/segundas casas, pausas, tuplets e ligaduras representáveis; mapeamento de corda/casa/dedo preserva classes de altura. Mudanças de compasso/andamento, saltos D.C./D.S., repetições aninhadas e percussão são recusados.
- Até 4000 notas finais, 1500 compassos de origem, 20 músicas pessoais e 30000 notas na biblioteca. Parsing/adaptação rodam na thread principal com limites; partituras muito grandes devem ser divididas no editor. Não existe gerenciador para remover músicas nesta rodada.
- personal-library.mjs: esquema normalizado e validado; chave cordalivre.library.v1 separada. IDs por SHA-256 das notas/digitação/tempo; metadados não trocam o resultado. Catálogo de validação do progress.v1 inclui os arquivos pessoais antes de ler os resultados. O XML original não é persistido.
- Falha de arquivo, adaptação, quota ou seleção cancelada não substitui a biblioteca. Conteúdo importado entra como texto; nenhum URL/HTML/script do arquivo é inserido na página. Importação é apenas pessoal/local; os arquivos não entram no Git nem são enviados ao servidor.
- A prévia usa gravação exata quando disponível. Posições novas usam a gravação local de menor distância de altura/corda, com playbackRate correspondente à frequência esperada. Isso não acrescenta amostras externas nem osciladores ao timbre; o som pode diferir da execução naquela posição real.
- PDF, MP3, Guitar Pro e importação por URL não são suportados. Não há dependências npm novas nem PowerShell no navegador. O build incorpora leitor, adaptador, dados e CSS no HTML independente; o iniciador mantém o fluxo existente.

## Validação

`npm test` nesta rodada: **150 aprovados, 0 falhas, 0 ignorados**, incluindo build, regressões anteriores e 13 testes novos da importação pessoal. `git diff --check` passou. Os arquivos do Claude permaneceram sem diff.

Testes da rodada em tests/personal-import.test.mjs: XML com notas/pausas/durações e seleção de parte, namespace/DOCTYPE sem resolução externa, XML inválido/entidades, UTF-16, ligações/repetições, recusa de mudanças de tempo, MXL armazenado/deflate/CRC/caminhos/expansão, backup/IDs/duplicatas, staging antes de salvar, persistência em boot HTTP/file, quota sem substituição, handler de drop, fila, cancelamento de save pendente, progresso por ID pessoal e prévia sem microfone. A leitura JS da Für Elise completa reproduz todas as 551 notas e durações do catálogo existente quando recebe o mesmo manifesto editorial.

A área e sua semântica foram conferidas no navegador embutido em HTTP local. A automação abriu o seletor, mas a entrega do arquivo pelo filechooser não concluiu (sessão expirada); o fallback de controle do Firefox foi interrompido pelo próprio controle por falta de suporte à política de URLs nesse navegador Windows. Portanto, a importação completa por gesto nativo e o download de backup ainda precisam de confirmação manual. Não usar os testes com DOM simulado como prova desses gestos. Nenhuma aba existente do Firefox foi editada.

Sem instrumento real, microfone real, leitor de tela ou certificação de precisão nesta rodada. Nenhum merge/push/publicação realizado.

## Revisão do Claude

Revisar a área nova, responsividade, nomes acessíveis, fluxo da fila e transições erro → corrigir → salvar. Não duplicar os IDs do instalador no HTML e não mover personal-import.css para style.css em paralelo sem coordenar o build. A revisão independente desta rodada está pendente.

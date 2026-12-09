# Contrato de importação e Für Elise completa

Rodada na pasta Documents/Softwares/Corda-Livre, branch codex/practice-visuals, sem merge em main. Fontes do Claude preservadas. Novos arquivos de Codex: scripts/read-musicxml.ps1, scripts/import-musicxml.mjs, scripts/lib/adapt-score.mjs, src/imported-repertoire.mjs e content/. O leitor opcional usa PowerShell 7/.NET; o app e seu build continuam exigindo só Node, sem dependência npm.

O leitor aceita MusicXML score-partwise sem namespace e MXL; não resolve DTD nem entidades externas e limita tamanho/expansão. O adaptador preserva tempo escrito, pausas, tuplets e ligações representáveis; expande repetições simples e primeiras/segundas casas. Rejeita mudanças de compasso/andamento, saltos D.C./D.S. e repetições aninhadas, em vez de inventar tempos.

Seleção explícita de parte/pauta. Redução monofônica pela nota mais aguda em cada ataque; registros podem mudar por oitavas dentro da faixa escolhida. Mapeamento de corda/casa/dedo por caminho de posições da mão, com relatório das mudanças. Acordes e ornamentos não são apresentados como execução integral de piano. Für Elise contém todas as seções e repetições da forma, em arranjo de melodia adaptada da pauta superior.

Manifesto local por arquivo com origem/licença/crédito e hash fixado. Lote padrão gera dados/relatórios. Ativação local explícita (--activate) exige reviewed=true; não publica nada. Downloads só com --fetch e SHA-256. Catálogo gerado contém somente literais JSON e IDs novos, preservando os IDs e resultados dos trechos existentes. XML nunca é avaliado como código.

Builder incorpora quarto módulo próprio de dados importados, além dos módulos atuais. O catálogo e os filtros de nível passam a aceitar níveis do manifesto. Gravações continuam CC0, por posição exata; sincronização de novas amostras é script separado com --download, nunca feita silenciosamente pelo app. Relatórios e fonte completa acompanham o repositório para revisão.

A prática de Für Elise completa abre em **65%**, por causa das passagens rápidas e do limite atual de ataques do detector; o botão Ouvir do catálogo inicia em 100% do andamento de estudo. O campo opcional practiceSpeed do manifesto define essa velocidade inicial entre as opções do app, sem alterar as notas/durações ou o andamento base. O usuário pode escolher outra velocidade.

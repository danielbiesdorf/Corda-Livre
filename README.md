# Corda Livre

Drills gratuitos e abertos de violão e guitarra para PC, com tablatura animada, feedback de nota e ritmo, pontos e velocidades diferentes. Interface em português; sem conta ou assinatura. Versão atual: **0.1.1**.

O projeto é independente do Yousician. Não inclui executáveis, músicas, cursos ou outros arquivos proprietários dele.

Este checkout é o **protótipo codex/practice-visuals**, com a interface do Claude e as melhorias do motor combinadas para revisão. Não é uma nova release nem um merge em main. Veja a [avaliação heurística](docs/heuristic-evaluation.md), o [contrato visual](docs/visual-contract.md) e o [plano de expansão](docs/content-and-calibration-plan.md).

## Começar no Windows

Requisitos: **Node.js 20 ou superior** e navegador de desktop atualizado. Não há dependências de npm para instalar.

1. Se recebeu um ZIP, use **Extrair Tudo**. Não execute o iniciador de dentro do ZIP.
2. Abra **INICIAR.cmd** na raiz. Ele gera os HTMLs e abre `http://localhost:3788` no navegador padrão.
3. Mantenha a janela do servidor aberta durante o treino. Ctrl+C encerra o servidor.
4. No afinador ou no drill, ative e permita o microfone. Use fones com fio, afinação padrão E2 A2 D3 G3 B3 E4 e toque uma nota por vez.

Também é possível iniciar pelo terminal:

```sh
npm start
```

Se a porta estiver ocupada, encerre a outra sessão ou escolha outra porta:

```sh
npm start -- --port 3790
```

O progresso é associado ao navegador e ao endereço/porta. Use sempre o mesmo endereço ou exporte/importe seu progresso. Mudar a pasta do código não apaga o armazenamento do navegador.

## Abrir o HTML diretamente

Execute `npm run build` e abra **dist/Corda Livre.html** ou **dist/index.html**. São arquivos completos com CSS, ilustração e JavaScript incorporados. Navegação e exploração pelo teclado não dependem de servidor. Para o microfone, prefira localhost; permissões de arquivos locais variam entre navegadores.

`src/index.html` é um modelo de desenvolvimento, não o aplicativo pronto. `dist/` é gerado e não entra no Git; quem clonar o repositório deve usar `INICIAR.cmd` ou `npm start`.

## Recursos

- Importação pessoal dentro de **Músicas → Suas músicas, seus exercícios**: arraste partituras MusicXML/MXL ou escolha arquivos no PC. Confira parte, pauta, andamento e relatório antes de adicionar. A música aparece com os botões Praticar/Ouvir, velocidades, partes e pontuação do app.

- Onze drills originais em quatro etapas: cordas soltas, digitação, troca de cordas, escala, colcheias, pausas e arpejo.
- Tablatura em seis linhas, com a corda fina em cima. Número = casa; zero = corda solta. Cores indicam dedos; caudas mostram duração sugerida.
- Palheta-guia sem rastro, grade de pulsos/subdivisões e leitura casa / casa + letra / casa + nome nas configurações.
- Modo foco na prática: pista ocupa a janela, HUD compacto, mapa de partes com resultados reais e tela cheia opcional. Veja o [contrato para revisão do Claude](docs/practice-focus-contract.md).
- Detector monofônico YIN e estimativa de ataque. Feedback: perfeito, cedo, tarde, passou e nota/afinação a conferir.
- Pontos, combo, XP e melhores resultados por drill.
- Velocidade de 50% a 150%, metrônomo, pausa, reinício e repetição.
- Toggle **Ouvir notas (prévia)**: ouça gravações de violão de aço no ritmo da tablatura, sem microfone ou pontuação.
- Afinador automático ou por corda, com referências sintetizadas.
- Exploração por Espaço/botão sem salvar XP ou progresso.
- Progresso local e backup JSON. Importar o mesmo backup não duplica o XP.

Alterar a velocidade durante uma pausa reinicia o drill no novo andamento. Todos os drills ficam acessíveis; a trilha não impõe bloqueios.

## Músicas

No menu lateral, abra **Músicas**. São três obras reconhecíveis com sete arranjos: Brilha, Brilha, Estrelinha; Für Elise (motivo, tema inicial e **Completa · melodia adaptada**, nível 5); e Ode à Alegria (tema). A versão completa de Für Elise percorre todas as seções e repetições da partitura em cerca de **3min54s**, no andamento de estudo de 96 colcheias/minuto. Adapta a pauta superior para uma nota por vez, com acordes/ornamentos simplificados e ajustes de oitava; não reproduz todas as vozes do piano. Cada versão tem nível próprio, botão Ouvir/Praticar, estrelas e recordes separados. A busca aceita nomes sem acento e o filtro limita a dificuldade.

Estrelas: 60%, 80% e 95% de acertos, em qualquer velocidade. Níveis maiores incluem baixos alternados, tocados separadamente; acordes simultâneos ainda não são avaliados. Compasso, anacruse, notas longas e pausas são definidos nos dados. A prévia respeita a duração, mas o julgamento atual continua avaliando ataque e altura. Veja [fontes e decisões musicais](docs/music-sources.md).

## Importar mais músicas

Para sua biblioteca pessoal, use a área de arquivos em **Músicas**, sem PowerShell; veja [Importar suas músicas](#importar-suas-músicas). Para manutenção do catálogo distribuído, continua disponível o [importador em lote de MusicXML/MXL](docs/importing-musicxml.md), com relatórios e revisão antes de ativar. Somente essa ferramenta opcional requer PowerShell 7. A fonte CC0 e a conversão de Für Elise acompanham content/. Não há importação direta de links de sites de tablatura.

## Ouvir antes de praticar

Abra um drill, marque **Ouvir notas (prévia)** e clique em **Ouvir prévia**. A preparação acompanha o compasso; em Für Elise há dois pulsos antes da anacruse. Velocidade, pausa, reinício e repetição também funcionam nesse modo; desmarque o metrônomo se quiser ouvir só as notas. Desligue a prévia para praticar com microfone. Alternar o toggle reinicia a sessão; abrir outro drill volta à prática. A escuta não registra XP, precisão ou conclusão.

São gravações de cordas de aço, incorporadas ao aplicativo e tocadas localmente. Não há download durante o treino. O build precisa da pasta assets/steel-guitar, que faz parte das fontes. A primeira preparação de um drill decodifica suas notas antes de iniciar o relógio.

## Desenvolver

```sh
npm run build
npm test
npm start
```

`npm test` e `npm start` geram os HTMLs antes de executar. O build usa caminhos relativos ao próprio script e pode ser chamado de outra pasta. Não edite `dist/`: a próxima geração substitui seu conteúdo.

```text
src/             fontes de interface, áudio, detector e drills
scripts/         build, servidor e importação opcional de partituras
content/         fontes musicais, manifesto e relatórios de conversão
tests/           testes com node:test
assets/          gravações CC0, licença e manifesto verificado
src/repertoire.* catálogo, arranjos e apresentação da biblioteca
docs/            arquitetura, contrato, backlog e validação
dist/            HTMLs completos gerados e ignorados pelo Git
INICIAR.cmd      iniciador portátil do Windows
```

Veja [CONTRIBUTING](CONTRIBUTING.md), [arquitetura](docs/architecture.md), [limitações](docs/limitations.md), [backlog](docs/backlog.md) e [validação](docs/validation.md).

## Codex e Claude

A divisão de arquivos, as branches e a revisão cruzada estão em [colaboração](docs/collaboration.md). O [contrato de integração](docs/integration-contract.md) define os IDs e dados que precisam ser preservados. As instruções copiáveis estão em [prompts](docs/prompts.md).

## Privacidade e licença

O áudio é analisado em memória no navegador. Não há gravação ou envio de áudio. O servidor só entrega HTML e escuta em 127.0.0.1. Pausar, trocar de tela, ocultar a aba ou concluir a sessão libera o microfone.

Testes com ondas sintetizadas e DOM simulado não certificam precisão em um instrumento, microfone, interface ou driver real. Consulte o registro de validação.

Licença **MIT**, preservada em [LICENSE](LICENSE). Código, drills e SVG próprios; melodias tradicionais/de Beethoven com mapeamento para violão documentado. A partitura MusicXML completa de Für Elise é identificada como OpenScore CC0 e tem sua origem/hash preservados. A prévia usa gravações CC0 do Meta Open Sound, documentadas em [créditos de terceiros](THIRD_PARTY_NOTICES.md). Nenhuma biblioteca de terceiros incorporada até esta versão. Futuras dependências devem registrar origem, versão e licença. A preparação do repositório não cria remoto nem publica o projeto.

A prática de Für Elise completa abre em **65%**, por causa das passagens rápidas e do limite atual de ataques do detector; o botão Ouvir do catálogo inicia em 100% do andamento de estudo. O campo opcional practiceSpeed do manifesto define essa velocidade inicial entre as opções do app, sem alterar as notas/durações ou o andamento base. O usuário pode escolher outra velocidade.

## Importar suas músicas

1. Abra **Músicas** no menu e arraste `.musicxml`, `.xml` ou `.mxl` para a área de arquivos, ou clique nela para escolher. Você pode selecionar vários arquivos; eles são conferidos um por vez.
2. Escolha parte/instrumento e pauta, confira o andamento (na unidade do compasso), título e nível. A transposição é opcional. A adaptação mostra notas de acordes retiradas, mudanças de oitava e outras simplificações.
3. Clique em **Adicionar à minha biblioteca**. Use **Ouvir** para conferir e **Praticar** para treinar. As importadas abrem para prática a 65%, ajustável.
4. Use **Exportar minha biblioteca** para guardar um JSON e restaurá-lo pela mesma área. Para guardar pontos e XP, exporte também em **Meu progresso**; restaure as músicas antes do progresso.

Tudo fica neste navegador/endereço, sem upload nem PowerShell. Até 20 músicas pessoais, 4000 notas por música e 30000 no total; arquivo até 4 MiB. MXL depende da descompactação disponível no navegador: se não houver suporte, exporte MusicXML sem compressão no editor de partituras. PDF, MP3, arquivos Guitar Pro e links de sites ainda não são aceitos. Acordes são reduzidos para melodia; mudanças de andamento/compasso e saltos complexos são recusados. Nas posições sem amostra exata, a prévia transpõe uma gravação local próxima.

Detalhes e validação em [importação pessoal](docs/personal-import.md).

## Testar a entrada de áudio

Abra ⚙ → Entrada de áudio, escolha o microfone/interface e clique em Testar entrada. O medidor distingue ausência de sinal, volume baixo e som recebido sem nota estável. Use Pronto para guardar a escolha; cancelar encerra o teste e mantém as preferências anteriores. Para entrada muito baixa, há sensibilidade Muito alta. O teste é local e não grava áudio nem pontua.

## Calibração e controles de treino

Em ⚙ há Calibrar automaticamente: cinco sinais curtos estimam atraso acústico e sensibilidade, com recusa de resultados sem confiança. Na prática, há preparação de 0–30 s (padrão 5), velocidade de 10–200%, modo Esperar pela nota e seleção/repetição de partes. Pontos usam o fator da velocidade; resultados guiados e por seção ficam separados. Veja docs/calibration-and-practice.md.

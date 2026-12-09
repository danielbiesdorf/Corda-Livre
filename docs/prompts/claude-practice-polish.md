# Prompt para Claude — refinamento visual e avaliação heurística

Você trabalhará em paralelo com o Codex no Corda Livre enquanto o usuário está fora. Execute o trabalho; não pare só na proposta. Não publique nem faça merge em main.

## Preparação

Repositório: C:\Users\Sabujo\Documents\Softwares\Corda-Livre

Crie uma branch/worktree próprios a partir de **codex/practice-visuals**, que já contém a integração de ataques rápidos e diagnóstico (8d07d02 ou posterior). Não use main nem reutilize o checkout do Codex.

Sugestão:

~~~powershell
git worktree add -b claude/practice-polish C:\Users\Sabujo\.codex\worktrees\claude-practice-polish\Corda-Livre codex/practice-visuals
~~~

Leia AGENTS.md, README.md, docs/collaboration.md, docs/integration-contract.md, docs/visual-contract.md, docs/heuristic-evaluation.md, docs/fast-attacks-review.md e docs/audio-input-contract.md. Se existir, leia também docs/calibration-contract.md. Consulte git status antes de começar; não altere arquivos/branches do colega.

## Objetivo

Faça uma rodada substancial de refinamento visual, priorizando utilidade no PC, clareza da prática e acabamento coerente. A tablatura é a parte mais importante do produto: antecipar a nota, enxergar o instante de tocar, duração, corda e dedo precisa ser fácil. O visual pode seguir princípios do Material 3, mantendo identidade própria do Corda Livre e sem dependência nova por aparência.

O usuário quer tempo para pegar a palheta e posicionar as mãos; velocidade personalizada; modo que espera a nota correta; seções selecionáveis e repetição da parte difícil; pontos multiplicados pela velocidade. **Codex está implementando esses comportamentos e a calibração acústica automática.** Você cuida de apresentação/avaliação e propõe o que exigir mudanças no controlador.

## Arquivos autorizados

- src/style.css: responsabilidade principal; refine layout, responsividade, hierarquia, espaçamento, estados, contraste e foco.
- src/index.html: somente apresentação/semântica/microcopy estáticas. Preserve todos os IDs, marcadores do build, controles e valores funcionais. Não duplique controles instalados pelo JS.
- src/icon.svg: apenas se uma melhoria concreta justificar; não é prioridade redesenhar a marca.
- docs/ux-review.md: avaliação e achados detalhados.
- docs/practice-polish-handoff.md: decisões, propostas para Codex, testes e limitações.

NÃO edite src/app.mjs, src/music.mjs, src/repertoire.mjs, src/repertoire.css, src/calibration.mjs, scripts/, tests/, content/, package.json ou os contratos compartilhados. Codex trabalha neles. Se precisar de alteração, entregue proposta por função/ID e motivo. Não use outra branch/worktree como pasta de edição.

## Contrato visual para os controles novos

O snapshot da sua branch pode ainda não ter os controles novos. Não os implemente como interface fictícia ou duplique-os no HTML. Prepare estilos compatíveis com estes IDs/classes e documente a proposta para Codex:

- Grupo de prática: #practice-options, .practice-options, .practice-field.
- Preparação em segundos: #prep-seconds.
- Velocidade percentual digitável: #speed-custom; #speed continua sendo os atalhos de velocidade.
- Esperar pela nota: #wait-for-note.
- Seleção de seção: #practice-section.
- Resultados por seção: #section-progress, .section-progress; parte ativa e resultados devem ter texto/ícone, além de cor.
- Entrada: #audio-input-options, #input-device, #input-test.
- Painéis: #input-settings-panel, #input-tuner-panel, #input-practice-panel; classe planejada .input-diagnostics.
- Medidores: IDs correspondentes terminam em -meter; textos em -status e -detail, com data-state para desligada/sem-sinal/baixo/som/nota/saturado.
- Calibração: #calibrate-input, #calibration-status; classe planejada .calibration-help.

Alguns controles atuais têm estilos inline no controlador. Não espalhe !important para vencê-los. Liste quais estilos precisam ser removidos e quais classes aplicar; Codex fará essa integração. CSS e propostas podem usar os IDs/classes acima sem presumir comportamentos não implementados.

## Prioridades concretas

1. Tela de prática: espaço útil para a pista no notebook, controles compreensíveis, placar/combos/feedback fáceis de ler e uma preparação visível. Evite que um painel secundário empurre a tablatura para fora da primeira tela.
2. Configurações de áudio: entrada e teste devem ser fáceis de encontrar; sinal recebido, ausência de sinal e saturação precisam ser distintos. Organize o modal sem cortar botões ou exigir rolagem confusa. Mostre instruções curtas e acionáveis.
3. Seções: ajude o usuário a perceber “acertei a 01, preciso treinar a 03”. Proponha estados ativo, ainda não treinado e resultado, incluindo o modo com ajuda. Não invente dados, estrelas ou percentuais.
4. Biblioteca de músicas e progresso: consistência de cards, dificuldades, duração, ações e resultados. Diferencie dificuldade de estrelas. 100% é andamento do arranjo de estudo; “original” pode ser um rótulo enganoso.
5. Acessibilidade: foco visível, nomes de controles, contraste, teclado, alvos clicáveis e redução de movimento. As cores dos dedos têm significado: 0 solta, 1 indicador, 2 médio, 3 anelar, 4 mínimo. Preserve esse significado; não use a casa como dedo nem troque sua cor por acerto/erro.

## Avaliação heurística

Faça uma avaliação detalhada do estado observado: fluxo, problema, severidade, impacto e reprodução. Inclua capturas quando puder, nas larguras aproximadas de 1366×768 e 1920×1080; examine também 375 px para não introduzir overflow. Distinga algo observado de hipótese ou proposta. Avalie especialmente tempo/antecipação, carga visual, consistência, recuperação de erro e clareza entre ouvir/praticar/esperar.

Você pode sugerir melhorias ao desenho do canvas, mas não alegue tê-las implementado por mudar CSS: notas, bolinha, grade e caudas são desenhadas pelo controlador. Dê especificações concretas para Codex quando necessário. Não copie a interface ou arquivos proprietários do Yousician.

## Verificação e entrega

- Rode npm test e registre o resultado real. A base integrada tinha 109 testes passando; Codex pode acrescentar outros em sua branch. Não apague/adapte testes para esconder falhas. PowerShell 7 é opcional para os testes nativos de importação; indique skips.
- Confira no navegador as telas que você mudou, navegação, configurações, afinador e início/pausa. Preserve o HTML standalone e o iniciador Windows. Não crie recordes falsos no armazenamento real para montar screenshots.
- Se o navegador não estiver disponível, declare essa limitação e faça a inspeção estrutural possível; não apresente mockup como tela testada.
- Entregue commits locais, arquivos alterados, antes/depois, testes e propostas de integração. Nada de push, publicação ou merge em main.
- Revise visualmente o diff final procurando funcionalidades apenas aparentes e regressões. Codex revisará seus commits antes de integrar. Ao receber o diff do Codex, revise-o no seu worktree e informe arquivo/local, impacto e reprodução; não presuma revisão concluída só porque os testes passaram.

O usuário estará na academia: use bom senso para decisões visuais reversíveis e prossiga sem depender de perguntas opcionais. Respeite a divisão de arquivos para que os dois possam trabalhar ao mesmo tempo.

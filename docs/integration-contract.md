# Contrato de integração: v1

## Rodada: importação pessoal

Contrato: [personal-import-contract.md](personal-import-contract.md). Área instalada dentro de Músicas, CSS isolado em personal-import.css, dados locais na chave separada cordalivre.library.v1. O leitor score-reader e o adaptador compartilhado score-adapter são incorporados pelo build antes de personal-library/app. O CLI mantém seu ponto de entrada e reexporta o adaptador. Catálogo pessoal validado antes de ler progress.v1; IDs user-<hash> e registros derivados de parte/guiado entram em practiceRecords sem substituir IDs originais. Não editar os arquivos do Claude em paralelo nem reinstalar esta área no HTML.

## Rodada: modo foco

Contrato proposto e implementado para revisão: [practice-focus-contract.md](practice-focus-contract.md). HUD temporário instalado pelo controlador, sem editar index.html/style.css do Claude. Preservar identidade dos controles ao mover/restaurar; Claude deve coordenar a extração dos estilos para evitar instaladores duplicados. tabLayout continua dono da geometria, com strike=max(80,w×0,18), cabeça quadrada e cores FINGER_STYLES. Julgamento, áudio e progress.v1 permanecem compatíveis. Não integrar em main nesta rodada.

Comunique mudanças de IDs, dados ou comportamento antes de integrar alterações dependentes nas duas branches. A migração preserva o formato de progresso v1.

## Interface e build

- Editar src/, nunca dist/.
- Preservar no modelo os marcadores ./style.css, ./icon.svg e `<script type="module" src="./app.mjs"></script>`: o build os substitui por conteúdo incorporado.
- IDs usados por src/app.mjs só podem ser removidos/renomeados junto à adaptação do controlador e teste na mesma integração.
- Fluxos mínimos: continue-button abre view-practice; data-view=tuner abre view-tuner; settings-open abre settings-dialog.
- Telas: view-learn, view-practice, view-tuner, view-progress e view-about. Visibilidade por hidden; navegação por data-view e aria-current.
- Transporte: play-button, pause-button, restart-button, speed, loop, metronome, demo-button, tablature.
- Afinador: tuner-mic, tuner-note, tuner-frequency, tuner-needle, tuner-feedback, tuner-strings.
- Configurações: latency, latency-value, sensitivity.
- Boot bem-sucedido define document.documentElement.dataset.appReady='true', oculta boot-status e indica abertura local por file-mode. Falhas de boot devem ficar visíveis.

## Música e tempo

- Cordas em ordem de tablatura: MIDI [64,59,55,50,45,40], fina para grossa. Lá4 = 440 Hz; alturas são de som real.
- Drill: id estável, title, subtitle, chapter (índice), bpm, tip, notes e beats. Nota: string (0..5), fret inteiro não negativo, midi e beat. beat pode ser fracionário; os instantes crescem.
- createSession(drill,speed) gera uma sessão independente, em segundos, com quatro pulsos de preparação e resultados nulos. Não altera DRILLS.
- detectPitch(samples,sampleRate,noiseFloor) retorna null ou midi, cents, name, octave, frequency, confidence e rms.
- AttackTracker.update(rms,pitch,time,floor) retorna null ou instante de ataque em segundos no relógio recebido.
- judge(session,midi,time,cents) retorna null ou rating, delta, points e note. Ratings: perfect, early, late; expiração: miss. Uma nota pontua somente uma vez.
- Altura: oitava correta, até 45 cents. Janela: min(300 ms,44% do pulso); perfeito: min(90 ms,18% do pulso). Mudanças exigem testes de subdivisão e documentação.
- Pontos: 100 perfeito, 60 cedo/tarde; bônus a cada 5 acertos, até 50 por nota. Miss zera combo. XP = round(score/10). Conclusão: 80% em qualquer velocidade.
- Exploração por teclado é simulação identificada e não salva XP/progresso.

## Persistência

- Chaves: cordalivre.progress.v1 e cordalivre.settings.v1. Não trocar ou limpar silenciosamente.
- Backup: version=1, drills por ID, dates locais, seconds e xp. Cada drill: score, accuracy, plays e speed.
- sanitizeProgress valida importação. Importar o mesmo backup duas vezes não duplica XP.
- Nova versão do formato exige migração e testes com backups anteriores. Arquivos da aplicação não contêm o progresso do navegador.

## Aceite mínimo

Build em checkout limpo sem dependências; HTMLs sem recursos externos; testes de áudio/julgamento/boot/CSP; cliques reais nos três fluxos mínimos e início/pausa da exploração.

Validação com hardware deve identificar instrumento, entrada, navegador e condições. DOM simulado e senoides não atendem esse requisito.


## Adições na branch codex/core: rodada 1

Sem novos IDs ou mudança do formato v1. tuner-mic também pode mostrar Cancelar solicitação e invalidar um pedido pendente. O navegador pode manter seu próprio diálogo de permissão aberto; uma concessão tardia é liberada.

judge agora registra perdas anteriores antes do bônus de um acerto, sem depender do render. As janelas e valores dos pontos continuam os mesmos. A função pura mergeDrillProgress(saved,incoming) combina os recordes e contagens pelo máximo; o andamento acompanha a melhor precisão e, em empate, a velocidade maior. É usada também na importação de backups validados.

Revisão independente pendente. Propostas de UI para seleção/calibração estão em docs/core-round-1.md e não devem ser tratadas como IDs já implementados.


## Proposta implementada no protótipo codex/practice-visuals

Detalhes em docs/visual-contract.md: finger e durationBeats nas notas, novos helpers tabPresentation/rhythmGuide/tabLayout, drill posicoes, IDs tab-visual-options/tab-notation/tab-subdivisions/tab-motion-guide/finger-legend e preferências adicionadas à chave settings.v1. Campos antigos e progresso permanecem válidos. Nenhuma alteração de janela/pontos nesta rodada visual.

Revisão de Claude recebida: ce99f34. Correções core: 409adcb. A fila pendingMisses recebe perdas de expireNotes; consumeMisses esvazia os eventos uma vez, seja no julgamento ou no tick. Não consumir em dois observadores independentes sem alterar o contrato.

HTML/CSS do Claude foram combinados em branch de protótipo; novos controles são instalados pelo controlador temporariamente. Uma mudança posterior no modelo exige coordenar a remoção desse instalador. Não duplicar IDs. Sem merge em main ou publicação sem autorização.


## Prévia sonora com cordas de aço

Contrato em docs/preview-contract.md: novo checkbox note-preview instalado pelo controlador, modo de escuta exclusivo sem microfone/XP e agendador compartilhado com metrônomo. O build incorpora assets/steel-guitar/manifest.json e gravações verificadas por SHA-256. Preservar o marcador STEEL_SAMPLES de src/app.mjs e incluir assets/ no projeto completo. Claude não deve duplicar o checkbox ao mover controles para HTML/CSS. A revisão desta nova rodada ainda está pendente.


## Biblioteca de músicas

Contrato da rodada em docs/repertoire-contract.md. Novo módulo próprio src/repertoire.mjs e stylesheet src/repertoire.css; build incorpora ambos. ACTIVITIES valida os IDs de progresso no controlador, mantendo a API sanitizeProgress(value, activities=DRILLS). createSession agora inclui beatsPerBar, beatUnit, pickupBeats, countInBeats e endTime. Drills mantêm defaults 4/4 e quatro pulsos de preparação. measureAt alinha grade/acento ao compasso e anacruse. Claude preserva IDs da tela e coordena migração de estrutura; não duplicar o botão songs ou alterar o CSS novo em paralelo.


## Importação opcional e forma completa de Für Elise

Contrato em docs/import-contract.md. Codex mantém scripts/read-musicxml.ps1, scripts/import-musicxml.mjs, scripts/lib/, scripts/sync-steel-samples.mjs, content/ e src/imported-repertoire.mjs. Build incorpora os dados antes de repertoire; não resolver imports externos em runtime. Filtros derivam níveis do catálogo; títulos importados são texto. IDs existentes, progresso v1 e arquivos do Claude permanecem preservados. Arquivos gerados por importação devem ser recriados pelo manifesto; não editados em paralelo. A nova rodada ainda requer revisão independente.

A prática de Für Elise completa abre em **65%**, por causa das passagens rápidas e do limite atual de ataques do detector; o botão Ouvir do catálogo inicia em 100% do andamento de estudo. O campo opcional practiceSpeed do manifesto define essa velocidade inicial entre as opções do app, sem alterar as notas/durações ou o andamento base. O usuário pode escolher outra velocidade.

## Entrada e ataques: rodada de revisão

Contrato em docs/audio-input-contract.md. detectPitch adiciona span; AttackTracker.update aceita samples/sampleRate opcionais; findOnsets e ATTACK_LIMITS são exportados. O controlador usa os seis argumentos. settings.v1 adiciona inputDeviceId local, padrão vazio. Novos controles audio-input-options/input-device/input-test e painéis input-settings/input-tuner/input-practice são instalados pelo controlador, sem alterar arquivos do Claude. judge rejeita reutilizar/retroceder um instante de ataque já aceito.

## Calibração e opções de treino

Contratos: docs/calibration-contract.md e docs/practice-controls-contract.md. Novos módulos src/calibration.mjs e src/practice.mjs; build com seis módulos incorporados. IDs de apresentação seguem o prompt visual do Claude, com #score-multiplier adicional. judgeAssisted é aditivo e notas recuperadas têm result=assisted, sem perfeito/erro temporal. createSession guarda speed e assisted; pontos usam speed. sanitizeProgress aceita os campos opcionais scoringVersion=2, scoreSpeed e legacyScore, com percentuais de 10–200% para o formato ponderado. O catálogo de prática inclui IDs derivados de partes/modo; não substituir os IDs base existentes.

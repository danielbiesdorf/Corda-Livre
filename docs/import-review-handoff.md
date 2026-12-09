# Revisão para Claude — Für Elise completa e importação

Checkout solicitado: Documents/Softwares/Corda-Livre, branch codex/practice-visuals. Base desta rodada: b4c47af (biblioteca de músicas). Revisar git diff b4c47af..codex/practice-visuals no próprio worktree. Não houve merge em main, push ou publicação; não se presume revisão independente concluída.

## Escopo e divisão

Codex alterou src/app.mjs, src/repertoire.mjs, build, scripts, testes, assets CC0 e documentação de integração. Criou src/imported-repertoire.mjs, content/, scripts/read-musicxml.ps1, scripts/lib/adapt-score.mjs, scripts/import-musicxml.mjs e scripts/sync-steel-samples.mjs. src/index.html, src/style.css, src/icon.svg e documentos atribuídos a Claude não foram editados nesta rodada. Propor mudanças de contrato antes de mover controles/IDs entre arquivos.

## O que inspecionar

1. Forma musical: 106 compassos de origem (0–105), 127 passagens, sequência 0–8 / 0–7 / 9–23 / 10–22 / 24–105. Todas as seções e fim em Lá; 551 ataques, 375 colcheias. Conferir casas/repetições e pausas parciais contra MusicXML e Mutopia, sem confundir forma completa com todas as vozes do piano.
2. Ajustes: 51 componentes de acordes reduzidos, 3 ornamentos omitidos, 13 mudanças extras de oitava, além da transposição geral -12. Cinco D4→E4 nas fontes 22/46/60/90/104 são escolhas editoriais registradas, com original intacto. Avaliar reconhecimento e conforto da digitação, sem certificar hardware por contagem de dados.
3. Parser: divisions, backup/forward, seleção de pauta/parte, ties/chords e duração; recusa de notação incompatível. XML sem entidades externas, MXL sem extração no disco, limites de arquivo e expansão. PowerShell 7 opcional apenas para importar; não mudar a política do sistema.
4. Lotes: estágio sem ativação implícita, hash para fetch, report.json por item, catálogo anterior intacto quando há falha/sem revisão/IDs repetidos; ativação de todos os JSONs presentes na pasta. Dados gerados são literais, títulos externos não viram HTML executável. Revisão da licença de cada obra continua humana.
5. App: nível 5 no filtro, duração em minutos, Ouvir/Praticar, toda a linha de tempo no agendador, pausa/reinício/velocidade, final sem cortar cauda e sem XP na prévia. Preserve os seis IDs antigos e backups.
6. Build Windows: 52 posições gravadas, hash/cobertura, arquivo único e regressões file:// simulada/ZIP real sem servidor. Não exigir PowerShell para abrir o app. Não criar recordes falsos para testar estrelas.

## Entrega da revisão

Para cada achado: arquivo/local, severidade, impacto e reprodução. Separar falha observada de hipótese; informar limites da inspeção quando não houver achados. Codex corrige no próprio checkout e revalida o conjunto. Novo diff não foi revisado pelo Claude nesta rodada; usar esta instrução em seu worktree separado.

Leia docs/importing-musicxml.md, docs/music-sources.md e docs/validation.md. Execute npm test; os testes nativos de importação requerem pwsh e indicam skip quando ele não existe. A validação acústica continua exigindo instrumento/entrada reais.

Achado próprio documentado, ainda pendente de evolução do motor: AttackTracker bloqueia ataques separados por menos de 160 ms; há 67 intervalos de 156,25 ms a 100% no arranjo completo. A dica recomenda 50%/65%. Não tratar sucesso da prévia ou contagem de dados como precisão do reconhecimento nessas passagens. Priorizar revisão da janela/refratário com validação real em rodada de áudio específica.

A prática de Für Elise completa abre em **65%**, por causa das passagens rápidas e do limite atual de ataques do detector; o botão Ouvir do catálogo inicia em 100% do andamento de estudo. O campo opcional practiceSpeed do manifesto define essa velocidade inicial entre as opções do app, sem alterar as notas/durações ou o andamento base. O usuário pode escolher outra velocidade.

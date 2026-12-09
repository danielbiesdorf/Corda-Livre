# Backlog priorizado — após protótipo visual

## P0: confiança no treino

1. Validar violão/guitarra reais: microfone ambiente e interface, notas repetidas, trocas, ruído e velocidades. Registrar falsos ataques e misses. Nenhum resultado sintético certifica hardware.
2. Seleção da entrada e pré-checagem de volume/ruído; depois calibração acústica com confiança e fallback. Plano em docs/content-and-calibration-plan.md.
3. Claude revisar codex/core 409adcb e o novo diff visual contra 6ba398a; Codex revalidar após correções. Usuário testar a leitura antes de autorizar merge em main. Primeira revisão do core pelo Claude já recebida e os dois achados foram corrigidos; novo protótipo ainda não revisado por ele.

## P1: visual e aprendizado

4. Avaliar com usuário: ponto de ataque, confusão dedo/casa, leitura de duração, descanso e antecipação entre cordas. Bases em docs/heuristic-evaluation.md. Implementado no protótipo: cores por dedo, caudas, bolinha/pontilhado, pulsos/subdivisões, três formatos de leitura e drill de posição.
5. Claude consolidar controles visuais no HTML/CSS a partir do contrato; microtutorial, cancelamento de permissão na prática e acesso por teclado à importação de progresso. Rever live regions com NVDA.
6. Pista estática alternativa e modo compacto para telas estreitas; loop de trecho e indicação de reinício ao mudar velocidade.
7. Sustentação e pausas: definir o que se mede antes de pontuar; hoje só ataque e altura são avaliados. Mais drills originais por objetivo e andamento.
8. Biblioteca pessoal de vídeos por links/player oficial, preservando privacidade da prática e disponibilidade offline.
9. Matriz de navegadores de PC e pacote extraído no Windows; arquivo local real onde permitido. Regressões de boot/ZIP já automatizadas.

## P2: expansão sustentável

10. Importar arquivos de tablatura autorizados com tempo/duração explícitos; revisão de biblioteca/licença antes de adotar. Links Cifra Club/Ultimate Guitar não equivalem a licença para copiar catálogo.
11. Teoria/percepção com exercícios originais e validação pedagógica.
12. Histórico por andamento, migração de backups se necessária; explicar novos drills no denominador.
13. Separar controlador em captura/relógio/desenho, corrigir semântica dos cards e reduzir estilos inseridos via JS com Claude.
14. Release portátil reproduzível e publicação somente após autorização. Outros instrumentos depois de estabilizar notas isoladas.

Esta lista não autoriza execução automática de todos os itens. Não há remoto nem publicação nesta rodada.

## Repertório nesta branch

Implementado: menu Músicas, três obras/sete arranjos, níveis, busca/filtro, estrelas/recordes e notas com duração/pausas explícitas; documentos docs/music-sources.md e docs/repertoire-contract.md. Próximos passos: revisão musical por professor/usuário, legibilidade dos níveis e matriz de áudio real. Ampliar catálogo com arranjos autorizados após essa revisão. Acordes simultâneos dependem de novo motor/contrato; baixos alternados atuais não os substituem na avaliação.


## Após Für Elise completa e importador

P0: revisão independente do diff desde b4c47af, pelo roteiro docs/import-review-handoff.md; teste do usuário com violão e avaliação musical/digitação. O importador não equivale a revisão de professor.

P1: loop por compassos/trecho e navegação em peças longas; comparação por escuta dos registros adaptados; exibir fontes/créditos por arranjo. Prévia, pausa e velocidades já funcionam na versão completa.

P2: ampliar a coleção com arquivos individualmente autorizados e revisados; expandir suporte MusicXML por casos reais (mudanças de andamento/compasso, vozes e ornamentação), sem converter silenciosamente o que não é representável. Importador em lote inicial já existe; integrações Cifra Club/Ultimate Guitar e acordes simultâneos continuam pendentes de contrato e direitos.

P0 adicional: adaptar e validar o reconhecimento de ataques rápidos antes de prometer avaliação de peças a qualquer velocidade. O bloqueio atual de 160 ms limita 67 intervalos da Für Elise completa a 100%; 50%/65% é a orientação de prática atual. Revisar falsos ataques, notas repetidas, mudança de altura e janela de julgamento com a subdivisão antes de reduzir o bloqueio.

## Após calibração e controles de treino

Implementados: calibração por sinais locais com confiança, preparação configurável, percentuais livres, espera pela nota, partes e placar ponderado. P0 restante: validar o loop acústico e os ataques rápidos com instrumento/entrada físicos, repetindo o roteiro da revisão. P1: revisão musical das divisões automáticas e revisão independente do novo diff; integrar o refinamento visual do Claude após conferir o conjunto.

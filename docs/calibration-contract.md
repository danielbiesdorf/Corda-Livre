# Calibração acústica automática: contrato

Pedido do usuário: o PC emite som, o microfone o ouve e o app ajusta a configuração. Implementar em codex/practice-visuals, sem editar HTML/CSS do Claude nem publicar.

Novo módulo próprio src/calibration.mjs: sinal chirp conhecido, plano de cinco pulsos, captura temporária com cobertura e medição por correlação normalizada. Build incorpora o quinto módulo. Controlador instala botão de calibração no grupo de entrada, agenda fontes no relógio Web Audio e usa a captura já existente. Clique explícito; não iniciar automaticamente ao abrir configurações.

Primeiro medir ruído ambiente, depois emitir cinco sinais curtos e procurar o retorno até 600 ms. Exigir no mínimo quatro retornos, correlação/contraste suficientes e dispersão pequena. Resultados incluem atraso acústico do caminho completo, ruído e confiança; não são latência exclusiva de entrada nem medição da afinação do violão. Não alterar referência Lá=440, altura das notas, ganho do Windows ou afinação do instrumento.

Sucesso preenche compensação (dentro de -200..400 ms) e sensibilidade no formulário; Pronto salva. Falha, cancelamento, desconexão, ocultação ou fechamento preservam os campos anteriores e param todas as fontes/tracks. Sem sinal pelos fones/interface direta: mensagem com alto-falantes/ajuste manual, nunca zero como sucesso. Não salvar/envia PCM; apenas metadados de medição opcionais em settings.v1, marcados obsoletos ao trocar entrada ou ajuste manual. Mudança de saída não detectável em todos os navegadores: orientar recalibrar.

Teste automatizado: atrasos conhecidos, ruído/eco, retornos faltantes, jitter/frames perdidos, confiança e aplicação/cancelamento. Ensaios sintetizados separados de loop físico. Medição por correlação não certifica atraso do detector de notas ou da percepção visual; orientação final permite ajuste fino manual.

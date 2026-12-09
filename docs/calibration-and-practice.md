# Calibração e treino configurável

## Calibrar o caminho de áudio

Abra ⚙ → Entrada de áudio. Escolha a entrada, use alto-falantes em volume moderado e clique em Calibrar automaticamente. Fique em silêncio por cerca de seis segundos. O app mede o ruído e emite cinco sinais conhecidos, buscando seu retorno por correlação. Uma estimativa confiável preenche compensação e sensibilidade; **Pronto** guarda a escolha. Cancelar/fechar mantém as preferências anteriores e encerra a captura/sons.

A medição cobre saída → alto-falante → ambiente → microfone. Não isola só a latência de entrada, não mede a afinação do violão, não muda Lá=440 Hz e não ajusta o ganho do Windows. Depois, confira o ritmo com o instrumento e use ajuste fino manual se necessário. Fones e interface direta podem impedir o retorno: o app informa falha e não salva zero como sucesso. Recalibre ao mudar equipamento, volume ou posição.

A busca admite retornos até 600 ms, mas só aplica atraso até 400 ms, limite do ajuste atual. Exige pelo menos quatro de cinco retornos, correlação mínima e estabilidade. Silêncio, som sem a assinatura do sinal, eco ambíguo, interrupções e atrasos variáveis podem recusar a medição. PCM existe só em memória durante o teste e não é enviado/salvo. Apenas metadados da medição acompanham as preferências.

## Preparar as mãos e escolher velocidade

Preparar por (s) acrescenta **0–30 segundos**, padrão **5**, antes da contagem musical. A contagem adicional permite pegar a palheta e posicionar as mãos. Pausa conserva o tempo restante; reiniciar começa novamente. O botão Ouvir dispensa a espera adicional, porque não exige posicionar o instrumento.

Velocidade (%) aceita **10–200%**, em passos de 1%, além dos atalhos existentes. 73% toca a 0,73 do andamento de estudo: prévia, pista, metrônomo e julgamento compartilham o mesmo fator. Valores extremos podem exceder o reconhecimento físico; não há certificação do detector em todas as velocidades.

## Esperar pela nota

Marque Esperar pela nota correta na prática com microfone. Quando um alvo passa ou você toca outra nota na janela, a pista para no alvo e o metrônomo silencia. O microfone continua ouvindo. Ao tocar altura/afinação corretas, o exercício retoma dali. Pausa manual continua disponível e libera o microfone.

Uma nota recuperada tem feedback próprio: vale base de **50 pontos × velocidade**, sem perfeito de ritmo nem bônus de combo. As demais notas usam a avaliação normal. O resultado guiado fica separado do modo No ritmo; 100% guiado não certifica tocar toda a peça no tempo. Prévia e exploração são modos separados.

## Treinar uma seção

Arranjos/exercícios mais longos ganham até quatro partes de treino, contíguas e alinhadas às barras da linha do tempo. São recortes pedagógicos automáticos, não uma análise formal da composição. Für Elise completa tem quatro partes.

Escolha a parte no seletor ou em Treinar Parte 03. O botão Repetir usa a seção escolhida, permitindo repetir só a dificuldade. Os cards mostram melhores resultados de cada parte no modo selecionado; a execução completa também atualiza suas partes, sem somar XP duas vezes. A versão inteira e cada seção preservam seus IDs separados.

## Pontos e histórico

Os pontos e o bônus de cada ataque são multiplicados pela velocidade e arredondados por nota: perfeito a 100% = 100; a 50% = 50; a 73% = 73. O multiplicador fica visível na tela. XP continua sendo arredondado a partir dos pontos da sessão.

Placares antigos sem ponderação recebem a indicação placar anterior. Ao registrar o primeiro placar ponderado, o valor anterior é preservado como legacyScore; os máximos de regras diferentes não são comparados. Precisão, XP e histórico anteriores não são apagados. Backups v1 atuais incluem IDs de partes e modo guiado; versões antigas podem descartar IDs que desconhecem.

Contratos técnicos: docs/calibration-contract.md e docs/practice-controls-contract.md. O processamento continua local, sem dependências npm.

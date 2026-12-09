# Rodada de integração: áudio e diagnóstico de entrada

Base 19c6a22, commit Claude 8846ade revisado e reproduzido: 99 testes passaram neste Windows, sem skips. Integração na branch codex/practice-visuals (513a88d), sem main/push/publicação. A branch/worktree do Claude não são alterados.

Codex integra os argumentos opcionais samples/sampleRate em analyzeMic, fftSize 8192 acima de 48 kHz e o contrato aditivo span/findOnsets/ATTACK_LIMITS. Prática de Für Elise permanece em 65%.

Para investigar “microfone ativo, nenhuma nota”, o controlador instala controles de entrada e medidor em configurações e diagnóstico visível no afinador/prática, sem editar HTML/CSS atribuídos ao Claude. Novo campo opcional settings.v1.inputDeviceId, padrão entrada do navegador. Seleção explícita usa deviceId exact; não muda silenciosamente para outra entrada se indisponível. Teste de entrada depende de clique, é local e não salva XP nem grava áudio. Fechar/ocultar/trocar de tela ou dispositivo encerra a captura de teste. Cancelar configurações restaura a preferência anterior.

Achado de revisão: o teste de duplicatas em fast-attacks verifica total de acertos ao fim, mas não impede que uma duplicata marque a próxima nota igual em uma janela sobreposta. Reproduzido também na base anterior: judge chamado duas vezes no mesmo instante pontua dois alvos iguais a 156 ms de distância. Acrescentar regressão direta e rejeitar instantes de ataque aceitos repetidos/anteriores, sem mudar janelas, bônus ou valores. Não é a causa de “nenhuma nota”, mas invalida a alegação de proteção por aquele teste.

Fatos do dispositivo do usuário ainda não medidos. Permissão/track live não demonstram sinal. Medidor distingue silêncio digital, sinal abaixo do piso, som sem altura estável, nota reconhecida e saturação. Não se declara que a melhoria de ataques resolve entrada silenciosa. Oggs CC0 podem avaliar regressões de altura com gravações, sem equivaler a microfone real.

# Resposta à revisão do Claude — rodada 1

Revisão recebida de claude/interface, commit ce99f34, docs/ux-review.md.

- Achado A corrigido: o teste do iniciador usa caminho absoluto e força NoDefaultCurrentDirectoryInExePath=1 no processo filho. A pasta temporária contém espaços. A instrução Extrair Tudo é observada sem MODULE_NOT_FOUND.
- Achado B corrigido: expireNotes mantém perdas numa fila da sessão; consumeMisses consome cada evento uma única vez. O controlador consome perdas tanto no julgamento quanto no tick. Um acerto simultâneo informa que uma nota anterior passou e o combo reiniciou; ataques errados também não apagam a explicação.
- O feedback de nota errada agora inclui a altura ouvida e a altura alvo, com oitava.

Validação: npm test, 35 testes aprovados no Windows. Há regressão que produz quatro acertos, pula uma nota e acerta a seguinte sem executar um quadro de animação; o texto visível explica a perda e o combo fica em 1. Sem validação com instrumento real.

Revisão estática do diff de interface ce99f34: os IDs e marcadores do build foram preservados; transporte acima da pista e descrições adicionais são compatíveis com o controlador. Não encontrei regressão bloqueante introduzida nesses arquivos na leitura do diff. A checagem conjunta no navegador e a avaliação heurística ampliada serão registradas na branch de protótipo visual, sem merge em main.

Pendências existentes: importação de progresso por label não tem um acionador nativo de teclado; anúncios ao vivo podem competir; representação de duração, digitação e antecipação do ataque ainda não existe. Estas pendências não são apresentadas como regressões criadas pelo Claude.

Atualização no protótipo: interface ce99f34 testada em conjunto com core 409adcb e pista nova. Build/43 testes aprovados; navegação e controles nativos observados, sem regressão bloqueante detectada nessa integração. A avaliação detalhada está em docs/heuristic-evaluation.md. Duração, digitação e antecipação agora têm representação no protótipo; teclado da importação e live regions continuam pendentes. O próprio Claude ainda precisa revisar as correções e o novo diff visual. Pesquisa é inventário preliminar, não autorização para incorporar dependências: verificar versão, licença e viabilidade dos projetos citados antes da adoção.

Correção adicional de cancelamento: openSettings e reset-progress limpam returnValue antes de reabrir os diálogos. Esc não pode reaproveitar um save/confirm anterior. Os dois cenários falharam antes e passaram após a correção em tests/dialog-cancel.test.mjs (simulação dos eventos e persistência; não apaga dados de usuário para testar).

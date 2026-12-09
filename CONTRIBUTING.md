# Contribuir

Priorize funcionamento no PC, instruções claras, feedback compreensível e instalação simples. O foco é aprender por drills de violão/guitarra, sem depender de músicas comerciais.

## Desenvolvimento

- Use Node.js 20 ou superior. Não há dependências externas.
- Edite fontes em src/, nunca os HTMLs gerados em dist/.
- Trabalhe em branch própria, com mudanças pequenas. Não reescreva trabalho alheio nem altere a configuração global do Git.
- Execute npm test. Valide no navegador quando alterar interação ou visual.
- Testes novos devem proteger comportamento relevante, não repetir a implementação.
- Mudanças em IDs, APIs, pontuação ou progresso precisam atualizar contrato e testes. Preserve compatibilidade ou descreva a migração.

## Revisão

Descreva problema, comportamento final, validação e limites. Distinga sinais sintetizados, DOM simulado, navegação real e hardware real.

Codex revisa o diff do Claude; Claude revisa o diff do Codex. Um autor não pode apresentar a própria revisão como independente. Registre arquivo/local, reprodução e impacto dos problemas. Consulte docs/collaboration.md e docs/integration-contract.md.

## Código e materiais externos

Antes de incorporar código externo, registre repositório, versão/commit, licença, atribuições e compatibilidade pretendida com a distribuição. Créditos não substituem licença. Não incorpore material com licença ausente ou incerta.

Não adicione arquivos do Yousician, credenciais, gravações pessoais, progresso de usuários ou material musical sem direitos de redistribuição. A pesquisa de projetos similares ainda será feita em outra rodada.

O repositório preparado é local. Remoto, push, releases públicas e merge na branch principal dependem de instrução do responsável pelo projeto.

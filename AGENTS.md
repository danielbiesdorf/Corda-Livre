# Instruções do repositório

Leia README.md, docs/collaboration.md e docs/integration-contract.md antes de editar.

- Fontes ficam em src/, scripts/ e tests/. dist/ é gerado e ignorado.
- Use npm test; ele inclui o build. Evite dependências sem necessidade concreta.
- Preserve licença MIT, exercícios originais, áudio local e progresso existente.
- Não confunda sinais/DOM simulados com validação em instrumento ou microfone real.
- Cada IA usa branch/worktree distinto e respeita a divisão de arquivos documentada.
- Proponha alterações de contrato antes de depender delas nas duas branches. O responsável pela integração altera arquivos compartilhados.
- Codex e Claude revisam os diffs um do outro. A preparação da migração não é uma revisão independente concluída.
- Não crie remoto, não faça push e não publique sem instrução explícita do usuário.
- A documentação das funções não autoriza iniciar outra IA/subagentes; execução paralela precisa ser solicitada.

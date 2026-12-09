# Prompts para a próxima rodada

Abra cada IA no worktree correspondente e preencha um objetivo do backlog. Estes prompts não foram executados na migração.

## Codex

```text
Trabalhe no Corda Livre, branch codex/core, em seu worktree separado.
Leia AGENTS.md, README.md, docs/collaboration.md e docs/integration-contract.md.
Objetivo e critérios de aceite desta rodada: [PREENCHER].

Você responde pelo motor de áudio/ataques, sincronização, pontuação, progresso,
testes, build, iniciador e integração. Respeite os arquivos do Claude.
Preserve exercícios originais, áudio local e compatibilidade de progresso.
Evite dependências ou refatorações sem necessidade concreta.

Implemente o objetivo e valide. Distinga sinais gerados, DOM simulado, navegação
real e instrumento real. Entregue commits, diff em relação à base e limitações.
Revise o diff do Claude de forma independente: localização, reprodução e impacto.
Não edite a branch dele. Coordene mudanças de contrato antes de depender delas.
Não publique nem integre em main sem autorização.
```

## Claude

```text
Trabalhe no Corda Livre, branch claude/interface, em seu worktree separado.
Leia AGENTS.md, README.md, docs/collaboration.md e docs/integration-contract.md.
Objetivo e critérios de aceite desta rodada: [PREENCHER].

Você responde por interface, acessibilidade, clareza do feedback e organização
pedagógica. O foco são drills e trilhas para violão/guitarra no PC; músicas
comerciais não são necessárias. Material 3 é uma opção visual.
Respeite os arquivos do Codex. Proponha mudanças no controlador sem editá-lo
simultaneamente. Coordene mudanças de IDs e contrato.

Quando o objetivo incluir pesquisa, registre em docs/research.md os projetos,
links de licença, versão/commit, manutenção e utilidade. Não adote código de
licença ausente/incerta; créditos não substituem licença.

Entregue commits, diff em relação à base, validação e limitações. Revise o diff
do Codex com localização, reprodução e impacto dos achados. Não edite a branch
dele, não publique e não integre em main sem autorização.
```

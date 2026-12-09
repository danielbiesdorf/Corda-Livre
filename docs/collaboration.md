# Codex e Claude

Esta etapa prepara a colaboração. Não iniciou outra IA nem realizou revisão independente por duas IAs.

## Branches e worktrees

- main: base organizada, sem remoto.
- codex/core: motor, infraestrutura e integração.
- claude/interface: interface, experiência e pesquisa.

Cada IA usa um worktree distinto. Nunca duas IAs escrevendo na mesma pasta. Consulte os caminhos locais com `git worktree list`; o relatório privado de migração também os registra. Caminhos pessoais não são necessários no histórico público.

O checkout principal fica reservado à integração. As branches começam no mesmo commit: isso é preparação, não execução paralela já realizada.

## Responsabilidade por arquivo

| Responsável | Arquivos |
| --- | --- |
| Codex | src/music.mjs, src/app.mjs, scripts/**, package.json, INICIAR.cmd |
| Codex | tests/**, docs/architecture.md e docs/validation.md |
| Claude | src/index.html, src/style.css, src/icon.svg |
| Claude | docs/research.md, docs/pedagogy.md e docs/ux-review.md, quando criados |
| Integração (Codex nesta rodada) | README.md, CONTRIBUTING.md, AGENTS.md, docs/integration-contract.md, docs/backlog.md, LICENSE |

src/app.mjs ainda contém eventos e apresentação. Claude propõe mudanças nele sem editá-lo em paralelo. Codex implementa o ajuste acordado. IDs existentes do HTML são parte do contrato.

## Protocolo

1. A rodada declara objetivo, arquivos, commit base e critérios de aceite.
2. Mudanças de contrato são propostas antes da implementação dependente. Compartilhe o texto/diff: não presumir contexto ou mensagens compartilhadas entre as IAs.
3. Cada autor entrega commits, diff em relação à base, testes e limitações. Não editar a branch alheia.
4. Claude revisa o diff do Codex; Codex revisa o diff do Claude. Relatar arquivo/local, reprodução e impacto. Se não houver achados, descrever o que foi inspecionado e as lacunas de teste.
5. O autor corrige, e o revisor confere o novo diff. O responsável integra quando autorizado e testa o conjunto.
6. Pesquisa não autoriza adoção automática. Registrar origem, versão/commit, licença e obrigações antes de incorporar código.

Comparações: `git diff main...codex/core` e `git diff main...claude/interface`. Não dar merge, criar remoto ou publicar sem instrução do responsável.

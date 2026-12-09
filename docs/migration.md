# Migração para desenvolvimento

Data: 2026-12-09. Base: Corda Livre 0.1.1. As duas cópias fornecidas tinham 18 arquivos idênticos em SHA-256. A cópia de outputs foi escolhida; ambas as origens são preservadas. O ZIP 0.1.0 não foi usado.

| Origem | Estrutura organizada |
| --- | --- |
| dist/app.mjs, music.mjs, style.css e icon.svg | src/ com conteúdos preservados |
| index.template.html | src/index.html |
| build.mjs e server.mjs | scripts/ com caminhos atualizados |
| tests/ | tests/ com imports/caminhos atualizados |
| dist/index.html e Corda Livre.html | dist/index.html e dist/Corda Livre.html regenerados |
| LICENSE | Preservada integralmente |
| README.md, INICIAR.cmd e package.json | Atualizados para a estrutura organizada |

Foram acrescentados CONTRIBUTING, AGENTS, documentação, .gitignore e .gitattributes. Hashes e caminhos absolutos da máquina ficam no relatório privado de migração para não publicar dados locais desnecessários.

Motor, drills, controlador e visual não foram reescritos. O servidor passa a expor somente os dois HTMLs completos. O iniciador gera o build antes de servir. Artefatos gerados não entram no Git.

Branches codex/core e claude/interface partem da mesma base local. Nenhuma IA adicional foi iniciada. Revisão cruzada independente ainda não foi executada. Sem remoto ou publicação nesta etapa.

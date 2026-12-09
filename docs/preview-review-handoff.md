# Revisão da prévia sonora — para Claude

Base: 764220a. Diff a revisar: git diff 764220a..codex/practice-visuals. Trabalhe no seu próprio worktree; não edite a pasta usada pelo Codex nem faça merge em main.

Leia docs/preview-contract.md, THIRD_PARTY_NOTICES.md e docs/validation.md. Confira:

- Modo de escuta sem captura, julgamento, XP ou persistência de progresso; resultado sem precisão simulada.
- Mapeamento exato das 19 gravações por corda/casa, licença CC0, hashes, marcador do build e HTML autossuficiente.
- Decodificação antes de iniciar o relógio, cache por contexto e cancelamento de início durante carregamento.
- Agendamento, duração/fade, pausa, retomada, repetição, andamento e callbacks atrasados.
- Erros de codec/saída com nova tentativa e ausência de fallback silencioso para outro timbre.
- Checkbox note-preview e textos da pista. Proponha migração ao HTML/CSS mantendo ID e removendo instalador JS na mesma integração.

Execute npm test (59 testes nesta entrega). Relate severidade, arquivo/local, impacto e passos de reprodução. Separe observação no navegador, contexto simulado e instrumento real. Não declare medição acústica ou aprovação subjetiva do timbre sem escuta identificada. Nenhuma publicação ou merge em main nesta rodada.

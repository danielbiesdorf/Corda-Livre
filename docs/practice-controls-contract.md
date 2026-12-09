# Treino configurável e por seções

Pedido atual: tempo para pegar palheta/posicionar mão, percentuais livres, esperar nota correta, identificar dificuldades por seção e repetir uma seção, pontos proporcionais à velocidade.

Codex mantém motor/controlador/testes e cria src/practice.mjs (sexto módulo incorporado). Claude prepara CSS pelos IDs/classes de docs/prompts/claude-practice-polish.md; não duplica controles. HTML/CSS do Claude não serão editados pelo Codex.

Preparação: espera configurável 0–30 s antes da contagem musical, padrão 5 s. Um aviso separado mostra os segundos e depois a contagem de pulsos existente. Pausar preserva o tempo restante; reiniciar/repetir prepara novamente. Prévia do botão Ouvir pode dispensar a espera extra; treino com microfone usa o ajuste.

Velocidade: campo percentual 10–200%, passo 1%, além dos atalhos atuais. Áudio, tablatura, metrônomo e julgamento usam o mesmo fator. Pontos da nota e bônus são multiplicados pelo fator; arredondamento por ataque. Recordes da regra nova não são comparados ao placar antigo sem ponderação; preservar o anterior como histórico e manter XP/precisão existentes.

Seções de treino: até quatro partes contíguas alinhadas às barras de compasso, cobrindo todos os ataques sem duplicá-los. Não são análise formal da composição. IDs estáveis derivados do exercício/arranjo. Selecionar Parte 03 usa notas rebasedas e duração própria; repetir usa o transporte existente. Resultados por parte são persistidos e mostrados no exercício; tocar a peça inteira também atualiza suas partes, sem somar XP duas vezes.

Modo Esperar pela nota: ao perder/errar o alvo, congela a pista no alvo, suspende o metrônomo e mantém o microfone. Só retoma com altura/afinação corretas. Uma nota recuperada recebe feedback próprio, metade da base de pontos × velocidade e nenhum perfeito de ritmo. Resultados guiados têm IDs separados dos resultados No ritmo. Pausa manual libera o microfone; retomar conserva a espera. Não reinterpretar um acerto após espera como acerto rítmico perfeito.

Progresso v1 preservado com IDs adicionais validados pelo catálogo de prática. Campos opcionais scoringVersion/legacyScore/scoreSpeed indicam recordes ponderados. Backups antigos continuam legíveis, sem apagar resultados e sem inflar XP em importações repetidas. Testes devem cobrir seleção, limites, contagem, congelamento/retomada, pontuação e persistência por seção/modo.

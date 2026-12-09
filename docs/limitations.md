# Limitações conhecidas

- Detector monofônico, aproximadamente 65–1100 Hz. Não avalia acordes, bends, slides, timbre, postura ou digitação física.
- Ataques são estimados por amplitude e mudança de nota. Ruído, distorção, sobreposição de cordas e sustentações podem gerar falhas.
- Compensação de atraso manual; sem calibração guiada ou seleção explícita da entrada nesta versão. Bluetooth pode variar demais para avaliar ritmo com precisão.
- Onze drills curtos neste protótipo, todos acessíveis. A biblioteca de músicas foi adicionada nesta branch; há importador opcional MusicXML/MXL, sem editor de drills ou importação de links de tablatura.
- Conclusão exige 80% de acertos em qualquer velocidade; não certifica domínio do andamento original. Melhor placar e melhor percentual podem vir de sessões distintas.
- Progresso depende do navegador e endereço/porta. Limpar armazenamento pode apagá-lo; exportação é o backup disponível.
- Captura e armazenamento por file:// variam entre navegadores. Para áudio, o caminho recomendado é localhost.
- O empacotador entende os quatro módulos próprios atuais. Mais imports exigem ampliar o build.
- Redução de movimento reduz efeitos, mas a tablatura continua se deslocando; falta uma alternativa totalmente estática.
- Não houve teste com instrumento, microfone ou interface reais nesta migração. Sinais gerados não cobrem acústica e hardware.
- Não há auditoria completa por leitor de tela nem matriz ampla de navegadores/sistemas.
- Claude registrou pesquisa inicial de projetos similares em docs/research.md. Nenhum código de terceiros foi incorporado. Licença e versão precisam ser conferidas antes de adotar qualquer biblioteca.

- Cores e dedos são orientações autorais; o microfone não detecta qual dedo foi usado.
- Caudas representam duração sugerida. Não há julgamento da sustentação/abafamento real.
- Preferências visuais novas e o drill de mudança de posição aguardam revisão independente do Claude e teste do usuário.
- Vídeos incorporados, importadores Cifra Club/Ultimate Guitar e teoria/percepção não foram implementados; plano em docs/content-and-calibration-plan.md.


- Prévia usa 52 gravações reais CC0, restritas às combinações de corda/casa das atividades atuais. Novo conteúdo exige acrescentar a amostra no manifesto; o build/testes verificam cobertura. Não há download automático ou fallback de timbre.
- O navegador precisa decodificar Ogg/Vorbis. Falhas de preparação oferecem nova tentativa; a reprodução foi conferida em Chromium, sem matriz completa de navegadores.
- Escuta e prática com microfone são modos exclusivos. A prévia não é acompanhamento pontuado nem validação da execução do aluno.

- Biblioteca atual: três obras e sete arranjos monofônicos. Für Elise tem a forma completa em melodia adaptada, além dos recortes identificados. Ode à Alegria permanece como tema inicial. A adaptação completa não contém todas as vozes/acordes do piano. Níveis são internos e ainda precisam de avaliação pedagógica.
- Estrelas usam precisão de ataques em qualquer velocidade. Não certificam sustentação, abafamento ou acordes.
- Backups v1 preservam músicas no catálogo atual; versões antigas do app descartam IDs que não conhecem. Use a versão atual para importar os novos resultados.


- Importação MusicXML/MXL requer PowerShell 7 só durante a conversão. Aceita uma parte/pauta, repetições simples e compasso/andamento constantes. Mudanças de compasso/tempo, saltos e repetições aninhadas são recusados; acordes/ornamentos são simplificados com relatório. Não lê Guitar Pro, MIDI, ASCII ou links de sites. Revisão musical, de digitação e da licença de cada fonte continua necessária.

- Peças rápidas: AttackTracker mantém intervalo mínimo de 160 ms entre ataques. Na Für Elise completa a 100%, 67 intervalos têm 156,25 ms; o detector pode perder essas notas. Use 50%/65% para praticar as passagens rápidas nesta versão. A prévia reproduz os eventos sem passar pelo detector. Reduzir esse limite exige validação contra falsos ataques e instrumento real, não apenas alterar uma constante.

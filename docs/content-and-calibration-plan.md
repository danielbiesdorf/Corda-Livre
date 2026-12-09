# Vídeos, tablaturas, calibração e teoria — plano de expansão

Estado em 2026-12-09: especificação, não funcionalidades prontas. A prioridade implementada nesta rodada foi a leitura da pista. O usuário confirmou que “tabs” significa Ultimate Guitar. Nenhum conteúdo desses serviços foi copiado para o app.

## 1. Calibração automática local — prioridade P0

A ideia de tocar um sinal e ouvi-lo no microfone é viável como experiência de loop acústico. Ela estima o caminho completo saída → alto-falante → ambiente → entrada → captura; não isola só o atraso do microfone, nem garante compensar todos os atrasos visuais e do detector. Não usar somente baseLatency para declarar calibração completa.

Fluxo proposto: escolher entrada; explicar teste de volume baixo; clique do usuário habilita áudio/permissão; tocar pequenos sinais conhecidos em momentos registrados do relógio de áudio; procurar esses sinais no PCM local por correlação; repetir, rejeitar ecos/outliers e mostrar estimativa mais dispersão/confiança. Não gravar arquivo nem enviar PCM. Depois validar com ataques reais de violão, porque uma detecção por correlação não equivale ao atraso do estimador de ataques musicais.

Fones podem impedir que o sinal volte ao microfone. Nesse caso mostrar “não ouvimos o sinal”, oferecer alto-falante ou ajuste manual; não salvar zero como sucesso. Interface direta sem loop físico também precisa de fallback. Bluetooth pode variar de execução para execução. Preservar ajuste anterior se o teste falhar/cancelar e invalidar a medição ao trocar entrada/saída. A seleção de saída depende do navegador e não deve ser prometida em todos.

Contrato a propor: ID da entrada + rótulo exibido após permissão, referência à saída quando disponível, compensação, dispersão, data, versão do método e estado válido/obsoleto. Guardar só metadados. Novos testes: PCM sintético com atraso/eco/ruído para correlação; integração de cancelamento/desconexão; ensaio físico em ao menos microfone ambiente e interface. Nenhum desses ensaios físicos foi feito nesta rodada.

## 2. Biblioteca pessoal de vídeos — prioridade P1

Começar por links escolhidos pelo usuário: título, professor/canal, URL original, tema, nível e posição de retomada. Quando a origem autorizar incorporação, usar player oficial com título e link do criador. Carregar somente após clique, com aviso de conexão ao provedor. Não baixar, reempacotar vídeo ou prometer remoção de anúncios.

O [player oficial do YouTube](https://developers.google.com/youtube/player_parameters) permite vídeos e playlists, sujeito à disponibilidade de incorporação do dono. Sua [documentação de identificação](https://developers.google.com/youtube/terms/required-minimum-functionality) exige Referer apropriado. Nosso servidor usa no-referrer e a CSP atual bloqueia frames externos: a futura integração precisará de allowlist estreita de frame-src e política de referrer compatível no player. Não abrir permissões globais nem falsificar identidade. Se bloqueado, privado, removido ou erro 153, oferecer Abrir no site original. A prática local deve continuar funcionando offline e sem esses serviços.

Não presumir que todo material Cifra Club seja grátis ou reutilizável: há ofertas e condições diferentes. Os [termos oficiais](https://www.cifraclub.com.br/aviso-legal.html) incluem restrições sobre aulas e materiais. A busca recuperou os termos, mas a abertura direta falhou nesta consulta. Incorporar vídeos públicos autorizados pelo provedor e guardar links é uma análise distinta de copiar aulas ou tablaturas. Verificar as condições específicas antes de implementar cada conector.

## 3. Importação de tablaturas — prioridade P2

Os [termos do Ultimate Guitar, seção 5.4](https://www.ultimate-guitar.com/about/tos.htm) restringem extração/cópia de conteúdo; não há permissão geral para importar seu catálogo só por ser uso pessoal ou incluir créditos. O primeiro recurso deve aceitar links de referência e arquivos locais originais, licenciados ou que o usuário tenha autorização para usar. Não desenvolver raspador do catálogo nesta rodada. Uma integração oficial futura depende de permissão/licença verificável.

Formatos a estudar: MusicXML e Guitar Pro, escolhendo biblioteca e versão após revisão de licença e manutenção. Precisamos de corda, casa, início, duração, andamento/compasso e pausas; finger é opcional e desconhecido não deve ser inventado como fret % 4. Tablatura ASCII pode indicar casas e ordem sem duração suficiente: exigir confirmação/edição de ritmo em vez de tratar espaçamento de texto como cronômetro confiável. Importar não implica disponibilizar publicamente ou incluir no Git. Metadados de origem, licença e atribuição acompanham o arquivo.

Aceite: parser isolado sem executar conteúdo, limites de tamanho/contagem, preview de validação e ritmo, diagnóstico de técnicas ainda não suportadas, fixtures originais e formatos com tempo confirmado. Acordes e técnicas avançadas ficam fora do detector monofônico atual; não fingir avaliação completa.

## 4. Teoria e percepção — prioridade P2

Trilhas originais de intervalos, nomes no braço, comparação de alturas, pulso e ditado rítmico. Usar áudio sintetizado local, metas pequenas e repetição espaçada; vincular cada atividade a um drill prático. Ouvido Perfeito serve como referência de necessidade, sem copiar conteúdo, interface ou ativos. Ritmo, ouvido relativo e teoria têm requisitos pedagógicos próprios: não tratar como simples tela adicional. Validar sequências com professor/usuário antes de expandir.

## Ordem recomendada

1. Claude revisa o novo protótipo e o usuário testa a legibilidade no PC.
2. Entrada/sensibilidade e calibração com evidência em hardware.
3. Tutorial curto e sustentação/pausas com critérios de avaliação explícitos.
4. Biblioteca pessoal por links/player oficial.
5. Importação de arquivos autorizados, teoria e percepção.

Fontes consultadas em 2026-12-09; revisar antes da implementação dos conectores. Créditos são necessários quando aplicáveis, mas não substituem autorização.

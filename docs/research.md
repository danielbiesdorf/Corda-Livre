# Pesquisa: projetos e bibliotecas

Rodada Claude 1, 2026-12-09. Dados de licença, atividade e versão consultados na API pública do GitHub e no registro npm nesta data. "Último push" é a data do commit mais recente no repositório, não uma garantia de manutenção futura.

**Nada aqui foi incorporado.** O Corda Livre continua sem dependências. Adotar algo exige uma rodada própria, com versão/commit fixado, cópia da licença e da atribuição exigida, atualização do build (que hoje só empacota os dois módulos próprios) e testes. Dar crédito não substitui a licença: a obrigação vem do texto da licença.

## Compatibilidade com a licença MIT do projeto

- **MIT, 0BSD, Apache-2.0**: compatíveis para incorporar e redistribuir dentro do HTML único. MIT e Apache exigem manter o aviso de copyright e o texto da licença na distribuição; Apache-2.0 também pede preservar NOTICE e indicar modificações.
- **MPL-2.0**: copyleft por arquivo. Os arquivos da biblioteca (e modificações deles) precisam ter o código-fonte disponível sob MPL; o resto do projeto pode continuar MIT. Viável, mas o HTML único mistura tudo num arquivo, o que complica a separação e a oferta do código-fonte.
- **LGPL-3.0**: exige permitir substituir a biblioteca pela versão modificada pelo usuário. Embutida no HTML único, isso é difícil de cumprir. Evitar.
- **GPL-2.0+/GPL-3.0/AGPL-3.0**: incorporar obrigaria a distribuir o conjunto sob GPL/AGPL. **Incompatível** com manter o projeto MIT. Servem só como referência de ideias, sem copiar código.
- **Licença ausente ou ambígua**: não incorporar.

## Detecção de altura (afinador e notas)

| Projeto | Licença | Último push | Utilidade concreta | Dependências | Veredito |
| --- | --- | --- | --- | --- | --- |
| [pitchy](https://github.com/ianprime0509/pitchy) ([LICENSE](https://github.com/ianprime0509/pitchy/blob/main/LICENSE)) | 0BSD no repositório (relicenciado em 2024-01-04); npm 4.1.0 publicado como MIT | 2026-12-09 | Método McLeod (MPM) com "clareza", alternativa/benchmark ao YIN atual. Pequeno. | fft.js (MIT) | **Candidato**. Primeiro comparar com o YIN atual em gravações reais, não com senoides. 0BSD não exige nem aviso. |
| [PitchDetect](https://github.com/cwilso/PitchDetect) ([LICENSE.txt](https://github.com/cwilso/PitchDetect/blob/main/LICENSE.txt)) | MIT | 2022-09-14 | Demo de autocorrelação com Web Audio. Referência didática. | nenhuma | Referência; sem ganho sobre o YIN atual. |
| [tuner](https://github.com/qiuxiang/tuner) ([license](https://github.com/qiuxiang/tuner/blob/master/license)) | MIT | 2024-06-18 | Afinador web completo; referência de UI de agulha e suavização. | aubiojs (MIT, wasm) | Referência de UX. Não adotar o wasm sem medir tamanho. |
| [aubiojs](https://github.com/qiuxiang/aubiojs) ([license](https://github.com/qiuxiang/aubiojs/blob/main/license)) | MIT no wrapper | 2023-08-17 | aubio compilado para wasm: pitch, onset, tempo. | **aubio (GPL-3.0)** compilado dentro | **Licença incerta para nós**: o wrapper diz MIT, mas embute código GPL-3.0. Não incorporar. |
| [aubio](https://github.com/aubio/aubio) ([COPYING](https://github.com/aubio/aubio/blob/master/COPYING)) | GPL-3.0 | 2026-04-10 | Referência acadêmica de onset/pitch (C). | — | Incompatível. Só leitura de artigos/documentação. |
| [pitchfinder](https://github.com/peterkhayes/pitchfinder) | package.json diz "GNU v3"; **sem arquivo LICENSE** | 2025-12-16 | YIN, AMDF, MPM em JS. | — | **Não incorporar**: GPL e licença sem texto no repositório. |
| [crepe](https://github.com/marl/crepe) ([LICENSE](https://github.com/marl/crepe/blob/master/LICENSE)) | MIT | 2024-08-19 | Rede neural de pitch monofônico, robusta a ruído. | Python/TensorFlow; versões web dependem de modelo de vários MB | Fora de escopo agora (tamanho, desempenho, HTML único). |
| [basic-pitch-ts](https://github.com/spotify/basic-pitch-ts) ([LICENSE](https://github.com/spotify/basic-pitch-ts/blob/main/LICENSE)) | Apache-2.0 | 2023-05-23 | Transcrição polifônica (acordes) no navegador. | TensorFlow.js + modelo | Futuro, se acordes entrarem no escopo. Pesado e pouco ativo. |

## Ataques (onsets) e análise

| Projeto | Licença | Último push | Utilidade concreta | Veredito |
| --- | --- | --- | --- | --- |
| [Meyda](https://github.com/meyda/meyda) ([LICENSE.md](https://github.com/meyda/meyda/blob/main/LICENSE.md)) | MIT | 2024-07-15 | Fluxo espectral, energia e outras features em tempo real; base para um detector de ataque mais robusto que o envelope RMS atual (notas repetidas na mesma corda). v5.6.3. | **Candidato a protótipo**. Dependências de runtime pequenas (fftjs, dct); o pacote npm também lista ferramentas de CLI. Avaliar só o trecho de features. |
| [Essentia.js](https://github.com/MTG/essentia.js) ([LICENSE](https://github.com/MTG/essentia.js/blob/master/LICENSE)) | AGPL-3.0 | 2025-12-10 | Onset, beat tracking e pitch de nível profissional. | Incompatível. Referência conceitual. |

## Ritmo e agendamento

| Projeto | Licença | Último push | Utilidade concreta | Veredito |
| --- | --- | --- | --- | --- |
| [metronome](https://github.com/cwilso/metronome) ([LICENSE.txt](https://github.com/cwilso/metronome/blob/main/LICENSE.txt)) | MIT | 2022-10-07 | Implementa o padrão "A Tale of Two Clocks" (agendar à frente no relógio do AudioContext), que o app já usa. | Referência que valida a abordagem atual; nada a adotar. |
| [Tone.js](https://github.com/Tonejs/Tone.js) ([LICENSE.md](https://github.com/Tonejs/Tone.js/blob/dev/LICENSE.md)) | MIT | 2026-12-05 | Transport, sintetizadores e amostras para metrônomo/referências mais ricos. v15.1.22. | Dependências tslib e standardized-audio-context (MIT). Grande para o ganho; só se o app passar a tocar acompanhamentos. |

## Tablatura e notação

| Projeto | Licença | Último push | Utilidade concreta | Veredito |
| --- | --- | --- | --- | --- |
| [VexFlow](https://github.com/vexflow/vexflow) ([LICENSE](https://github.com/vexflow/vexflow/blob/main/LICENSE)) | MIT | 2026-12-03 | Renderiza partitura e TabStave em SVG/canvas. v5.11.0. | Candidato para uma visão estática da tablatura do drill (pendência de movimento reduzido). Pesado frente ao canvas atual, que já basta para a animação. |
| [abcjs](https://github.com/paulrosen/abcjs) ([LICENSE.md](https://github.com/paulrosen/abcjs/blob/main/LICENSE.md)) | MIT (API do GitHub mostra NOASSERTION, mas o texto e o package.json são MIT) | 2026-12-07 | Notação ABC com tablatura de violão e reprodução. v6.7.3. | Alternativa a VexFlow para um formato textual de drills. Avaliar com o futuro editor de drills. |
| [alphaTab](https://github.com/CoderLine/alphaTab) ([LICENSE](https://github.com/CoderLine/alphaTab/blob/develop/LICENSE)) | MPL-2.0 | 2026-12-09 | Lê Guitar Pro/MusicXML, renderiza e toca tablatura. @coderline/alphatab 1.9.0. | Poderoso, mas MPL-2.0 dentro do HTML único exige cuidado (ver acima) e incentiva importar arquivos de terceiros com direitos autorais. Não agora. |

## Teoria e exercícios

| Projeto | Licença | Último push | Utilidade concreta | Veredito |
| --- | --- | --- | --- | --- |
| [tonal](https://github.com/tonaljs/tonal) ([docs/LICENSE](https://github.com/tonaljs/tonal/blob/main/docs/LICENSE)) | MIT para a biblioteca; o site (`site/`) é AGPL-3.0 | 2026-12-04 | Escalas, intervalos, acordes: gerar drills de escala programaticamente. @tonaljs/tonal 4.10.0. | Útil para um gerador de drills; usar só os pacotes da biblioteca, nunca código de `site/`. Hoje é desnecessário: os drills são poucos e escritos à mão. |
| [chords-db](https://github.com/tombatossals/chords-db) ([LICENSE](https://github.com/tombatossals/chords-db/blob/master/LICENSE)) | MIT | 2026-05-09 | Base de posições de acordes para violão. | Futuro, se acordes entrarem. Conferir a origem dos dados antes de usar. |

## Aplicativos semelhantes (referência de experiência, não de código)

| Projeto | Licença | Último push | O que observar |
| --- | --- | --- | --- |
| [YARG](https://github.com/YARC-Official/YARG) ([LICENSE](https://github.com/YARC-Official/YARG/blob/master/LICENSE)) | LGPL-3.0 | 2026-12-09 | Jogo de ritmo: leitura de pista, calibração de latência, feedback de acerto. |
| [Performous](https://github.com/performous/performous) ([LICENSE.md](https://github.com/performous/performous/blob/master/LICENSE.md)) | GPL-2.0 ou posterior (algumas partes com outras licenças) | 2026-12-06 | Jogo de canto/guitarra com detecção de altura por microfone. |
| [TuxGuitar](https://github.com/helge17/tuxguitar) | README diz "GNU Lesser General Public License", sem versão e **sem arquivo de licença na raiz** | 2026-12-05 | Editor de tablatura; referência de leitura. Licença incerta para código. |

Nenhum destes deve ter código copiado: GPL/LGPL ou licença incerta. Observar comportamento e interface não exige licença; reproduzir arte, textos ou exercícios exige.

## Recomendações em ordem

1. **Antes de qualquer biblioteca**, montar um conjunto de gravações reais curtas (violão nylon, aço e guitarra limpa; nota isolada, nota repetida, troca de corda) com licença própria do projeto. Sem isso, não há como dizer se pitchy ou Meyda melhoram algo.
2. Prototipar, numa branch descartável, **pitchy** comparado ao YIN e **fluxo espectral (Meyda ou implementação própria)** comparado ao envelope RMS, medindo falsos ataques em notas repetidas.
3. Para a visão estática da tablatura, preferir primeiro um desenho próprio em SVG/canvas parado; VexFlow só se a notação tradicional entrar.
4. Qualquer adoção: registrar nome, versão, commit, licença, obrigações e tamanho adicionado ao HTML no README e em um arquivo de terceiros.

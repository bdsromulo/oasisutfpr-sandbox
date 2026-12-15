# Leitura de histórico sem camada de texto (OCR)

Pesquisa iniciada em 15/12/2026, na branch `pesquisa/ocr-historico`, a pedido do dono.
A branch nasce de `sandbox/main` e não está ligada à interface. Nada aqui muda o que o
aluno vê hoje.

## 1. O pedido e o que já existia

Hoje o Oásis só lê o histórico quando o PDF tem camada de texto. Por isso o tutorial
do check-in (TASK-34) ensina a gerar o PDF pela opção Salvar como PDF do Chrome e
desaconselha o Microsoft Print to PDF. O pedido é abrir o Oásis para outros PDFs,
mesmo que isso exija OCR, usando como referência a biblioteca da Microsoft que
converte PDF em Markdown.

O assunto já tinha passado pelo repositório.

- **`Tasks.md` §5 (14/08/2026)** avaliou o `markitdown` 0.1.7 sobre os 45 PDFs do
  acervo. Concluiu que ele não substitui o leitor, porque é Python, roda em servidor e
  descarta as coordenadas. Serviu como oráculo para o BUG-02.
- **BUG-01** registra o espécime sem camada de texto (`978-2` nesta pesquisa). O
  `pdf.js` e o `pdfminer.six` concordam que não há texto a extrair. As saídas
  apontadas eram OCR ou recusa explícita.
- **TASK-53** deixou o motor de OCR fora de escopo e o registrou como extensão futura
  do detector. Os motivos eram a CSP sem `wasm-unsafe-eval` e a política de não usar
  CDN.

Esta pesquisa retoma exatamente esse ponto.

## 2. O que a Microsoft oferece hoje

| Ferramenta | Como faz OCR | Serve ao Oásis? |
|---|---|---|
| `markitdown` 0.1.10 | Não faz. Para PDF escaneado, delega ao Azure Document Intelligence (nuvem). | Não no caminho do aluno. O PDF sairia do navegador. |
| `markitdown-ocr` 0.1.3 (plugin oficial) | Renderiza a página a 300 DPI e manda a imagem a um modelo de visão compatível com a API da OpenAI (GPT-4o, Azure OpenAI). | Não no caminho do aluno, pelo mesmo motivo. |
| `Windows.Media.Ocr` (API do Windows 10 e 11) | Motor local do sistema operacional, com pacote pt-BR. | Só fora do navegador. Útil como comparação e para triagem do acervo. |

O que vale aproveitar do `markitdown-ocr` é o desenho, não o motor. O conversor dele
tenta primeiro a camada de texto. Só quando ela vem vazia ele renderiza cada página a
300 DPI e passa a imagem pelo OCR. O código que decide isso está em
`_pdf_converter_with_ocr.py`, no método `_convert_pdf`, e o OCR da página inteira em
`_ocr_full_pages`. É uma cascata com detector explícito, a mesma arquitetura que a
TASK-53 já tinha escolhido copiar.

As regras invioláveis 2 e 3 do `CLAUDE.md` excluem qualquer motor remoto. O motor
precisa rodar no navegador do aluno. O candidato natural é o `tesseract.js` 7
(Apache-2.0), que compila o Tesseract para WebAssembly.

## 3. O que foi feito na branch

- `src/domain/historico/extrair-linhas.ts` passou a exportar `agruparEmLinhas`. É o
  mesmo agrupamento por altura de antes, agora reaproveitável. O comportamento do
  `extrairLinhas` não mudou.
- `src/domain/historico/ocr-imagem.ts` (novo) prepara a imagem antes do OCR. Inverte
  a página em modo escuro, apaga a grade da tabela e corta o fundo cinza. É função
  pura sobre os pixels e roda igual no navegador e no Node.
- `src/domain/historico/ocr.ts` (novo) é o lado do domínio, sem motor. Ele converte
  as palavras do OCR (caixa em pixels) para trechos em pontos PDF e alimenta o mesmo
  agrupamento. Também repara os erros típicos de OCR na linha-núcleo, corrige códigos
  de disciplina contra a lista conhecida e decide quando o OCR é necessário. Por fim,
  aponta as regiões da tabela de cursadas que merecem uma segunda leitura isolada
  (`regioesParaReler`) e junta essa releitura com a primeira (`mesclarReleitura` e
  `substituirRegiao`).
- `scripts/bancada-ocr.ts` (novo) é a bancada de medição. Ela renderiza cada página
  com o `pdf.js`, passa pelo motor e compara o perfil lido com o da camada de texto.
- `scripts/ocr-windows.ps1` (novo) chama o `Windows.Media.Ocr` para a comparação.
- `tests/ocr-historico.test.ts` e `tests/ocr-imagem.test.ts` (novos) cobrem a
  conversão, o reparo, a correção de códigos, o detector e o preparo da imagem, com
  casos tirados da bancada.
- `tesseract.js` e `@tesseract.js-data/por` entraram no `package.json`. Nenhum código
  do site os importa ainda, então o bundle não muda.

## 4. Método de medição

Não há gabarito manual para o espécime sem texto. O truque é usar os históricos que
têm camada de texto como gabarito. A bancada lê o mesmo PDF pelos dois caminhos. A
camada de texto dá a resposta certa e a imagem renderizada simula o PDF que chegaria
sem texto. Assim a precisão é medida disciplina a disciplina, comparando código,
situação, média, frequência e carga horária.

O espécime `978-2` entra sem gabarito. Para ele a bancada só informa o que o OCR leu.

A saída usa apelidos (matriz e índice). Nenhum nome de aluno, professor ou arquivo
aparece neste relatório. As linhas lidas e as imagens ficaram fora do repositório.

O comando abaixo roda a bancada com o acervo do Drive.

```
OASIS_MATERIAL="J:/Meu Drive/Oásis UTFPR" npx tsx scripts/bancada-ocr.ts --dpi 300 --despejo <pasta fora do repo>
```

## 5. Resultados

### 5.1 O caminho até o resultado

Cada etapa abaixo foi medida na bancada antes de ser mantida.

| Etapa | O que mudou | Efeito medido |
|---|---|---|
| OCR cru, 200 DPI | página renderizada direto no `tesseract.js` | quase nenhuma disciplina lida |
| 300 DPI | resolução da renderização | o texto passa a sair quase certo |
| Base por palavra | linha de base de cada palavra, e não da "linha" do motor | as três linhas de uma célula quebrada deixam de se fundir |
| Reparo de linha | zero lido como "o", vírgula perdida, borda grudada | o parser passa a achar a linha-núcleo |
| Hífen mantido | o filtro de ruído descartava o "-" | nome do aluno lido em 20 de 20 |
| Preparo da imagem | inverte página escura, apaga a grade, corta o fundo por Otsu com piso | as páginas do iOS em modo escuro passam a ser lidas |
| Bloco único (PSM 6) | modo de segmentação do motor | 978-1 sobe de 23% para 81% |
| Correção de códigos | código mal lido trocado pelo único código conhecido próximo | de 55,1% para 60,1% |
| Segunda leitura | colunas de situação, código e números relidas uma a uma (seção 5.6) | de 60,1% para 83,7% |

### 5.2 Resultado final por arquivo

Todos a 300 DPI, com preparo da imagem. "Exatas" é a disciplina lida com código,
situação, média, frequência e carga horária iguais às da camada de texto. A coluna
"1ª leitura" é a página inteira lida uma vez. A coluna "com 2ª leitura" acrescenta
a releitura da seção 5.6, que é o padrão atual da bancada.

| Arquivo | Págs | `tesseract.js`, 1ª leitura | `tesseract.js`, com 2ª leitura | OCR do Windows |
|---|---|---|---|---|
| 806-1 | 5 | 35 de 73 | 45 de 73 | 36 de 73 |
| 806-2 | 8 | 12 de 54 | 44 de 54 | 7 de 54 |
| 981-1 | 4 | 6 de 11 | 10 de 11 | 0 de 11 |
| 981-2 | 6 | 21 de 33 | 30 de 33 | 10 de 33 |
| 981-3 | 5 | 15 de 29 | 26 de 29 | 0 de 29 |
| 981-4 | 5 | 29 de 44 | 37 de 44 | 2 de 44 |
| 981-5 | 6 | 14 de 34 | 25 de 34 | 0 de 34 |
| 976-1 | 8 | 27 de 46 | 24 de 46 | 0 de 46 |
| 844-1 | 5 | 19 de 28 | 24 de 28 | 11 de 28 |
| 844-2 | 8 | 34 de 68 | 64 de 68 | 37 de 68 |
| 844-3 | 7 | 53 de 67 | 62 de 67 | 36 de 67 |
| 844-4 | 9 | 38 de 60 | 49 de 60 | 1 de 60 |
| 962-2 | 6 | 24 de 36 | 32 de 36 | 8 de 36 |
| 962-3 | 4 | 20 de 37 | 35 de 37 | 0 de 37 |
| 978-1 | 6 | 41 de 48 | 47 de 48 | 2 de 48 |
| 968-1 | 5 | 25 de 40 | 39 de 40 | 0 de 40 |
| 823-1 | 5 | 48 de 56 | 54 de 56 | 29 de 56 |
| 973-1 | 5 | 11 de 22 | 11 de 22 | 1 de 22 |
| **Total** | **117** | **472 de 786 (60,1%)** | **658 de 786 (83,7%)** | **180 de 786 (22,9%)** |

Os dois arquivos sem gabarito ficam numa tabela à parte.

| Arquivo | Camada de texto hoje | `tesseract.js` | OCR do Windows |
|---|---|---|---|
| 978-2 (BUG-01, sem camada de texto) | 0 disciplinas, recusa | 36 disciplinas, cabeçalho completo, 1 aviso | 3 disciplinas |
| 962-1 (BUG-02, texto estilhaçado) | 0 disciplinas, perfil vazio | 8 disciplinas | 1 disciplina |

Os números do `tesseract.js` nessa tabela já são com a segunda leitura. Na primeira
leitura eram 35 e 9.

No 978-2, 52 dos 73 códigos lidos estão na matriz 978. Quase todos os outros são
códigos da matriz antiga 708, citados nas notas "Mudança de Matriz". Só dois parecem
leitura truncada.

Nos dois motores o cabeçalho (nome, matriz, período e coeficiente) saiu certo nos 20
arquivos.

### 5.3 Onde o OCR ainda erra

Os números abaixo são com a segunda leitura. Entre parênteses, os da primeira.

- **Linha perdida (87 de 786, antes 204).** A disciplina não aparece no perfil
  porque o parser não reconhece a linha-núcleo. O 976-1 sozinho responde por 21
  delas e não melhorou com a segunda leitura. A tabela de eletivas ainda não é
  relida.
- **Campo errado (23 das 699 achadas, antes 80 das 582).** Situação em 10 casos,
  média em 8, frequência em 4 e carga horária em 4. É o erro mais perigoso, porque a
  disciplina aparece com nota ou situação trocada sem nenhum aviso. Parte das
  situações trocadas é erro do gabarito, e não do OCR (seção 5.4).

### 5.4 Teste com um PDF real do Microsoft Print to PDF

Em 15/12/2026 o dono gerou pelo Microsoft Print to PDF um histórico da matriz 981 e
passou o arquivo para teste. Ele não entrou no repositório. Como o BUG-01, o PDF não
tem camada de texto. As 5 páginas A3 trazem só os dois logotipos como imagem, e o
resto é desenho vetorial (de 2.196 a 5.810 desenhos por página).

O OCR leu nome, matriz, período e coeficiente, e o nome lido bate com o do histórico
`981-4` do acervo. É o mesmo documento, então a versão textual do `981-4` serviu de
gabarito (opção `--gabarito` da bancada).

| Resolução | Disciplinas achadas | Exatas | Tempo (render + OCR) |
|---|---|---|---|
| 300 DPI | 33 de 44 | 29 (65,9%) | 33 s |
| 400 DPI | 28 de 44 | 23 (52,3%) | 41 s |
| 450 DPI | 22 de 44 | 19 (43,2%) | 46 s |

O resultado a 300 DPI é idêntico ao que a bancada tinha previsto para o `981-4`
renderizando a versão textual (29 de 44). Isso valida o método da seção 4. O PDF
rasterizado a partir da camada de texto se comporta como o PDF real do Microsoft
Print to PDF.

Os erros desse arquivo se concentram na coluna "Situação/Professores". A célula tem
duas ou três linhas (situação, docente, observação) a só 4pt uma da outra. O motor
junta as linhas numa palavra só ("Aprovado" com 12,7pt de altura, ocupando duas
linhas), e a situação cai no bloco da disciplina vizinha. Foram 4 situações trocadas,
como aprovado lido como consignado, e 11 disciplinas perdidas. Aumentar a resolução
não resolveu, como mostra a tabela.

Com a segunda leitura (seção 5.6), o mesmo PDF passou para 43 disciplinas achadas e
40 exatas (90,9%). As três divergências que sobraram são consignado no gabarito e
aprovado no OCR, e nelas quem acerta é o OCR. Na camada de texto, a observação
">> Consignação Manual" de uma disciplina consignada fica na linha de cima do
"Aprovado" da disciplina seguinte. O parser junta as duas no mesmo bloco, e
"Consigna" vence "Aprovado" em `acharSituacao`. Esse defeito já existe hoje no
caminho textual, fora do OCR. O efeito no progresso é nenhum, porque as duas
situações contam como cumpridas, mas a situação exibida sai errada. Fica registrado
para uma correção à parte. Só a eletiva FI71S continua faltando.

### 5.5 Microsoft contra `tesseract.js`

O OCR do Windows é quase três vezes mais rápido (2,4 s por página contra 6,5 s) e lê
bem o cabeçalho. Na tabela, porém, ele perde a maior parte das linhas. A causa não foi
investigada, porque ele só existe fora do navegador e não seria o motor do site. Para o Oásis ele serve, no máximo, como
segunda opinião em ferramenta de `tools/`.

### 5.6 Segunda leitura da tabela de cursadas

A página inteira lida como bloco único vira linhas de texto que atravessam todas as
colunas. O PDF real mostrou três efeitos disso.

1. A célula "Situação/Professores" tem duas ou três linhas a uns 4pt uma da outra,
   e as colunas numéricas têm uma só. O motor funde as linhas da célula.
2. Nas colunas numéricas o motor aceita qualquer caractere. Lê "?" no semestre, "6o"
   em 60, "jo" em 0 e "45." em 45. A linha-núcleo deixa de casar no parser, e a
   situação dela vaza para o bloco da disciplina vizinha. Esse era o erro dominante,
   mais que a fusão da célula.
3. O código some da linha quando o nome ocupa duas linhas na célula ao lado.

A segunda leitura recorta e relê cada coluna sozinha, com as bordas tiradas do
cabeçalho da tabela e das palavras da primeira leitura.

- A coluna de situação é relida inteira e substitui o que havia nela.
- A coluna "Cód." é relida só com letras maiúsculas e dígitos.
- Cada coluna numérica (CHS até Ano) é relida sozinha, só com dígitos e vírgula.
  Lidas juntas com essa restrição, média, frequência e semestre colam num token só.
  A coluna CHEXT, toda de zeros, quase some com a restrição e sai inteira sem ela
  (como "o", que o reparo de linha converte). Por isso, quando a leitura restrita
  traz menos de 80% das palavras da primeira, a coluna é relida sem a restrição.
- Nas colunas de código e de números, cada palavra nova só troca a antiga que ela
  cobre. A palavra antiga sem par fica, e a nova de confiança baixa não apaga nada.
- As bordas de cada região se ajustam para não cortar palavra da primeira leitura.
  Sem isso, a releitura via só um pedaço ("CSD20" no lugar de "ICSD20", ou o ano
  colado na situação) e o pedaço apagava a palavra inteira. Esse ajuste tirou o
  981-2 de 6 para 30 exatas e o 844-1 de 7 para 24.

A tabela de eletivas, cujo cabeçalho diz só "Situação", ainda não é relida. O custo é
dobrar o tempo de OCR (seção 7).

## 6. Achado sobre o espécime do BUG-01

O `978-2` não é uma foto do histórico. As únicas imagens dentro dele são os dois
logotipos. O texto foi gravado como contornos vetoriais, com 3.241 desenhos só na
página 2. O Microsoft Print to PDF converteu cada letra em desenho, e por isso nenhum
leitor acha texto.

Isso é bom para o OCR. A página pode ser renderizada na resolução que for preciso,
com letra nítida e sem ruído de digitalização. É o melhor caso possível para um motor
de OCR.

## 7. Custo para o aluno

| Item | Tamanho (gzip) |
|---|---|
| Motor `tesseract-core-simd-lstm.wasm.js` | 1,4 MB |
| Worker do `tesseract.js` | 33 KB |
| Modelo `por` `best_int` | 1,4 MB |
| **Total** | **cerca de 2,9 MB** |

Tudo isso seria baixado só quando o detector pedir OCR, nunca no carregamento
inicial. O teto de 300 KiB do `scripts/verificar-bundle.mjs` não é afetado.

O tempo medido no Node, numa thread, foi de 6,5 s por página na primeira leitura,
somando renderização (cerca de 1,2 s) e OCR. Com a segunda leitura sobe para 13,5 s
por página, porque cada página com tabela de cursadas ganha de 8 a 12 releituras de
coluna. Um histórico típico de 5 páginas leva então perto de 1 minuto num computador.
No celular deve levar o dobro ou o triplo. As releituras de uma página são
independentes e podem ser divididas entre dois workers. O preparo da imagem custa uns
0,2 s por página. Isso ainda não foi medido no navegador. O `tesseract.js` permite
rodar dois ou mais workers em paralelo, ao custo de uns 100 MB de memória cada.

## 8. O que falta para ligar ao site

1. **CSP.** Acrescentar `'wasm-unsafe-eval'` a `script-src` em `vite.config.ts`. É a
   única abertura nova. Ela permite compilar WebAssembly, não permite `eval` de texto.
2. **Sem CDN.** O `tesseract.js` busca worker, motor e modelo no jsDelivr por padrão.
   Os três caminhos (`workerPath`, `corePath`, `langPath`) precisam apontar para
   arquivos servidos pelo próprio site, copiados de `node_modules` no build.
3. **Adaptador do navegador.** Um `extrair-ocr-browser.ts`, no molde do
   `extrair-pdf-browser.ts`, carregado sob demanda. Ele renderiza cada página com o
   `pdf.js` num `OffscreenCanvas`, chama o `tesseract.js` e entrega as palavras a
   `linhasDePaginasOcr`.
4. **Cascata no `App.tsx`.** Depois do `extrairLinhas`, chamar `precisaDeOcr`. Se for
   o caso, avisar o aluno, mostrar progresso por página e rodar o OCR.
5. **Interface.** Mensagem e barra de progresso seguindo o `docs/GUIA-INTERFACE.md`.
   O tutorial da TASK-34 continua valendo, porque o PDF textual segue sendo o caminho
   rápido e exato.
6. **Confirmação do aluno.** Um perfil lido por OCR pode ter erro. Antes de salvar,
   o aluno deveria revisar a lista de disciplinas lidas, ou pelo menos ver um aviso
   de que a leitura foi por imagem.
7. **Teste no celular.** Medir o tempo real num aparelho de entrada antes de liberar.

## 9. Como subir a precisão antes de ligar

1. **Conferência pelo próprio histórico.** A ideia era recalcular a soma de nota
   vezes carga horária que o Portal imprime no cálculo do coeficiente. Testada em
   15/12/2026, não serve como está. Só 2 dos 20 históricos imprimem essa linha, e nem
   na camada de texto a soma recalculada fecha com a regra da observação do histórico.
   Ficam como candidatas as tabelas-resumo (Quadro Resumo, Resumo Optativas e
   Eletivas), que o parser já lê e que sobrevivem bem ao OCR. Comparar o total de
   horas por conjunto com a soma das disciplinas lidas pode apontar linha perdida.
   Precisa ser medido antes de ser adotado.
2. **OCR por coluna.** Feito em 15/12/2026 (seção 5.6). Subiu as exatas de 60,1% para
   83,7% e baixou as disciplinas com campo errado de 80 para 23. Falta estender à
   tabela de eletivas e entender por que o 976-1 não melhorou.
3. **Valor plausível por coluna.** Média entre 0 e 10, frequência entre 0 e 100,
   carga horária igual à da matriz para aquele código. A matriz já está carregada no
   navegador e pode corrigir ou sinalizar a carga horária lida.
4. **Segunda leitura.** Repetir o OCR da linha que falhou em outra resolução e ficar
   com a leitura que passa nas regras.

## 10. Conclusão

O caminho é viável dentro das regras do projeto. A essência do plugin da Microsoft
(cascata com detector e OCR da página renderizada) se aplica bem, trocando o modelo
na nuvem pelo `tesseract.js` local. No espécime do BUG-01, que hoje é recusado, o OCR
leu o cabeçalho inteiro e 35 disciplinas.

Ainda não está pronto para o aluno, mas chegou perto. Com a segunda leitura da
tabela, oito em cada dez disciplinas saem exatas. Uma em cada trinta sai com algum
campo errado sem aviso. O teste com um PDF real do Microsoft Print to PDF confirmou a
medição (29 de 44 exatas na primeira leitura, o mesmo número previsto) e chegou a 40
de 44 com a segunda. Antes de ligar, falta uma conferência que transforme o erro
silencioso em erro detectado, o mesmo princípio de "erro alto vale mais que erro
silencioso" que rege os parsers. A soma do coeficiente não serve para isso (item
9.1), e as tabelas-resumo são a próxima candidata. A sugestão é tratar o OCR como caminho de exceção, com aviso e revisão do
aluno, mantendo o PDF textual como caminho principal.

## 11. Dados pessoais

Nenhum histórico foi copiado para o repositório. A bancada lê do acervo pela variável
`OASIS_MATERIAL` e grava linhas, imagens e cache só na pasta passada em `--despejo`,
que deve ficar fora do repositório. Os testes usam linhas sintéticas, sem nome de
aluno nem de professor. Os apelidos da bancada seguem a ordem alfabética dos arquivos
em cada pasta, e não identificam ninguém.

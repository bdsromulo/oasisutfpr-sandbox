# Portal do Aluno e sistemas2: mapa de endpoints úteis ao Oásis

Levantamento feito em 15/12/2026, navegando no Portal do Aluno com a sessão do dono do
projeto e testando cada chamada também sem cookie. O objetivo foi achar de onde saem
matriz, pré-requisitos, equivalências e oferta de turmas, sem depender de PDF.

Nenhum dado pessoal foi gravado aqui. Os exemplos usam só códigos de curso e de
disciplina, que são públicos.

## 1. Resumo

| Dado | Endpoint | Precisa de login | Cobertura |
|---|---|---|---|
| Lista de cursos por câmpus | `acad00/mpGradeCorpoDocPortal.pcCarregaComboCurso` | Não | 13 câmpus, 177 cursos |
| Matriz e corpo docente (página pública) | `acad00/mpGradeCorpoDocPortal.pcConfirma` | Não, mas exige hCaptcha | 13 câmpus |
| Números das matrizes de um curso (sem conteúdo) | `aluno01/mpTemplates.INTERNApcCarregaGrade` | Sim | Qualquer código, mas sem filtro de câmpus (ver §5) |
| Matriz com pré-requisitos e equivalências | `aluno01/mptabcursograde.inicio` | Sim | Só cursos ligados ao aluno (ver §4) |
| Plano de ensino (objetivo, ementa, CH) | `aluno01/mpConfirmacaoMatricula.pcPlanoEnsino` | Sim | Qualquer disciplina |
| Histórico de oferta de uma disciplina | `aluno01/mpTabCursoGrade.pcTurmas` | Sim | Qualquer disciplina, desde 2013 |
| Cursos por câmpus (versão logada) | `aluno01/mpListaHorario.pcComboCurso` | Sim | 13 câmpus |
| Turmas abertas em HTML | `aluno01/mpListaHorario.pcMostrarHTML` e `pcExibirTurmas` | Sim | 13 câmpus, semestres passados inclusive |

Todas as URLs partem de `https://sistemas2.utfpr.edu.br/dpls/sistema/`.

O servidor é um gateway Oracle PL/SQL (`pacote.procedimento?p_param=valor`). As
respostas vêm em ISO-8859-1. Parâmetro desconhecido devolve HTTP 500, e procedimento
inexistente também devolve 500. Por isso não dá para descobrir procedimentos escondidos
por tentativa, e não vale a pena insistir nisso.

## 2. O que é aberto de verdade

Tudo que fica em `aluno01/` redireciona para `/login` sem cookie de sessão. Isso vale
para matriz, plano de ensino, histórico de turmas e turmas abertas. Testei com `curl`
e com `fetch` sem credenciais.

O que responde sem login fica em `acad00/`, que é o sistema usado pelas páginas públicas
dos cursos em `utfpr.edu.br`.

### 2.1 Página pública "Grade e Corpo Docente"

A página `matriz-e-docentes` de cada curso embute este iframe.

```
GET acad00/mpGradeCorpoDocPortal.inicio?campus=ct&curso=236
```

O script dela fica em `acad00/mpGradeCorpoDocPortal.psInicio` e define duas chamadas.

```
POST acad00/mpGradeCorpoDocPortal.pcCarregaComboCurso
     p_campus=CT

POST acad00/mpGradeCorpoDocPortal.pcConfirma
     p_campus=CT&p_curso=236&p_recaptcha=<token do hCaptcha>
```

`pcCarregaComboCurso` não tem captcha. Ela devolve um `<select>` com os cursos do câmpus.
As siglas de câmpus aceitas são AP, CM, CP, CT, DV, FB, GP, LD, MD, PB, PG, SH e TD. O
resultado das 13 chamadas está em `docs/pesquisa/portal-cursos-por-campus.json`.

`pcConfirma` traz a matriz, mas pede o token do hCaptcha. Não tentei contornar. Para
uso no Oásis, isso significa que uma pessoa precisa resolver o captcha a cada consulta,
o que serve para conferência manual e não para coleta em volume.

Atenção ao código do curso. Ele é único só dentro do câmpus. O código 2, por exemplo,
é Eng. Ind. Eletrônica em Curitiba e Design de Moda em Apucarana.

## 3. Turmas abertas (logado)

A tela "Turmas Abertas" (`mplistahorario.inicioAluno`) usa três chamadas.

```
POST aluno01/mpListaHorario.pcComboCurso
     p_unidcodnr=1

POST aluno01/mpListaHorario.pcMostrarHTML
     p_turmanonr=2026&p_turmperanonr=1&p_curscodnr=236&p_unidcodnr=1

GET  aluno01/mpListaHorario.pcExibirTurmas?p_arquivoNomeVc=<hash>
```

`p_unidcodnr` é o câmpus em número (1 Curitiba, 2 Cornélio Procópio, 3 Campo Mourão,
4 Medianeira, 5 Pato Branco, 6 Ponta Grossa, 7 Dois Vizinhos, 8 Londrina, 9 Toledo,
10 Apucarana, 11 Francisco Beltrão, 12 Guarapuava, 13 Santa Helena).

`pcMostrarHTML` não devolve as turmas. Ele gera um arquivo no servidor e responde com um
iframe que aponta para `pcExibirTurmas`. O hash tem 32 caracteres e é sempre o mesmo para
a mesma combinação de ano, período, curso e câmpus. Muda quando qualquer um deles muda.

O HTML final tem o mesmo conteúdo do PDF oficial de Turmas Abertas, mas já em tabela.
Cada turma traz turma, enquadramento, vagas totais, vagas de calouros, reserva,
prioridade por curso, horário com sala, professor e matrizes em que a disciplina é
optativa.

Testei Curitiba (BSI, EC e Design), Ponta Grossa (Ciência da Computação) e Pato Branco
(Agronomia) em 2026/1, além de BSI em 2025/1. Todos responderam. Isso pode substituir o
parse por coordenadas do PDF em `tools/parse_turmas_pdf.py`, e abre semestres passados
que hoje não temos.

## 4. Matriz curricular (logado)

```
GET aluno01/mptabcursograde.inicio?p_curscodnr=236
```

O único parâmetro aceito é `p_curscodnr`. A página traz quatro blocos.

1. Tabela principal com período, código, nome, modelo de disciplina, aulas teóricas e
   práticas, APS, APCC, AD, CHEXT, CHEAD, carga total, pré-requisitos e equivalentes.
   Pré-requisito pode ser código de disciplina ou regra de período (`Período:6`).
2. Resumo de carga horária da matriz, com CH obrigatória, optativa, de extensão, eletiva
   e a fórmula usada para chegar ao total do PPC.
3. Grupos de optativas (estratos e trilhas), com código do grupo, período inicial e
   final, carga exigida e carga semanal.
4. Bloco de eletivas.

Contagem nas duas matrizes que abriram.

| Curso | Matriz exibida | Linhas | Com pré-requisito | Com equivalente |
|---|---|---|---|---|
| BSI (236) | 981 | 162 | 116 | 9 |
| Eng. de Computação (212) | 844 | 249 | 184 | 188 |

**Limitação.** Varri os 44 códigos de Curitiba. Só 236 e 212 devolveram matriz. Os
demais respondem "Matriz 0 Não Encontrada para o Câmpus Curitiba". A tela escolhe uma
matriz por curso sem deixar o usuário escolher qual, e para a EC mostrou a 844 em vez
da 962. A hipótese mais provável é que ela só mostre cursos ligados ao aluno logado.
Com a sessão de um aluno de outro curso, a mesma chamada deve devolver a matriz desse
curso. Vale testar quando alguém de Eletrônica ou Mecatrônica puder logar.

Cada linha da tabela também tem dois links.

```
mpConfirmacaoMatricula.pcPlanoEnsino?p_Disccodnr=8913&p_Plaenscodnr=8078
mpTabCursoGrade.pcTurmas?p_unidcodnr=1&p_disccodnr=8913
```

`p_Disccodnr` é o código numérico interno da disciplina, diferente do código
alfanumérico (8913 é QB70C, Química). Os dois links funcionam para qualquer disciplina,
mesmo de outro curso.

- **Plano de ensino.** Código, modalidade, regime, quadro de carga horária, objetivo,
  ementa e o restante do plano.
- **Histórico de turmas.** Todas as turmas da disciplina no câmpus, com semestre e
  situação, desde 2013. Responde "em que semestre essa optativa costuma abrir".

Há ainda `mpTabCursoGrade.pcRecuperarDoc?p_hash_documento=...`, que recupera um documento
anexado à matriz. Não abri.

## 5. Lista de matrizes de qualquer curso (logado)

```
POST aluno01/mpTemplates.INTERNApcCarregaGrade
     p_curscodnr=250&p_gradeOb=false&p_gradeId=1
```

Devolve só um `<select>` com os números das matrizes do curso, antigas incluídas. Não
traz nome, situação, vigência nem disciplinas. Serve para saber que uma matriz existe,
não para ler o conteúdo dela. Resultado para cursos de Curitiba.

| Curso | Código | Matrizes |
|---|---|---|
| Sistemas de Informação | 236 | 597, 806, 981 |
| Eng. de Computação | 212 | 544, 721, 844, 962 |
| Eng. Eletrônica | 250 | 616, 906, 968 |
| Eng. Mecatrônica | 341 | 823, 973 |
| Design | 213 | 540, 976 |

Os números batem com os do repositório. Para Eletrônica a mais nova é a 968, que o
Oásis já tem. Não existe matriz mais recente cadastrada.

**Limitação de câmpus.** O procedimento só aceita `p_curscodnr`. Com `p_unidcodnr` ele
devolve 500. Só que o código de curso se repete entre câmpus (185 é Automação Industrial
em Curitiba e Química em Pato Branco). Por isso códigos repetidos misturam matrizes de
câmpus diferentes. O código 2 devolveu seis matrizes (2, 5, 9, 406, 456 e 543), e não dá
para saber de qual câmpus é cada uma. O código 228, que não existe em Curitiba, devolveu
a 575, o que confirma que a busca não se limita ao câmpus do aluno logado. O mesmo pacote tem `INTERNApcCarregaCurso` (cursos por tipo ou departamento) e
`INTERNApcBuscaPessoa`, que busca pessoas e não interessa ao Oásis.

## 6. O que isso muda no Oásis

1. **Turmas abertas.** Dá para trocar o PDF pelo HTML de `pcExibirTurmas` e cobrir todos
   os câmpus e semestres passados. Como exige login, a coleta continua manual e local,
   feita pelo dono com a própria sessão. O resultado público derivado entra em `data/`
   como hoje. Esse coletor ainda não existe. Hoje o repo só tem leitores de arquivo
   (`parse_turmas_pdf.py`, `parse_gnh.py` e `parse_gnh_html.py`). Este levantamento
   responde a pergunta 1 da TASK-74 e a seção "A descobrir antes de projetar" da TASK-63.
2. **Matriz.** O caminho logado só cobre o curso do aluno. Para os outros cursos, as
   opções são a página pública com captcha resolvido à mão ou um colaborador de cada
   curso rodando a coleta na própria sessão. Os PDFs continuam como fonte de
   conferência.
3. **Histórico de oferta.** `pcTurmas` permite mostrar em que semestres cada disciplina
   abriu. É informação nova para o Simulador.
4. **Ementas.** `pcPlanoEnsino` permite mostrar a ementa no fluxograma.

## 7. Exemplo prático, Letras em Curitiba

Letras tem três códigos em Curitiba, 234 (Português-Inglês), 340 (Inglês) e 343
(Português).

- **Turmas abertas.** Dá para obter com a sessão de qualquer aluno, pela chamada do §3.
  Não rodei para Letras, mas a mesma chamada funcionou para cursos de outros
  departamentos e de outros câmpus.
- **Matriz curricular com a sessão de um aluno de BSI.** Não dá. Os três códigos estão
  entre os 42 que voltaram "Matriz não encontrada".
- **Matriz curricular pela página pública.** Dá, com uma pessoa resolvendo o captcha a
  cada consulta.
- **Matriz curricular com a sessão de um aluno de Letras.** Provavelmente dá. Não testado.

## 8. Cuidados

- O Oásis é estático (regra 3 do `CLAUDE.md`). Nada disso pode ser chamado pelo site em
  produção. A coleta é feita fora, por script local, e o site lê o JSON derivado.
- Não automatizar a resolução do hCaptcha.
- Manter pausa entre as chamadas. Na exploração usei 300 a 1000 ms.
- O script de coleta não deve gravar nome, RA nem cookie. A sessão fica só no navegador
  de quem roda.

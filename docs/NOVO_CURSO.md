# Como trazer um curso novo para o Oásis

Este é o roteiro para adicionar um curso ou uma matriz. Ele diz o que pedir, em que
ordem trabalhar e quando o curso pode ser publicado. A arquitetura em si está em
`REPOSITORIO.md`.

## 1. Material

### Sem isto o curso não entra

| Material | De onde vem | Para que serve |
|---|---|---|
| Consulta da Matriz Curricular (PDF) | Portal do Aluno | Disciplinas, períodos, cargas, conjuntos de optativas, pré-requisitos, equivalências e extensão. É a fonte da `matriz-<n>.json`. |
| Turmas Abertas do semestre (PDF) | Portal do Aluno | Turmas, horários, salas, professores, vagas, reserva e enquadramento. |
| Uma oferta de semestre par e uma de ímpar | PDF do Portal ou Grade na Hora | O semestre que o aluno está planejando ainda não tem quadro publicado e é projetado sobre a oferta de mesma paridade. Com uma paridade só, o planejamento e o simulador de formatura ficam errados. |

### Necessário para publicar com confiança

| Material | Para que serve |
|---|---|
| Histórico de um aluno do curso (PDF do Portal) | Confere o leitor de histórico e compara o cálculo do Oásis com os totais que a própria universidade imprime. Dois históricos de períodos diferentes pegam bem mais casos que um. |
| Uma pessoa do curso para revisar | Regras que o documento não diz, como pré-requisito que na prática não trava ou optativa que nunca abre. |

Histórico é dado pessoal. Ele fica no acervo, fora do Git, e só entra lá com a
autorização de quem o cedeu.

### Complementa, mas não trava

| Material | Para que serve |
|---|---|
| Projeto Pedagógico do Curso (PPC) | Explica a intenção de cada categoria, trilhas, núcleos e regras de integralização. Se a matriz e o rodapé forem claros, o curso entra sem ele. |
| Regulamentos de estágio, atividades complementares e TCC | Prazos, pontuação e condições que a matriz resume em uma carga horária. |
| Tabela de equivalências entre matrizes | Obrigatória quando o Oásis for atender também a matriz antiga ou aluno que migrou. |
| Ofertas antigas | Melhoram o histórico de turmas e professores. |

Sobre ofertas antigas, o Grade na Hora só mantém o semestre atual e o anterior.
Vale rodar a coleta a cada virada de semestre para o acervo crescer, porque depois
não dá para recuperar.

## 2. Passo a passo

### 2.1 Guardar o material

No acervo, criar `Material Referência <Curso> <matriz>/`, por exemplo
`Material Referência Design Nova 976/`. Os arquivos levam o tipo, o curso e a
matriz ou o semestre no nome.

```text
Matriz Curricular <Curso> <matriz>.pdf
Turmas Abertas <AAAA-S> <Curso>.pdf
Grade na Hora <AAAA-S> <Curso>.json
Equivalências Matrizes <Curso> <antiga>-<nova>.pdf
Histórico do Aluno - <nome curto> <Curso>.PDF
```

### 2.2 Coletar o Grade na Hora

O código do curso está nos botões de
`https://gradenahora.com.br/utfpr/paginas/homepage.xml`.

```bash
python tools/coletar_gnh.py --curso 213 --saida "<pasta do curso no acervo>"
```

### 2.3 Importar a matriz

```bash
python tools/parse_matriz.py "Matriz Curricular <Curso> <n>.pdf" data/<curso>/matriz-<n>.json
python tools/validate_matriz_equivalencias.py data/<curso>/matriz-<n>.json "Matriz Curricular <Curso> <n>.pdf"
python tools/validate_matriz_<n>.py
```

O validador da matriz é escrito para cada uma. Ele compara o JSON com os totais do
rodapé e registra no cabeçalho as esquisitices da fonte. Só segue adiante com 0
erros.

O leitor conhece dois formatos de PDF. O exportado pelo Portal é lido pela posição
das palavras. O impresso pelo navegador em A4 retrato (largura de página abaixo de
700 pontos) é lido pelas bordas da tabela. Se saírem letras soltas ou colunas
trocadas, conferir o texto cru do PDF antes de mexer no leitor.

### 2.4 Importar as ofertas

```bash
python tools/parse_turmas_pdf.py "Turmas Abertas <AAAA-S> <Curso>.pdf" <AAAA-S> data/<curso>/turmas/<AAAA-S>.json
python tools/validate_turmas.py "Turmas Abertas <AAAA-S> <Curso>.pdf" data/<curso>/turmas/<AAAA-S>.json
python tools/validate_turmas_estrutura.py data/<curso>/turmas/<AAAA-S>.json

# quando só houver o Grade na Hora
python tools/parse_gnh.py "Grade na Hora <AAAA-S> <Curso>.json" <AAAA-S> data/<curso>/turmas/<AAAA-S>.json
```

Curso novo costuma precisar de uma entrada em `parse_turmas_pdf.py` para o nome no
cabeçalho do PDF e, às vezes, para o perfil de colunas.

### 2.5 Registrar no aplicativo

| Arquivo | O que entra |
|---|---|
| `src/domain/cursos.ts` | Descrição da matriz, com categorias, grupos de opção, trilhas, estágio e hierarquia de conjuntos |
| `src/domain/dadosCurso.ts` | Curso, matriz e ofertas |
| `src/ui/telas/Checkin.tsx` | Curso e matriz na tela de entrada |
| `src/domain/reviews/config.ts` | Matriz em `MATRIZES_COM_REVIEWS` |
| `src/ui/telas/TelaComoUsar.tsx` e `TelaGestaoInformacao.tsx` | Lista de cursos atendidos |
| `README.md`, `REPOSITORIO.md`, `CLAUDE.md` | Documentação |
| `src/ui/telas/TelaSobre.tsx` e `src/ui/novidades.ts` | Marco, créditos de quem revisou e aviso, na hora de publicar |

As categorias e regras são da matriz. Não copiar de outro curso sem conferir no
documento.

### 2.6 Testar

1. Criar `tests/regressao-<curso>-<n>.test.ts` com os totais da matriz, os grupos
   de optativas e as ofertas.
2. Rodar `npm test` e `npm run build`. O build reprova se o pacote inicial passar
   de 420 KiB comprimidos. Se passar, carregar as ofertas do curso sob demanda,
   como Mecatrônica faz.
3. Importar o histórico real no aplicativo e comparar horas cumpridas e faltantes
   com os totais impressos nele.
4. Publicar no sandbox e pedir a revisão de alguém do curso antes de ir para a
   produção.

## 3. Modalidade das turmas

O Grade na Hora decide pelo campo `enquadramento` de cada turma.

| O texto contém | O que o Grade na Hora mostra | No Oásis |
|---|---|---|
| "presencial" | Ícone de prédio | Sem selo, com a sede |
| "ead" ou "remota" | Ícone de globo | Selo "Online", sem sede |
| "híbrida" | Os dois ícones | Selo "Híbrida", com a sede |

A sala `D-PTO` não quer dizer que a aula é online, porque aparece também em turma
presencial. A quantidade de aulas assíncronas é da disciplina. O PDF do Portal a
informa no cabeçalho, e o JSON do Grade na Hora tem o campo `creditos_assincronos`,
quase sempre vazio.

No Oásis a regra está em `src/domain/modalidade.ts`. Turma online não gera choque
de sede nem é cortada pelo filtro de sedes da Grade Mágica. O choque de horário
continua valendo.

## 4. Situação de Design (matriz 976)

Levantamento de dezembro de 2026.

Já está no Oásis a matriz 976 (2160h obrigatórias, 420h de optativas em dois
grupos, 300h de extensão, 2880h no total), a oferta 2026.2 vinda do PDF oficial e a
2026.1 vinda do Grade na Hora. O leitor de histórico funcionou sem mudança.

O que ainda falta

- PPC da matriz 976. Não foi encontrado na internet, então precisa ser pedido à
  coordenação do curso.
- Revisão por alguém do curso.
- Importar a tabela de equivalências 540 para 976, se o Oásis for atender a matriz
  antiga.
- Ofertas anteriores a 2026.1, que o Grade na Hora já não tem.

A página de instruções do departamento
(`https://utfpr.curitiba.br/dadin/?page_id=4309`) ainda descreve o currículo
anterior, com códigos `DI6xx` e 3435h. Serve para os contatos de estágio e de
atividades complementares, o formulário de entrega e as normas de TCC de novembro
de 2022. Não serve como fonte de matriz. A lista de projetos de extensão fica em
`?page_id=12` e a de docentes em `?page_id=3971`.

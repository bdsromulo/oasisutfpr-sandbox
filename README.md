# Oásis UTFPR

Plataforma para estudantes da UTFPR acompanharem sua situação
curricular, o que podem cursar e a grade do semestre. Hoje cobre 82
matrizes de 75 cursos em 13 câmpus, preservando as exigências próprias de cada uma.

| Câmpus | Cursos e matrizes |
| --- | --- |
| Apucarana | Engenharia Civil (35), Engenharia de Computação (32), Engenharia Elétrica (37), Engenharia Química (36), Engenharia Têxtil (34) |
| Campo Mourão | Ciência da Computação (84), Engenharia Civil (86), Engenharia Eletrônica (88), Engenharia Química (89), Licenciatura em Química (76) |
| Cornélio Procópio | Engenharia de Computação (173), Engenharia de Computação (191), Engenharia de Controle e Automação (179 e 88), Engenharia de Software (175), Engenharia Elétrica (178), Engenharia Eletrônica (172), Engenharia Mecânica (130), Licenciatura em Matemática (189), Tecnologia em Análise e Desenvolvimento de Sistemas (171) |
| Curitiba | Administração (967), Arquitetura e Urbanismo (961 e 867), Comunicação Organizacional (982), Design (976), Design Gráfico (970), Educação Física (945), Engenharia Ambiental e Sanitária (980), Engenharia Civil (960), Engenharia de Computação (962 e 844), Engenharia de Controle e Automação (978), Engenharia Elétrica (979), Engenharia Eletrônica (968), Engenharia Mecânica (985), Engenharia Mecatrônica (973 e 823), Licenciatura em Física (995), Licenciatura em Letras Inglês (963), Licenciatura em Matemática (959), Química (972), Química Ambiental (948), Sistemas de Informação (981 e 806), Tecnologia em Automação Industrial (977), Tecnologia em Radiologia (920) |
| Dois Vizinhos | Agronomia (66), Ciências Biológicas (61), Engenharia de Software (56), Engenharia Florestal (52) |
| Francisco Beltrão | Engenharia Química (37) |
| Guarapuava | Engenharia Civil (22), Engenharia Mecânica (27), Engenharia Mecatrônica (19) |
| Londrina | Ciência de Dados e Inteligência Artificial (74), Engenharia Ambiental e Sanitária (60), Engenharia Mecânica (63), Engenharia Química (73 e 62), Licenciatura em Química (70), Tecnologia em Alimentos (59) |
| Medianeira | Ciência da Computação (654), Engenharia de Alimentos (655), Engenharia Elétrica (656) |
| Pato Branco | Agronomia (639), Engenharia Civil (636), Engenharia de Computação (640), Engenharia Mecânica (642), Tecnologia em Análise e Desenvolvimento de Sistemas (638) |
| Ponta Grossa | Ciência da Computação (826), Engenharia de Bioprocessos e Biotecnologia (827 e 802), Engenharia de Produção (819), Engenharia Elétrica (820), Engenharia Mecânica (822), Engenharia Química (821) |
| Santa Helena | Ciência da Computação (11), Licenciatura em Ciências Biológicas (14) |
| Toledo | Engenharia de Computação (55), Engenharia Eletrônica (52), Tecnologia em Processos Químicos (58), Tecnologia em Sistemas para Internet (61) |

Princípios:

- **Local-first**: o histórico escolar do aluno é processado no navegador e nunca
  sai da máquina dele. Nenhum dado pessoal entra neste repositório.
- **Estático**: o site roda inteiro no GitHub Pages, sem backend. Os únicos dados
  servidos são os arquivos públicos de `data/`.
- **Erro alto > erro silencioso**: toda importação de dados passa por suítes de
  validação que recusam o arquivo se qualquer linha não for explicada.

> **Contribuindo com ajuda de IA?** Leia [`REPOSITORIO.md`](REPOSITORIO.md) — guia para
> agentes, incluindo o protocolo de que nenhuma LLM se credita em commits.
> Mexendo em interface? Siga também o [`docs/GUIA-INTERFACE.md`](docs/GUIA-INTERFACE.md).

## Como rodar

```
npm install
npm run dev    # desenvolvimento (http://localhost:5173/)
npm test       # testes (inclui parser de histórico com fixture sintética)
npm run build  # produção
```

O app é publicado automaticamente no GitHub Pages a cada push na main.

## Dois ambientes

O mesmo código é publicado em dois sites, cada um com seu repositório:

| Ambiente | Repositório | Site |
|---|---|---|
| Produção | `bdsromulo/Oasis-UTFPR` | https://oasisutfpr.com.br/ |
| Sandbox (beta de testes) | `bdsromulo/oasisutfpr-sandbox` | https://bdsromulo.github.io/oasisutfpr-sandbox/ |

O sandbox serve para validar versões novas sem tocar no site final, e a produção só
recebe o que já foi validado lá. O fluxo completo está em
[`REPOSITORIO.md`](REPOSITORIO.md) §7.

## Arquitetura em camadas

1. **Dados** (`data/` + `tools/`): JSONs públicos gerados dos documentos oficiais,
   com suítes de validação que recusam importação com qualquer linha não explicada.
2. **Domínio** (`src/domain/`): TypeScript puro e testável — extração posicional de
   texto (pdf.js), parser do Histórico Escolar → `PerfilAluno`, e o motor de regras
   (contadores por conjunto, pré-requisitos/equivalências, conflitos de grade).
3. **UI** (`src/ui/`): React + Tailwind. Telas de **Minha situação** (progresso em
   categorias derivadas da matriz),
   **Posso cursar** (elegíveis × oferta do semestre, com filtros) e **Grade**
   (montagem visual, conflitos de horário e de sede, relatório para a matrícula).

## Estado atual

Camada de dados (M1) pronta:

| Arquivo | Conteúdo | Fonte |
|---|---|---|
| `data/matriz-981.json` | Matriz de BSI, com estratos, humanidades, trilhas e extensão | Consulta Curso e Matriz Curricular (Portal do Aluno) |
| `data/turmas/2026-1.json` | 77 disciplinas, 177 turmas, 584 horários | PDF oficial de Turmas Abertas |
| `data/turmas/2025-2.json` | 85 disciplinas, 185 turmas | Backup do Grade na Hora (leitor secundário) |
| `data/eng-comp/matriz-844.json` | Matriz de Eng. Comp., com 270h de optativas, duas trilhas e sem extensão curricular | Consulta Curso e Matriz Curricular (Portal do Aluno) |
| `data/eng-comp/turmas/*.json` | Ofertas de Eng. Comp. de 2025.2 e 2026.1 | Backup do Grade na Hora e PDF oficial |
| `data/eng-eletronica/` | Matriz 968 e ofertas de Engenharia Eletrônica | Consulta oficial, Turmas Abertas e backups do Grade na Hora |
| `data/eng-controle/matriz-978.json` | Matriz 978, com cinco trilhas de formação de 135h | Consulta Curso e Matriz Curricular (Portal do Aluno) |
| `data/eng-controle/turmas/*.json` | Ofertas de Controle e Automação de 2025.2, 2026.1 e 2026.2 | Turmas Abertas e backups do Grade na Hora |
| `data/matriz-806.json` | Matriz antiga de BSI, com equivalências para a 981 | Consulta Curso e Matriz Curricular (Portal do Aluno) |
| `data/eng-mecatronica/matriz-973.json` e `matriz-823.json` | Matriz vigente e matriz antiga de Mecatrônica, com 264 equivalências entre elas | Consulta Curso e Matriz Curricular (Portal do Aluno) |
| `data/eng-mecatronica/turmas/*.json` | Ofertas de Mecatrônica de 2025.2, 2026.1 e 2026.2, compartilhadas pelas duas matrizes | Turmas Abertas e backups do Grade na Hora |
| `data/design/matriz-976.json` | Matriz de Design, com Optativas Gerais e de Projeto e extensão feita em atividades | Consulta Curso e Matriz Curricular (Portal do Aluno) |
| `data/design/turmas/*.json` | Ofertas de Design de 2026.1 e 2026.2 | Turmas Abertas e Grade na Hora |
| `data/design-grafico/matriz-970.json` | Matriz de Design Gráfico. As ofertas vêm de `data/ofertas/curitiba/*/217.json` | Consulta Curso e Matriz Curricular (Portal do Aluno) |
| `data/eng-mecanica/matriz-985.json` | Matriz de Engenharia Mecânica. As ofertas vêm de `data/ofertas/curitiba/*/253.json` | Consulta Curso e Matriz Curricular (Portal do Aluno) |
| `data/campo-mourao-eng-quimica/matriz-89.json` | Matriz de Engenharia Química de Campo Mourão. As ofertas vêm de `data/ofertas/campo-mourao/*/54.json` | Consulta Curso e Matriz Curricular (Portal do Aluno) |
| `data/campo-mourao-lic-quimica/matriz-76.json` | Matriz de 2018 da Licenciatura em Química de Campo Mourão. As ofertas vêm de `data/ofertas/campo-mourao/*/34.json` | Consulta Curso e Matriz Curricular (Portal do Aluno) |
| `data/reviews.json` | Avaliações de disciplinas e professores da comunidade, únicas e globais entre cursos | Google Forms → ingestão diária (`scripts/ingerir-reviews.ts`) |

## Pipeline de dados (1× por semestre)

```
# 1. Salve a página "Turmas Abertas" do Portal do Aluno como PDF
# 2. Gere o JSON canônico
python tools/parse_turmas_pdf.py "Turmas Abertas.pdf" 2026-2

# 3. Valide — a importação só vale com 0 erros
python tools/validate_turmas.py "Turmas Abertas.pdf" data/turmas/2026-2.json
# Valida a estrutura inclusive quando a oferta veio de backup HTML/JSON
python tools/validate_turmas_estrutura.py data/eng-comp/turmas/2025-2.json

# (matriz muda raramente; quando mudar:)
python tools/parse_matriz.py "Lista de Matérias Matriz Curricular.pdf"
python tools/validate_matriz.py
# Validador específico da matriz 978 e sua árvore de trilhas
python tools/validate_matriz_978.py
# Validador específico da matriz 976 (Design)
python tools/validate_matriz_976.py
# Validador específico da matriz 970 (Design Gráfico)
python tools/validate_matriz_970.py
# Validadores das matrizes 985 (Mecânica), 89 e 76 (Campo Mourão)
python tools/validate_matriz_985.py
python tools/validate_matriz_89.py
python tools/validate_matriz_76.py
```

Leitor secundário (contingência): `tools/parse_gnh.py` converte o backup do
[Grade na Hora](https://gradenahora.com.br/) para o mesmo schema.

As regras de validação (R1–R7 para turmas, M1–M7 para a matriz) estão documentadas
nos próprios scripts, incluindo as anomalias conhecidas da fonte — p. ex., o portal
imprime os horários N vezes quando a turma tem N professores, e turmas "Sem Reserva"
podem vir com lista de prioridades apesar da definição oficial dizer o contrário.

Requisitos das ferramentas: Python 3 + `pdfplumber`.

## Roadmap

- **Consolidação multicurso** — ampliar testes de interface e manter auditada a
  ligação entre ofertas externas, equivalências e categorias das matrizes.
- **Atualização semestral** — importar e homologar as ofertas oficiais de cada curso.

A primeira versão das avaliações de disciplinas e professores esteve no ar de agosto a
dezembro de 2026 e saiu da interface para ser repensada. O registro está em
`docs/arquivo/reviews-v1.md`.

## Licença

Copyright (C) 2026 Rômulo Silva

- **Código**: [GNU Affero General Public License v3.0](LICENSE) (`AGPL-3.0-only`).
  Vale para `src/`, `tools/`, `scripts/`, `tests/`, os arquivos de configuração e os
  textos da interface que estão dentro do código.
- **Textos e documentação**: [CC BY-SA 4.0](LICENSE-CC-BY-SA-4.0.txt). Vale para este
  README, os demais arquivos Markdown da raiz e a pasta `docs/`.

O código tem termos adicionais no arquivo [NOTICE](NOTICE), previstos na seção 7 da AGPL.
Quem redistribuir o Oásis ou uma versão dele precisa mostrar na interface o crédito
"Baseado no Oásis UTFPR, criado por Rômulo Silva", com link para este repositório.

As duas permitem usar, modificar e redistribuir, inclusive com fim comercial, desde que
o crédito e a mesma licença sejam mantidos. Quem modificar o código e oferecer o
resultado pela internet também precisa oferecer o código-fonte modificado aos usuários.

Ficam fora das duas licenças:

- os dados e documentos de origem da UTFPR, incluindo o que deriva deles em `data/`
- as avaliações da comunidade em `data/reviews.json`
- o nome e a marca da UTFPR, e o nome e os ícones do Oásis
- a foto em `public/creditos/` e as capturas de tela em `public/ajuda/`
- materiais de terceiros, que seguem as próprias licenças, como as dependências do npm
  e a skill em `.claude/skills/i-have-adhd/` (MIT)

## Aviso

Projeto independente, feito por aluno. Não é um sistema oficial da UTFPR.
Confira sempre os dados no Portal do Aluno antes de efetivar a matrícula.

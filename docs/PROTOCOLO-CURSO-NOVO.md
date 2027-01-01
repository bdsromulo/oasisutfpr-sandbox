# Protocolo de curso novo

Obrigatório para qualquer agente ou pessoa que inclua um curso ou uma matriz no Oásis, venha
ela do dono, de um aluno pelo formulário ou da coleta do câmpus. A Consulta de Matriz do Portal
do Aluno continua sendo a fonte dos dados. As fontes deste protocolo servem para conferir o que
foi lido, tirar dúvidas e saber com quem falar.

O resultado de cada curso fica registrado em `docs/FONTES-CURSOS.md`.

## 0. Pôr o curso no código

Curso novo não precisa de pasta, validador nem perfil de coluna próprios.

1. Gere a matriz com `tools/parse_matriz_tabela.py` em `data/matrizes/<câmpus>/matriz-<n>.json`.
   O PDF precisa ser o A3 com texto. Leitura recusada quase sempre quer dizer página cortada.
2. Acrescente a linha do curso em `src/domain/cursosDosCampus.ts`.
3. Rode `tools/validate_matrizes_campus.py`. O que a fonte publicar fora da regra entra em
   `AUDITADAS` com o motivo, depois de conferido na célula do PDF.
4. Rode `npx vitest run`. `tests/cursos-dos-campus.test.ts` compara a linha com a matriz.
5. Rode `node scripts/gerar-codigos-conhecidos.mjs`, que alimenta o leitor de histórico.

O curso novo já nasce com a avaliação da comunidade aberta. Rode `npm run indice-global` e
versione `data/indice-global.json`.

## 1. Buscar as fontes

Comece pela ferramenta, que lista os documentos do curso, os e-mails da DIRGRAD do câmpus e as
resoluções do COGEP:

```
python tools/fontes_curso.py campo-mourao --curso "engenharia química"
```

Depois complete à mão. Procure cada item e anote também o que não achou:

- [ ] PPC da matriz que está entrando, e o da matriz vizinha (anterior ou seguinte)
- [ ] Projeto de abertura do curso, quando não houver PPC publicado
- [ ] Resoluções do COGEP que criaram ou alteraram o curso (abra o texto no SEI, a lista só traz o assunto)
- [ ] Portal próprio do departamento ou do curso, fora do `utfpr.edu.br` (o DAMEC usa `utfpr.curitiba.br/damec`)
- [ ] Matriz gráfica, ementário e tabela de equivalências ou de migração
- [ ] Regulamentos de estágio, TCC, atividades complementares e extensão
- [ ] Portal antigo (`antigo.utfpr.edu.br`) e uma busca na web com nome do curso, câmpus e número da matriz

Confira sempre o câmpus, o número da matriz e o ano do documento. PPC de outro câmpus ou de
outra matriz não valida nada, só ajuda a entender a estrutura.

## 2. Levantar os contatos

- [ ] Coordenação do curso, com nome, e-mail funcional e telefone do setor
- [ ] Departamento do curso e chefia, quando publicada
- [ ] Departamentos das áreas que ofertam matérias ao curso (matemática, física, química, humanidades)
- [ ] DIRGRAD e secretaria acadêmica do câmpus

Regras de registro:

- Só vale contato lido em página oficial. E-mail deduzido pelo padrão do endereço não entra.
- Prefira o e-mail do setor, que não muda quando troca a pessoa. Anote a data da consulta.
- O repositório é público. Celular pessoal não entra, mesmo que a página da UTFPR mostre.
- Escrever para uma coordenação é decisão do dono. O agente prepara o texto e não envia.

## 3. Validar a matriz contra as fontes

- [ ] Carga horária total igual à do PPC ou da resolução que aprovou a matriz
- [ ] Divisão entre obrigatórias, optativas, extensão, estágio, TCC e atividades complementares
- [ ] Matérias obrigatórias com o mesmo nome, código e período
- [ ] Optativas criadas por resolução posterior presentes, com a carga e o grupo certos
- [ ] Pré-requisitos alterados por resolução já refletidos
- [ ] Equivalências comparadas com a tabela do PPC, se houver
- [ ] Matriz antiga ou atual, e qual é a outra

Quando houver diferença:

1. Releia o PDF do Portal do Aluno para descartar erro do parser.
2. Veja a data de cada documento. Resolução posterior ao PPC prevalece sobre ele.
3. Continuando a diferença, mantenha o dado do Portal do Aluno e registre a divergência em
   `docs/FONTES-CURSOS.md`. Correção de vivência entra na camada de anotações.
4. Se a dúvida muda a conta de muitos alunos, avise o dono e deixe pronta a pergunta para a
   coordenação.

Equivalência de PPC entre duas matrizes é regra de migração. Ela não entra sozinha como
equivalência de matrícula.

## 4. Guardar e registrar

- [ ] Copiar os documentos para `Fontes oficiais/`, dentro da pasta do curso no acervo do Drive. Eles não entram no repositório
- [ ] Preencher a seção do curso em `docs/FONTES-CURSOS.md` com fontes, conferências, divergências, o que não foi achado e contatos
- [ ] Anotar no validador da matriz os fatos novos que ele passou a cobrar

O curso só é dado como pronto com esta seção preenchida, mesmo que a resposta de algum item seja
"não encontrado".

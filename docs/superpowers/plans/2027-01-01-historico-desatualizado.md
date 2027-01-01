# Aviso de histórico desatualizado (TASK-124)

Pedido do dono em 01/01/2027. O Oásis compara a data do histórico guardado com o calendário da UTFPR e avisa quando ele ficou para trás.

## Quando avisa

O histórico muda em dois momentos, e cada um é um marco.

| Marco | Histórico que recebe o aviso | O aviso aparece a partir de |
|---|---|---|
| Fim do semestre | emitido até o último dia em que a coordenação processa os diários | dia seguinte a esse prazo |
| Fim da matrícula | emitido até o último dia da inclusão | primeiro dia de aula |

O pedido citava 30 de novembro como corte do fim do semestre. O calendário oficial mostra que as aulas de 2026.2 foram até 19/12 e os diários até 23/12. Um histórico de 5 de dezembro ainda não tem as notas, por isso o corte é o prazo dos diários.

Datas em uso, conferidas em 01/01/2027.

| Marco | Câmpus | Em dia se emitido a partir de | Avisa a partir de |
|---|---|---|---|
| Fim de 2026.2 | todos | 24/12/2026 | 24/12/2026 |
| Matrícula de 2027.1 | Curitiba | 06/03/2027 | 08/03/2027 |
| Matrícula de 2027.1 | Dois Vizinhos e Francisco Beltrão | 06/03/2027 | 09/03/2027 |
| Matrícula de 2027.1 | Cornélio Procópio | 07/03/2027 | 09/03/2027 |
| Matrícula de 2027.1 | demais | 08/03/2027 | 09/03/2027 |
| Fim de 2027.1 | todos | 11/07/2027 | 11/07/2027 |
| Matrícula de 2027.2 | Curitiba | 09/08/2027 | 09/08/2027 |
| Matrícula de 2027.2 | demais | 10/08/2027 | 10/08/2027 |
| Fim de 2027.2 | todos | 18/12/2027 | 18/12/2027 |

O cronograma de matrícula de 2027.2 ainda não saiu. Até sair, o corte é o início das aulas.

Só o marco mais recente conta. Quem pulou dois recebe um aviso.

## De onde vem a data

1. Data de emissão impressa no histórico. O leitor já a guardava, então o aviso vale para quem importou antes desta versão. Um PDF antigo carregado hoje continua antigo.
2. Sem ela, o dia em que o PDF foi importado, guardado a partir de agora em `importadoEm`.
3. Sem nenhuma das duas, o semestre das matérias em curso. Se ele já fechou, avisa.

## A janela

- **Atualizar histórico** abre a escolha do PDF ali mesmo. O novo entra com Desfazer por 8 segundos. Um PDF que também é antigo é recusado com a data dele.
- **Não sei atualizar meu histórico** abre o passo a passo do Portal, com um quarto passo que mostra o caminho dentro do Oásis e um botão para Configurações.
- **Continuar mesmo assim** cala o aviso daquele marco por 15 dias. O fim do semestre vem dois meses antes da matrícula, e um aviso único sumiria antes de a pessoa planejar.

Ela espera o tutorial da primeira entrada, a ficha aberta e as outras janelas. Não aparece no Modo Livre nem nos cursos que só têm turmas.

## Alternativas descartadas

- **Datas iguais para todos os câmpus.** Mais simples, e erraria a matrícula em até três dias.
- **Buscar o calendário no site da UTFPR na hora.** O site é estático, e os calendários são PDFs zipados de formato variável.

## Manutenção

As datas ficam em `data/calendario-academico.json`. O teste `tests/historico-desatualizado.test.ts` falha na virada de semestre se faltarem as do semestre novo.

No sandbox, `?hoje=2027-03-10` no endereço simula a data. Não funciona em produção.

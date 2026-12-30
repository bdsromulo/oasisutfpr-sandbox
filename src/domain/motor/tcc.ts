import type { Matriz } from "../tipos";

const TCC = /conclus[aã]o de curso|^tcc/i;

/**
 * TCC 2 → TCC 1 do curso. Onze matrizes imprimem os dois sem pré-requisito, e o plano punha
 * o TCC 2 antes. O PPC da 968 declara o TCC 1 como pré-requisito do TCC 2, e a ordem vale
 * nos demais cursos pelo próprio nome das matérias. O dado da matriz não é alterado.
 */
export function tccAnterior(matriz: Matriz): Map<string, string> {
  const tccs = matriz.disciplinas.filter((d) => TCC.test(d.nome));
  const primeiro = tccs.find((d) => /(1|\bI)$/.test(d.nome.trim()));
  const segundo = tccs.find((d) => /(2|\bII)$/i.test(d.nome.trim()));
  return new Map(primeiro && segundo ? [[segundo.codigo, primeiro.codigo]] : []);
}

// A grade que fica aberta quando o semestre do planejamento muda.
import type { SelecaoTurma } from "../domain/tipos";

type Cestas = Record<string, Record<string, SelecaoTurma[]>>;

export interface GradeAberta {
  grade: string;
  selecao: SelecaoTurma[];
}

/** A grade de mesmo nome no semestre, ou a primeira dele. */
export function gradeDoSemestre(cestas: Cestas, semestre: string, grade: string): GradeAberta {
  const doSemestre = cestas[semestre] ?? {};
  const aberta = grade in doSemestre ? grade : (Object.keys(doSemestre)[0] ?? "A");
  return { grade: aberta, selecao: doSemestre[aberta] ?? [] };
}

/**
 * A grade que vale depois de uma mudança na tela. O histórico de outro curso pode levar a outro semestre
 * sem trocar as turmas abertas, e gravá-las ali apagaria a grade guardada naquele semestre.
 */
export function gradeAposMudanca(
  antes: { semestre: string; selecao: SelecaoTurma[] },
  agora: GradeAberta & { semestre: string },
  cestas: Cestas,
): GradeAberta {
  const soOSemestre = antes.semestre !== agora.semestre && antes.selecao === agora.selecao;
  return soOSemestre
    ? gradeDoSemestre(cestas, agora.semestre, agora.grade)
    : { grade: agora.grade, selecao: agora.selecao };
}

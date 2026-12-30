// A grade aberta quando o semestre muda sem a pessoa trocar as turmas (BUG-29).
import { describe, expect, it } from "vitest";
import { gradeAposMudanca, gradeDoSemestre } from "../src/ui/gradeDoSemestre";

const turma = (codDisciplina: string) => ({ codDisciplina, codTurma: "S11" });
const antiga = [turma("ICSA30")];
const guardada = [turma("ICSB30")];
const cestas = { "2026-1": { A: antiga }, "2027-1": { A: guardada, B: [] }, "2026-2": { B: guardada } };

describe("gradeDoSemestre", () => {
  it("abre a de mesmo nome, ou a primeira que existir", () => {
    expect(gradeDoSemestre(cestas, "2027-1", "B")).toEqual({ grade: "B", selecao: [] });
    expect(gradeDoSemestre(cestas, "2026-2", "A")).toEqual({ grade: "B", selecao: guardada });
    expect(gradeDoSemestre(cestas, "2025-1", "C")).toEqual({ grade: "A", selecao: [] });
  });
});

describe("gradeAposMudanca", () => {
  const antes = { semestre: "2026-1", selecao: antiga };

  it("o histórico que leva a outro semestre abre a grade guardada nele", () => {
    const agora = gradeAposMudanca(antes, { semestre: "2027-1", grade: "A", selecao: antiga }, cestas);
    expect(agora).toEqual({ grade: "A", selecao: guardada });
    expect(agora.selecao).toBe(guardada);
  });

  it("vale a turma que a pessoa escolheu, no mesmo semestre ou junto com a troca", () => {
    const escolha = [turma("ICSO30")];
    for (const semestre of ["2026-1", "2027-1"]) {
      expect(gradeAposMudanca(antes, { semestre, grade: "A", selecao: escolha }, cestas)).toEqual({ grade: "A", selecao: escolha });
    }
    expect(gradeAposMudanca(antes, { semestre: "2026-1", grade: "A", selecao: antiga }, cestas).selecao).toBe(antiga);
  });
});

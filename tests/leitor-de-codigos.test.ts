// O leitor do histórico reconhece todo código que existe nas matrizes (TASK-116). Código
// não lido some das cursadas e das faltantes em silêncio, e o painel cobra o que já foi feito.
import "./comOfertas";
import { describe, expect, it } from "vitest";
import { ehEnade } from "../src/domain/cursos";
import { CURSOS, semestresReaisDoCurso } from "../src/domain/dadosCurso";
import { parseHistorico } from "../src/domain/historico/parser";

describe("leitor do histórico contra os códigos do curso", () => {
  it.each(CURSOS.map((c) => [c.id, c] as const))("%s", (_id, c) => {
    const { matriz } = c;
    const materias = matriz.disciplinas.filter((d) => !ehEnade(d.codigo));
    // turma de verdade, porque o formato dela muda de câmpus para câmpus
    const turmas = semestresReaisDoCurso(c).flatMap((s) => c.ofertas[s].disciplinas.flatMap((d) => d.turmas.map((t) => t.codigo)));
    const turma = (i: number) => turmas[(i * 7) % turmas.length] ?? "S11";
    const nome = (d: { nome: string }) => d.nome.replace(/\s+/g, " ");
    const perfil = parseHistorico([
      "Aluno: 0000000 - ALUNO FICTÍCIO Identidade-UF: 0-PR",
      `Curso: ${matriz.curso.match(/\((\d+)\)/)?.[1] ?? 0} - Curso Período: 5`,
      `Turno: Integral Matriz: ${matriz.matriz} - Matriz Situação: Regular`,
      "Disciplinas Obrigatórias Cursadas",
      ...materias.map((d, i) => `${d.periodo || 1} ${d.codigo} ${nome(d)} ${turma(i)} R 4 ${d.horas.total} 0 9,0 93,6 2 2024 Aprovado Por Nota/Frequência`),
      "Disciplinas Matriculadas - 2026/2",
      "Código Disciplina Turma Situação",
      ...materias.map((d, i) => `${d.codigo} ${nome(d)} ${turma(i)} Cursando`),
      "Disciplinas Obrigatórias Faltantes",
      "Semestre na Matriz Código Disciplina",
      ...materias.map((d) => `${d.periodo || 1} ${d.codigo} ${nome(d)}`),
    ]);
    const perdidos = (lidos: string[]) => materias.map((d) => d.codigo).filter((k) => !lidos.includes(k));
    expect(perdidos(perfil.obrigatoriasFaltantes.map((f) => f.codigo)), "faltantes").toEqual([]);
    expect(perdidos(perfil.matriculadas.map((x) => x.codigo)), "matriculadas").toEqual([]);
    expect(perdidos(perfil.cursadas.filter((x) => x.situacao === "aprovado").map((x) => x.codigo)), "cursadas").toEqual([]);
    const cht = new Map(perfil.cursadas.map((x) => [x.codigo, x.cht]));
    expect(materias.filter((d) => cht.get(d.codigo) !== d.horas.total).map((d) => [d.codigo, cht.get(d.codigo), d.horas.total]), "horas").toEqual([]);
  });
});

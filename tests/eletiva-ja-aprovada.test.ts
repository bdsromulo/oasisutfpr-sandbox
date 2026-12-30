// Eletiva de fora da matriz que o aluno já fez (BUG-31). O mapa de identidade só conhece
// os códigos da matriz, e a matéria aprovada continuava na lista como liberada. Achado com
// históricos da 967, da 867 e da 844 na varredura de 30/12/2026.
import { describe, expect, it } from "vitest";
import { listarElegiveis } from "../src/domain/motor/elegiveis";
import { bsi, perfilBsi } from "./perfilDeAjuste";
import type { OfertaSemestre } from "../src/domain/tipos";

const turma = { codigo: "S11", enquadramento: "Presencial", vagas_total: 40, vagas_calouros: 0, reserva: "", prioridade_cursos: [], professores_raw: "", optativa_matrizes: [], optativa: false,
  horarios: [{ dia: 2, turno: "N" as const, aula: 1, sala: null, sede: "" as const }] };
const oferta: OfertaSemestre = {
  curso: "Sistemas de Informação", semestre: "2026-2", fonte: "teste",
  disciplinas: [{ codigo: "ZZ70X", nome: "Matéria Fora Da Matriz", aulas_semanais_presenciais: 4, aulas_semanais_assincronas: 0, horas_semestrais_extensionistas: 0, turmas: [turma] }],
};
const eletiva = (presumida?: boolean) => ({ ...perfilBsi().cursadas[0], codigo: "ZZ70X", presumida });
const naLista = (perfil: ReturnType<typeof perfilBsi>, incluirConcluidas = false) =>
  listarElegiveis(perfil, bsi, oferta, { incluirConcluidas }).filter((e) => e.disciplina.codigo === "ZZ70X");

describe("eletiva de fora da matriz já aprovada", () => {
  const feita = perfilBsi({ cursadas: [eletiva()], aprovadas: new Set(["ZZ70X"]) });

  it("sai da lista do que dá para cursar", () => {
    expect(naLista(feita)).toEqual([]);
    expect(naLista(perfilBsi())).toHaveLength(1);
  });

  it("volta marcada como concluída quando a pessoa pede para ver as cursadas", () => {
    expect(naLista(feita, true)).toMatchObject([{ conclusao: "concluida" }]);
  });

  it("aparece como presumida quando está em curso e conta no plano", () => {
    const emCurso = perfilBsi({ cursadas: [eletiva(true)], aprovadas: new Set(["ZZ70X"]) });
    expect(naLista(emCurso)).toEqual([]);
    expect(naLista(emCurso, true)).toMatchObject([{ conclusao: "presumida" }]);
  });
});

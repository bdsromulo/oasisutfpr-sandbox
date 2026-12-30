// Grupos em que o PPC manda ficar numa área só (TASK-116). A Trilha de Formação Complementar
// da 979 pede três matérias de uma das quatro áreas. Na 88 de Campo Mourão o 8º período segue
// uma única trilha, e as matérias dele pedem as duas do 7º da mesma trilha.
import "./comOfertas";
import { describe, expect, it } from "vitest";
import { CURSOS, semestresReaisDoCurso } from "../src/domain/dadosCurso";
import { gerarSugestaoGrade } from "../src/domain/motor/grade-magica";
import { simularFormatura } from "../src/domain/motor/simuladorFormatura";
import type { PerfilAluno } from "../src/domain/tipos";

const curso = (id: string) => CURSOS.find((c) => c.id === id)!;
const ELETRICA = curso("curitiba-251-m979");
const ELETRONICA_CM = curso("campo-mourao-31-m88");
const AREAS_979 = [1150, 1151, 1152, 1153];
const SETIMO = [666, 667, 668];
const OITAVO = [674, 675, 676];

const ofertasDe = (c: typeof ELETRICA) => semestresReaisDoCurso(c).map((s) => c.ofertas[s]);

/** Tem tudo aprovado, menos as optativas. `feitas` são as optativas já cursadas. */
function quaseFormado(c: typeof ELETRICA, feitas: string[] = []): PerfilAluno {
  const { matriz } = c;
  const obrigatorias = matriz.disciplinas.filter((d) => d.conjunto === null);
  const ja = matriz.disciplinas.filter((d) => feitas.includes(d.codigo));
  const linha = (total: number, aprovada: number) => ({ total, aprovada, faltante: total - aprovada, cursada: aprovada, aprovadaTotal: aprovada });
  return {
    nome: "ALUNO FICTÍCIO", matricula: "0000000", curso: matriz.curso, matriz: matriz.matriz, periodo: 8,
    coefAbsoluto: 0.8, coefNormalizado: 0.8, ingresso: "2023/1",
    cursadas: ja.map((d) => ({ codigo: d.codigo, nome: d.nome, cht: d.horas.total, media: 8, situacao: "aprovado", ano: 2026, semestre: 1 })) as PerfilAluno["cursadas"],
    aprovadas: new Set([...obrigatorias, ...ja].map((d) => d.codigo)),
    matriculadas: [], dependencias: [], avisos: [], obrigatoriasFaltantes: [],
    resumoConjuntos: Object.entries(matriz.conjuntos).filter(([, g]) => !g.pai && g.ch).map(([k, g]) => {
      const h = ja.filter((d) => String(d.conjunto) === k || String(matriz.conjuntos[String(d.conjunto)]?.pai) === k).reduce((t, d) => t + d.horas.total, 0);
      return { conjunto: k, nome: g.nome, chObrigatoria: g.ch, chCursadaAprovada: h, chFaltante: Math.max(0, g.ch - h), chValidada: 0 };
    }),
    eletivas: null, extensao: null,
    resumoGeral: { obrigatorias: linha(matriz.cargas.obrigatorias, matriz.cargas.obrigatorias), optativas: linha(600, 0), eletivas: linha(0, 0) },
  };
}

function areasDoPlano(c: typeof ELETRICA, perfil: PerfilAluno, ritmo: number, extra = {}) {
  const r = simularFormatura(perfil, c.matriz, ofertasDe(c), { ritmo, semestreInicial: "2027-1", horizonte: 20, ...extra });
  const porCodigo = new Map(c.matriz.disciplinas.map((d) => [d.codigo, d]));
  const plano = r.semestres.flatMap((s) => s.disciplinas).map((d) => porCodigo.get(d.codigo)).filter((d) => d !== undefined);
  const horas = (areas: number[]) => plano.filter((d) => areas.includes(d.conjunto!)).reduce((t, d) => t + d.horas.total, 0);
  return { formatura: r.semestreFormatura, codigos: plano.map((d) => d.codigo), usadas: (areas: number[]) => areas.filter((a) => horas([a]) > 0), horas };
}

describe("o plano fica numa área só quando o PPC manda", () => {
  it.each([2, 3, 4, 6])("979 fecha a trilha complementar numa área, em ritmo %i", (ritmo) => {
    const p = areasDoPlano(ELETRICA, quaseFormado(ELETRICA), ritmo);
    expect(p.formatura).not.toBeNull();
    expect(p.usadas(AREAS_979)).toHaveLength(1);
    expect(p.horas(AREAS_979)).toBeGreaterThanOrEqual(135);
  });

  it.each([["ELT76G", 1150], ["ELT7EA", 1151], ["ELT77H", 1152], ["ELT7FB", 1153]] as const)(
    "979 continua na área de %s",
    (codigo, area) => {
      const p = areasDoPlano(ELETRICA, quaseFormado(ELETRICA, [codigo]), 4);
      expect(p.formatura).not.toBeNull();
      expect(p.usadas(AREAS_979)).toEqual([area]);
    },
  );

  it("979 segue a área da matéria que o aluno pediu", () => {
    const p = areasDoPlano(ELETRICA, quaseFormado(ELETRICA), 4, { disciplinasFixadas: ["ELT77H"] });
    expect(p.codigos).toContain("ELT77H");
    expect(p.usadas(AREAS_979)).toEqual([1152]);
  });

  it.each([2, 4, 6])("88 de Campo Mourão segue uma trilha do 7º ao 8º, em ritmo %i", (ritmo) => {
    const p = areasDoPlano(ELETRONICA_CM, quaseFormado(ELETRONICA_CM), ritmo);
    expect(p.formatura).not.toBeNull();
    expect(p.horas(SETIMO)).toBe(120);
    expect(p.horas(OITAVO)).toBe(120);
    expect(p.usadas(OITAVO)).toHaveLength(1);
    expect(OITAVO.indexOf(p.usadas(OITAVO)[0])).toBe(SETIMO.indexOf(p.usadas(SETIMO)[0]));
  });

  it.each(["balanceado", "adiantar_maximo"] as const)("a sugestão de grade não mistura áreas (%s)", (estrategia) => {
    for (const c of [ELETRICA, ELETRONICA_CM]) {
      for (const oferta of ofertasDe(c)) {
        const selecao = gerarSugestaoGrade(quaseFormado(c), c.matriz, oferta, { estrategia, maxDisciplinas: 8 } as Parameters<typeof gerarSugestaoGrade>[3]);
        const areas = selecao.map((s) => c.matriz.disciplinas.find((d) => d.codigo === s.codDisciplina)?.conjunto);
        expect(new Set(areas.filter((a) => [...AREAS_979, ...OITAVO].includes(a!))).size).toBeLessThanOrEqual(1);
      }
    }
  });
});

// Auditoria do Simulador de Formatura de 30/12/2026. O plano recusava trilha possível,
// misturava áreas na 978, deixava para o fim as optativas exigidas e repetia matéria.
import "./comOfertas";
import { describe, expect, it } from "vitest";
import { descricaoDoCurso, ehTrilha, linhagem } from "../src/domain/cursos";
import { CURSOS, semestresReaisDoCurso } from "../src/domain/dadosCurso";
import { gerarSugestaoGrade } from "../src/domain/motor/grade-magica";
import { criarMapaIdentidade } from "../src/domain/motor/identidade";
import { simularFormatura } from "../src/domain/motor/simuladorFormatura";
import type { DisciplinaMatriz, PerfilAluno } from "../src/domain/tipos";

const curso = (matriz: number) => CURSOS.find((c) => c.matriz.matriz === matriz)!;
type Curso = ReturnType<typeof curso>;
const ofertasDe = (c: Curso) => semestresReaisDoCurso(c).map((s) => c.ofertas[s]);
const obrigatoriasAte = (c: Curso, periodo: number) =>
  c.matriz.disciplinas.filter((d) => d.conjunto === null && d.periodo <= periodo).map((d) => d.codigo);

function aluno(c: Curso, periodo: number, feitas: string[] = []): PerfilAluno {
  const { matriz } = c;
  const descricao = descricaoDoCurso(matriz);
  const ja = matriz.disciplinas.filter((d) => feitas.includes(d.codigo));
  const linha = (total: number) => ({ total, aprovada: 0, faltante: total, cursada: 0, aprovadaTotal: 0 });
  return {
    nome: "ALUNO FICTÍCIO", matricula: "0000000", curso: matriz.curso, matriz: matriz.matriz, periodo,
    coefAbsoluto: 0.8, coefNormalizado: 0.8, ingresso: "2024/1",
    cursadas: ja.map((d) => ({ codigo: d.codigo, nome: d.nome, cht: d.horas.total, media: 8, situacao: "aprovado", ano: 2026, semestre: 1 })) as PerfilAluno["cursadas"],
    aprovadas: new Set(feitas), matriculadas: [], dependencias: [], avisos: [], obrigatoriasFaltantes: [],
    resumoConjuntos: Object.entries(matriz.conjuntos).filter(([, g]) => g.ch).map(([k, g]) => {
      const h = ja.filter((d) => d.conjunto !== null && linhagem(descricao, d.conjunto).includes(Number(k))).reduce((t, d) => t + d.horas.total, 0);
      return { conjunto: k, nome: g.nome, chObrigatoria: g.ch, chCursadaAprovada: h, chFaltante: Math.max(0, g.ch - h), chValidada: 0 };
    }),
    eletivas: null, extensao: null,
    resumoGeral: { obrigatorias: linha(matriz.cargas.obrigatorias), optativas: linha(matriz.cargas.optativas), eletivas: linha(0) },
  };
}

function planeja(c: Curso, perfil: PerfilAluno, extra = {}) {
  const r = simularFormatura(perfil, c.matriz, ofertasDe(c), { ritmo: 5, semestreInicial: "2027-1", horizonte: 40, ...extra });
  const porCodigo = new Map(c.matriz.disciplinas.map((d) => [d.codigo, d]));
  const plano = r.semestres.flatMap((s, i) =>
    s.disciplinas.flatMap((d) => (porCodigo.has(d.codigo) ? [{ semestre: i + 1, d: porCodigo.get(d.codigo)! }] : [])),
  );
  return { r, plano, codigos: plano.map((p) => p.d.codigo) };
}
const horasEm = (lista: DisciplinaMatriz[], conjuntos: number[]) =>
  lista.reduce((t, d) => (conjuntos.includes(d.conjunto!) ? t + d.horas.total : t), 0);

describe("trilha pedida que depende de matéria optativa", () => {
  it("968 segue em Telecomunicações com quem já tem 120h nela", () => {
    const c = curso(968);
    const { r } = planeja(c, aluno(c, 9, [...obrigatoriasAte(c, 99), "ELTB1", "ELTB2"]), { trilhasAlvo: ["1181"] });
    expect(r.exclusoesImpossiveis).toEqual([]);
    expect(r.semestreFormatura).not.toBeNull();
    expect(r.trilhasFechadas.map((t) => t.conjunto)).toEqual([1181]);
  });

  // Alcance contado fora do motor: a matéria tem turma conhecida e os pré-requisitos dela também.
  const comTrilhas = CURSOS.filter((c) => descricaoDoCurso(c.matriz).agregadorTrilhas !== null);
  it.each(comTrilhas.map((c) => [c.id, c] as const))("%s só recusa a trilha que não fecha com as turmas conhecidas", (_, c) => {
    const { matriz } = c;
    const mapa = criarMapaIdentidade(matriz);
    const porCodigo = new Map(matriz.disciplinas.map((d) => [d.codigo, d]));
    const comTurma = new Set(ofertasDe(c).flatMap((o) => o.disciplinas.map((d) => mapa.canonicoDaOferta(d.codigo, d.nome))));
    const alcanca = (codigo: string, vistos: string[] = []): boolean => {
      const d = porCodigo.get(codigo);
      if (!d || vistos.includes(codigo) || (d.conjunto !== null && !comTurma.has(codigo))) return false;
      return d.prerequisitos.every((p) => /^Per/i.test(p) || alcanca(mapa.resolver(p), [...vistos, codigo]));
    };
    for (const [k, g] of Object.entries(matriz.conjuntos)) {
      if (!ehTrilha(descricaoDoCurso(matriz), k)) continue;
      const alcancaveis = horasEm(matriz.disciplinas.filter((d) => alcanca(d.codigo)), [Number(k)]);
      const { r } = planeja(c, aluno(c, 1), { trilhasAlvo: [k] });
      const recusada = r.exclusoesImpossiveis.some((x) => x.tipo === "trilha-alvo");
      expect({ trilha: g.nome, recusada }).toEqual({ trilha: g.nome, recusada: alcancaveis < g.ch });
      expect(r.semestreFormatura).not.toBeNull();
      if (!recusada) expect(r.trilhasFechadas.map((t) => String(t.conjunto))).toContain(k);
    }
  });

  it("a recusa diz quantas horas as turmas conhecidas somam", () => {
    const c = curso(968);
    const motivo = (trilha: string) => planeja(c, aluno(c, 1), { trilhasAlvo: [trilha] }).r.exclusoesImpossiveis[0].motivo;
    expect(motivo("1184")).toContain("240h das 300h");
    expect(motivo("1226")).toContain("nenhuma matéria dela apareceu nas turmas conhecidas");
  });
});

describe("978 fecha a trilha complementar numa área só", () => {
  const c = curso(978);
  const AREAS = [1146, 1147, 1148, 1149];

  it.each([2, 4, 6])("no simulador, em ritmo %i", (ritmo) => {
    const { plano } = planeja(c, aluno(c, 8, obrigatoriasAte(c, 7)), { ritmo });
    const horas = AREAS.map((a) => horasEm(plano.map((p) => p.d), [a])).filter((h) => h > 0);
    expect(horas).toHaveLength(1);
    expect(horas[0]).toBeGreaterThanOrEqual(135);
  });

  it("quem já fez matéria de duas áreas completa uma delas", () => {
    const feitas = ["ELT7CA", "ELT76E"];
    const { plano } = planeja(c, aluno(c, 9, [...obrigatoriasAte(c, 99), ...feitas]));
    const tudo = [...plano.map((p) => p.d), ...c.matriz.disciplinas.filter((d) => feitas.includes(d.codigo))];
    expect(horasEm(tudo, [1147])).toBeGreaterThanOrEqual(135);
    expect(horasEm(tudo, [1146])).toBe(45);
  });

  it.each(["balanceado", "adiantar_maximo"] as const)("na sugestão de grade (%s)", (estrategia) => {
    for (const oferta of ofertasDe(c)) {
      const selecao = gerarSugestaoGrade(aluno(c, 8, obrigatoriasAte(c, 7)), c.matriz, oferta, { estrategia, maxDisciplinas: 8 } as Parameters<typeof gerarSugestaoGrade>[3]);
      const areas = selecao.map((s) => c.matriz.disciplinas.find((d) => d.codigo === s.codDisciplina)?.conjunto);
      expect(new Set(areas.filter((a) => AREAS.includes(a!))).size).toBeLessThanOrEqual(1);
    }
  });

  it("a sugestão ainda oferece a área de quem já tem 135h espalhadas em duas", () => {
    const perfil = aluno(c, 9, [...obrigatoriasAte(c, 99), "ELT7CA", "ELT76E"]);
    const sugeridas = ofertasDe(c).flatMap((o) =>
      gerarSugestaoGrade(perfil, c.matriz, o, { estrategia: "adiantar_maximo", maxDisciplinas: 8 } as Parameters<typeof gerarSugestaoGrade>[3])
        .map((s) => c.matriz.disciplinas.find((d) => d.codigo === s.codDisciplina)?.conjunto),
    );
    expect(sugeridas).toContain(1147);
  });
});

describe("optativa exigida entra na época dela", () => {
  it.each([4, 5, 6])("819 faz um Projeto Interdisciplinar de cada, em ritmo %i", (ritmo) => {
    const c = curso(819);
    for (const perfil of [aluno(c, 1), aluno(c, 5, obrigatoriasAte(c, 4))]) {
      const { plano } = planeja(c, perfil, { ritmo });
      for (const g of [805, 806, 807]) expect(plano.filter((p) => p.d.conjunto === g)).toHaveLength(1);
    }
  });

  it("819 não termina em semestres de uma matéria só", () => {
    const c = curso(819);
    const { r } = planeja(c, aluno(c, 6, obrigatoriasAte(c, 5)));
    expect(r.semestres.filter((s) => s.materias === 1).length).toBeLessThanOrEqual(1);
  });

  it("968 não deixa opção dos três primeiros períodos para a reta final", () => {
    const c = curso(968);
    const { r, plano } = planeja(c, aluno(c, 1));
    const doComeco = plano.filter((p) => p.d.periodo <= 3 && p.d.conjunto !== null && linhagem(descricaoDoCurso(c.matriz), p.d.conjunto).some((k) => descricaoDoCurso(c.matriz).gruposOpcao!.includes(k)));
    expect(doComeco.length).toBeGreaterThan(5);
    for (const p of doComeco) expect(p.semestre).toBeLessThanOrEqual(r.semestres.length / 2);
  });
});

describe("o plano não leva optativa que daria para cortar", () => {
  // Fechar 120h com matérias de 45h e 90h passa do mínimo, e tudo bem. O erro é sobrar
  // matéria inteira, que sai do plano sem abrir nenhuma exigência.
  it.each([962, 654, 802, 827])("matriz %i", (matriz) => {
    const c = curso(matriz);
    const descricao = descricaoDoCurso(c.matriz);
    const mapa = criarMapaIdentidade(c.matriz);
    const feitas = obrigatoriasAte(c, 99);
    const dentro = (conjunto: number | null, k: string): boolean =>
      conjunto !== null && (String(conjunto) === k || dentro(Number(c.matriz.conjuntos[String(conjunto)]?.pai ?? 0) || null, k));
    for (const ritmo of [4, 5, 6]) {
      let plano = planeja(c, aluno(c, 9, feitas), { ritmo }).plano.map((p) => p.d);
      const horas = (lista: DisciplinaMatriz[], k: string) =>
        lista.reduce((t, d) => (dentro(d.conjunto, k) ? t + d.horas.total : t), 0);
      const fecha = (lista: DisciplinaMatriz[]) =>
        Object.entries(c.matriz.conjuntos).every(([k, g]) => g.pai != null || horas(lista, k) >= (g.ch ?? 0)) &&
        (descricao.agregadorTrilhas === null ||
          Object.entries(c.matriz.conjuntos).filter(([k, g]) => ehTrilha(descricao, k) && horas(lista, k) >= g.ch).length >= descricao.trilhasExigidas);
      expect(fecha(plano)).toBe(true);
      const sobram: string[] = [];
      for (const d of [...plano].reverse()) {
        const sem = plano.filter((x) => x !== d);
        if (d.conjunto === null || !fecha(sem) || sem.some((x) => x.prerequisitos.some((p) => mapa.resolver(p) === d.codigo))) continue;
        plano = sem;
        sobram.push(d.codigo);
      }
      expect({ ritmo, sobram: sobram.length <= 1 ? [] : sobram }).toEqual({ ritmo, sobram: [] });
    }
  });
});

describe("TCC 2 só depois do TCC 1", () => {
  // As matrizes destes cursos não declaram o pré-requisito. O PPC da 968 declara.
  const PARES = [
    [968, "ELE91", "ELE92"], [806, "CSX40", "CSX41"], [976, "DIN77A", "DIN78A"], [967, "GEE77A", "GEE78A"],
    [89, "EQM7004", "EQM8007"], [172, "EL003", "EL004"], [56, "TC17SW", "TC18SW"], [62, "TCCEQ2", "TCCEQ3"],
    [73, "TCCEQ2", "TCCEQ3"], [654, "COM1037", "TCOM1"], [822, "MEC68G", "MEC69A"],
  ] as const;
  it.each(PARES)("matriz %i, %s antes de %s", (matriz, primeiro, segundo) => {
    const c = curso(matriz);
    for (const ritmo of [4, 5, 6]) {
      for (const perfil of [aluno(c, 1), aluno(c, 9, obrigatoriasAte(c, 6))]) {
        const { r, plano } = planeja(c, perfil, { ritmo });
        const semestre = (codigo: string) => plano.find((p) => p.d.codigo === codigo)!.semestre;
        expect(r.semestreFormatura).not.toBeNull();
        expect(semestre(primeiro)).toBeLessThan(semestre(segundo));
      }
    }
  });

  it("a sugestão de grade não oferece o TCC 2 a quem ainda deve o TCC 1", () => {
    for (const [matriz, primeiro, segundo] of PARES) {
      const c = curso(matriz);
      const feitas = c.matriz.disciplinas.map((d) => d.codigo).filter((x) => x !== primeiro && x !== segundo);
      for (const oferta of ofertasDe(c)) {
        const mapa = criarMapaIdentidade(c.matriz);
        const sugeridas = gerarSugestaoGrade(aluno(c, 10, feitas), c.matriz, oferta, { estrategia: "adiantar_maximo", maxDisciplinas: 8 } as Parameters<typeof gerarSugestaoGrade>[3])
          .map((s) => mapa.canonicoDaOferta(s.codDisciplina, oferta.disciplinas.find((d) => d.codigo === s.codDisciplina)?.nome));
        expect(sugeridas).not.toContain(segundo);
      }
    }
  });
});

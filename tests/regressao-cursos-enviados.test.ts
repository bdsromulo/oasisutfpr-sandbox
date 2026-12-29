import { createElement, isValidElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import "./comOfertas";
import { CURSOS_MAPEADOS } from "../src/domain/catalogo";
import { carregarCargasDoCampus } from "../src/domain/cargasDoCampus";
import { chextCreditavel, descricaoDoCurso, ehGrupoOpcao, categoriaSimples } from "../src/domain/cursos";
import {
  dadosDoCursoPorMatriz,
  ENG_MECANICA,
  ENG_QUIMICA_CM,
  LIC_QUIMICA_CM,
  semestresReaisDoCurso,
  type DadosCurso,
} from "../src/domain/dadosCurso";
import { resumoDaMateria } from "../src/domain/feedback/contexto";
import { listarElegiveis } from "../src/domain/motor/elegiveis";
import { montarPainel, progressoGlobalDoCurso } from "../src/domain/motor/situacao";
import { simularFormatura } from "../src/domain/motor/simuladorFormatura";
import type { PerfilAluno } from "../src/domain/tipos";
import { ProvedorFicha } from "../src/ui/feedback/abrirFicha";
import { TelaCatalogo } from "../src/ui/telas/Catalogo";
import { renderizarTextoComCodigos } from "../src/ui/telas/Situacao";

/**
 * Rede de proteção das matrizes 985, 89 e 76 (TASK-114), enviadas por alunos pelo site.
 * Os alunos daqui são fictícios. Cada um cumpriu as obrigatórias até `ate`.
 */
function perfil(curso: DadosCurso, codigoCurso: string, ate: number, conjuntos: Record<string, number>): PerfilAluno {
  const m = curso.matriz;
  const obrigatorias = m.disciplinas.filter((d) => d.conjunto === null && !d.codigo.startsWith("ENADE"));
  const feitas = obrigatorias.filter((d) => d.periodo! <= ate && d.modelo !== "Estágio");
  const horas = feitas.reduce((t, d) => t + d.horas.total, 0);
  const optativas = Object.values(conjuntos).reduce((t, h) => t + h, 0);
  return {
    nome: "ALUNO FICTÍCIO",
    matricula: "0000000",
    curso: codigoCurso,
    matriz: m.matriz,
    periodo: ate + 1,
    coefAbsoluto: 0.8,
    coefNormalizado: 0.7,
    ingresso: "1/2024",
    cursadas: [],
    aprovadas: new Set(feitas.map((d) => d.codigo)),
    matriculadas: [],
    obrigatoriasFaltantes: obrigatorias
      .filter((d) => !feitas.includes(d))
      .map((d) => ({ periodo: d.periodo!, codigo: d.codigo, nome: d.nome })),
    dependencias: [],
    resumoConjuntos: Object.entries(conjuntos).map(([c, h]) => ({
      conjunto: c,
      nome: m.conjuntos[c].nome,
      chObrigatoria: m.conjuntos[c].ch,
      chCursadaAprovada: h,
      chFaltante: Math.max(0, m.conjuntos[c].ch - h),
      chValidada: 0,
    })),
    eletivas: null,
    extensao: { chTotal: m.cargas.extensao, chCursada: 0, chFaltante: m.cargas.extensao },
    resumoGeral: {
      obrigatorias: { total: m.cargas.obrigatorias, cursada: horas, aprovada: horas, faltante: m.cargas.obrigatorias - horas, aprovadaTotal: horas },
      optativas: { total: m.cargas.optativas, cursada: optativas, aprovada: 0, faltante: m.cargas.optativas, aprovadaTotal: optativas },
      eletivas: { total: 0, aprovada: 0, faltante: 0 },
    },
    avisos: [],
  };
}

const simular = (p: PerfilAluno, c: DadosCurso) =>
  simularFormatura(p, c.matriz, Object.values(c.ofertas), { ritmo: 6, semestreInicial: "2027-1", horizonte: 20 });
const semestreDe = (sim: ReturnType<typeof simular>, codigo: string) =>
  sim.semestres.findIndex((s) => s.disciplinas.some((d) => d.codigo === codigo));

describe("reconhecimento do curso", () => {
  it("acha cada curso pela matriz e pelo código do histórico", () => {
    expect(dadosDoCursoPorMatriz(985, "253 - Eng Mecânica")).toBe(ENG_MECANICA);
    expect(dadosDoCursoPorMatriz(89, "54 - Engenharia Química")).toBe(ENG_QUIMICA_CM);
    expect(dadosDoCursoPorMatriz(76, "34 - Lic Química")).toBe(LIC_QUIMICA_CM);
  });

  it("não troca o curso quando outro câmpus usa o mesmo número de matriz", () => {
    expect(dadosDoCursoPorMatriz(89, "37 - Engenharia Química")).toBeNull();
    expect(dadosDoCursoPorMatriz(76, "49 - Eng. Controle/Automa")).toBeNull();
    // Sem o curso escrito, vale o número, como no check-in sem histórico.
    expect(dadosDoCursoPorMatriz(89)).toBe(ENG_QUIMICA_CM);
    expect(dadosDoCursoPorMatriz(981, "BSI")?.id).toBe("bsi-981");
  });

  it("deixa a Licenciatura fora da escolha à mão, porque a matriz 76 é a antiga", () => {
    expect(CURSOS_MAPEADOS["curitiba-253"]).toBe("eng-mecanica");
    expect(CURSOS_MAPEADOS["campo-mourao-54"]).toBe("campo-mourao-eng-quimica");
    expect(CURSOS_MAPEADOS["campo-mourao-34"]).toBeUndefined();
  });
});

describe("ofertas", () => {
  it.each([ENG_MECANICA, ENG_QUIMICA_CM, LIC_QUIMICA_CM])("$rotulo tem os três semestres com turmas", (curso) => {
    expect(semestresReaisDoCurso(curso)).toEqual(["2026-2", "2026-1", "2025-2"]);
    for (const oferta of Object.values(curso.ofertas)) expect(oferta.disciplinas.length).toBeGreaterThan(30);
  });

  it("fora de Curitiba não há sede, e cada aula aparece uma vez por turma", () => {
    for (const curso of [ENG_QUIMICA_CM, LIC_QUIMICA_CM]) {
      for (const t of Object.values(curso.ofertas).flatMap((o) => o.disciplinas).flatMap((d) => d.turmas)) {
        const slots = t.horarios.map((h) => `${h.dia}${h.turno}${h.aula}`);
        expect(new Set(slots).size).toBe(slots.length);
        expect(t.horarios.every((h) => h.sede === "")).toBe(true);
      }
    }
    const sedes = ENG_MECANICA.ofertas["2026-2"].disciplinas.flatMap((d) => d.turmas).flatMap((t) => t.horarios).map((h) => h.sede);
    expect(sedes.some(Boolean)).toBe(true);
  });

  it("procura a carga da eletiva no câmpus do curso", async () => {
    const cargas = await carregarCargasDoCampus(["EQM8001"], "2026-2", "campo-mourao");
    expect(cargas.get("EQM8001")).toBe(60);
  });
});

describe("Engenharia Mecânica, 985", () => {
  const p = () => perfil(ENG_MECANICA, "253 - Eng Mecânica", 4, { "1178": 60, "1179": 30, "1234": 0 });

  it("separa Profissionalizantes, Humanidades e a pool extensionista", () => {
    const curso = descricaoDoCurso(985);
    expect(ehGrupoOpcao(curso, 1178)).toBe(true);
    expect(categoriaSimples(curso, 1179)?.id).toBe("humanidades");
    const extensionista = ENG_MECANICA.matriz.disciplinas.find((d) => d.codigo === "MEC7EX1");
    expect(chextCreditavel(ENG_MECANICA.matriz, extensionista)).toBe(105);
  });

  it("monta o painel sem inconsistência", () => {
    const painel = montarPainel(p(), ENG_MECANICA.matriz);
    expect(painel.inconsistencias).toEqual([]);
    expect(painel.opcoes).toMatchObject({ exigido: 240, cumprido: 60 });
    expect(painel.extensao).toEqual({ exigido: 420, cumprido: 0 });
    expect(progressoGlobalDoCurso(p(), ENG_MECANICA.matriz).total).toBe(4200);
  });

  it("projeta a formatura com o TCC em ordem e as duas exigências de optativa", () => {
    const sim = simular(p(), ENG_MECANICA);
    expect(sim.semestreFormatura).not.toBeNull();
    expect(semestreDe(sim, "MEC70G")).toBeGreaterThan(semestreDe(sim, "MEC70F"));
    expect(sim.requisitos.find((r) => r.id === "opcoes")).toMatchObject({ exigido: 240 });
    expect(sim.pendencias.find((x) => x.tipo === "estagio")).toMatchObject({ codigo: "MEC70E", exigido: 360 });
  });
});

describe("Engenharia Química de Campo Mourão, 89", () => {
  const p = () => perfil(ENG_QUIMICA_CM, "54 - Engenharia Química", 6, { "671": 90 });

  it("credita extensão só nas três obrigatórias", () => {
    const { matriz } = ENG_QUIMICA_CM;
    const comExtensao = matriz.disciplinas.filter((d) => chextCreditavel(matriz, d) > 0).map((d) => d.codigo).sort();
    expect(comExtensao).toEqual(["EQM6007", "EQM8004", "EQM9004"]);
  });

  it("monta o painel e oferece as matérias do 7º período", () => {
    const painel = montarPainel(p(), ENG_QUIMICA_CM.matriz);
    expect(painel.inconsistencias).toEqual([]);
    expect(painel.opcoes).toMatchObject({ exigido: 180, cumprido: 90 });
    const codigos = listarElegiveis(p(), ENG_QUIMICA_CM.matriz, ENG_QUIMICA_CM.ofertas["2026-1"]).map((e) => e.oferta?.codigo);
    expect(codigos).toContain("EQM7001");
    expect(codigos).not.toContain("EQM5001");
  });

  it("deixa o Projeto Integrador 3 para o fim, pelos 58 pré-requisitos", () => {
    const sim = simular(p(), ENG_QUIMICA_CM);
    expect(sim.semestreFormatura).not.toBeNull();
    expect(semestreDe(sim, "EQM9004")).toBeGreaterThan(semestreDe(sim, "EQM8001"));
  });

  it("corta a lista de pré-requisitos do reporte no limite do Apps Script", () => {
    expect(ENG_QUIMICA_CM.matriz.disciplinas.find((d) => d.codigo === "EQM9004")!.prerequisitos).toHaveLength(58);
    expect(resumoDaMateria(ENG_QUIMICA_CM, "EQM9004", "2026-2")!.prerequisitos).toHaveLength(50);
  });
});

describe("Licenciatura em Química de Campo Mourão, 76", () => {
  const p = () => perfil(LIC_QUIMICA_CM, "34 - Lic Química", 5, { "646": 30 });

  it("não exige extensão e trata os estágios como disciplina", () => {
    const painel = montarPainel(p(), LIC_QUIMICA_CM.matriz);
    expect(painel.inconsistencias).toEqual([]);
    expect(painel.extensao).toBeNull();
    expect(painel.opcoes).toMatchObject({ exigido: 120, cumprido: 30 });
    expect(progressoGlobalDoCurso(p(), LIC_QUIMICA_CM.matriz).total).toBe(3200);
  });

  it("lê as turmas de hoje pelas equivalências da matriz nova", () => {
    const elegiveis = listarElegiveis(p(), LIC_QUIMICA_CM.matriz, LIC_QUIMICA_CM.ofertas["2026-1"]);
    const equivalente = elegiveis.find((e) => e.oferta?.codigo === "LQM7003");
    expect(equivalente?.disciplina.codigo).toBe("LQM36A");
  });

  it("inclui os equivalentes de oito caracteres", () => {
    const equivalentes = LIC_QUIMICA_CM.matriz.disciplinas.flatMap((d) => d.equivalentes.map((e) => e.codigo));
    expect(equivalentes).toEqual(expect.arrayContaining(["CALC3XN2", "FSCA3XN2", "FQMC3XN4"]));
  });
});

describe("códigos destacados no texto", () => {
  it("reconhece código com número depois da letra final, como MAT7C2", () => {
    const partes = renderizarTextoComCodigos("43 pendentes: MAT7C2, MEC70D, FIS7F1", ENG_MECANICA.matriz);
    expect(partes.filter((p) => isValidElement(p) && p.type === "span").length).toBe(3);
  });
});

describe("progresso geral no Catálogo", () => {
  it("dá o mesmo número do painel, com optativa ainda não validada", () => {
    const m = ENG_MECANICA.matriz;
    const p = perfil(ENG_MECANICA, "253 - Eng Mecânica", 4, { 1178: 60, 1179: 30 });
    // o Quadro Resumo do Portal só soma a optativa quando o conjunto é validado
    p.resumoGeral!.optativas.aprovada = 0;
    const global = progressoGlobalDoCurso(p, m);
    const oferta = ENG_MECANICA.ofertas["2026-2"];
    const html = renderToStaticMarkup(
      createElement(ProvedorFicha, {
        abrir: () => {},
        children: createElement(TelaCatalogo, { perfil: p, matriz: m, oferta }),
      }),
    );
    const texto = html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
    expect(global.cumprido).toBe(p.resumoGeral!.obrigatorias.aprovada + 90);
    expect(texto).toMatch(new RegExp(`Progresso Geral do Curso ${global.cumprido} / ${global.total} ?h`));
  });
});

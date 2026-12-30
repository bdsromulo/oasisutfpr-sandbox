// Semestres arquivados (TASK-115): arquivos gerados, leitura e lente da matriz.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { carregarTodasOfertas, CURSOS, dadosDoCurso } from "../src/domain/dadosCurso";
import { CAMPI, cursoDoCatalogo } from "../src/domain/catalogo";
import {
  carregarOfertaArquivada,
  cursoNoPortal,
  cursosArquivados,
  ehArquivado,
  expandirOferta,
  materiasArquivadas,
  prepararOferta,
  semestreMaisProximo,
  type IndiceArquivado,
  type OfertaCompacta,
} from "../src/domain/ofertas/arquivadas";
import { proximoSemestre, PRIMEIRO_SEMESTRE_DO_SELETOR, semestresDoSeletor } from "../src/domain/semestres";
import type { Matriz } from "../src/domain/tipos";

const PASTA = "public/turmas-arquivadas";
const ler = <T,>(caminho: string) => JSON.parse(readFileSync(`${PASTA}/${caminho}`, "utf8")) as T;
const indice = ler<IndiceArquivado>("indice.json");
const compacta = (campus: string, semestre: string, codigo: string) =>
  ler<OfertaCompacta>(`${campus}/${semestre}/${codigo}.json`);

await carregarTodasOfertas();

describe("arquivos gerados", () => {
  it("vão de 2018/1 até o semestre anterior ao do seletor, sem buraco", () => {
    expect(indice.semestres[0]).toBe("2018-1");
    for (let i = 1; i < indice.semestres.length; i++) {
      expect(indice.semestres[i]).toBe(proximoSemestre(indice.semestres[i - 1]));
    }
    expect(proximoSemestre(indice.semestres.at(-1)!)).toBe(PRIMEIRO_SEMESTRE_DO_SELETOR);
  });

  it("o índice cobre os 13 câmpus e bate com os arquivos, um a um", () => {
    expect(Object.keys(indice.campi).sort()).toEqual(CAMPI.map((c) => c.id).sort());
    const doIndice = Object.entries(indice.campi).flatMap(([campus, cursos]) =>
      cursos.flatMap((c) => c.semestres.map((s) => `${campus}/${s}/${c.codigo}.json`)),
    );
    const doDisco = Object.keys(indice.campi).flatMap((campus) =>
      readdirSync(`${PASTA}/${campus}`).flatMap((s) =>
        readdirSync(`${PASTA}/${campus}/${s}`).map((f) => `${campus}/${s}/${f}`),
      ),
    );
    expect(doDisco.sort()).toEqual(doIndice.sort());
  });

  it("todo curso tem nome por extenso, e só o que saiu do catálogo leva o próprio", () => {
    for (const [campus, cursos] of Object.entries(indice.campi)) {
      for (const c of cursos) {
        expect(!!c.nome, `${campus}-${c.codigo}`).toBe(!cursoDoCatalogo(`${campus}-${c.codigo}`));
      }
    }
  });

  it("todas as ofertas expandem com turma, slot válido e sem referência solta", () => {
    for (const [campus, cursos] of Object.entries(indice.campi)) {
      for (const c of cursos) {
        for (const s of c.semestres) {
          const o = prepararOferta(compacta(campus, s, c.codigo), campus);
          const turmas = o.disciplinas.flatMap((d) => d.turmas);
          const ruim =
            o.semestre !== s ||
            turmas.length === 0 ||
            turmas.some(
              (t) =>
                t.reserva === undefined ||
                t.enquadramento === undefined ||
                t.professores!.some((p) => typeof p !== "string") ||
                t.horarios.some((h) => !(h.dia >= 2 && h.dia <= 7) || !"MTN".includes(h.turno) || !(h.aula >= 1 && h.aula <= 6)),
            );
          if (ruim) expect.fail(`${campus}/${s}/${c.codigo}`);
        }
      }
    }
  });

  it("2025/1 arquivado é a mesma oferta que está em data/ofertas", () => {
    const fonte = JSON.parse(readFileSync("data/ofertas/curitiba/2025-1/236.json", "utf8"));
    const volta = expandirOferta(compacta("curitiba", "2025-1", "236"));
    const resumo = (o: { disciplinas: any[] }) =>
      o.disciplinas.map((d) => [
        d.codigo, d.nome, d.aulas_semanais_presenciais,
        d.turmas.map((t: any) => [
          t.codigo, t.vagas_total, t.vagas_calouros, t.reserva, t.enquadramento, t.professores, t.prioridade_cursos,
          t.optativa_matrizes, [...new Set(t.horarios.map((h: any) => `${h.dia}${h.turno}${h.aula}${h.sala}${h.sede}`))].sort(),
        ]),
      ]);
    expect(resumo(volta)).toEqual(resumo(fonte));
  });
});

describe("curso no Portal", () => {
  it("todo curso com matriz acha a própria relação de turmas", () => {
    for (const c of CURSOS) {
      const p = cursoNoPortal(c);
      expect(p, c.id).not.toBeNull();
      // Prova pelo conteúdo. As turmas de 2026/2 do código achado são as que o curso já usa.
      const caminho = `data/ofertas/${p!.campus}/2026-2/${p!.codigo}.json`;
      expect(existsSync(caminho), c.id).toBe(true);
      const doCampus = new Set(JSON.parse(readFileSync(caminho, "utf8")).disciplinas.map((d: any) => d.codigo));
      const doCurso = c.ofertas["2026-2"].disciplinas.map((d) => d.codigo);
      const iguais = doCurso.filter((d) => doCampus.has(d)).length;
      expect(iguais / doCurso.length, c.id).toBeGreaterThan(0.95);
    }
  });

  it("curso da Tier 3 sai do próprio id", () => {
    expect(cursoNoPortal(dadosDoCurso("ponta-grossa-39"))).toEqual({ campus: "ponta-grossa", codigo: "39" });
  });

  it("lista também o curso que não existe mais, depois dos de hoje", () => {
    const cursos = cursosArquivados(indice, "curitiba");
    const extinto = cursos.find((c) => c.codigo === "208")!;
    expect(extinto).toMatchObject({ nome: "Técnico Integrado em Mecânica", atual: false });
    expect(cursos.indexOf(extinto)).toBeGreaterThan(cursos.map((c) => c.atual).lastIndexOf(true));
    expect(cursosArquivados(indice, "não existe")).toEqual([]);
  });
});

describe("semestre sem oferta", () => {
  it("aponta o semestre com turma mais perto", () => {
    expect(semestreMaisProximo(["2022-1", "2023-1", "2025-1"], "2018-1")).toBe("2022-1");
    expect(semestreMaisProximo(["2018-1", "2019-1"], "2018-2")).toBe("2019-1");
    expect(semestreMaisProximo([], "2018-1")).toBeNull();
  });

  it("o seletor do Planejamento para em 2025/2, menos onde já há grade montada", () => {
    const todos = ["2027-1", "2026-2", "2026-1", "2025-2", "2025-1"];
    expect(semestresDoSeletor(todos, () => false)).toEqual(["2027-1", "2026-2", "2026-1", "2025-2"]);
    expect(semestresDoSeletor(todos, (s) => s === "2025-1")).toEqual(todos);
    expect(ehArquivado("2025-1")).toBe(true);
    expect(ehArquivado("2025-2")).toBe(false);
  });
});

describe("matéria antiga na matriz de hoje", () => {
  const horas = { ad: 60, chext: 0, chead: 0, total: 60 };
  const disciplina = (codigo: string, nome: string, equivalentes: unknown[] = []) => ({
    codigo, nome, periodo: 1, conjunto: null, modelo: "padrão", horas, prerequisitos: [], equivalentes,
    aulas_semanais: { teoricas: 4, praticas: 0, total: 4, aps: 0, apcc: 0 },
  });
  const matriz = {
    ...dadosDoCurso("bsi-981").matriz,
    disciplinas: [
      disciplina("NOVA1", "Algoritmos", [{ codigo: "VELHA1", nome: "Lógica" }]),
      disciplina("NOVA2", "Redes", [{ codigo: "VELHA2", grupo: "a" }, { codigo: "VELHA3", grupo: "a" }]),
      disciplina("NOVA3", "Banco de Dados"),
    ],
  } as unknown as Matriz;
  const ofertada = (codigo: string, nome: string, turmas = 1) => ({
    codigo, nome, aulas_semanais_presenciais: 4, aulas_semanais_assincronas: 0, horas_semestrais_extensionistas: 0,
    turmas: Array.from({ length: turmas }, (_, i) => ({
      codigo: `S${i}`, enquadramento: "", vagas_total: 1, vagas_calouros: 0, reserva: "", prioridade_cursos: [],
      horarios: [], professores_raw: "", optativa_matrizes: [], optativa: false,
    })),
  });
  const oferta = {
    curso: "X", semestre: "2018-1", fonte: "teste",
    disciplinas: [
      ofertada("NOVA1", "Algoritmos"), ofertada("VELHA1", "Lógica"), ofertada("VELHA2", "Redes 1"),
      ofertada("OUTRA", "BANCO DE DADOS"), ofertada("FORA", "Latim"), ofertada("NOVA3", "Banco de Dados", 0),
    ],
  };

  it("diz por qual caminho a matriz conhece cada código", () => {
    const vias = materiasArquivadas(oferta, matriz).map((m) => [m.oferta.codigo, m.naMatriz?.disciplina.codigo, m.naMatriz?.via]);
    expect(vias).toEqual([
      ["NOVA1", "NOVA1", "propria"],
      ["VELHA1", "NOVA1", "equivalente"],
      ["VELHA2", "NOVA2", "grupo"],
      ["OUTRA", "NOVA3", "nome"],
      ["FORA", undefined, undefined],
    ]);
  });

  it("sem matriz mostra só a oferta", () => {
    expect(materiasArquivadas(oferta, null).every((m) => m.naMatriz === null)).toBe(true);
  });

  it("a 806 conhece os códigos de 2018, e a 981 quase só os nomes", () => {
    const o = prepararOferta(compacta("curitiba", "2018-1", "236"), "curitiba");
    const quantas = (curso: string, via: string) =>
      materiasArquivadas(o, dadosDoCurso(curso).matriz).filter((m) => m.naMatriz?.via === via).length;
    expect(quantas("bsi-806", "propria")).toBeGreaterThan(50);
    expect(quantas("bsi-806", "equivalente")).toBeGreaterThan(10);
    expect(quantas("bsi-981", "nome")).toBeGreaterThan(40);
  });
});

describe("sala D-PTO", () => {
  const salas = (semestre: string) => {
    const base = compacta("curitiba", "2025-1", "236");
    const o = prepararOferta({ ...base, semestre, salas: base.salas.map(() => ["D-PTO", "Centro"]) }, "curitiba");
    return new Set(o.disciplinas.flatMap((d) => d.turmas.flatMap((t) => t.horarios.map((h) => `${h.sala}/${h.sede}`))));
  };
  it("só quer dizer online a partir de 2021/1", () => {
    expect(salas("2019-2")).toEqual(new Set(["null/"]));
    expect(salas("2021-1")).toEqual(new Set(["D-PTO/Centro"]));
  });
});

describe("download", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("a falha não fica guardada, e o acerto não baixa duas vezes", async () => {
    const corpo = compacta("curitiba", "2018-1", "236");
    const fetchFalso = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, status: 404 })
      .mockResolvedValue({ ok: true, json: async () => corpo });
    vi.stubGlobal("fetch", fetchFalso);
    await expect(carregarOfertaArquivada("curitiba", "236", "2018-1")).rejects.toThrow("404");
    const a = await carregarOfertaArquivada("curitiba", "236", "2018-1");
    const b = await carregarOfertaArquivada("curitiba", "236", "2018-1");
    expect(a).toBe(b);
    expect(fetchFalso).toHaveBeenCalledTimes(2);
    expect(fetchFalso.mock.calls[0][0]).toBe("/turmas-arquivadas/curitiba/2018-1/236.json");
  });

  it("recusa o arquivo de outro semestre", async () => {
    vi.stubGlobal("fetch", async () => ({ ok: true, json: async () => compacta("curitiba", "2018-1", "236") }));
    await expect(carregarOfertaArquivada("curitiba", "236", "2019-1")).rejects.toThrow("2018-1");
  });
});

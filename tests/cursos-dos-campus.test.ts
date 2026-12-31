import { readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import "./comOfertas";
import { CAMPI, CURSOS_MAPEADOS } from "../src/domain/catalogo";
import { cumpridoForaDaGrade, descricaoDoCurso, ehEnade, hierarquiaDe, linhagem } from "../src/domain/cursos";
import { chaveNoCatalogo, CURSOS_DOS_CAMPUS, idDoRegistro } from "../src/domain/cursosDosCampus";
import { CURSOS, dadosDaEscolha, dadosDoCurso, dadosDoCursoPorMatriz, semestresReaisDoCurso } from "../src/domain/dadosCurso";
import { listarElegiveis } from "../src/domain/motor/elegiveis";
import type { PerfilAluno } from "../src/domain/tipos";

/**
 * Cada linha do registro contra a matriz e as turmas (TASK-116). Curso novo entra só com a
 * linha e o JSON, e é este arquivo que diz se os dois concordam.
 */
const dados = (c: (typeof CURSOS_DOS_CAMPUS)[number]) => CURSOS.find((x) => x.id === idDoRegistro(c))!;
const linhas = CURSOS_DOS_CAMPUS.map((c) => [`${c.campus} ${c.matriz}`, c] as const);

/**
 * Matrizes com muita obrigatória sem turma. A 70 ainda não abriu o 7º e o 8º período. A 74 é
 * de 2026 e nem as optativas estão cadastradas no Portal. Na 191 as turmas presenciais usam o
 * código com um B no fim, como na 173 (docs/FONTES-CURSOS.md).
 */
const COMECANDO: Record<number, number> = { 70: 0.2, 74: 1, 191: 0.25 };

describe("registro contra a matriz", () => {
  it.each(linhas)("%s é do câmpus e do curso que diz ser", (_n, c) => {
    const m = dados(c).matriz;
    const campus = CAMPI.find((x) => x.id === c.campus)!;
    expect(m.matriz).toBe(c.matriz);
    expect(m.campus).toBe(campus.nome);
    expect(m.curso).toContain(`(${c.portal})`);
    expect(campus.cursos.find((x) => x.codigo === c.portal)?.nome).toBe(c.nome);
  });

  it.each(linhas)("%s traz as horas, as subáreas e a extensão da matriz", (_n, c) => {
    const { cargas, conjuntos } = dados(c).matriz;
    expect(c.horas).toEqual([cargas.obrigatorias, cargas.optativas, cargas.extensao, cargas.eletiva]);
    expect(descricaoDoCurso(dados(c).matriz).hierarquia ?? {}).toEqual(hierarquiaDe(conjuntos));
    const daExtensao = cargas.chext_disc_obrigatorias ?? 0;
    expect(!!c.extensaoSoObrigatorias).toBe(cargas.extensao > 0 && daExtensao >= cargas.extensao);
  });

  it.each(linhas)("%s cobra cada optativa em algum conjunto, com matéria dentro", (_n, c) => {
    const m = dados(c).matriz;
    const curso = descricaoDoCurso(dados(c).matriz);
    const cobrados = [...(c.humanidades ? [c.humanidades] : []), ...c.grupos];
    for (const g of cobrados) {
      expect(m.conjuntos[String(g)]?.ch, String(g)).toBeGreaterThan(0);
      const horas = m.disciplinas
        .filter((d) => d.conjunto !== null && linhagem(curso, d.conjunto).includes(g))
        .reduce((t, d) => t + d.horas.total, 0);
      if (c.matriz === 74) expect(horas, "optativa da 74 já cadastrada, tire a exceção").toBe(0);
      else expect(horas, `conjunto ${g}`).toBeGreaterThanOrEqual(m.conjuntos[String(g)].ch);
    }
    // O que ficou de fora não tem carga própria, ou é o pai de quem tem.
    for (const [cod, conj] of Object.entries(m.conjuntos)) {
      if (!conj.ch || linhagem(curso, Number(cod)).some((x) => cobrados.includes(x))) continue;
      expect(c.subareas?.[Number(cod)]?.every((f) => cobrados.includes(f)), cod).toBe(true);
    }
  });

  it.each(linhas)("%s cobra uma a uma as subáreas que somam a carga do pai", (_n, c) => {
    const { conjuntos } = dados(c).matriz;
    for (const cod of Object.keys(conjuntos)) {
      const filhos = Object.entries(conjuntos).filter(([, v]) => String(v.pai) === cod);
      if (filhos.length === 0 || filhos.some(([, v]) => !v.ch)) continue;
      if (filhos.reduce((t, [, v]) => t + v.ch, 0) !== conjuntos[cod].ch) continue;
      expect(c.grupos, cod).toEqual(expect.arrayContaining(filhos.map(([f]) => Number(f))));
    }
  });

  it.each(linhas)("%s declara todo estágio sem aula semanal", (_n, c) => {
    const daMatriz = dados(c).matriz.disciplinas
      .filter((d) => d.modelo === "Estágio" && d.aulas_semanais.total === 0)
      .map((d) => [d.codigo, d.horas.total]);
    expect(c.estagios).toEqual(daMatriz);
  });

  it("não deixa matriz sem linha nem linha sem matriz", () => {
    const pasta = new URL("../data/matrizes/", import.meta.url);
    const arquivos = readdirSync(pasta, { recursive: true, encoding: "utf8" }).filter((a) => a.endsWith(".json"));
    expect(arquivos.map((a) => a.replaceAll("\\", "/")).sort()).toEqual(
      CURSOS_DOS_CAMPUS.map((c) => `${c.campus}/matriz-${c.matriz}.json`).sort(),
    );
  });
});

describe("registro contra as turmas", () => {
  it.each(linhas)("%s tem turmas nos três semestres, com cada aula uma vez", (_n, c) => {
    const curso = dados(c);
    expect(semestresReaisDoCurso(curso)).toEqual(["2026-2", "2026-1", "2025-2"]);
    for (const oferta of Object.values(curso.ofertas)) {
      expect(oferta.disciplinas.length).toBeGreaterThan(c.matriz === 74 ? 0 : 30);
      if (c.campus === "curitiba") continue;
      for (const t of oferta.disciplinas.flatMap((d) => d.turmas)) {
        const slots = t.horarios.map((h) => `${h.dia}${h.turno}${h.aula}`);
        expect(new Set(slots).size).toBe(slots.length);
        expect(t.horarios.every((h) => h.sede === "")).toBe(true);
      }
    }
  });

  it.each(linhas.filter(([, c]) => !c.antiga))("%s acha turma para quase toda obrigatória", (_n, c) => {
    const curso = dados(c);
    const comTurma = new Set(
      Object.values(curso.ofertas).flatMap((oferta) =>
        listarElegiveis(null, curso.matriz, oferta).filter((e) => (e.oferta?.turmas.length ?? 0) > 0).map((e) => e.disciplina.codigo),
      ),
    );
    const obrigatorias = curso.matriz.disciplinas.filter(
      (d) => d.conjunto === null && !ehEnade(d.codigo) && !cumpridoForaDaGrade(d),
    );
    const sem = obrigatorias.filter((d) => !comTurma.has(d.codigo)).map((d) => d.codigo);
    // A matriz anterior do curso já não tem turma própria e vive das equivalências.
    const anterior = CURSOS_DOS_CAMPUS.find((x) => chaveNoCatalogo(x) === chaveNoCatalogo(c)) !== c;
    // Na 867 um terço das obrigatórias não tem equivalente nas turmas da 961, a atual.
    const limite = COMECANDO[c.matriz] ?? (c.matriz === 867 ? 0.35 : anterior ? 0.2 : 0.15);
    expect(sem.length / obrigatorias.length, sem.join(" ")).toBeLessThan(limite);
  });
});

describe("entrada no curso", () => {
  it.each(linhas)("%s abre pelo histórico, e só com o código do curso certo", (_n, c) => {
    expect(dadosDoCursoPorMatriz(c.matriz, `${c.portal} - Qualquer Nome`)?.id).toBe(idDoRegistro(c));
    expect(dadosDoCursoPorMatriz(c.matriz, "9999 - Outro Curso")).toBeNull();
    expect(CURSOS_MAPEADOS[chaveNoCatalogo(c)]).toBe(c.antiga ? undefined : chaveNoCatalogo(c));
    expect(dadosDoCurso(idDoRegistro(c)).matriz.matriz).toBe(c.matriz);
  });

  it("separa as duas matrizes 88 pelo código do curso", () => {
    const [campoMourao, cornelio] = ["campo-mourao-31", "cornelio-procopio-49"].map((id) => dadosDaEscolha(id, "88")!);
    expect(campoMourao.matriz.campus).toBe("Campo Mourão");
    expect(cornelio.matriz.campus).toBe("Cornélio Procópio");
    expect(descricaoDoCurso(campoMourao.matriz).estagios[0].codigo).toBe("EEL7003");
    expect(descricaoDoCurso(cornelio.matriz).estagios[0].codigo).toBe("ET61X");
    // Número e código do Portal juntos não podem se repetir, senão o desempate falha.
    const chaves = CURSOS_DOS_CAMPUS.map((c) => `${c.matriz}-${c.portal}`);
    expect(new Set(chaves).size).toBe(chaves.length);
  });

  it("número repetido entre câmpus abre o curso do histórico e o da escolha", () => {
    for (const c of CURSOS_DOS_CAMPUS) {
      const id = idDoRegistro(c);
      expect(dadosDoCursoPorMatriz(c.matriz, `${c.portal} - ${c.nome}`)?.id).toBe(id);
      expect(dadosDaEscolha(id.replace(/-m\d+$/, ""), String(c.matriz))?.id).toBe(id);
    }
  });

  it("libera no 10º período o que a matriz só abre no 10º", () => {
    const curso = dados(CURSOS_DOS_CAMPUS.find((c) => c.matriz === 822)!);
    const materia = { ...curso.matriz.disciplinas.find((d) => d.conjunto === null && d.aulas_semanais.total > 0)! };
    Object.assign(materia, { codigo: "ZZZ10", nome: "Matéria Fictícia", periodo: 10, prerequisitos: ["Período:10"], equivalentes: [] });
    const matriz = { ...curso.matriz, disciplinas: [materia] };
    const em = (periodo: number) => {
      const perfil = {
        periodo, aprovadas: new Set(), cursadas: [], matriculadas: [], obrigatoriasFaltantes: [], dependencias: [], resumoConjuntos: [],
      } as unknown as PerfilAluno;
      return listarElegiveis(perfil, matriz, curso.ofertas["2026-2"]).find((e) => e.disciplina.codigo === "ZZZ10")?.motivoBloqueio;
    };
    expect(em(9)).toBe("falta: estar no 10º período");
    expect(em(10)).toBeNull();
  });
});

// Matrizes de Curitiba conferidas na célula do PDF (TASK-117). O leitor antigo embaralhou nomes,
// perdeu pré-requisitos e pulou códigos de oito caracteres.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import matriz806 from "../data/matriz-806.json";
import matriz981 from "../data/matriz-981.json";
import matriz844 from "../data/eng-comp/matriz-844.json";
import matriz962 from "../data/eng-comp/matriz-962.json";
import matriz978 from "../data/eng-controle/matriz-978.json";
import matriz968 from "../data/eng-eletronica/matriz-968.json";
import matriz823 from "../data/eng-mecatronica/matriz-823.json";
import matriz973 from "../data/eng-mecatronica/matriz-973.json";
import { listarElegiveis } from "../src/domain/motor/elegiveis";
import type { Matriz, OfertaSemestre, PerfilAluno } from "../src/domain/tipos";

const MATRIZES = [matriz806, matriz981, matriz844, matriz962, matriz978, matriz968, matriz823, matriz973] as unknown as Matriz[];
const PASTAS = ["data/turmas", "data/eng-comp/turmas", "data/eng-controle/turmas", "data/eng-eletronica/turmas", "data/eng-mecatronica/turmas"];

const soLetras = (nome: string) =>
  nome.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]/g, "");

const ofertas = PASTAS.flatMap((pasta) =>
  readdirSync(pasta)
    .filter((arquivo) => /^\d{4}-\d\.json$/.test(arquivo))
    .map((arquivo) => JSON.parse(readFileSync(join(pasta, arquivo), "utf-8")) as OfertaSemestre),
);
const nomesNaOferta = new Map<string, Set<string>>();
for (const { codigo, nome } of ofertas.flatMap((o) => o.disciplinas)) {
  nomesNaOferta.set(codigo, (nomesNaOferta.get(codigo) ?? new Set()).add(soLetras(nome)));
}

const requisitos = (matriz: unknown, codigo: string) =>
  (matriz as Matriz).disciplinas.find((d) => d.codigo === codigo)?.prerequisitos;

describe("nome da matéria na matriz e nas turmas abertas", () => {
  it.each(MATRIZES.map((m) => [m.matriz, m] as const))("%s traz o mesmo nome", (_, matriz) => {
    const comTurma = matriz.disciplinas.filter((d) => nomesNaOferta.has(d.codigo));
    expect(comTurma.length).toBeGreaterThanOrEqual(10);
    expect(comTurma.filter((d) => !nomesNaOferta.get(d.codigo)!.has(soLetras(d.nome))).map((d) => [d.codigo, d.nome])).toEqual([]);
  });
});

describe("nomes da 981 que nenhuma turma aberta confere", () => {
  it("ICSA42, ICSA46 e ICSX50 seguem o PDF", () => {
    const lidos = matriz981.disciplinas.filter((d) => ["ICSA42", "ICSA46", "ICSX50"].includes(d.codigo));
    expect(Object.fromEntries(lidos.map((d) => [d.codigo, [d.nome, d.modelo]]))).toEqual({
      ICSA42: ["Programação Competitiva, Interinstitucionalidade E Mercado De Trabalho", "Formação Profissional"],
      ICSA46: ["Algoritmos E Complexidade", "Formação Profissional"],
      ICSX50: ["Atividades Complementares", "Atividades Complementares"],
    });
  });
});

describe("pré-requisitos lidos na coluna certa", () => {
  it("a 823 tem os 48 que o leitor antigo perdia", () => {
    expect(matriz823.disciplinas.filter((d) => d.prerequisitos.length > 0)).toHaveLength(48);
    expect(requisitos(matriz823, "EL72E")).toEqual(["EL71E"]);
    expect(requisitos(matriz823, "ME73E")).toEqual(["FI71M", "MA71B"]);
    expect(requisitos(matriz823, "EL77F")).toEqual(["EL76B", "EL76F"]);
    expect(requisitos(matriz823, "EL70B")).toEqual(["Período:7"]);
  });

  it("a 968 não troca os das vizinhas na trilha de comunicações", () => {
    expect(requisitos(matriz968, "ELTB3")).toEqual(["ELB31", "ELB66", "ELF73", "ELP66"]);
    expect(requisitos(matriz968, "ELTB4")).toEqual(["ELP64", "ELP66"]);
    expect(requisitos(matriz968, "ELTB5")).toEqual(["ELB66", "ELP64", "ELP66", "ELP71"]);
    expect(requisitos(matriz968, "ELTB6")).toEqual(["ELP66"]);
  });

  it("na 823, a matéria só abre depois do pré-requisito", () => {
    const aluno = (...aprovadas: string[]) =>
      ({ periodo: 3, aprovadas: new Set(aprovadas), cursadas: [], matriculadas: [] }) as unknown as PerfilAluno;
    const motivo = (perfil: PerfilAluno) =>
      listarElegiveis(perfil, matriz823 as unknown as Matriz, ofertas[0]).find((e) => e.disciplina.codigo === "EL72E")?.motivoBloqueio;
    expect(motivo(aluno())).toBe("falta: EL71E (Algoritmos)");
    expect(motivo(aluno("EL71E"))).toBeNull();
    // A ELB11 é equivalente da EL71E e destrava igual.
    expect(motivo(aluno("ELB11"))).toBeNull();
  });
});

describe("código de oito caracteres", () => {
  it("a 973 tem as duas optativas de extensão da LICOM", () => {
    const licom = matriz973.disciplinas.filter((d) => d.codigo.startsWith("LICOM"));
    expect(licom.map((d) => [d.codigo, d.conjunto, d.horas.total, d.horas.chext])).toEqual([
      ["LICOM7AA", 1224, 90, 90],
      ["LICOM7AB", 1224, 105, 105],
    ]);
  });
});

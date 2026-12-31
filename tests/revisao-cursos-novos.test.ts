// Revisão de apresentação dos cursos enviados por alunos (TASK-120).
import "./comOfertas";
import { describe, expect, it } from "vitest";
import { CURSOS_DOS_CAMPUS } from "../src/domain/cursosDosCampus";
import { descricaoDoCurso, grupoOpcaoDe } from "../src/domain/cursos";
import { CURSOS, semestresReaisDoCurso } from "../src/domain/dadosCurso";
import { codigosOfertados, LARGURA_NO, montarBoardOpcoes } from "../src/domain/motor/fluxograma";
import { nomeLegivel } from "../src/domain/nomeLegivel";
import { rotulosClassificacaoCatalogo } from "../src/ui/telas/Catalogo";

const curso = (id: string) => CURSOS.find((c) => c.id === id)!;
const board = (id: string) => {
  const c = curso(id);
  return montarBoardOpcoes(c.matriz, codigosOfertados(c.matriz, semestresReaisDoCurso(c).map((s) => c.ofertas[s])));
};

describe("mapa de optativas dos cursos novos", () => {
  it("a 961 tem uma raia por trilha, e a trilha sem matéria não aparece", () => {
    const nomes = board("curitiba-239-m961").faixas.map((f) => nomeLegivel(f.rotulo));
    expect(nomes).toEqual(expect.arrayContaining(["Trilha Projetar", "Trilha Planejar", "Trilha Gerenciar"]));
    expect(nomes).not.toContain("Trilha do Estudante");
  });

  it("a 979 avisa que só uma área fecha a trilha complementar", () => {
    const area = board("curitiba-251-m979").faixas.find((f) => f.id === "1150")!;
    expect(area.subrotulo).toMatch(/^parte de Trilha de Formação Complementar, que pede 135h numa só área/);
  });

  it("nenhuma raia fica vazia, repetida ou estreita demais para o título", () => {
    for (const { campus, portal, matriz } of CURSOS_DOS_CAMPUS) {
      const id = `${campus}-${portal}-m${matriz}`;
      const b = board(id);
      const nos = b.nos.filter((n) => !n.externo);
      expect(new Set(nos.map((n) => n.codigo)).size, id).toBe(nos.length);
      expect(new Set(b.faixas.map((f) => f.id)).size, id).toBe(b.faixas.length);
      expect(b.largura, id).toBeGreaterThan(3 * LARGURA_NO);
    }
  });
});

describe("textos dos cursos novos", () => {
  it("nomeLegivel corrige sigla, numeral e digitação do Portal", () => {
    expect(nomeLegivel("Estágio Curricular Suoervisionado Iii")).toBe("Estágio Curricular Supervisionado III");
    expect(nomeLegivel("Desenvolvimento De Páginas Web Com Html E Css")).toBe("Desenvolvimento de Páginas Web com HTML e CSS");
    expect(nomeLegivel("Sistema Computadorizado De Gerenciamento Da Manutenção (Cmms)")).toContain("(CMMS)");
    expect(nomeLegivel("Optativas - Àrea De Aprofundamento")).toBe("Optativas - Área de Aprofundamento");
    expect(nomeLegivel("Introdução Às Práticas De Hardware E Software")).toBe("Introdução às Práticas de Hardware e Software");
  });

  it("o Catálogo diz de qual grupo a optativa sai", () => {
    const { matriz } = curso("curitiba-265-m959");
    const d = matriz.disciplinas.find((x) => grupoOpcaoDe(descricaoDoCurso(matriz), x.conjunto) !== null)!;
    expect(rotulosClassificacaoCatalogo(matriz, d, "opcoes").grupo).toBe(matriz.conjuntos[String(d.conjunto)].nome);
  });

  it("optativa de conjunto sem carga não é chamada de eletiva", () => {
    const { matriz } = curso("cornelio-procopio-41-m173");
    const d = matriz.disciplinas.find((x) => x.conjunto === 1056)!;
    expect(rotulosClassificacaoCatalogo(matriz, d, "eletivas").categoria).toBe("Optativa sem carga exigida");
  });
});

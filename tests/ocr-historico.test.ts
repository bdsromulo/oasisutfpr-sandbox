import { describe, expect, it } from "vitest";
import {
  corretorDeCodigos,
  linhasDePaginasOcr,
  precisaDeOcr,
  repararLinhaOcr,
  trechosDaPaginaOcr,
  type PaginaOcr,
  type PalavraOcr,
} from "../src/domain/historico/ocr";

/**
 * Lado do domínio da leitura por OCR (pesquisa da branch `pesquisa/ocr-historico`).
 * Os casos de reparo vêm das linhas medidas em `scripts/bancada-ocr.ts` sobre o
 * acervo, reescritos sem nome de aluno nem de professor.
 */

// 300 DPI: 300/72 pixels por ponto
const ESCALA = 300 / 72;

function palavra(texto: string, xPt: number, basePt: number, alturaPt = 6): PalavraOcr {
  // caixa em pixels com origem no topo de uma página de 800pt de altura
  const y1 = (800 - basePt) * ESCALA;
  return {
    texto,
    x0: xPt * ESCALA,
    x1: (xPt + texto.length * 3.5) * ESCALA,
    y0: y1 - alturaPt * ESCALA,
    y1,
    confianca: 90,
  };
}

function pagina(palavras: PalavraOcr[]): PaginaOcr {
  return { pagina: 1, alturaPt: 800, escala: ESCALA, palavras };
}

describe("conversão de palavras de OCR em trechos", () => {
  it("leva a caixa de pixels para pontos com y crescendo para cima", () => {
    const [t] = trechosDaPaginaOcr(pagina([palavra("ICSD20", 40, 500)]));
    expect(t.x).toBeCloseTo(40);
    expect(t.y).toBeCloseTo(500);
    expect(t.largura).toBeCloseTo(21);
  });

  it("descarta resto de borda e palavra de confiança baixa", () => {
    const borda = palavra("|", 10, 500);
    const duvidosa = { ...palavra("xyz", 60, 500), confianca: 12 };
    expect(trechosDaPaginaOcr(pagina([borda, duvidosa, palavra("R", 90, 500)])).map((t) => t.str)).toEqual(["R"]);
  });

  it("mantém o hífen separador, do qual o parser depende no nome do aluno", () => {
    const p = [palavra("Aluno:", 10, 700), palavra("123", 40, 700), palavra("—", 55, 700), palavra("Fulana", 62, 700)];
    expect(linhasDePaginasOcr([pagina(p)]).map((l) => l.texto)).toEqual(["Aluno: 123 - Fulana"]);
  });

  it("põe na mesma linha a palavra com descendente, cuja caixa desce mais", () => {
    // "Lógica" tem g: a caixa termina abaixo da base das vizinhas
    const p = [palavra("Introdução", 100, 500), palavra("Lógica", 140, 498.8, 7.5)];
    expect(linhasDePaginasOcr([pagina(p)]).map((l) => l.texto)).toEqual(["Introdução Lógica"]);
  });

  it("separa as linhas quebradas dentro de uma mesma célula", () => {
    // célula "Introdução À Lógica Para / Computação" com 6pt entre as linhas
    const p = [
      palavra("Para", 120, 506),
      palavra("1", 20, 500),
      palavra("ICSD20", 40, 500),
      palavra("S73", 200, 500),
      palavra("Computação", 100, 494),
    ];
    expect(linhasDePaginasOcr([pagina(p)]).map((l) => l.texto)).toEqual(["Para", "1 ICSD20 S73", "Computação"]);
  });
});

describe("reparo de linha lida por OCR", () => {
  it("troca por zero o 'o' isolado entre números (coluna CHEXT)", () => {
    expect(repararLinhaOcr("1 ELT71B Desenho Elétrico R 3 45 o 8,2 92,2 1 2025")).toBe(
      "1 ELT71B Desenho Elétrico R 3 45 0 8,2 92,2 1 2025",
    );
  });

  it("propaga o zero na linha do ENADE, que tem quatro seguidos", () => {
    expect(repararLinhaOcr("1 ENADE Enade Ingressante o o o o 2 2023")).toBe(
      "1 ENADE Enade Ingressante 0 0 0 0 2 2023",
    );
  });

  it("não troca o 'O' de texto corrido", () => {
    expect(repararLinhaOcr("Ética E O Mundo Do Trabalho")).toBe("Ética E O Mundo Do Trabalho");
  });

  it("tira a borda da tabela grudada no número", () => {
    expect(repararLinhaOcr("R 4 60 0 7,3 100,0 |2 2023| Fulano Doutorado")).toBe(
      "R 4 60 0 7,3 100,0 2 2023 Fulano Doutorado",
    );
  });

  it("devolve a vírgula a média e frequência que a perderam", () => {
    expect(repararLinhaOcr("ELT73B Análise S24 R 4 90 o 85 968 1 2024")).toBe("ELT73B Análise S24 R 4 90 0 8,5 96,8 1 2024");
    expect(repararLinhaOcr("ELT72A Projetos S21 R 3 45 o 85 1000 1 2024")).toBe("ELT72A Projetos S21 R 3 45 0 8,5 100,0 1 2024");
    expect(repararLinhaOcr("MAT7GA Geometria S73 R 4 60 0 100 100,0 1 2024")).toBe("MAT7GA Geometria S73 R 4 60 0 10,0 100,0 1 2024");
  });

  it("separa a frequência grudada no semestre", () => {
    expect(repararLinhaOcr("ICSX10 Introdução S74 R 4 60 0 9,6 100,01 2024 576")).toBe(
      "ICSX10 Introdução S74 R 4 60 0 9,6 100,0 1 2024 576",
    );
  });

  it("deixa intacta uma linha já correta", () => {
    const certa = "1 MAT7GA Geometria Analítica S73 R 4 60 0 10,0 100,0 1 2024 600";
    expect(repararLinhaOcr(certa)).toBe(certa);
  });
});

describe("correção de código de disciplina", () => {
  const corrigir = corretorDeCodigos(["MAT7PC", "MAT7C2", "COE70A", "ICSD20", "ELT71B", "EL71B", "FIS7F1", "ELT75H"]);

  it("desfaz as trocas típicas de OCR", () => {
    expect(corrigir("MATZPC")).toBe("MAT7PC");
    expect(corrigir("ICsD2o")).toBe("ICSD20");
    expect(corrigir("FIS/F1")).toBe("FIS7F1");
  });

  it("remove o caractere que sobrou", () => {
    expect(corrigir("COFE70A")).toBe("COE70A");
    expect(corrigir("MAT7C?2")).toBe("MAT7C2");
    expect(corrigir("ELT/75H")).toBe("ELT75H");
  });

  it("não mexe em código conhecido, palavra comum nem caso ambíguo", () => {
    expect(corrigir("ELT71B")).toBe("ELT71B");
    expect(corrigir("Libras")).toBe("Libras");
    expect(corrigir("XYZ99A")).toBe("XYZ99A");
  });
});

describe("detector de camada de texto ausente", () => {
  it("pede OCR quando o PDF não tem texto", () => {
    expect(precisaDeOcr([], 5)).toBe(true);
    expect(precisaDeOcr([{ pagina: 1, texto: "15/07/2026" }], 5)).toBe(true);
  });

  it("não pede OCR para um histórico com camada de texto", () => {
    const linhas = Array.from({ length: 40 }, (_, i) => ({
      pagina: 1 + Math.floor(i / 20),
      texto: `1 ICSD20 Introdução À Lógica Para Computação S73 R 3 45 0 10,0 100,0 1 2024 ${i}`,
    }));
    expect(precisaDeOcr(linhas, 2)).toBe(false);
  });
});

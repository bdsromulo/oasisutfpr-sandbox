import { describe, expect, it } from "vitest";
import { OBJETOS } from "../src/ui/sobre-ilha/motor";
import { carimbar, desenharDestaque, PALETA_CLARA, PALETA_ESCURA, type Quadro } from "../src/ui/sobre-ilha/desenho";

const luminancia = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contraste = (a: string, b: string) => {
  const [claro, escuro] = [luminancia(a), luminancia(b)].sort((x, y) => y - x);
  return (claro + 0.05) / (escuro + 0.05);
};

describe.each([["escuro", PALETA_ESCURA], ["claro", PALETA_CLARA]])("paleta do tema %s", (_, paleta) => {
  it("deixa cada objeto visível sobre o fundo", () => {
    for (const { id } of OBJETOS) expect(contraste(paleta.objeto[id], paleta.fundo), id).toBeGreaterThanOrEqual(3);
  });
});

describe("carimbo de um caractere na imagem", () => {
  // máscara de dois pixels cheios, em (0,0) e em (1,0): linha, coluna, cobertura
  const mascara = Int16Array.from([0, 0, 255, 0, 1, 255]);
  const imagem = () => new Uint8ClampedArray(3 * 2 * 4);
  const pixel = (d: Uint8ClampedArray, x: number, y: number) => [...d.slice((y * 3 + x) * 4, (y * 3 + x) * 4 + 4)];

  it("pinta só os pixels do caractere, com a opacidade pedida", () => {
    const d = imagem();
    carimbar(d, 3, 2, mascara, 1, 1, [200, 100, 0], 0.5);
    expect(pixel(d, 1, 1)).toEqual([200, 100, 0, 128]);
    expect(pixel(d, 2, 1)).toEqual([200, 100, 0, 128]);
    expect(pixel(d, 0, 1)).toEqual([0, 0, 0, 0]);
  });

  it("mistura com o que está embaixo", () => {
    const d = imagem();
    carimbar(d, 3, 2, mascara, 0, 0, [0, 0, 0], 1);
    carimbar(d, 3, 2, mascara, 0, 0, [200, 200, 200], 0.5);
    expect(pixel(d, 0, 0)).toEqual([100, 100, 100, 255]);
  });

  it("corta o que passa da borda sem dar a volta na linha", () => {
    const d = imagem();
    carimbar(d, 3, 2, mascara, 2, 0, [255, 255, 255], 1);
    expect(pixel(d, 2, 0)[3]).toBe(255);
    expect(pixel(d, 0, 1)[3]).toBe(0);
    carimbar(d, 3, 2, mascara, -1, -1, [255, 255, 255], 1);
    expect(pixel(d, 0, 0)[3]).toBe(0);
  });
});

describe("camada de destaque", () => {
  it("sem objeto apontado só limpa, sem reenviar a imagem inteira", () => {
    const chamadas: string[] = [];
    const g = {
      canvas: { width: 30, height: 20 },
      clearRect: (...a: number[]) => chamadas.push(`clearRect ${a.join(" ")}`),
      putImageData: () => chamadas.push("putImageData"),
      createImageData: () => (chamadas.push("createImageData"), null),
    };
    desenharDestaque(g as unknown as CanvasRenderingContext2D, {} as Quadro, null);
    expect(chamadas).toEqual(["clearRect 0 0 30 20"]);
  });
});

import { describe, expect, it } from "vitest";
import { prepararImagemParaOcr } from "../src/domain/historico/ocr-imagem";

/**
 * Preparo da imagem antes do OCR, sobre imagens sintéticas pequenas. A 100 DPI
 * as linhas de grade precisam de 20px (horizontal) e 18px (vertical) para sair.
 */
const DPI = 100;

function imagem(largura: number, altura: number, fundo: number): Uint8ClampedArray {
  const px = new Uint8ClampedArray(largura * altura * 4);
  for (let i = 0; i < largura * altura; i++) px.set([fundo, fundo, fundo, 255], 4 * i);
  return px;
}

function pinta(px: Uint8ClampedArray, largura: number, x0: number, y0: number, x1: number, y1: number, v: number) {
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) px.set([v, v, v, 255], 4 * (y * largura + x));
}

const valor = (px: Uint8ClampedArray, largura: number, x: number, y: number) => px[4 * (y * largura + x)];

describe("preparo da imagem para OCR", () => {
  it("apaga as linhas finas da grade e preserva o traço de letra", () => {
    const L = 60;
    const px = imagem(L, 60, 255);
    pinta(px, L, 0, 10, L, 11, 140); // linha horizontal de grade, 1px
    pinta(px, L, 30, 0, 32, 60, 153); // linha vertical de grade, 2px
    pinta(px, L, 10, 20, 12, 30, 140); // traço de letra, 10px de altura
    const r = prepararImagemParaOcr(px, L, 60, { dpi: DPI });
    expect(r.invertida).toBe(false);
    expect(valor(px, L, 5, 10)).toBe(255);
    expect(valor(px, L, 31, 40)).toBe(255);
    expect(valor(px, L, 11, 25)).toBe(140);
  });

  it("não apaga o texto de uma célula com fundo cinza", () => {
    const L = 60;
    const px = imagem(L, 60, 255);
    pinta(px, L, 0, 20, L, 40, 215); // célula de cabeçalho, 20px de altura
    pinta(px, L, 10, 25, 12, 35, 60); // letra dentro dela
    prepararImagemParaOcr(px, L, 60, { dpi: DPI });
    // o tom pode mudar com a normalização do fundo, mas a letra continua tinta
    expect(valor(px, L, 11, 30)).toBeLessThan(100);
  });

  it("inverte a página em modo escuro e devolve o fundo a branco", () => {
    const L = 60;
    const px = imagem(L, 60, 255); // margem branca
    pinta(px, L, 5, 5, 55, 55, 45); // corpo escuro, mais de 40% da página
    pinta(px, L, 20, 20, 22, 30, 224); // letra clara
    const r = prepararImagemParaOcr(px, L, 60, { dpi: DPI });
    expect(r.invertida).toBe(true);
    expect(valor(px, L, 40, 40)).toBe(255); // corpo virou fundo branco
    expect(valor(px, L, 1, 1)).toBe(255); // margem continua branca
    expect(valor(px, L, 21, 25)).toBeLessThan(60); // letra ficou escura
  });
});

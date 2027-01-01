import { describe, expect, it } from "vitest";
import { OBJETOS } from "../src/ui/sobre-ilha/motor";
import { PALETA_CLARA, PALETA_ESCURA } from "../src/ui/sobre-ilha/desenho";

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

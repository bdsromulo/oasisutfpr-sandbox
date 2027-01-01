import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import creditos from "../data/creditos.json";
import { TelaSobre } from "../src/ui/telas/TelaSobre";

const html = () => renderToStaticMarkup(TelaSobre({ onAbrirGestaoInformacao: () => undefined }));
const emOrdem = (lista: string[]) => expect(lista).toEqual([...lista].sort((a, b) => a.localeCompare(b, "pt-BR")));

describe("créditos na página Sobre", () => {
  it("mostra todos os nomes de data/creditos.json nos dois grupos", () => {
    const pagina = html();
    expect(pagina).toContain("Construção dos cursos");
    expect(pagina).toContain("Construção do site");
    for (const { campus, cursos } of creditos.cursos) {
      expect(pagina).toContain(campus);
      for (const { curso, pessoas } of cursos) {
        expect(pagina).toContain(curso);
        for (const nome of pessoas) expect(pagina).toContain(nome);
      }
    }
    for (const nome of creditos.site) expect(pagina).toContain(nome);
  });

  it("mantém câmpus, cursos e nomes em ordem alfabética, sem repetição", () => {
    emOrdem(creditos.cursos.map((c) => c.campus));
    emOrdem(creditos.site);
    expect(new Set(creditos.site).size).toBe(creditos.site.length);
    for (const { cursos } of creditos.cursos) {
      emOrdem(cursos.map((c) => c.curso));
      for (const { pessoas } of cursos) {
        emOrdem(pessoas);
        expect(new Set(pessoas).size).toBe(pessoas.length);
      }
    }
  });

  it("não publica contato de ninguém junto dos nomes", () => {
    expect(JSON.stringify(creditos)).not.toMatch(/@|\d{6,}/);
  });
});

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { IlhaSobre } from "../src/ui/sobre-ilha/IlhaSobre";

const html = renderToStaticMarkup(createElement(IlhaSobre, { onAbrirGestaoInformacao: () => undefined }));

describe("ilha do Sobre", () => {
  it("oferece cada seção no menu e numa etiqueta clicável", () => {
    for (const nome of ["A proposta", "Dados locais", "Código aberto", "Gestão da Informação", "Créditos", "Roadmap"])
      expect(html.split(`>${nome}<`).length - 1, nome).toBe(2);
    expect(html).toContain(">Ilha<");
  });
  it("esconde o desenho do leitor de tela e mantém capa, contato e fecho", () => {
    expect(html).toContain('<canvas aria-hidden="true"');
    expect(html).toContain("Provérbios 21:5");
    expect(html).toContain("Achou um erro?");
    expect(html).toContain("Isaías 41:18");
  });
});

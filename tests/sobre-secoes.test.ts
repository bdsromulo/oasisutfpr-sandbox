import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { secoesDoSobre, TelaSobre } from "../src/ui/telas/TelaSobre";

const nada = { onAbrirGestaoInformacao: () => undefined };

describe("seções do Sobre", () => {
  it("expõe as seis seções na ordem da tela", () => {
    expect(secoesDoSobre(nada).map((s) => `${s.numero} ${s.titulo}`)).toEqual([
      "01 A proposta do site",
      "02 Política de dados locais",
      "03 Projeto de código aberto",
      "04 Gestão da Informação do projeto",
      "05 Créditos",
      "06 Roadmap",
    ]);
  });

  it("a tela atual continua com as seis âncoras", () => {
    const html = renderToStaticMarkup(TelaSobre(nada));
    for (const n of ["01", "02", "03", "04", "05", "06"]) expect(html).toContain(`id="sobre-${n}"`);
  });
});

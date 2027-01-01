import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BordaDaIlha, SobreDoProjeto } from "../src/ui/telas/SobreDoProjeto";

describe("escolha do Sobre", () => {
  it("antes de conhecer o aparelho mostra a tela atual", () => {
    const html = renderToStaticMarkup(createElement(SobreDoProjeto, { onAbrirGestaoInformacao: () => undefined }));
    expect(html).toContain('id="sobre-01"');
    expect(html).not.toContain("<canvas");
  });

  it("se a ilha não carregar, mostra a reserva", () => {
    expect(BordaDaIlha.getDerivedStateFromError()).toEqual({ falhou: true });
    const borda = new BordaDaIlha({ reserva: "tela atual", children: "ilha" });
    borda.state = { falhou: true };
    expect(borda.render()).toBe("tela atual");
  });
});

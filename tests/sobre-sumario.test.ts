import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { secaoNoTopo } from "../src/ui/telas/SumarioLateral";
import { agruparPorMes, SUMARIO, TelaSobre } from "../src/ui/telas/TelaSobre";

const html = renderToStaticMarkup(TelaSobre({ onAbrirGestaoInformacao: () => undefined }));

describe("assunto marcado no sumário", () => {
  const em = (...topos: number[]) => topos.map((topo, i) => ({ id: `s${i}`, topo }));

  it("é o primeiro enquanto nenhum chegou ao topo", () => expect(secaoNoTopo(em(400, 900), 120, false)).toBe("s0"));
  it("é o último que passou do topo", () => expect(secaoNoTopo(em(-600, 80, 500), 120, false)).toBe("s1"));
  it("no fim da página é o último", () => expect(secaoNoTopo(em(-900, 60, 500), 120, true)).toBe("s2"));
  it("no fim da página respeita o escolhido que ainda está à vista", () => {
    expect(secaoNoTopo(em(-900, 60, 500), 120, true, "s1")).toBe("s1");
    expect(secaoNoTopo(em(-900, -60, 500), 120, true, "s1")).toBe("s2");
  });
});

describe("meses do que já está no ar", () => {
  const marco = (data: string) => ({ data, titulo: data, descricao: "", estado: "concluido" as const });

  it("vêm do mais recente ao mais antigo, e as entregas também", () => {
    const meses = agruparPorMes([marco("16 jul 2026"), marco("30 jul 2026"), marco("02 jan 2027")]);
    expect(meses.map((m) => [m.mes, m.marcos.map((x) => x.data)])).toEqual([
      ["Janeiro de 2027", ["02 jan 2027"]],
      ["Julho de 2026", ["30 jul 2026", "16 jul 2026"]],
    ]);
  });
});

describe("Sobre com sumário lateral", () => {
  it("o sumário tem os seis assuntos e cada destino existe na página", () => {
    expect(SUMARIO.map((s) => s.numero)).toEqual(["01", "02", "03", "04", "05", "06"]);
    expect(html).toContain('aria-label="Sumário do Sobre"');
    for (const s of SUMARIO) {
      for (const { id } of [s, ...(s.partes ?? [])]) expect(html, id).toContain(`id="${id}"`);
    }
  });

  it("o menu do topo fica só para telas estreitas", () => {
    const menu = html.slice(html.indexOf('aria-label="Seções desta página"'));
    expect(menu.slice(0, menu.indexOf(">"))).toContain("lg:hidden");
  });

  it("o Roadmap mostra os próximos passos antes e recolhe o que já está no ar", () => {
    const roadmap = html.slice(html.indexOf('id="sobre-06"'));
    const feito = roadmap.indexOf('id="sobre-06-feito"');
    const planos = roadmap.slice(0, feito);
    expect(planos).toContain("Próximos passos");
    expect(planos).toContain("Escolher o professor no Simulador");
    expect(planos).not.toContain("<details");
    expect(planos).not.toContain("Criação e primeiro protótipo");

    const recolhido = roadmap.slice(feito);
    expect(recolhido).toContain("Criação e primeiro protótipo");
    expect(recolhido.indexOf("Dezembro de 2026")).toBeGreaterThan(-1);
    expect(recolhido.indexOf("Dezembro de 2026")).toBeLessThan(recolhido.indexOf("Julho de 2026"));
    expect(recolhido).not.toContain("<details open");
  });
});

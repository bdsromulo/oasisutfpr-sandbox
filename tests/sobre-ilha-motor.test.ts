import { describe, expect, it } from "vitest";
import { secoesDoSobre } from "../src/ui/telas/TelaSobre";
import * as m from "../src/ui/sobre-ilha/motor";

const ilha = m.criarIlha();

describe("pontos da ilha", () => {
  it("é a mesma em toda visita", () => expect(m.criarIlha()).toEqual(ilha));
  it("tem um objeto para cada seção do Sobre", () => {
    const secoes = secoesDoSobre({ onAbrirGestaoInformacao: () => undefined });
    expect(m.OBJETOS.map((o) => o.numero)).toEqual(secoes.map((s) => s.numero));
    for (const o of m.OBJETOS) expect(ilha.filter((p) => p.obj === o.id).length, o.id).toBeGreaterThanOrEqual(500);
  });
  it("não põe terra dentro da lagoa nem fora da ilha", () => {
    for (const p of ilha.filter((p) => p.tom === "terra")) {
      expect(Math.hypot(p.x, p.z + 0.5)).toBeGreaterThanOrEqual(2.7);
      expect(Math.hypot(p.x, p.z)).toBeLessThanOrEqual(11.6);
    }
  });
});

describe("chão", () => {
  it("fica em linhas regulares, com um só caractere, para não virar chuvisco", () => {
    const terra = ilha.filter((p) => p.tom === "terra");
    expect(new Set(terra.map((p) => p.ch)).size).toBe(1);
    expect(new Set(terra.map((p) => p.z.toFixed(3))).size).toBeLessThan(80);
  });
});

describe("câmera", () => {
  it("volta ao panorama sem seção", () => expect(m.vistaDe(null)).toEqual(m.PANORAMA));
  it("centra o objeto na área de zoom", () => {
    for (const o of m.OBJETOS) {
      const p = m.projetar(m.vistaDe(o.numero), ...o.centro, 1120, 600);
      expect(p.x).toBeCloseTo(560, 0);
      expect(p.y).toBeCloseTo(m.ALTURA_DO_ZOOM / 2, 0);
    }
  });
  it.each([[992, 440], [1120, 620]])("não corta o objeto em zoom com %i por %i", (largura, altura) => {
    for (const o of m.OBJETOS) {
      const ys = ilha.filter((p) => p.obj === o.id).map((p) => m.projetar(m.vistaDe(o.numero), p.x, p.y, p.z, largura, altura).y);
      expect(Math.min(...ys), o.id).toBeGreaterThanOrEqual(0);
      expect(Math.max(...ys), o.id).toBeLessThanOrEqual(m.ALTURA_DO_ZOOM);
    }
  });
  it("mostra todos os objetos no panorama de uma tela baixa", () => {
    const altura = m.alturaDoPalco(650);
    expect(altura).toBe(440);
    for (const o of m.OBJETOS) {
      const p = m.projetar(m.PANORAMA, ...o.centro, 992, altura);
      expect(p.x > 0 && p.x < 992 && p.y > 0 && p.y < altura, o.id).toBe(true);
    }
  });
});

describe("clique e exibição", () => {
  it("acerta o objeto com 14 px de folga", () => {
    expect(m.objetoNoPonto({ bau: [100, 100, 140, 130] }, 150, 120)).toBe("bau");
    expect(m.objetoNoPonto({ bau: [100, 100, 140, 130] }, 160, 120)).toBeNull();
  });
  it.each([
    [true, true, false, true],
    [false, true, false, false],
    [true, false, false, false],
    [true, true, true, false],
  ])("beta %s, computador %s, menos movimento %s", (beta, tela, menos, esperado) => {
    const combina = (q: string) => (q === m.CONSULTA_TELA ? tela : menos);
    expect(m.podeMostrarIlha(beta, combina)).toBe(esperado);
  });
});

describe("rolagem até o desenho", () => {
  it.each([
    ["com seção aberta o menu vai ao topo", 400, 900, true, 400],
    ["no panorama que já cabe nada se mexe", 400, -50, false, 0],
    ["no panorama cortado rola só o que falta", 400, 200, false, 200],
    ["a rolagem para quando o menu chega ao topo", 400, 600, false, 400],
    ["quem desceu no texto volta até o desenho", -300, -900, false, -300],
  ])("%s", (_, menuAteOTopo, sobraEmbaixo, comSecao, esperado) => {
    expect(m.rolagemDaIlha(menuAteOTopo, sobraEmbaixo, comSecao)).toBe(esperado);
  });
});
